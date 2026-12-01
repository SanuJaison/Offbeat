import { randomUUID } from 'node:crypto';
import { User } from '../models/User.js';
import { ApiError } from '../middleware/errors.js';

const leaseDuration = 5 * 60 * 1000;
export const activeAccount = { accountStatus: { $ne: 'deleting' } };

// A short renewable lease covers uploads and non-transactional routes too. Deletion
// can acquire its account lock only after these writes finish. A dead process's
// lease expires; a disconnected HTTP client does not release a still-running write.
export async function protectMutation(req, res) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || (req.method === 'DELETE' && req.path === '/users/me')) return;
  const id = randomUUID(); const userId = req.user._id;
  await User.updateOne({ _id: userId, ...activeAccount }, { $pull: { mutationLeases: { expiresAt: { $lte: new Date() } } } });
  const result = await User.updateOne({ _id: userId, ...activeAccount }, { $push: { mutationLeases: { id, expiresAt: new Date(Date.now() + leaseDuration) } } });
  if (!result.matchedCount) throw new ApiError(401, 'This account is no longer available.', 'session_expired');
  const heartbeat = setInterval(() => {
    User.updateOne({ _id: userId, 'mutationLeases.id': id }, { $set: { 'mutationLeases.$.expiresAt': new Date(Date.now() + leaseDuration) } }).catch(() => console.warn('[account] An active write lease could not be renewed.'));
  }, 30000); heartbeat.unref();
  const end = res.end; let ending = false;
  res.end = function (...args) {
    if (ending) return res;
    ending = true; clearInterval(heartbeat);
    User.updateOne({ _id: userId }, { $pull: { mutationLeases: { id } } })
      .catch(() => console.warn('[account] A finished write lease will expire automatically.'))
      .finally(() => end.apply(res, args));
    return res;
  };
}
