export interface LoadingStateProps {
  label: string;
  compact?: boolean;
}

export function Spinner({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-2 border-brand-700 border-t-transparent ${className}`}
    />
  );
}

export function LoadingState({ label, compact = false }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-center ${
        compact ? 'py-6' : 'py-12'
      }`}
    >
      <Spinner />
      <p className="text-sm font-medium text-ink-muted">{label}</p>
    </div>
  );
}
