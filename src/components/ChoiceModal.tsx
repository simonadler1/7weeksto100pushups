export interface ChoiceOption {
  key: string;
  label: string;
  description?: string;
  onSelect: () => void;
}

interface ChoiceModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  options: ChoiceOption[];
  // Omit to make the modal non-dismissable (the user must pick an option)
  onCancel?: () => void;
  cancelLabel?: string;
}

// Centered modal offering a short list of described choices
export default function ChoiceModal({
  visible,
  title,
  subtitle,
  options,
  onCancel,
  cancelLabel = 'Cancel',
}: ChoiceModalProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 bg-overlay z-50 flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-card-bg rounded-3xl p-6 flex flex-col gap-4 w-full max-w-[400px] max-h-full overflow-y-auto border border-card-border">
        <div className="flex flex-col gap-2 items-center">
          <span className="text-2xl font-light text-text-primary text-center">{title}</span>
          {subtitle && (
            <span className="text-sm text-text-muted text-center leading-relaxed">
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          {options.map((option) => (
            <button
              key={option.key}
              onClick={option.onSelect}
              className="w-full text-left p-4 rounded-xl border border-card-border bg-background flex flex-col gap-1 active:opacity-70 transition-opacity"
            >
              <span className="text-base font-medium text-accent">{option.label}</span>
              {option.description && (
                <span className="text-sm text-text-muted leading-snug">
                  {option.description}
                </span>
              )}
            </button>
          ))}
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            className="w-full py-3.5 rounded-xl border border-card-border text-text-muted font-medium active:opacity-70 transition-opacity"
          >
            {cancelLabel}
          </button>
        )}
      </div>
    </div>
  );
}
