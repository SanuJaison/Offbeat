import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true, unique: true },
  tokenHash: { type: String, required: true, unique: true, select: false }, token: { type: String, required: true, select: false },
  registrationId: { type: String, default: null, select: false },
  dispatchRevision: { type: Number, default: 0 },
  platform: { type: String, enum: ['android', 'ios'], required: true }, projectId: { type: String, required: true },
  revision: { type: Number, default: 1 }, expiresAt: { type: Date, required: true, expires: 0 },
  lastCheckedAt: { type: Date, default: () => new Date(0), index: true },
}, { timestamps: true });
export const PushDevice = mongoose.model('PushDevice', deviceSchema);

const deliverySchema = new mongoose.Schema({
  notification: { type: mongoose.Schema.Types.ObjectId, ref: 'Notification', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  device: { type: mongoose.Schema.Types.ObjectId, ref: 'PushDevice', required: true }, deviceRevision: { type: Number, required: true },
  state: { type: String, enum: ['pending', 'receipt', 'complete', 'cancelled', 'failed'], default: 'pending' },
  attempts: { type: Number, default: 0 }, receiptAttempts: { type: Number, default: 0 }, ticketId: { type: String, default: null },
  lastError: { type: String, default: null }, nextAttemptAt: { type: Date, default: Date.now }, lockedUntil: { type: Date, default: () => new Date(0) },
  handoffAuthorizedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true }, purgeAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });
deliverySchema.index({ notification: 1, device: 1, deviceRevision: 1 }, { unique: true });
deliverySchema.index({ state: 1, nextAttemptAt: 1, lockedUntil: 1 });
export const PushDelivery = mongoose.model('PushDelivery', deliverySchema);
