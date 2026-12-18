import { Card, PageHeader } from '../../components/common/index.js';

export default function CommunitiesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Spaces"
        title="Communities"
        description="Explore topic-based communities."
      />
      <Card>
        <p className="text-sm text-[#64748B]">Communities directory UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
