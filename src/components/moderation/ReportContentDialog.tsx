import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Flag, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useFirebase } from '../../app/FirebaseProvider';
import { ROUTES } from '../../config/navigation';
import {
  REPORT_REASON_MAX_LENGTH,
  REPORT_REASON_MIN_LENGTH,
  validateReportInput,
} from '../../services/firebase/notificationAndReportValidation';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import { submitContentReport } from '../../services/firebase/reports';
import { ReportTargetType } from '../../types/notification';

interface ReportContentDialogProps {
  targetType: ReportTargetType;
  targetId: string;
  targetTitle: string;
  buttonLabel?: string;
}

export function ReportContentDialog({
  targetType,
  targetId,
  targetTitle,
  buttonLabel = 'Report listing',
}: ReportContentDialogProps) {
  const { currentUser } = useFirebase();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const reasonId = useId();

  useEffect(() => {
    if (!isOpen) return;

    textareaRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const closeDialog = () => {
    setIsOpen(false);
    setErrorMessage(null);
    triggerRef.current?.focus();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!currentUser) return;

    const errors = validateReportInput({
      targetType,
      targetId,
      reason,
    });
    if (errors.reason || errors.targetId || errors.targetType) {
      setErrorMessage(
        errors.reason ||
          errors.targetId ||
          errors.targetType ||
          'Check your report details.'
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await submitContentReport(currentUser.uid, {
        targetType,
        targetId,
        reason,
      });
      setReason('');
      setIsOpen(false);
      setSubmittedMessage(
        'Report submitted for Campus Signal administrator review.'
      );
      triggerRef.current?.focus();
    } catch (error) {
      setErrorMessage(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not submit your report right now.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#545A68]">
        <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Notice misleading details or a broken link?{' '}
          <Link
            to={ROUTES.AUTH}
            state={{ from: `${location.pathname}${location.search}` }}
            className="font-semibold text-[#162A4C] underline"
          >
            Sign in
          </Link>{' '}
          to report this item.
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setIsOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#545A68] hover:border-[#B45309]/50 hover:text-[#B45309] transition-colors duration-150"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </button>

        {submittedMessage && (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162A4C]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{submittedMessage}</span>
          </p>
        )}
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div
            className="fixed inset-0 bg-[#181B22]/45"
            onClick={closeDialog}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-lg rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
                  Content Moderation Report
                </p>
                <h2
                  id={titleId}
                  className="mt-1 font-serif text-xl font-semibold text-[#181B22]"
                >
                  Report {targetType}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeDialog}
                aria-label="Close report dialog"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#545A68]">
              Reporting <strong className="text-[#181B22]">{targetTitle}</strong>.
              Reports are visible only to Campus Signal administrators.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor={reasonId}
                  className="block text-sm font-semibold text-[#181B22]"
                >
                  Reason for report
                </label>
                <textarea
                  ref={textareaRef}
                  id={reasonId}
                  rows={4}
                  required
                  maxLength={REPORT_REASON_MAX_LENGTH}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain what appears inaccurate, unsafe, expired, or misleading (minimum 5 characters)..."
                  className="mt-2 w-full rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
                />
                <p className="mt-1 text-xs text-[#545A68]">
                  {reason.trim().length}/{REPORT_REASON_MAX_LENGTH} characters
                  (minimum {REPORT_REASON_MIN_LENGTH}).
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-3 text-xs text-[#181B22]"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <p>{errorMessage}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5DFD3] pt-4">
                <button
                  type="button"
                  onClick={closeDialog}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
