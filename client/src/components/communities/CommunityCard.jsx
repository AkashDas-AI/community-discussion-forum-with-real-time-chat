import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../common/index.js';

export default function CommunityCard({ community, onToggleJoin }) {
  return (
    <Card padding="none" hoverable className="overflow-hidden flex flex-col">
      <div className={`h-16 bg-gradient-to-r ${community.accentColor} px-5 flex items-center justify-between`}>
        <span className="text-xs font-semibold uppercase tracking-wider text-white/90">
          {community.category}
        </span>
        <span className="text-xs font-medium text-white/90">
          {community.memberCount.toLocaleString()} members
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/communities/${community.id}`}
              className="text-base font-semibold tracking-tight text-[#0F172A] hover:text-[#4F46E5] no-underline"
            >
              {community.name}
            </Link>
            {community.joined && <Badge tone="success">Joined</Badge>}
          </div>
          <p className="text-sm text-[#64748B] line-clamp-3">
            {community.description}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
          <Link
            to={`/communities/${community.id}`}
            className="text-xs font-medium text-[#4F46E5] hover:underline no-underline"
          >
            View space →
          </Link>
          <Button
            size="sm"
            variant={community.joined ? 'secondary' : 'primary'}
            onClick={() => onToggleJoin?.(community.id)}
          >
            {community.joined ? 'Leave' : 'Join'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
