import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  SectionHeader,
  Textarea,
} from '../../components/common/index.js';
import AccountSecuritySection from '../../components/profile/AccountSecuritySection.jsx';
import {
  MOCK_COMMENTS,
  MOCK_CURRENT_USER,
  formatRelativeDate,
  getDiscussionById,
  getDiscussionsByAuthorId,
} from '../../data/mockData.js';

export default function ProfilePage() {
  const [profile, setProfile] = useState({
    name: MOCK_CURRENT_USER.name,
    role: MOCK_CURRENT_USER.role,
    bio: MOCK_CURRENT_USER.bio,
  });
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [nameError, setNameError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const userDiscussions = getDiscussionsByAuthorId(MOCK_CURRENT_USER.id);
  const userComments = MOCK_COMMENTS.filter((c) => c.authorId === MOCK_CURRENT_USER.id);

  const handleSave = (event) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setNameError('Display name is required.');
      return;
    }
    setNameError('');
    setProfile({
      name: draft.name.trim(),
      role: draft.role.trim() || MOCK_CURRENT_USER.role,
      bio: draft.bio.trim(),
    });
    setEditOpen(false);
    setSavedNotice('Profile updated locally (UI preview only — not persisted to server).');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Member Profile"
        title={profile.name}
        description={`@${MOCK_CURRENT_USER.handle} · Joined ${formatRelativeDate(MOCK_CURRENT_USER.joinedAt)}`}
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setDraft(profile);
              setEditOpen(true);
            }}
          >
            Edit Profile
          </Button>
        }
      />

      {savedNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} size="lg" online={MOCK_CURRENT_USER.online} />
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{profile.name}</h2>
              <p className="text-xs text-[#64748B]">{profile.role}</p>
              <div className="mt-1.5">
                <Badge tone="success">Online (Mock)</Badge>
              </div>
            </div>
          </div>

          <p className="text-sm text-[#64748B] leading-relaxed">{profile.bio}</p>

          <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
              <p className="text-lg font-bold text-[#0F172A]">{userDiscussions.length}</p>
              <p className="text-xs text-[#64748B]">Discussions</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
              <p className="text-lg font-bold text-[#0F172A]">{userComments.length}</p>
              <p className="text-xs text-[#64748B]">Comments</p>
            </div>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <section className="space-y-3">
            <SectionHeader title="Authored Discussions" count={userDiscussions.length} />
            <div className="space-y-3">
              {userDiscussions.map((discussion) => (
                <Card key={discussion.id} hoverable className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="primary">{discussion.category}</Badge>
                    <span className="text-xs text-[#64748B]">
                      {formatRelativeDate(discussion.createdAt)}
                    </span>
                  </div>
                  <Link
                    to={`/discussions/${discussion.id}`}
                    className="block text-sm font-semibold text-[#0F172A] hover:text-[#4F46E5] no-underline"
                  >
                    {discussion.title}
                  </Link>
                  <p className="text-xs text-[#64748B]">
                    {discussion.likes} likes · {discussion.commentCount} comments
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <SectionHeader title="Recent Comments" count={userComments.length} />
            <div className="space-y-3">
              {userComments.map((comment) => {
                const parentDiscussion = getDiscussionById(comment.discussionId);
                return (
                  <Card key={comment.id} className="space-y-1.5">
                    <p className="text-xs text-[#64748B]">
                      Commented on{' '}
                      <Link
                        to={`/discussions/${comment.discussionId}`}
                        className="font-medium text-[#4F46E5] hover:underline no-underline"
                      >
                        {parentDiscussion?.title || 'Discussion'}
                      </Link>
                    </p>
                    <p className="text-sm text-[#0F172A]">{comment.content}</p>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <AccountSecuritySection />

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile (Local Preview)"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="edit-profile-form">
              Save Changes
            </Button>
          </>
        }
      >
        <form id="edit-profile-form" onSubmit={handleSave} noValidate className="space-y-4">
          <Input
            label="Display Name"
            value={draft.name}
            onChange={(e) => {
              setDraft((prev) => ({ ...prev, name: e.target.value }));
              if (nameError) setNameError('');
            }}
            error={nameError}
          />
          <Input
            label="Role / Headline"
            value={draft.role}
            onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
          />
          <Textarea
            label="Biography"
            rows={3}
            value={draft.bio}
            onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
