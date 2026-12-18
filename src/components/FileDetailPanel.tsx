import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Shield,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  ConfirmDialogConfig,
  DriveComment,
  DriveFileItem,
  DrivePermission,
  DriveRevision,
  FacultyMember,
  ShareRole,
} from '../types/drive';
import {
  addComment,
  addPermission,
  buildAppDeepLink,
  buildGmailComposeUrl,
  downloadDriveFile,
  downloadRevision,
  getFormatLabel,
  isGoogleNativeCollaborativeFile,
  isSupportedUploadFile,
  listComments,
  listPermissions,
  listRevisions,
  removePermission,
  setFileEditLock,
  trashDriveFile,
  updatePermissionRole,
  uploadNewFileVersion,
  validateBscuEmail,
} from '../services/driveApi';
import { formatBytes, formatDateTime } from '../utils/facultyRoster';
import { PublicUrlNotice } from './PublicUrlNotice';

interface FileDetailPanelProps {
  file: DriveFileItem;
  token: string;
  currentUserEmail: string;
  currentUserName: string;
  facultyRoster: FacultyMember[];
  onClose: () => void;
  onRequestConfirm: (config: ConfirmDialogConfig) => void;
  onFileMutated: (updated?: DriveFileItem, deletedId?: string) => Promise<void>;
  onAuthExpired: () => void;
}

type DetailTab = 'actions' | 'revisions' | 'comments';

