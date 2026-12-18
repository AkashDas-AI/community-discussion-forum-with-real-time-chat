import { useId } from 'react';
import { cn } from '../../utils/cn.js';

export default function Textarea({
  label,
  hint,
  error,
  id,
  rows = 4,
  className = '',
  wrapperClassName = '',
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const describedBy = error
    ? `${textareaId}-error`
    : hint
      ? `${textareaId}-hint`
      : undefined;

  return (
    <div className={cn('space-y-1.5', wrapperClassName)}>
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          'w-full p-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B]/70 border rounded-lg transition-colors resize-y',
          error
            ? 'border-red-500 focus-visible:outline-red-500'
            : 'border-[#E2E8F0] hover:border-slate-300',
          className
        )}
        {...props}
      />
      {error ? (
        <p id={`${textareaId}-error`} className="text-xs text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${textareaId}-hint`} className="text-xs text-[#64748B]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
