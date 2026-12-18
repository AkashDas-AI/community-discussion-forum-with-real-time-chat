import { useId } from 'react';
import { cn } from '../../utils/cn.js';

export default function Input({
  label,
  labelAction,
  hint,
  error,
  id,
  className = '',
  wrapperClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const describedBy = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;

  return (
    <div className={cn('space-y-1.5', wrapperClassName)}>
      {(label || labelAction) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label
              htmlFor={inputId}
              className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
            >
              {label}
            </label>
          )}
          {labelAction}
        </div>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          'w-full h-10 px-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B]/70 border rounded-lg transition-colors',
          error
            ? 'border-red-500 focus-visible:outline-red-500'
            : 'border-[#E2E8F0] hover:border-slate-300',
          className
        )}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-xs text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-[#64748B]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
