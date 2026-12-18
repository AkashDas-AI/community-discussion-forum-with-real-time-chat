import { useParams } from 'react-router-dom';
import { Card, PageHeader } from '../../components/common/index.js';

export default function CommunityDetailPage() {
  const { id } = useParams();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title={`Community #${id}`}
        description="Community space details shell."
      />
      <Card>
        <p className="text-sm text-[#64748B]">Community detail UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
