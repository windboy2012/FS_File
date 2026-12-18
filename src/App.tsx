import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  Lock,
  LogOut,
  Presentation,
  RefreshCw,
  Search,
  Share2,
  Upload,
} from 'lucide-react';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  isBscuFacultyEmail,
  logout,
} from './services/auth';
import {
  createSubFolder,
  ensureRootFolder,
  getFileById,
  getFileFormatCategory,
  getFormatLabel,
  isGoogleNativeCollaborativeFile,
  listFolderContents,
  listRecentFacultyFiles,
  listSharedFacultyItems,
} from './services/driveApi';
import type {
  ConfirmDialogConfig,
  DriveFileItem,
  FacultyMember,
  FileFormatCategory,
  WorkspaceView,
} from './types/drive';
import {
  addFacultyMemberToRoster,
  formatBytes,
  formatDateTime,
  loadFacultyRoster,
  removeFacultyMemberFromRoster,
} from './utils/facultyRoster';
import { SignedOutLanding } from './components/SignedOutLanding';
import { UploadModal } from './components/UploadModal';
import { FileDetailPanel } from './components/FileDetailPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { FacultyRosterView } from './components/FacultyRosterView';
import { FolderShareModal } from './components/FolderShareModal';

interface BreadcrumbNode {
  id: string;
  name: string;
}

