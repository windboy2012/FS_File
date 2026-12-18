import { useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import {
  getSavedPublicAppUrl,
  isPrivateDevOrigin,
  savePublicAppUrl,
} from '../services/driveApi';

interface PublicUrlNoticeProps {
  onUrlUpdated?: () => void;
}

export function PublicUrlNotice({ onUrlUpdated }: PublicUrlNoticeProps) {
  const [savedUrl, setSavedUrl] = useState(() => getSavedPublicAppUrl());
  const [draftUrl, setDraftUrl] = useState(() => getSavedPublicAppUrl());
  const [justSaved, setJustSaved] = useState(false);

  if (!isPrivateDevOrigin()) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = savePublicAppUrl(draftUrl);
    setSavedUrl(cleaned);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
    if (onUrlUpdated) onUrlUpdated();
  };

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-semibold">
            {savedUrl
              ? '공유 링크 기준 주소가 설정되어 있습니다'
              : '현재 개발자 전용 미리보기(ais-dev) 화면입니다'}
          </p>
          <p className="leading-relaxed text-amber-800">
            {savedUrl
              ? `메일/링크 복사 시 아래 배포 주소(${savedUrl})로 연결됩니다.`
              : '이 미리보기 주소는 작성자 본인만 열 수 있어 다른 교수님이 클릭하면 오류가 발생합니다. GitHub Pages 주소(예: https://아이디.github.io/저장소/)를 입력해 두시면 동료 교수님께 바로 접속 가능한 링크가 생성됩니다.'}
          </p>
          <form onSubmit={handleSave} className="flex gap-1.5">
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://아이디.github.io/저장소이름/"
              className="h-8 flex-1 rounded border border-amber-300 bg-white px-2.5 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded bg-amber-700 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
            >
              {justSaved ? (
                <>
                  <Check className="h-3 w-3" />
                  저장됨
                </>
              ) : (
                '주소 저장'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
