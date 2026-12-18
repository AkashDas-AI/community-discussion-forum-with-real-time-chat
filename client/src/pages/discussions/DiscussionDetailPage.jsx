import { useParams } from 'react-router-dom';
import { Card, PageHeader } from '../../components/common/index.js';

export default function DiscussionDetailPage() {
  const { id } = useParams();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Discussion Thread"
        title={`Discussion #${id}`}
        description="Thread details and nested comments shell."
      />
      <Card>
        <p className="text-sm text-[#64748B]">Discussion details UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
