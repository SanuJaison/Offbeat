import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { PushDevice, PushDelivery } from '../src/models/Push.js';
import { pushAvailable } from '../src/services/push-devices.js';
try {
  await connectDatabase();
  const states = await PushDelivery.aggregate([{ $group: { _id: { state: '$state', error: '$lastError' }, count: { $sum: 1 } } }]);
  console.log(JSON.stringify({ configured: pushAvailable(), devices: await PushDevice.countDocuments(), queue: states.map((item) => ({ state: item._id.state, error: item._id.error, count: item.count })) }, null, 2));
} finally { await disconnectDatabase(); }
