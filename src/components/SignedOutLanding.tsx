import { FileSpreadsheet, FileText, Lock, Presentation, ShieldCheck } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onLogoutWrongDomain?: () => void;
  isSigningIn: boolean;
  notice: string | null;
  rejectedEmail?: string | null;
  pendingTargetType?: 'file' | 'folder' | null;
}

export function SignedOutLanding({
  onSignIn,
  onLogoutWrongDomain,
  isSigningIn,
  notice,
  rejectedEmail,
  pendingTargetType,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            BSCU 교수 자료 허브
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#formats" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              지원 형식
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              공동 수정 방식
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              권한 정책
            </a>
          </nav>
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isSigningIn ? '연결 중...' : '학교 계정 연결'}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              Google Drive 연동 · @bscu.ac.kr 지정 교수진 전용
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
              학과·교과목 자료를 지정 교수님과 안전하게 공유하고 함께 수정합니다
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              학교 Google 계정(@bscu.ac.kr)으로 Google Drive에 연결하면 HWP, PDF, Excel,
              PowerPoint 자료를 업로드해 지정된 동료 교수님에게만 편집·열람 권한을 부여하고,
              버전 이력 및 실시간 공동 편집을 한곳에서 관리할 수 있습니다.
            </p>

            {pendingTargetType && !rejectedEmail && (
              <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <p className="font-semibold">
                  공유된 {pendingTargetType === 'folder' ? '교수 폴더' : '교수 자료'} 링크로 접속하셨습니다
                </p>
                <p className="mt-0.5 text-xs text-blue-800">
                  권한이 부여된 @bscu.ac.kr 학교 Google 계정으로 로그인하면 해당{' '}
                  {pendingTargetType === 'folder' ? '폴더' : '자료'}로 바로 이동합니다.
                </p>
              </div>
            )}

            {rejectedEmail && (
              <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">
                  접근이 제한된 계정입니다 ({rejectedEmail})
                </p>
                <p className="mt-1 text-sm text-red-700">
                  이 자료 허브는 학교 공식 메일(@bscu.ac.kr) 계정으로만 사용할 수 있습니다.
                  학교 Google 계정으로 다시 로그인해 주세요.
                </p>
                {onLogoutWrongDomain && (
                  <button
                    type="button"
                    onClick={onLogoutWrongDomain}
                    className="mt-3 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    계정 연결 해제 후 다시 선택
                  </button>
                )}
              </div>
            )}

            {notice && !rejectedEmail && (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {notice}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span>{isSigningIn ? 'Google 연결 중...' : 'Sign in with Google'}</span>
                </div>
              </button>
              <span className="text-xs text-slate-500">
                Google Drive 접근 권한 허용 후 @bscu.ac.kr 계정으로 자동 연결됩니다
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">
                연결 시 제공되는 교수 협업 기능
              </h2>
              <div className="mt-5 divide-y divide-slate-100">
                <div id="formats" className="pb-4 flex items-start gap-3.5">
                  <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Excel · PowerPoint 실시간 동시 수정
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      업로드 시 Google Sheets/Slides 변환 옵션을 선택해 지정 교수진과
                      브라우저에서 즉시 동시 편집할 수 있습니다.
                    </p>
                  </div>
                </div>

                <div id="workflow" className="py-4 flex items-start gap-3.5">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      HWP · PDF 버전 누적 및 수정 잠금
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      한글(.hwp/.hwpx)과 PDF 파일은 수정 중 잠금(Check-out)으로 중복 수정을
                      방지하고, 새 수정본을 올릴 때마다 버전 이력을 보존합니다.
                    </p>
                  </div>
                </div>

                <div id="security" className="pt-4 flex items-start gap-3.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      @bscu.ac.kr 지정 교수 권한 제어
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      전체 공개 링크 없이 지정한 @bscu.ac.kr 교수 이메일에만 공동 수정 또는
                      열람 권한을 부여하고 언제든 회수할 수 있습니다.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  학교 계정 전용 접근
                </span>
                <span className="flex items-center gap-1.5">
                  <Presentation className="h-3.5 w-3.5 text-slate-400" />
                  HWP · PDF · XLS · PPT
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
