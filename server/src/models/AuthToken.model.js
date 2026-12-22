import mongoose from 'mongoose';

const authTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Token user is required'],
    },
    type: {
      type: String,
      required: true,
      enum: ['email_verification', 'password_reset', 'email_change'],
    },
    metadata: {
      newEmail: {
        type: String,
        lowercase: true,
        trim: true,
        default: null,
      },
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Token expiration is required'],
    },
    consumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

authTokenSchema.index({ user: 1, type: 1, consumedAt: 1 });
authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthToken =
  mongoose.models.AuthToken || mongoose.model('AuthToken', authTokenSchema);
export default AuthToken;
