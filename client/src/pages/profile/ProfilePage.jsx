import { Card, PageHeader } from '../../components/common/index.js';

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="User Profile"
        description="Member profile and activity overview shell."
      />
      <Card>
        <p className="text-sm text-[#64748B]">User profile UI will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
