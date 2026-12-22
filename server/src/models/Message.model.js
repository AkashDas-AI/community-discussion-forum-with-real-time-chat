import mongoose from 'mongoose';

export const MESSAGE_STATUSES = ['sent', 'delivered', 'read'];

const messageSchema = new mongoose.Schema(
  {
    conversationKey: {
      type: String,
      required: [true, 'Conversation key is required'],
      trim: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Message sender is required'],
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Message recipient is required'],
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [4000, 'Message cannot exceed 4000 characters'],
    },
    clientMessageId: {
      type: String,
      trim: true,
      maxlength: [100, 'Client message ID cannot exceed 100 characters'],
      default: undefined,
    },
    status: {
      type: String,
      enum: MESSAGE_STATUSES,
      default: 'sent',
    },
    editedAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ conversationKey: 1, createdAt: 1 });
messageSchema.index({ recipient: 1, readAt: 1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ recipient: 1, createdAt: -1 });
messageSchema.index(
  { conversationKey: 1, sender: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } },
  }
);

export const Message =
  mongoose.models.Message || mongoose.model('Message', messageSchema);
export default Message;
