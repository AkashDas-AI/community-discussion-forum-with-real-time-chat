import { Link } from 'react-router-dom';
import { Button, Card, PageHeader } from '../../components/common/index.js';

export default function DiscussionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Forum"
        title="Discussions"
        description="Topic-based discussions feed shell."
        actions={
          <Link to="/discussions/create">
            <Button size="sm">New Discussion</Button>
          </Link>
        }
      />
      <Card>
        <p className="text-sm text-[#64748B]">Discussion feed UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
