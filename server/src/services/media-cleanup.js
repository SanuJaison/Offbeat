import { MediaCleanup } from '../models/MediaCleanup.js';
import { cloudinary } from './media.js';
import { mediaConfigured } from '../config/env.js';

export const managedAsset = (id) => typeof id === 'string' && /^offbeat\/fresh\/(?:photos|avatars)\/[a-f0-9]{24}-[a-f0-9-]+$/i.test(id);
export async function queueMediaCleanup(publicIds, session) {
  for (const publicId of [...new Set(publicIds.filter(Boolean))]) {
    if (!managedAsset(publicId)) throw new Error('Refusing unmanaged media cleanup.');
    await MediaCleanup.updateOne({ publicId }, { $setOnInsert: { publicId } }, { upsert: true, session });
  }
}
export async function runMediaCleanup({ limit = 5, destroy = (publicId) => cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true, timeout: 15000 }), onlyIds } = {}) {
  if (!mediaConfigured) return { removed: 0, failed: 0 };
  let removed = 0; let failed = 0;
  for (let index = 0; index < limit; index++) {
    const job = await MediaCleanup.findOneAndUpdate({ state: 'pending', nextAttemptAt: { $lte: new Date() }, lockedUntil: { $lte: new Date() }, ...(onlyIds ? { _id: { $in: onlyIds } } : {}) },
      { $set: { lockedUntil: new Date(Date.now() + 60000) }, $inc: { attempts: 1 } }, { returnDocument: 'after', sort: { nextAttemptAt: 1 } });
    if (!job) break;
    try {
      if (!managedAsset(job.publicId)) throw new Error('Unmanaged media');
      const result = await destroy(job.publicId);
      if (!['ok', 'not found'].includes(result?.result)) throw new Error('Media removal not confirmed');
      await MediaCleanup.deleteOne({ _id: job._id }); removed++;
    } catch {
      const exhausted = job.attempts >= 5;
      await MediaCleanup.updateOne({ _id: job._id }, { $set: { state: exhausted ? 'failed' : 'pending', lockedUntil: new Date(0), nextAttemptAt: new Date(Date.now() + Math.min(3600000, 60000 * 2 ** job.attempts)) } });
      console.warn(`[media-cleanup] Job ${job.id} ${exhausted ? 'needs operator retry after five attempts' : 'will retry'}.`); failed++;
    }
  }
  return { removed, failed };
}
export function startMediaCleanup() {
  let running = false;
  const tick = async () => { if (running) return; running = true; try { await runMediaCleanup(); } catch { console.warn('[media-cleanup] The queue is retained for a later attempt.'); } finally { running = false; } };
  const timer = setInterval(tick, 30000); timer.unref(); void tick();
  return () => clearInterval(timer);
}
