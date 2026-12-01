import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { MediaCleanup } from '../src/models/MediaCleanup.js';
import { runMediaCleanup } from '../src/services/media-cleanup.js';
try {
  await connectDatabase(); await MediaCleanup.init();
  if (process.argv.includes('--retry-failed')) await MediaCleanup.updateMany({ state: 'failed' }, { $set: { state: 'pending', attempts: 0, nextAttemptAt: new Date(), lockedUntil: new Date(0) } });
  const result = await runMediaCleanup({ limit: 20 }); console.log(JSON.stringify({ ...result, remaining: await MediaCleanup.countDocuments(), failedJobs: await MediaCleanup.countDocuments({ state: 'failed' }) }));
} finally { await disconnectDatabase(); }
