import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../services/auth.js';
import { ApiError, validate } from '../middleware/errors.js';
import { objectId } from '../validators/spots.js';
import { pageSchema } from '../validators/posts.js';
import { createCollectionSchema, updateCollectionSchema, collectionListSchema, collectionPostSchema, collectionSpotSchema, conversationSchema, messageSchema, readConversationSchema, preferencesSchema } from '../validators/community.js';
import { getCollection, listCollections, createCollection, updateCollection, deleteCollection, setCollectionItem, collectionItems } from '../services/collections.js';
import { createConversation, listConversations, listMessages, sendMessage, readConversation } from '../services/messages.js';
import { listNotifications, readNotification, readAllNotifications, notificationPreferences } from '../services/notifications.js';
import { pushDeviceStatus, registerPushDevice, revokePushDevice } from '../services/push-devices.js';
import { registerPushSchema, revokePushSchema } from '../validators/push.js';

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });
const optionalAuth = (req, res, next) => req.get('authorization') ? requireAuth(req, res, next) : next();
const mutationLimit = rateLimit({ windowMs: 60000, limit: 90, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, code: 'rate_limited', message: 'Please slow down and try again shortly.' } });
function id(value) { const result = objectId.safeParse(value); if (!result.success) throw new ApiError(400, 'Invalid reference.', 'invalid_id'); return result.data; }
function query(schema, input) { const result = schema.safeParse(input); if (!result.success) throw new ApiError(400, result.error.issues[0].message, 'invalid_query'); return result.data; }

router.get('/collections', optionalAuth, async (req, res) => send(res, await listCollections(query(collectionListSchema, req.query), req.user?._id)));
router.get('/users/me/collections', requireAuth, async (req, res) => send(res, await listCollections(query(collectionListSchema, req.query), req.user._id, req.user._id)));
router.get('/users/:id/collections', optionalAuth, async (req, res) => send(res, await listCollections(query(collectionListSchema, req.query), req.user?._id, id(req.params.id))));
router.post('/collections', requireAuth, mutationLimit, validate(createCollectionSchema), async (req, res) => send(res, { collection: await createCollection(req.body, req.user._id) }, 201));
router.get('/collections/:id', optionalAuth, async (req, res) => send(res, { collection: await getCollection(id(req.params.id), req.user?._id) }));
router.patch('/collections/:id', requireAuth, mutationLimit, validate(updateCollectionSchema), async (req, res) => send(res, { collection: await updateCollection(id(req.params.id), req.body, req.user._id) }));
router.delete('/collections/:id', requireAuth, mutationLimit, async (req, res) => { await deleteCollection(id(req.params.id), req.user._id); res.status(204).end(); });
for (const [type, schema] of [['post', collectionPostSchema], ['spot', collectionSpotSchema]]) {
  router.get(`/collections/:id/${type}s`, optionalAuth, async (req, res) => send(res, await collectionItems(id(req.params.id), req.user?._id, query(pageSchema, req.query), type)));
  router.post(`/collections/:id/${type}s`, requireAuth, mutationLimit, validate(schema), async (req, res) => send(res, { collection: await setCollectionItem(id(req.params.id), req.body[`${type}Id`], type, true, req.user._id) }));
  router.delete(`/collections/:id/${type}s/:itemId`, requireAuth, mutationLimit, async (req, res) => send(res, { collection: await setCollectionItem(id(req.params.id), id(req.params.itemId), type, false, req.user._id) }));
}
router.get('/conversations', requireAuth, async (req, res) => send(res, await listConversations(req.user._id, query(pageSchema, req.query))));
router.post('/conversations', requireAuth, mutationLimit, validate(conversationSchema), async (req, res) => send(res, await createConversation(req.user._id, req.body.participantId), 201));
router.get('/conversations/:id/messages', requireAuth, async (req, res) => send(res, await listMessages(id(req.params.id), req.user._id, query(pageSchema, req.query))));
router.post('/conversations/:id/messages', requireAuth, mutationLimit, validate(messageSchema), async (req, res) => send(res, await sendMessage(id(req.params.id), req.body, req.user._id), 201));
router.patch('/conversations/:id/read', requireAuth, mutationLimit, validate(readConversationSchema), async (req, res) => send(res, await readConversation(id(req.params.id), req.user._id, req.body.lastReadMessageId)));
router.get('/notifications', requireAuth, async (req, res) => send(res, await listNotifications(req.user._id, query(pageSchema, req.query))));
router.patch('/notifications/read-all', requireAuth, mutationLimit, async (req, res) => send(res, await readAllNotifications(req.user._id)));
router.patch('/notifications/:id/read', requireAuth, mutationLimit, async (req, res) => send(res, await readNotification(id(req.params.id), req.user._id)));
router.get('/users/me/notification-preferences', requireAuth, async (req, res) => send(res, await notificationPreferences(req.user._id)));
router.patch('/users/me/notification-preferences', requireAuth, mutationLimit, validate(preferencesSchema), async (req, res) => send(res, await notificationPreferences(req.user._id, req.body)));
router.get('/users/me/push-devices', requireAuth, async (req, res) => send(res, await pushDeviceStatus(req.user._id, req.auth.sid)));
router.post('/users/me/push-devices', requireAuth, mutationLimit, validate(registerPushSchema), async (req, res) => send(res, await registerPushDevice(req.body, req.user._id, req.auth.sid)));
router.delete('/users/me/push-devices', requireAuth, mutationLimit, validate(revokePushSchema), async (req, res) => send(res, await revokePushDevice(req.body, req.user._id, req.auth.sid)));

export default router;
