import { Card, PageHeader } from '../../components/common/index.js';

export default function CreateDiscussionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Compose"
        title="Create Discussion"
        description="New discussion composer shell."
      />
      <Card>
        <p className="text-sm text-[#64748B]">Discussion creation form UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
