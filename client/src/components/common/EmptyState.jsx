import Card from './Card.jsx';

export default function EmptyState({
  icon,
  title = 'Nothing here yet',
  description = 'Items will appear here once available.',
  action,
  className = '',
}) {
  return (
    <Card className={`text-center py-10 px-6 ${className}`}>
      <div className="mx-auto max-w-sm space-y-3">
        {icon && (
          <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 text-[#64748B] flex items-center justify-center">
            {icon}
          </div>
        )}
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
          <p className="text-sm text-[#64748B]">{description}</p>
        </div>
        {action && <div className="pt-2">{action}</div>}
      </div>
    </Card>
  );
}
