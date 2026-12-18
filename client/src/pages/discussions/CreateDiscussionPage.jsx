import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Textarea,
} from '../../components/common/index.js';
import { MOCK_CATEGORIES } from '../../data/mockData.js';

const TITLE_MAX = 120;
const CONTENT_MAX = 2000;

export default function CreateDiscussionPage() {
  const navigate = useNavigate();
  const availableCategories = MOCK_CATEGORIES.filter((c) => c !== 'All');

  const [form, setForm] = useState({
    title: '',
    category: availableCategories[0],
    content: '',
    tags: '',
  });
  const [errors, setErrors] = useState({});
  const [previewItem, setPreviewItem] = useState(null);

  const validate = () => {
    const nextErrors = {};
    const title = form.title.trim();
    const content = form.content.trim();

    if (!title) {
      nextErrors.title = 'Discussion title is required.';
    } else if (title.length < 10) {
      nextErrors.title = 'Title should be at least 10 characters.';
    } else if (title.length > TITLE_MAX) {
      nextErrors.title = `Title cannot exceed ${TITLE_MAX} characters.`;
    }

    if (!content) {
      nextErrors.content = 'Discussion content is required.';
    } else if (content.length < 20) {
      nextErrors.content = 'Please provide at least 20 characters of detail.';
    } else if (content.length > CONTENT_MAX) {
      nextErrors.content = `Content cannot exceed ${CONTENT_MAX} characters.`;
    }

    return nextErrors;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const parsedTags = form.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 5);

    setPreviewItem({
      title: form.title.trim(),
      category: form.category,
      content: form.content.trim(),
      tags: parsedTags,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        eyebrow="Compose"
        title="Create Discussion"
        description="Draft a new topic for the community. Submissions here are local UI previews until Phase 6."
      />

      <Card>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Input
            label="Discussion Title"
            placeholder="e.g., Best practices for Socket.IO room authorization"
            value={form.title}
            maxLength={TITLE_MAX}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            error={errors.title}
            hint={`${form.title.length}/${TITLE_MAX} characters`}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="discussion-category"
              className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
            >
              Category
            </label>
            <select
              id="discussion-category"
              value={form.category}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, category: e.target.value }))
              }
              className="w-full h-10 px-3 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
            >
              {availableCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <Textarea
            label="Content"
            rows={7}
            placeholder="Share context, architecture notes, or questions for the community..."
            value={form.content}
            maxLength={CONTENT_MAX}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, content: e.target.value }))
            }
            error={errors.content}
            hint={`${form.content.length}/${CONTENT_MAX} characters`}
          />

          <Input
            label="Tags (Optional)"
            placeholder="e.g., react, express, socketio"
            value={form.tags}
            onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
            hint="Comma-separated, up to 5 tags"
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/discussions')}
            >
              Cancel
            </Button>
            <Button type="submit">Preview Submission</Button>
          </div>
        </form>
      </Card>

      {previewItem && (
        <Card className="border-[#4F46E5]/30 bg-[#4F46E5]/5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="primary">Local UI Preview Only (Not Saved)</Badge>
            <Badge tone="neutral">{previewItem.category}</Badge>
          </div>
          <h2 className="text-lg font-bold text-[#0F172A]">{previewItem.title}</h2>
          <p className="text-sm text-[#0F172A] whitespace-pre-line">
            {previewItem.content}
          </p>
          {previewItem.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {previewItem.tags.map((tag) => (
                <Badge key={tag} tone="neutral">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
