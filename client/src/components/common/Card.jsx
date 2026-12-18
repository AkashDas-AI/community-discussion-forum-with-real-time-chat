import { cn } from '../../utils/cn.js';

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export default function Card({
  children,
  padding = 'md',
  hoverable = false,
  glass = false,
  className = '',
  ...props
}) {
  return (
    <div
      className={cn(
        glass ? 'surface-glass border rounded-xl' : 'surface-card',
        PADDING_CLASSES[padding] ?? PADDING_CLASSES.md,
        hoverable && 'transition-colors hover:border-[#6366F1]/50',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
