import { Button } from './button';

export interface ErrorStateProps {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, description, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 px-4 py-8 text-center sm:px-6"
    >
      <h3 className="text-base font-semibold text-red-900">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm text-red-800">{description}</p> : null}
      {onRetry && retryLabel ? (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
