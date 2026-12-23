import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export type Feedback = {
  text: string;
  variant: 'success' | 'error';
};

type FeedbackBannerProps = {
  feedback: Feedback;
  onClose: () => void;
};

export function FeedbackBanner({ feedback, onClose }: FeedbackBannerProps) {
  return (
    <div
      role={feedback.variant === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`flex items-center justify-between gap-gutter-md p-gutter-md rounded-lg border ${
        feedback.variant === 'error'
          ? 'border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
          : 'border-light-success dark:border-dark-success bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
      }`}
    >
      <div className="flex items-center gap-gutter-sm min-w-0">
        {feedback.variant === 'error' ? (
          <AlertTriangle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
        )}
        <span className="font-body text-body-md">{feedback.text}</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar aviso"
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 transition-colors"
      >
        <X className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}
