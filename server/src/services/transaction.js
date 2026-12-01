import mongoose from 'mongoose';
import { publishNotification } from './notifications.js';

export async function transaction(operation) {
  let notificationIds = new Set();
  const result = await mongoose.connection.transaction(async (session) => {
    // Reset on transaction retry; only records committed by the final attempt are emitted.
    notificationIds = new Set(); session.notificationIds = notificationIds;
    return operation(session);
  });
  for (const id of notificationIds) await publishNotification(id).catch(() => console.warn('[realtime] Notification delivery deferred to the next refresh.'));
  return result;
}
