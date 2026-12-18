import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { ConfirmDialogConfig } from '../types/drive';

interface ConfirmModalProps {
  config: ConfirmDialogConfig | null;
  onClose: () => void;
}

export function ConfirmModal({ config, onClose }: ConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!config) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await config.onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '요청을 처리하지 못했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmButtonClass =
    config.tone === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : config.tone === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white'
      : 'bg-blue-700 hover:bg-blue-800 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                config.tone === 'danger'
                  ? 'bg-red-50 text-red-600'
                  : config.tone === 'warning'
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {config.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {config.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {config.details && config.details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700">
            {config.details.map((item, idx) => (
              <li key={idx} className="truncate">
                · {item}
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`h-10 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 ${confirmButtonClass}`}
          >
            {submitting ? '처리 중...' : config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