function FileTypeIcon({ file }: { file: DriveFileItem }) {
  const cat = getFileFormatCategory(file);
  if (cat === 'folder') return <Folder className="h-4 w-4 shrink-0 text-amber-600" />;
  if (cat === 'excel') return <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" />;
  if (cat === 'ppt') return <Presentation className="h-4 w-4 shrink-0 text-orange-600" />;
  if (cat === 'pdf') return <FileText className="h-4 w-4 shrink-0 text-red-600" />;
  return <FileText className="h-4 w-4 shrink-0 text-blue-700" />;
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [rejectedEmail, setRejectedEmail] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<WorkspaceView>('workspace');
  const [rootFolder, setRootFolder] = useState<DriveFileItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbNode[]>([]);
  const [folders, setFolders] = useState<DriveFileItem[]>([]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [formatFilter, setFormatFilter] = useState<FileFormatCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showFolderShareModal, setShowFolderShareModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(null);

  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const [facultyRoster, setFacultyRoster] = useState<FacultyMember[]>([]);
  const [pendingDeepLink, setPendingDeepLink] = useState<{
    type: 'file' | 'folder';
    id: string;
  } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const fileId = params.get('fileId');
    if (fileId) return { type: 'file', id: fileId };
    const folderId = params.get('folderId');
    if (folderId) return { type: 'folder', id: folderId };
    return null;
  });

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Google Drive 인증이 만료되었습니다. 다시 로그인해 주세요.');
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        if (!isBscuFacultyEmail(signedInUser.email)) {
          setRejectedEmail(signedInUser.email || '알 수 없는 계정');
          setUser(null);
          setToken(null);
          setNeedsAuth(true);
          setIsCheckingAuth(false);
          return;
        }
        setRejectedEmail(null);
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (user?.email && isBscuFacultyEmail(user.email)) {
      setFacultyRoster(loadFacultyRoster(user.email));
    }
  }, [user?.email]);

  const loadWorkspaceData = useCallback(
    async (view: WorkspaceView, folderId?: string): Promise<DriveFileItem[]> => {
      if (!token) return [];
      setLoadingList(true);
      setListError(null);
      try {
        if (view === 'workspace') {
          let targetId = folderId;
          if (!targetId) {
            const root = rootFolder || (await ensureRootFolder(token));
            setRootFolder(root);
            targetId = root.id;
            setBreadcrumbs([{ id: root.id, name: root.name }]);
          }
          const result = await listFolderContents(token, targetId);
          setFolders(result.folders);
          setFiles(result.files);
          return result.files;
        } else if (view === 'shared') {
          const result = await listSharedFacultyItems(token);
          setFolders(result.folders);
          setFiles(result.files);
          return result.files;
        } else if (view === 'recent') {
          const recent = await listRecentFacultyFiles(token);
          setFolders([]);
          setFiles(recent);
          return recent;
        }
        return [];
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return [];
        }
        setListError(
          err instanceof Error
            ? err.message
            : 'Google Drive 자료 목록을 불러오지 못했습니다.'
        );
        return [];
      } finally {
        setLoadingList(false);
      }
    },
    [token, rootFolder, handleAuthExpired]
  );

  useEffect(() => {
    if (!needsAuth && token && pendingDeepLink) {
      let cancelled = false;
      const resolveDeepLink = async () => {
        const target = pendingDeepLink;
        setPendingDeepLink(null);
        setLoadingList(true);
        setListError(null);
        try {
          const item = await getFileById(token, target.id);
          if (cancelled) return;
          if (target.type === 'folder' || item.mimeType === 'application/vnd.google-apps.folder') {
            setActiveView('workspace');
            setBreadcrumbs([{ id: item.id, name: item.name }]);
            await loadWorkspaceData('workspace', item.id);
          } else {
            const viewMode: WorkspaceView = item.ownedByMe ? 'workspace' : 'shared';
            setActiveView(viewMode);
            const loaded = await loadWorkspaceData(viewMode);
            if (cancelled) return;
            if (!loaded.some((f) => f.id === item.id)) {
              setFiles((prev) => [item, ...prev.filter((f) => f.id !== item.id)]);
            }
            setSelectedFile(item);
          }
          window.history.replaceState({}, '', window.location.pathname);
        } catch (err: unknown) {
          if (cancelled) return;
          if (err instanceof Error && err.name === 'DriveAuthError') {
            handleAuthExpired();
            return;
          }
          const detail = err instanceof Error ? err.message : '';
          setListError(
            `링크로 연결된 자료를 열 수 없습니다. 권한을 부여받은 @bscu.ac.kr 계정으로 로그인했는지 확인해 주세요.${detail ? ` (${detail})` : ''}`
          );
        } finally {
          if (!cancelled) setLoadingList(false);
        }
      };
      resolveDeepLink();
      return () => {
        cancelled = true;
      };
    }

    if (!needsAuth && token && activeView !== 'faculty') {
      const currentCrumbId =
        activeView === 'workspace' && breadcrumbs.length > 0
          ? breadcrumbs[breadcrumbs.length - 1].id
          : undefined;
      loadWorkspaceData(activeView, currentCrumbId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, token, activeView]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setRejectedEmail(null);
    try {
      const result = await googleSignIn();
      if (result) {
        if (!isBscuFacultyEmail(result.user.email)) {
          setRejectedEmail(result.user.email || '알 수 없는 계정');
          await logout();
          setNeedsAuth(true);
          return;
        }
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err: unknown) {
      console.error('Sign-in failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          `현재 접속 도메인(${window.location.hostname})이 Firebase 승인된 도메인에 등록되지 않았습니다. Firebase 콘솔 → Authentication → Settings → 승인된 도메인에 '${window.location.hostname}'을 추가해 주세요.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice(
          '브라우저에서 로그인 팝업이 차단되었습니다. 주소창 오른쪽 팝업 차단을 해제한 뒤 다시 시도해 주세요.'
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthNotice('Google 로그인 창이 닫혔습니다. @bscu.ac.kr 계정으로 다시 로그인해 주세요.');
      } else {
        const msg = err instanceof Error ? err.message : '';
        setAuthNotice(
          `로그인 중 오류가 발생했습니다${code ? ` (${code})` : ''}. Google Cloud OAuth 동의 화면의 테스트 사용자 등록 또는 내부(Internal) 설정을 확인해 주세요.${msg ? ` ${msg}` : ''}`
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setRootFolder(null);
    setBreadcrumbs([]);
    setFolders([]);
    setFiles([]);
    setSelectedFile(null);
    setRejectedEmail(null);
    setNeedsAuth(true);
  };

  const handleSelectView = (view: WorkspaceView) => {
    setActiveView(view);
    setSelectedFile(null);
    if (view === 'workspace') {
      if (rootFolder) {
        setBreadcrumbs([{ id: rootFolder.id, name: rootFolder.name }]);
        loadWorkspaceData('workspace', rootFolder.id);
      } else {
        setBreadcrumbs([]);
      }
    }
  };

  const handleEnterFolder = (folder: DriveFileItem) => {
    setSelectedFile(null);
    setActiveView('workspace');
    setBreadcrumbs((prev) => {
      if (activeView !== 'workspace') {
        return [{ id: folder.id, name: folder.name }];
      }
      return [...prev, { id: folder.id, name: folder.name }];
    });
    loadWorkspaceData('workspace', folder.id);
  };

  const handleBreadcrumbClick = (index: number) => {
    const target = breadcrumbs[index];
    if (!target) return;
    setSelectedFile(null);
    setBreadcrumbs(breadcrumbs.slice(0, index + 1));
    loadWorkspaceData('workspace', target.id);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFolderName.trim()) return;
    const parentId =
      breadcrumbs[breadcrumbs.length - 1]?.id || rootFolder?.id;
    if (!parentId) return;

    setCreatingFolder(true);
    try {
      await createSubFolder(token, newFolderName, parentId);
      setNewFolderName('');
      setShowNewFolderInput(false);
      await loadWorkspaceData('workspace', parentId);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        handleAuthExpired();
        return;
      }
      setListError(err instanceof Error ? err.message : '폴더를 만들지 못했습니다.');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleFileMutated = async (updated?: DriveFileItem, deletedId?: string) => {
    if (deletedId) {
      setFiles((prev) => prev.filter((f) => f.id !== deletedId));
      if (selectedFile?.id === deletedId) setSelectedFile(null);
      return;
    }
    if (updated) {
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      if (selectedFile?.id === updated.id) setSelectedFile(updated);
      return;
    }
    const currentId =
      activeView === 'workspace'
        ? breadcrumbs[breadcrumbs.length - 1]?.id
        : undefined;
    await loadWorkspaceData(activeView, currentId);
  };

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      if (formatFilter !== 'all') {
        const cat = getFileFormatCategory(file);
        if (cat !== formatFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [
          file.name,
          file.appProperties?.courseName || '',
          file.description || '',
          file.owners?.[0]?.displayName || '',
          file.owners?.[0]?.emailAddress || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [files, formatFilter, searchQuery]);

  const filteredFolders = useMemo(() => {
    if (!searchQuery.trim()) return folders;
    const q = searchQuery.trim().toLowerCase();
    return folders.filter((f) => f.name.toLowerCase().includes(q));
  }, [folders, searchQuery]);

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700" />
          <p className="text-sm font-medium">학교 Google 계정 연결 상태 확인 중...</p>
        </div>
      </div>
    );
  }

  if (needsAuth || !token || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        onLogoutWrongDomain={handleLogout}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        rejectedEmail={rejectedEmail}
        pendingTargetType={pendingDeepLink?.type ?? null}
      />
    );
  }

  const currentFolderId =
    breadcrumbs[breadcrumbs.length - 1]?.id || rootFolder?.id || 'root';
  const currentFolderName =
    breadcrumbs[breadcrumbs.length - 1]?.name || 'BSCU_교수공유자료실';

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="shrink-0 border-b border-slate-200 bg-white">
        <div className="flex h-16 items-center justify-between gap-8 px-6">
          {/* Zone 1: Brand Wordmark */}
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            BSCU 교수 자료 허브
          </span>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleSelectView('workspace')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'workspace'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              공유 자료실
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('shared')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'shared'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              공유받은 자료
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('recent')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'recent'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              최근 수정
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('faculty')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'faculty'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              지정 교수 관리
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" />
            자료 업로드
          </button>
        </div>

        {/* Mobile Nav Row */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium">
          {(
            [
              ['workspace', '공유 자료실'],
              ['shared', '공유받은 자료'],
              ['recent', '최근 수정'],
              ['faculty', '지정 교수 관리'],
            ] as Array<[WorkspaceView, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectView(id)}
              className={`rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 ${
                activeView === id
                  ? 'bg-blue-50 text-blue-800 font-semibold'
                  : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Workspace Split */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white">
          <div className="p-4 space-y-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between px-2">
                <span className="text-xs font-semibold text-slate-500">
                  자료실 탐색
                </span>
                {activeView === 'workspace' && (
                  <button
                    type="button"
                    onClick={() => setShowNewFolderInput((v) => !v)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    title="새 학과·과목 폴더 만들기"
                    aria-label="새 폴더 만들기"
                  >
                    <FolderPlus className="h-4 w-4" />
                  </button>
                )}
              </div>

              {showNewFolderInput && activeView === 'workspace' && (
                <form onSubmit={handleCreateFolder} className="mt-2 px-1 space-y-1.5">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="과목·학과 폴더명"
                    className="h-9 w-full rounded-md border border-slate-200 px-2.5 text-xs focus:border-blue-600 focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewFolderInput(false);
                        setNewFolderName('');
                      }}
                      className="rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      disabled={creatingFolder || !newFolderName.trim()}
                      className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      생성
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-2 space-y-0.5">
                {rootFolder && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('workspace');
                      setBreadcrumbs([{ id: rootFolder.id, name: rootFolder.name }]);
                      loadWorkspaceData('workspace', rootFolder.id);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      activeView === 'workspace'
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Folder className="h-4 w-4 shrink-0 text-amber-600" />
                    <span className="truncate">{rootFolder.name}</span>
                  </button>
                )}

                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => handleEnterFolder(folder)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 pl-6 text-left text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 px-2 space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-slate-700">협업 방식 안내</p>
              <p className="leading-relaxed text-slate-500">
                Excel·PPT는 Google 편집기에서 실시간 동시 수정하고, HWP·PDF는 편집 잠금과
                새 버전 업로드로 안전하게 공동 작업합니다.
              </p>
            </div>
          </div>

          {/* Account Footer */}
          <div className="border-t border-slate-200 p-4">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.displayName || '교수 계정'}
              </p>
              <p className="truncate font-mono text-[11px] text-slate-500">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              로그아웃
            </button>
          </div>
        </aside>

        {/* Center Content */}
        <main className="min-w-0 flex-1 overflow-y-auto p-6">
          {activeView === 'faculty' ? (
            <FacultyRosterView
              roster={facultyRoster}
              onAddMember={(member) => {
                if (!user.email) return;
                setFacultyRoster(addFacultyMemberToRoster(user.email, member));
              }}
              onRemoveMember={(email) => {
                if (!user.email) return;
                setFacultyRoster(removeFacultyMemberFromRoster(user.email, email));
              }}
            />
          ) : (
            <div className="space-y-5">
              {/* Breadcrumb & Toolbar */}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5 text-sm">
                  {activeView === 'workspace' &&
                    breadcrumbs.map((crumb, idx) => (
                      <div key={crumb.id} className="flex items-center gap-1.5">
                        {idx > 0 && (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                        <button
                          type="button"
                          onClick={() => handleBreadcrumbClick(idx)}
                          className={`rounded px-1.5 py-0.5 transition-colors ${
                            idx === breadcrumbs.length - 1
                              ? 'font-display font-bold text-slate-900'
                              : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </div>
                    ))}
                  {activeView === 'shared' && (
                    <h1 className="font-display text-lg font-bold text-slate-900">
                      동료 교수님께 공유받은 자료
                    </h1>
                  )}
                  {activeView === 'recent' && (
                    <h1 className="font-display text-lg font-bold text-slate-900">
                      최근 수정된 자료
                    </h1>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Search Input */}
                  <div className="relative flex-1 sm:w-64 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="파일명, 과목명, 교수 검색"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  {/* Interactive Format Filter Segmented Control */}
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
                    {(
                      [
                        ['all', '전체'],
                        ['hwp', 'HWP'],
                        ['pdf', 'PDF'],
                        ['excel', 'Excel'],
                        ['ppt', 'PPT'],
                      ] as Array<[FileFormatCategory, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFormatFilter(key)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          formatFilter === key
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeView === 'workspace' && currentFolderId !== 'root' && (
                    <button
                      type="button"
                      onClick={() => setShowFolderShareModal(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Share2 className="h-3.5 w-3.5 text-blue-700" />
                      폴더 공유
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      loadWorkspaceData(
                        activeView,
                        activeView === 'workspace' ? currentFolderId : undefined
                      )
                    }
                    disabled={loadingList}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    title="목록 새로고침"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`}
                    />
                    새로고침
                  </button>
                </div>
              </div>

              {listError && (
                <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  <span>{listError}</span>
                  <button
                    type="button"
                    onClick={() =>
                      loadWorkspaceData(
                        activeView,
                        activeView === 'workspace' ? currentFolderId : undefined
                      )
                    }
                    className="font-semibold underline shrink-0"
                  >
                    다시 시도
                  </button>
                </div>
              )}

              {/* Data Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-5 py-3">자료명</th>
                        <th className="px-4 py-3 whitespace-nowrap">형식</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">크기</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">최종 수정</th>
                        <th className="px-5 py-3 whitespace-nowrap">소유자 · 상태</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingList ? (
                        Array.from({ length: 5 }).map((_, i) => (
                          <tr key={i} className="h-11">
                            <td className="px-5 py-2.5" colSpan={5}>
                              <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                            </td>
                          </tr>
                        ))
                      ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-14 text-center">
                            <p className="text-sm font-semibold text-slate-800">
                              표시할 교수 자료가 없습니다
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {searchQuery || formatFilter !== 'all'
                                ? '검색어나 형식 필터를 조정해 보세요.'
                                : 'HWP, PDF, Excel, PowerPoint 자료를 업로드하고 지정 교수님과 공유해 보세요.'}
                            </p>
                            {!searchQuery && formatFilter === 'all' && (
                              <button
                                type="button"
                                onClick={() => setShowUploadModal(true)}
                                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                              >
                                <Upload className="h-4 w-4" />
                                첫 자료 업로드
                              </button>
                            )}
                          </td>
                        </tr>
                      ) : (
                        <>
                          {filteredFolders.map((folder) => (
                            <tr
                              key={folder.id}
                              onClick={() => handleEnterFolder(folder)}
                              className="h-11 cursor-pointer transition-colors hover:bg-slate-50"
                            >
                              <td className="px-5 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <Folder className="h-4 w-4 shrink-0 text-amber-600" />
                                  <span className="font-medium text-slate-900">
                                    {folder.name}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                                폴더
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-400 tabular-nums">
                                —
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                {formatDateTime(folder.modifiedTime)}
                              </td>
                              <td className="px-5 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                                {folder.owners?.[0]?.displayName || '공유 폴더'}
                              </td>
                            </tr>
                          ))}

                          {filteredFiles.map((file) => {
                            const isSelected = selectedFile?.id === file.id;
                            const isLocked = Boolean(file.appProperties?.lockedByEmail);
                            const isLive = isGoogleNativeCollaborativeFile(file.mimeType);
                            return (
                              <tr
                                key={file.id}
                                onClick={() => setSelectedFile(file)}
                                className={`h-11 cursor-pointer transition-colors ${
                                  isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-5 py-2.5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <FileTypeIcon file={file} />
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-slate-900">
                                        {file.name}
                                      </p>
                                      {file.appProperties?.courseName && (
                                        <p className="truncate text-[11px] text-slate-500">
                                          {file.appProperties.courseName}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                                  {getFormatLabel(file)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                  {formatBytes(file.size)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                  {formatDateTime(file.modifiedTime)}
                                </td>
                                <td className="px-5 py-2.5 text-xs whitespace-nowrap">
                                  {isLocked ? (
                                    <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                                      <Lock className="h-3.5 w-3.5" />
                                      {file.appProperties?.lockedByName ||
                                        file.appProperties?.lockedByEmail}{' '}
                                      수정 중
                                    </span>
                                  ) : (
                                    <span className="text-slate-600">
                                      {file.owners?.[0]?.displayName ||
                                        file.owners?.[0]?.emailAddress ||
                                        '소유자'}
                                      {' · '}
                                      <span
                                        className={
                                          isLive ? 'text-emerald-700 font-medium' : 'text-slate-500'
                                        }
                                      >
                                        {isLive ? '실시간 공동 수정' : '버전 협업'}
                                      </span>
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right File Detail & Collaboration Pane */}
        {selectedFile && activeView !== 'faculty' && (
          <FileDetailPanel
            file={selectedFile}
            token={token}
            currentUserEmail={user.email || ''}
            currentUserName={user.displayName || user.email || '교수'}
            facultyRoster={facultyRoster}
            onClose={() => setSelectedFile(null)}
            onRequestConfirm={(cfg) => setConfirmDialog(cfg)}
            onFileMutated={handleFileMutated}
            onAuthExpired={handleAuthExpired}
          />
        )}
      </div>

      {/* Upload Modal */}
      <UploadModal
        isOpen={showUploadModal}
        token={token}
        currentFolderId={currentFolderId}
        currentFolderName={currentFolderName}
        facultyRoster={facultyRoster}
        onClose={() => setShowUploadModal(false)}
        onUploaded={async (uploadedId) => {
          const targetView = activeView === 'faculty' ? 'workspace' : activeView;
          if (activeView === 'faculty') setActiveView('workspace');
          const loaded = await loadWorkspaceData(
            targetView,
            targetView === 'workspace' ? currentFolderId : undefined
          );
          const match = loaded.find((f) => f.id === uploadedId);
          if (match) setSelectedFile(match);
        }}
        onAuthExpired={handleAuthExpired}
      />

      {/* Folder Share Modal */}
      <FolderShareModal
        isOpen={showFolderShareModal}
        folderId={currentFolderId}
        folderName={currentFolderName}
        token={token}
        facultyRoster={facultyRoster}
        onClose={() => setShowFolderShareModal(false)}
        onRequestConfirm={(cfg) => setConfirmDialog(cfg)}
        onAuthExpired={handleAuthExpired}
      />

      {/* Mandatory Confirmation Dialog */}
      <ConfirmModal
        config={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}
