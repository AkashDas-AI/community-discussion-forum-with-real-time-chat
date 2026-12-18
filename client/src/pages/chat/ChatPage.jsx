import { Card, PageHeader } from '../../components/common/index.js';

export default function ChatPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Messaging"
        title="Real-Time Chat"
        description="Private conversations and live messaging shell."
      />
      <Card>
        <p className="text-sm text-[#64748B]">Chat interface will be implemented in Task 2.</p>
      </Card>
    </div>
  );
}
