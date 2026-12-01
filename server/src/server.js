import os from 'node:os';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { User } from './models/User.js';
import { Session } from './models/Session.js';
import { Spot, SpotNameLock } from './models/Spot.js';
import { MediaAsset } from './models/MediaAsset.js';
import { Post, FeedSnapshot } from './models/Post.js';
import { Comment } from './models/Comment.js';
import { Interaction, Follow, UserBlock, Report } from './models/Social.js';
import { Visit } from './models/Visit.js';
import { ReputationEvent } from './models/ReputationEvent.js';
import { Collection, CollectionItem } from './models/Collection.js';
import { Notification } from './models/Notification.js';
import { Conversation, Message } from './models/Conversation.js';
import { startRealtime } from './realtime.js';
import { MediaCleanup } from './models/MediaCleanup.js';
import { startMediaCleanup } from './services/media-cleanup.js';
import { PushDevice, PushDelivery } from './models/Push.js';
import { startPushDelivery } from './services/push-delivery.js';

try {
  await connectDatabase();
  await Promise.all([User.init(), Session.init(), Spot.init(), SpotNameLock.init(), MediaAsset.init(), Post.init(), FeedSnapshot.init(), Comment.init(), Interaction.init(), Follow.init(), UserBlock.init(), Report.init(), Visit.init(), ReputationEvent.init(), Collection.init(), CollectionItem.init(), Notification.init(), Conversation.init(), Message.init(), MediaCleanup.init(), PushDevice.init(), PushDelivery.init()]);
  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`Offbeat API ready at http://localhost:${env.port}/api`);
    if (!env.production) {
      const addresses = Object.values(os.networkInterfaces()).flat().filter((entry) => entry?.family === 'IPv4' && !entry.internal);
      for (const entry of addresses) console.log(`On your phone: http://${entry.address}:${env.port}/api`);
    }
  });
  const stopRealtime = startRealtime(server);
  const stopMediaCleanup = startMediaCleanup();
  const stopPushDelivery = startPushDelivery();
  server.on('error', async (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${env.port} is already in use.` : 'The API could not start.');
    await disconnectDatabase();
    process.exitCode = 1;
  });
  let closing = false;
  async function shutdown() {
    if (closing) return;
    closing = true;
    setTimeout(() => process.exit(1), 10000).unref();
    stopMediaCleanup(); stopPushDelivery(); await stopRealtime(); await disconnectDatabase(); process.exit(0);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  console.error(error.message.startsWith('MongoDB connection failed.') ? error.message : 'API startup failed. Check server configuration and database permissions.');
  await disconnectDatabase();
  process.exitCode = 1;
}
