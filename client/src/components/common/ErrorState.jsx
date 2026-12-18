import Button from './Button.jsx';
import Card from './Card.jsx';

export default function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred. Please try again.',
  onRetry,
  className = '',
}) {
  return (
    <Card className={`border-red-200 bg-red-50/40 py-8 px-6 ${className}`} role="alert">
      <div className="mx-auto max-w-md text-center space-y-3">
        <div className="mx-auto h-10 w-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" d="M12 8v5m0 3h.01" />
          </svg>
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
          <p className="text-sm text-[#64748B]">{message}</p>
        </div>
        {onRetry && (
          <div className="pt-1">
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try Again
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
