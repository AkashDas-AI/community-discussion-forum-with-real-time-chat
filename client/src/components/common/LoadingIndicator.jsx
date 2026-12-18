import { cn } from '../../utils/cn.js';

const SIZE_CLASSES = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-8 w-8 border-[3px]',
};

export default function LoadingIndicator({
  label = 'Loading...',
  size = 'md',
  className = '',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2.5 text-sm text-[#64748B]', className)}
    >
      <span
        className={cn(
          'animate-spin rounded-full border-[#4F46E5] border-t-transparent',
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        )}
        aria-hidden="true"
      />
      {label && <span>{label}</span>}
    </div>
  );
}
