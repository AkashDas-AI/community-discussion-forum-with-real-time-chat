import { Card, PageHeader, SectionHeader } from '../../components/common/index.js';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Bento workspace shell for community activity, discussions, and quick navigation."
      />
      <SectionHeader title="Workspace Modules" description="Task 2 will populate full dashboard widgets." />
      <div className="bento-grid">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Discussions</p>
          <p className="mt-1 text-lg font-bold text-[#0F172A]">Route Ready</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Communities</p>
          <p className="mt-1 text-lg font-bold text-[#0F172A]">Route Ready</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Real-Time Chat</p>
          <p className="mt-1 text-lg font-bold text-[#0F172A]">Route Ready</p>
        </Card>
      </div>
    </div>
  );
}