export function FileDetailPanel({
  file,
  token,
  currentUserEmail,
  currentUserName,
  facultyRoster,
  onClose,
  onRequestConfirm,
  onFileMutated,
  onAuthExpired,
}: FileDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('actions');
  const [permissions, setPermissions] = useState<DrivePermission[]>([]);
  const [revisions, setRevisions] = useState<DriveRevision[]>([]);
  const [comments, setComments] = useState<DriveComment[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ShareRole>('writer');
  const [sendNotification, setSendNotification] = useState(true);
  const [addingPermission, setAddingPermission] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [, setUrlRevision] = useState(0);
  const versionInputRef = useRef<HTMLInputElement | null>(null);

  const isNativeCollab = isGoogleNativeCollaborativeFile(file.mimeType);
  const lockedByEmail = file.appProperties?.lockedByEmail;
  const lockedByName = file.appProperties?.lockedByName;
  const isLocked = Boolean(lockedByEmail);
  const isLockedByMe =
    Boolean(lockedByEmail) &&
    lockedByEmail?.toLowerCase() === currentUserEmail.toLowerCase();
  const canEdit = file.capabilities?.canEdit !== false;
  const canShare = file.capabilities?.canShare !== false;

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof Error && err.name === 'DriveAuthError') {
      onAuthExpired();
      return;
    }
    setPanelError(err instanceof Error ? err.message : fallback);
  };

  const loadPermissionsData = async () => {
    setLoadingPermissions(true);
    setPanelError(null);
    try {
      const list = await listPermissions(token, file.id);
      setPermissions(list);
    } catch (err) {
      handleApiError(err, '권한 정보를 불러오지 못했습니다.');
    } finally {
      setLoadingPermissions(false);
    }
  };

  const loadRevisionsData = async () => {
    setLoadingRevisions(true);
    setPanelError(null);
    try {
      const list = await listRevisions(token, file.id);
      setRevisions(list);
    } catch (err) {
      handleApiError(err, '버전 이력을 불러오지 못했습니다.');
    } finally {
      setLoadingRevisions(false);
    }
  };

  const loadCommentsData = async () => {
    setLoadingComments(true);
    setPanelError(null);
    try {
      const list = await listComments(token, file.id);
      setComments(list);
    } catch (err) {
      handleApiError(err, '수정 메모를 불러오지 못했습니다.');
    } finally {
      setLoadingComments(false);
    }
  };

  useEffect(() => {
    setPanelError(null);
    loadPermissionsData();
    if (activeTab === 'revisions') loadRevisionsData();
    if (activeTab === 'comments') loadCommentsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  useEffect(() => {
    if (activeTab === 'revisions') loadRevisionsData();
    if (activeTab === 'comments') loadCommentsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleDownload = async () => {
    setDownloading(true);
    setPanelError(null);
    try {
      await downloadDriveFile(token, file);
    } catch (err) {
      handleApiError(err, '파일 다운로드에 실패했습니다.');
    } finally {
      setDownloading(false);
    }
  };

  const handleToggleLock = async () => {
    if (!isLocked) {
      try {
        const updated = await setFileEditLock(token, file.id, {
          email: currentUserEmail,
          name: currentUserName,
        });
        await onFileMutated(updated);
      } catch (err) {
        handleApiError(err, '편집 잠금을 설정하지 못했습니다.');
      }
      return;
    }

    if (isLockedByMe) {
      try {
        const updated = await setFileEditLock(token, file.id, null);
        await onFileMutated(updated);
      } catch (err) {
        handleApiError(err, '잠금을 해제하지 못했습니다.');
      }
      return;
    }

    onRequestConfirm({
      title: '다른 교수님의 편집 잠금을 해제할까요?',
      description: `현재 ${lockedByName || lockedByEmail} 교수님이 수정 중인 파일입니다. 강제로 잠금을 해제하면 수정 내용이 충돌할 수 있습니다.`,
      confirmLabel: '잠금 해제',
      tone: 'warning',
      details: [`파일: ${file.name}`, `잠금 설정자: ${lockedByName || lockedByEmail}`],
      onConfirm: async () => {
        const updated = await setFileEditLock(token, file.id, null);
        await onFileMutated(updated);
      },
    });
  };

  const handleNewVersionPicked = (nextFile: File | null) => {
    if (!nextFile) return;
    if (!isSupportedUploadFile(nextFile.name)) {
      setPanelError('HWP, HWPX, PDF, Excel, PowerPoint 형식만 새 버전으로 업로드할 수 있습니다.');
      return;
    }

    onRequestConfirm({
      title: `'${file.name}'의 새 수정본을 업로드할까요?`,
      description:
        '선택한 파일이 Google Drive의 최신 버전으로 저장됩니다. 기존 버전은 버전 이력에 보존되며 편집 잠금은 자동으로 해제됩니다.',
      confirmLabel: '새 버전 업로드',
      tone: 'primary',
      details: [
        `기존 문서: ${file.name}`,
        `새 수정본: ${nextFile.name} (${(nextFile.size / 1024).toFixed(1)} KB)`,
      ],
      onConfirm: async () => {
        const updated = await uploadNewFileVersion(token, file.id, nextFile, true);
        await addComment(
          token,
          file.id,
          `[새 버전 업로드] ${currentUserName} (${currentUserEmail})님이 '${nextFile.name}'으로 문서를 업데이트했습니다.`
        ).catch(() => undefined);
        await onFileMutated(updated);
        if (activeTab === 'revisions') await loadRevisionsData();
        if (activeTab === 'comments') await loadCommentsData();
      },
    });
  };

  const handleAddPermission = async (emailInput: string, roleInput: ShareRole) => {
    setPanelError(null);
    setAddingPermission(true);
    try {
      const validEmail = validateBscuEmail(emailInput);
      const roleLabel = roleInput === 'writer' ? '공동 수정 가능' : '열람 전용';
      const appLink = buildAppDeepLink('file', file.id);
      await addPermission(
        token,
        file.id,
        validEmail,
        roleInput,
        sendNotification,
        `[BSCU 교수 자료 허브] '${file.name}' 자료에 ${roleLabel} 권한이 부여되었습니다.\n\n▶ 자료 허브에서 바로 열기: ${appLink}`
      );
      setInviteEmail('');
      await loadPermissionsData();
    } catch (err) {
      handleApiError(err, '지정 교수 권한을 추가하지 못했습니다.');
    } finally {
      setAddingPermission(false);
    }
  };

  const handleCopyDirectLink = async () => {
    try {
      await navigator.clipboard.writeText(buildAppDeepLink('file', file.id));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setPanelError('링크 복사에 실패했습니다.');
    }
  };

  const handleChangePermissionRole = (perm: DrivePermission, nextRole: ShareRole) => {
    const label = nextRole === 'writer' ? '공동 수정 가능' : '열람 전용';
    onRequestConfirm({
      title: '교수 접근 권한을 변경할까요?',
      description: `${perm.displayName || perm.emailAddress} 교수님의 권한을 '${label}'으로 변경합니다.`,
      confirmLabel: '권한 변경',
      tone: 'primary',
      details: [`대상 파일: ${file.name}`, `대상 계정: ${perm.emailAddress}`],
      onConfirm: async () => {
        await updatePermissionRole(token, file.id, perm.id, nextRole);
        await loadPermissionsData();
      },
    });
  };

  const handleRemovePermission = (perm: DrivePermission) => {
    onRequestConfirm({
      title: '지정 교수 권한을 회수할까요?',
      description: `${perm.displayName || perm.emailAddress} 교수님은 더 이상 이 자료를 열람하거나 수정할 수 없게 됩니다.`,
      confirmLabel: '권한 회수',
      tone: 'danger',
      details: [`대상 파일: ${file.name}`, `제외 대상: ${perm.emailAddress}`],
      onConfirm: async () => {
        await removePermission(token, file.id, perm.id);
        await loadPermissionsData();
      },
    });
  };

  const handleTrashFile = () => {
    onRequestConfirm({
      title: `'${file.name}' 자료를 삭제할까요?`,
      description:
        '이 파일은 Google Drive 휴지통으로 이동되며, 공유된 모든 지정 교수님의 목록에서도 사라집니다.',
      confirmLabel: '휴지통으로 이동',
      tone: 'danger',
      details: [`파일명: ${file.name}`, `형식: ${getFormatLabel(file)}`],
      onConfirm: async () => {
        await trashDriveFile(token, file.id);
        await onFileMutated(undefined, file.id);
        onClose();
      },
    });
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    setPanelError(null);
    try {
      await addComment(token, file.id, commentText);
      setCommentText('');
      await loadCommentsData();
    } catch (err) {
      handleApiError(err, '수정 메모를 등록하지 못했습니다.');
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-slate-200 bg-white lg:w-[430px] lg:shrink-0">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {getFormatLabel(file)}
            {file.appProperties?.courseName ? ` · ${file.appProperties.courseName}` : ''}
          </p>
          <h2 className="mt-1 truncate font-display text-base font-bold text-slate-900" title={file.name}>
            {file.name}
          </h2>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {formatBytes(file.size)} · 수정 {formatDateTime(file.modifiedTime)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="상세 패널 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex border-b border-slate-200 px-5 gap-5">
        <button
          type="button"
          onClick={() => setActiveTab('actions')}
          className={`border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'actions'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          공동 작업 및 권한
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('revisions')}
          className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'revisions'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          버전 이력
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('comments')}
          className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'comments'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          수정 메모
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {panelError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {panelError}
          </div>
        )}

        {activeTab === 'actions' && (
          <>
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">공동 수정 작업</h3>

              {isLocked && (
                <div
                  className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                    isLockedByMe
                      ? 'border-blue-200 bg-blue-50 text-blue-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      {isLockedByMe
                        ? '현재 내가 수정 중으로 잠가둔 자료입니다'
                        : `${lockedByName || lockedByEmail} 교수님이 수정 중입니다`}
                    </p>
                    <p className="mt-0.5 opacity-85">
                      잠금 시각: {formatDateTime(file.appProperties?.lockedAt)}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid gap-2">
                {file.webViewLink && (
                  <a
                    href={file.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {isNativeCollab
                      ? 'Google 편집기에서 실시간 공동 수정'
                      : 'Google Drive에서 열기'}
                  </a>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={downloading}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloading ? '다운로드 중...' : '원본 다운로드'}
                  </button>

                  {!isNativeCollab && canEdit && (
                    <button
                      type="button"
                      onClick={handleToggleLock}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {isLocked ? (
                        <>
                          <Unlock className="h-3.5 w-3.5 text-amber-600" />
                          잠금 해제
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5 text-slate-600" />
                          수정 시작 (잠금)
                        </>
                      )}
                    </button>
                  )}
                </div>

                {!isNativeCollab && canEdit && (
                  <>
                    <input
                      ref={versionInputRef}
                      type="file"
                      accept=".hwp,.hwpx,.pdf,.xls,.xlsx,.ppt,.pptx"
                      onChange={(e) => {
                        handleNewVersionPicked(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => versionInputRef.current?.click()}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      새 수정본(버전) 업로드 (HWP·PDF·오피스)
                    </button>
                  </>
                )}
              </div>

              {file.description && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                  {file.description}
                </p>
              )}
            </section>

            <section className="border-t border-slate-100 pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Shield className="h-3.5 w-3.5 text-blue-700" />
                  지정 교수 접근 권한 (@bscu.ac.kr)
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {permissions.length}명
                </span>
              </div>

              <PublicUrlNotice onUrlUpdated={() => setUrlRevision((n) => n + 1)} />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyDirectLink}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      링크 복사 완료
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      자료 바로가기 링크
                    </>
                  )}
                </button>
                <a
                  href={buildGmailComposeUrl(
                    permissions
                      .filter(
                        (p) =>
                          p.role !== 'owner' &&
                          p.emailAddress &&
                          p.emailAddress.toLowerCase().endsWith('@bscu.ac.kr')
                      )
                      .map((p) => p.emailAddress as string),
                    `[BSCU 교수 자료 허브] '${file.name}' 공동 작업 안내`,
                    `교수님, '${file.name}' 자료를 공유해 드립니다.\n\n학교 계정(@bscu.ac.kr)으로 아래 링크에 접속하시면 바로 열람 및 공동 수정을 진행하실 수 있습니다.\n\n▶ 자료 바로 열기: ${buildAppDeepLink('file', file.id)}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Mail className="h-3.5 w-3.5 text-blue-700" />
                  학교 메일로 링크 발송
                </a>
              </div>

              {canShare && (
                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="교수 메일 (@bscu.ac.kr)"
                      className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as ShareRole)}
                      className="h-9 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="writer">공동 수정</option>
                      <option value="reader">열람 전용</option>
                    </select>
                    <button
                      type="button"
                      disabled={addingPermission || !inviteEmail.trim()}
                      onClick={() => handleAddPermission(inviteEmail, inviteRole)}
                      className="inline-flex h-9 items-center gap-1 rounded-md bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      추가
                    </button>
                  </div>

                  {facultyRoster.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500">빠른 초대:</span>
                      {facultyRoster
                        .filter(
                          (m) =>
                            !permissions.some(
                              (p) =>
                                p.emailAddress?.toLowerCase() === m.email.toLowerCase()
                            )
                        )
                        .slice(0, 5)
                        .map((m) => (
                          <button
                            key={m.email}
                            type="button"
                            disabled={addingPermission}
                            onClick={() => handleAddPermission(m.email, m.defaultRole)}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700"
                          >
                            + {m.name}
                          </button>
                        ))}
                    </div>
                  )}

                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendNotification}
                      onChange={(e) => setSendNotification(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                    />
                    추가 시 교수님께 Google Drive 알림 메일 보내기
                  </label>
                </div>
              )}

              {loadingPermissions ? (
                <div className="space-y-2">
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {permissions.map((perm) => {
                    const isOwner = perm.role === 'owner';
                    const isNonSchool =
                      perm.type === 'anyone' ||
                      (perm.emailAddress &&
                        !perm.emailAddress.toLowerCase().endsWith('@bscu.ac.kr'));
                    return (
                      <div
                        key={perm.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {perm.displayName || perm.emailAddress || perm.type}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {perm.emailAddress || '링크/도메인 권한'}
                            {isNonSchool ? ' · 교외 계정 주의' : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isOwner ? (
                            <span className="text-[11px] font-semibold text-slate-500 px-1.5">
                              소유자
                            </span>
                          ) : canShare && (perm.role === 'writer' || perm.role === 'reader') ? (
                            <>
                              <select
                                value={perm.role}
                                onChange={(e) =>
                                  handleChangePermissionRole(
                                    perm,
                                    e.target.value as ShareRole
                                  )
                                }
                                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                              >
                                <option value="writer">공동 수정</option>
                                <option value="reader">열람 전용</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => handleRemovePermission(perm)}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                aria-label="권한 제거"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-500">{perm.role}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {file.capabilities?.canTrash !== false && file.ownedByMe && (
              <section className="border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleTrashFile}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  자료 삭제 (Google Drive 휴지통 이동)
                </button>
              </section>
            )}
          </>
        )}

        {activeTab === 'revisions' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700">
                Google Drive 저장 버전 이력
              </h3>
              <button
                type="button"
                onClick={loadRevisionsData}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                새로고침
              </button>
            </div>

            {isNativeCollab && (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                Google Sheets / Slides 문서의 상세 셀·슬라이드별 복원은 Google 편집기 상단
                [파일 → 버전 기록]에서 바로 확인할 수 있습니다.
              </p>
            )}

            {loadingRevisions ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : revisions.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                표시할 버전 이력이 없거나 열람 권한이 제한되어 있습니다.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {revisions.map((rev, index) => (
                  <div
                    key={rev.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {index === 0 ? '최신 버전' : `이전 버전`} ·{' '}
                        <span className="font-mono text-slate-500">#{rev.id}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {rev.lastModifyingUser?.displayName ||
                          rev.lastModifyingUser?.emailAddress ||
                          '수정자 정보 없음'}{' '}
                        ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatDateTime(rev.modifiedTime)}
                        </span>
                        {rev.size ? ` · ${formatBytes(rev.size)}` : ''}
                      </p>
                    </div>
                    {!isNativeCollab && (
                      <button
                        type="button"
                        onClick={() => downloadRevision(token, file.id, rev.id, file.name)}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3 w-3" />
                        받기
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'comments' && (
          <div className="flex flex-col space-y-4">
            <form onSubmit={handlePostComment} className="space-y-2">
              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="동료 교수님께 수정 요청이나 변경 사항 메모를 남겨보세요..."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {postingComment ? '등록 중...' : '메모 남기기'}
                </button>
              </div>
            </form>

            {loadingComments ? (
              <div className="space-y-2">
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : comments.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                등록된 수정 메모가 아직 없습니다.
              </p>
            ) : (
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">
                        {c.author?.displayName || c.author?.emailAddress || '교수'}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatDateTime(c.createdTime)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-700">
                      {c.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
