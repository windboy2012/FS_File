import { useEffect, useState } from 'react';
import { Check, Copy, Mail, Plus, Shield, Trash2, X } from 'lucide-react';
import type {
  ConfirmDialogConfig,
  DrivePermission,
  FacultyMember,
  ShareRole,
} from '../types/drive';
import {
  addPermission,
  buildAppDeepLink,
  buildGmailComposeUrl,
  listPermissions,
  removePermission,
  updatePermissionRole,
  validateBscuEmail,
} from '../services/driveApi';
import { PublicUrlNotice } from './PublicUrlNotice';

interface FolderShareModalProps {
  isOpen: boolean;
  folderId: string;
  folderName: string;
  token: string;
  facultyRoster: FacultyMember[];
  onClose: () => void;
  onRequestConfirm: (config: ConfirmDialogConfig) => void;
  onAuthExpired: () => void;
}

export function FolderShareModal({
  isOpen,
  folderId,
  folderName,
  token,
  facultyRoster,
  onClose,
  onRequestConfirm,
  onAuthExpired,
}: FolderShareModalProps) {
  const [permissions, setPermissions] = useState<DrivePermission[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ShareRole>('writer');
  const [sendNotification, setSendNotification] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, setUrlRevision] = useState(0);

  const deepLink = buildAppDeepLink('folder', folderId);

  const loadPerms = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listPermissions(token, folderId);
      setPermissions(list);
    } catch (err) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : '폴더 권한을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && folderId) {
      loadPerms();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, folderId]);

  if (!isOpen) return null;

  const handleAdd = async (emailInput: string, roleInput: ShareRole) => {
    setAdding(true);
    setError(null);
    try {
      const valid = validateBscuEmail(emailInput);
      const roleLabel = roleInput === 'writer' ? '공동 수정 가능' : '열람 전용';
      await addPermission(
        token,
        folderId,
        valid,
        roleInput,
        sendNotification,
        `[BSCU 교수 자료 허브] '${folderName}' 공유 폴더에 ${roleLabel} 권한이 부여되었습니다.\n\n▶ 자료 허브에서 바로 열기: ${deepLink}`
      );
      setInviteEmail('');
      await loadPerms();
    } catch (err) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : '폴더 권한 추가에 실패했습니다.');
    } finally {
      setAdding(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('클립보드 복사를 지원하지 않는 환경입니다.');
    }
  };

  const bscuEmails = permissions
    .filter(
      (p) =>
        p.role !== 'owner' &&
        p.emailAddress &&
        p.emailAddress.toLowerCase().endsWith('@bscu.ac.kr')
    )
    .map((p) => p.emailAddress as string);

  const gmailUrl = buildGmailComposeUrl(
    bscuEmails,
    `[BSCU 교수 자료 허브] '${folderName}' 폴더 공유 안내`,
    `교수님, '${folderName}' 자료 폴더를 공유해 드립니다.\n\n아래 링크를 클릭해 @bscu.ac.kr 학교 계정으로 로그인하시면 바로 폴더와 자료에 접근하실 수 있습니다.\n\n▶ 자료 허브 바로가기: ${deepLink}`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-share-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <h2
              id="folder-share-title"
              className="flex items-center gap-2 font-display text-lg font-bold text-slate-900"
            >
              <Shield className="h-5 w-5 text-blue-700" />
              폴더 지정 교수 권한 공유
            </h2>
            <p className="mt-1 truncate text-xs text-slate-500">
              대상 폴더: {folderName} · 폴더에 추가된 모든 자료가 지정 교수님께 함께 공유됩니다
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <PublicUrlNotice onUrlUpdated={() => setUrlRevision((n) => n + 1)} />

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  바로가기 링크 복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  폴더 바로가기 링크 복사
                </>
              )}
            </button>
            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              학교 메일(Gmail)로 접속 링크 보내기
            </a>
          </div>

          <div className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="동료 교수 메일 (@bscu.ac.kr)"
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as ShareRole)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="writer">공동 수정</option>
                <option value="reader">열람 전용</option>
              </select>
              <button
                type="button"
                disabled={adding || !inviteEmail.trim()}
                onClick={() => handleAdd(inviteEmail, inviteRole)}
                className="inline-flex h-10 items-center gap-1 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                초대
              </button>
            </div>

            {facultyRoster.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">빠른 지정:</span>
                {facultyRoster
                  .filter(
                    (m) =>
                      !permissions.some(
                        (p) => p.emailAddress?.toLowerCase() === m.email.toLowerCase()
                      )
                  )
                  .map((m) => (
                    <button
                      key={m.email}
                      type="button"
                      disabled={adding}
                      onClick={() => handleAdd(m.email, m.defaultRole)}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700"
                    >
                      + {m.name}
                    </button>
                  ))}
              </div>
            )}

            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={sendNotification}
                onChange={(e) => setSendNotification(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
              />
              권한 추가 시 바로가기 링크가 포함된 학교 메일 알림 자동 발송
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <div className="space-y-2">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {permissions.map((perm) => {
                const isOwner = perm.role === 'owner';
                return (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {perm.displayName || perm.emailAddress || perm.type}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {perm.emailAddress || '링크 권한'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isOwner ? (
                        <span className="px-1.5 text-[11px] font-semibold text-slate-500">
                          소유자
                        </span>
                      ) : perm.role === 'writer' || perm.role === 'reader' ? (
                        <>
                          <select
                            value={perm.role}
                            onChange={(e) => {
                              const nextRole = e.target.value as ShareRole;
                              onRequestConfirm({
                                title: '폴더 권한을 변경할까요?',
                                description: `${perm.displayName || perm.emailAddress} 교수님의 '${folderName}' 폴더 권한을 변경합니다.`,
                                confirmLabel: '권한 변경',
                                tone: 'primary',
                                onConfirm: async () => {
                                  await updatePermissionRole(token, folderId, perm.id, nextRole);
                                  await loadPerms();
                                },
                              });
                            }}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                          >
                            <option value="writer">공동 수정</option>
                            <option value="reader">열람 전용</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              onRequestConfirm({
                                title: '폴더 접근 권한을 회수할까요?',
                                description: `${perm.displayName || perm.emailAddress} 교수님은 '${folderName}' 폴더의 자료에 접근할 수 없게 됩니다.`,
                                confirmLabel: '권한 회수',
                                tone: 'danger',
                                onConfirm: async () => {
                                  await removePermission(token, folderId, perm.id);
                                  await loadPerms();
                                },
                              })
                            }
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="권한 회수"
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
        </div>
      </div>
    </div>
  );
}
