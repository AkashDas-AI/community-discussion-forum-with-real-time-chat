import { cn } from '../../utils/cn.js';

const TONE_CLASSES = {
  neutral: 'bg-slate-100 text-[#0F172A] border-[#E2E8F0]',
  primary: 'bg-[#4F46E5]/10 text-[#4F46E5] border-[#4F46E5]/20',
  accent: 'bg-[#6366F1]/10 text-[#4F46E5] border-[#6366F1]/25',
  success: 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/20',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function Badge({
  children,
  tone = 'neutral',
  className = '',
  ...props
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border',
        TONE_CLASSES[tone] || TONE_CLASSES.neutral,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
