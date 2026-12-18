export default function SectionHeader({
  title,
  description,
  count,
  action,
  className = '',
}) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[#0F172A]">
            {title}
          </h2>
          {typeof count === 'number' && (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-[#64748B]">
              {count}
            </span>
          )}
        </div>
        {description && (
          <p className="text-xs text-[#64748B]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
