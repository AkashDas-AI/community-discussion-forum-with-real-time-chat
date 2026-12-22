import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Session user is required'],
    },
    familyId: {
      type: String,
      required: [true, 'Session family ID is required'],
      trim: true,
    },
    refreshTokenHash: {
      type: String,
      required: [true, 'Refresh token hash is required'],
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Session expiration is required'],
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

sessionSchema.index({ user: 1, isRevoked: 1 });
sessionSchema.index({ familyId: 1 });
// Automatic cleanup of expired session documents (explicit expiry checks remain in code)
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session =
  mongoose.models.Session || mongoose.model('Session', sessionSchema);
export default Session;
