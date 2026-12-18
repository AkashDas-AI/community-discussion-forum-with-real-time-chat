import { cn } from '../../utils/cn.js';

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Avatar({
  src,
  name = 'User',
  size = 'md',
  online,
  className = '',
}) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={cn(
            'rounded-full object-cover border border-[#E2E8F0]',
            SIZE_CLASSES[size] || SIZE_CLASSES.md
          )}
        />
      ) : (
        <span
          aria-label={name}
          className={cn(
            'inline-flex items-center justify-center rounded-full bg-[#4F46E5]/10 text-[#4F46E5] font-semibold border border-[#4F46E5]/20 select-none',
            SIZE_CLASSES[size] || SIZE_CLASSES.md
          )}
        >
          {getInitials(name)}
        </span>
      )}
      {typeof online === 'boolean' && (
        <span
          aria-label={online ? 'Online' : 'Offline'}
          className={cn(
            'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white',
            online ? 'bg-[#16A34A]' : 'bg-slate-300'
          )}
        />
      )}
    </span>
  );
}
