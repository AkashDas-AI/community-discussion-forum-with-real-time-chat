import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  primary:
    'bg-[#4F46E5] text-white hover:bg-[#4338CA] border border-transparent shadow-xs',
  secondary:
    'bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-50',
  ghost:
    'bg-transparent text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 border border-transparent',
  danger:
    'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-xs',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-sm rounded-lg',
};

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
