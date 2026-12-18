import { useState } from 'react';
import { Upload, X, Plus, Trash2, Check } from 'lucide-react';
import type { FacultyMember, ShareRole } from '../types/drive';
import {
  SUPPORTED_EXTENSIONS,
  isSupportedUploadFile,
  uploadFacultyFile,
  validateBscuEmail,
} from '../services/driveApi';

interface UploadModalProps {
  isOpen: boolean;
  token: string;
  currentFolderId: string;
  currentFolderName: string;
  facultyRoster: FacultyMember[];
  onClose: () => void;
  onUploaded: (fileId: string) => Promise<void>;
  onAuthExpired: () => void;
}

export function UploadModal({
  isOpen,
  token,
  currentFolderId,
  currentFolderName,
  facultyRoster,
  onClose,
  onUploaded,
  onAuthExpired,
}: UploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [convertForLiveCoEdit, setConvertForLiveCoEdit] = useState(true);
  const [courseName, setCourseName] = useState('');
  const [description, setDescription] = useState('');
  const [sendNotification, setSendNotification] = useState(true);
  const [designatedProfessors, setDesignatedProfessors] = useState<
    Array<{ email: string; role: ShareRole }>
  >([]);
  const [manualEmail, setManualEmail] = useState('');
  const [manualRole, setManualRole] = useState<ShareRole>('writer');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const isOfficeConvertible = (() => {
    if (!selectedFile) return false;
    const lower = selectedFile.name.toLowerCase();
    return (
      lower.endsWith('.xlsx') ||
      lower.endsWith('.xls') ||
      lower.endsWith('.pptx') ||
      lower.endsWith('.ppt')
    );
  })();

  const handleFileChange = (file: File | null) => {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!isSupportedUploadFile(file.name)) {
      setError('HWP, HWPX, PDF, Excel(XLS/XLSX), PowerPoint(PPT/PPTX) 파일만 업로드할 수 있습니다.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleAddManualProfessor = () => {
    setError(null);
    try {
      const valid = validateBscuEmail(manualEmail);
      if (designatedProfessors.some((p) => p.email === valid)) {
        setError('이미 지정 교수 목록에 추가된 이메일입니다.');
        return;
      }
      setDesignatedProfessors((prev) => [...prev, { email: valid, role: manualRole }]);
      setManualEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '이메일 형식을 확인해 주세요.');
    }
  };

  const toggleRosterProfessor = (member: FacultyMember) => {
    const exists = designatedProfessors.some(
      (p) => p.email.toLowerCase() === member.email.toLowerCase()
    );
    if (exists) {
      setDesignatedProfessors((prev) =>
        prev.filter((p) => p.email.toLowerCase() !== member.email.toLowerCase())
      );
    } else {
      setDesignatedProfessors((prev) => [
        ...prev,
        { email: member.email, role: member.defaultRole },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('업로드할 파일을 선택해 주세요.');
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const { uploaded, permissionErrors } = await uploadFacultyFile(token, selectedFile, {
        parentId: currentFolderId,
        convertForLiveCoEdit: isOfficeConvertible && convertForLiveCoEdit,
        courseName,
        description,
        designatedProfessors,
        sendNotification,
      });

      if (permissionErrors.length > 0) {
        setError(`파일은 업로드되었으나 일부 권한 부여에 실패했습니다: ${permissionErrors.join(', ')}`);
      }
      await onUploaded(uploaded.id);
      setSelectedFile(null);
      setCourseName('');
      setDescription('');
      setDesignatedProfessors([]);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : '파일 업로드 중 오류가 발생했습니다.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="upload-modal-title" className="font-display text-lg font-bold text-slate-900">
              교수 자료 업로드
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              대상 폴더: {currentFolderName} · 지원 형식: HWP, HWPX, PDF, Excel, PowerPoint
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-800">
              파일 선택
            </label>
            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-6 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/30">
              <Upload className="h-6 w-6 text-slate-400" />
              <span className="mt-2 text-sm font-medium text-slate-800">
                {selectedFile ? selectedFile.name : '클릭하여 업로드할 파일을 선택하세요'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                  : '.hwp, .hwpx, .pdf, .xls, .xlsx, .ppt, .pptx'}
              </span>
              <input
                type="file"
                accept={SUPPORTED_EXTENSIONS.join(',')}
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>

          {selectedFile && isOfficeConvertible && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertForLiveCoEdit}
                  onChange={(e) => setConvertForLiveCoEdit(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Google Sheets / Slides로 변환해 실시간 동시 수정 허용
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">
                    체크 시 여러 교수님이 브라우저에서 동시에 셀·슬라이드를 편집하고 댓글을 달 수
                    있습니다. 해제하면 원본 Excel/PPT 파일 형태로 저장됩니다.
                  </span>
                </div>
              </label>
            </div>
          )}

          {selectedFile && !isOfficeConvertible && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
              HWP 및 PDF 문서는 원본 그대로 Google Drive에 저장되며, 이후{' '}
              <strong className="font-semibold text-slate-800">수정 중 잠금(Check-out)</strong>과{' '}
              <strong className="font-semibold text-slate-800">새 수정본(버전) 업로드</strong>로
              지정 교수님 간 공동 수정을 진행할 수 있습니다.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                과목명 / 프로젝트명 (선택)
              </label>
              <input
                type="text"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="예: 2026-1 캡스톤디자인"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                자료 메모 (선택)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="예: 중간고사 공동 출제 초안 v1"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900">
                지정 교수 접근 권한 (@bscu.ac.kr 전용)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendNotification}
                  onChange={(e) => setSendNotification(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                />
                공유 안내 메일 발송
              </label>
            </div>

            {facultyRoster.length > 0 && (
              <div className="mt-2.5">
                <p className="text-xs text-slate-500">등록된 지정 교수 명단에서 빠른 선택</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {facultyRoster.map((member) => {
                    const selected = designatedProfessors.some(
                      (p) => p.email.toLowerCase() === member.email.toLowerCase()
                    );
                    return (
                      <button
                        key={member.email}
                        type="button"
                        onClick={() => toggleRosterProfessor(member)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'border-blue-700 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        <span>{member.name}</span>
                        <span className="text-slate-400">· {member.email}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                placeholder="동료 교수 이메일 (예: kim@bscu.ac.kr)"
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <select
                value={manualRole}
                onChange={(e) => setManualRole(e.target.value as ShareRole)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="writer">공동 수정 가능</option>
                <option value="reader">열람 전용</option>
              </select>
              <button
                type="button"
                onClick={handleAddManualProfessor}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                추가
              </button>
            </div>

            {designatedProfessors.length > 0 && (
              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {designatedProfessors.map((prof) => (
                  <div
                    key={prof.email}
                    className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-800">{prof.email}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={prof.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as ShareRole;
                          setDesignatedProfessors((prev) =>
                            prev.map((p) =>
                              p.email === prof.email ? { ...p, role: nextRole } : p
                            )
                          );
                        }}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                      >
                        <option value="writer">공동 수정</option>
                        <option value="reader">열람 전용</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setDesignatedProfessors((prev) =>
                            prev.filter((p) => p.email !== prof.email)
                          )
                        }
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                        aria-label={`${prof.email} 제외`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {uploading ? 'Drive에 업로드 중...' : '업로드 및 공유 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
