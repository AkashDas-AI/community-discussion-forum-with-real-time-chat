import mongoose from 'mongoose';

export const COMMUNITY_CATEGORIES = [
  'Architecture',
  'Frontend',
  'Backend',
  'Real-Time',
  'Database',
  'Security',
  'General',
];

const communitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Community name is required'],
      trim: true,
      minlength: [3, 'Community name must be at least 3 characters'],
      maxlength: [80, 'Community name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Community slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'],
    },
    category: {
      type: String,
      required: true,
      enum: COMMUNITY_CATEGORIES,
      default: 'General',
    },
    description: {
      type: String,
      required: [true, 'Community description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    accentColor: {
      type: String,
      trim: true,
      default: 'from-indigo-600 to-indigo-500',
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Community creator is required'],
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    memberCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

communitySchema.index({ category: 1, memberCount: -1 });

export const Community =
  mongoose.models.Community || mongoose.model('Community', communitySchema);
export default Community;
