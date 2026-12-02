import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../services/auth.js';
import { ApiError, validate } from '../middleware/errors.js';
import { objectId } from '../validators/spots.js';
import { createPostSchema, updatePostSchema, commentSchema, pageSchema, feedSchema, searchUsersSchema, reportSchema } from '../validators/posts.js';
import { createPost, getPost, updatePost, deletePost, setReaction, feed } from '../services/posts.js';
import { createComment, listComments, deleteComment, setCommentLike } from '../services/comments.js';
import { getSocial, setFollow, setBlock, userList, blockedList, submitReport } from '../services/social.js';

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });
const mutationLimit = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, code: 'rate_limited', message: 'Please slow down and try again shortly.' },
});
const optionalAuth = (req, res, next) => req.get('authorization') ? requireAuth(req, res, next) : next();
function id(value) { const result = objectId.safeParse(value); if (!result.success) throw new ApiError(400, 'Invalid reference.', 'invalid_id'); return result.data; }
function query(schema, input) { const result = schema.safeParse(input); if (!result.success) throw new ApiError(400, result.error.issues[0].message, 'invalid_query'); return result.data; }

router.get('/posts/feed', optionalAuth, async (req, res) => send(res, await feed(query(feedSchema, req.query), req.user)));
router.get('/spots/:id/posts', optionalAuth, async (req, res) => send(res, await feed(query(feedSchema, { ...req.query, spotId: id(req.params.id) }), req.user)));
router.post('/posts', requireAuth, mutationLimit, validate(createPostSchema), async (req, res) => send(res, { post: await createPost(req.body, req.user._id) }, 201));
router.get('/posts/:id', optionalAuth, async (req, res) => send(res, { post: await getPost(id(req.params.id), req.user?._id) }));
router.patch('/posts/:id', requireAuth, mutationLimit, validate(updatePostSchema), async (req, res) => send(res, { post: await updatePost(id(req.params.id), req.body, req.user._id) }));
router.delete('/posts/:id', requireAuth, mutationLimit, async (req, res) => { await deletePost(id(req.params.id), req.user._id); res.status(204).end(); });
for (const type of ['like', 'helpful', 'save', 'hide', 'repost']) {
  for (const [method, enabled] of [['post', true], ['delete', false]]) {
    router[method](`/posts/:id/${type}`, requireAuth, mutationLimit, async (req, res) => {
      const post = await setReaction(id(req.params.id), req.user._id, type, enabled);
      if (type === 'hide') res.status(204).end(); else send(res, { post });
    });
  }
}
router.get('/posts/:id/comments', optionalAuth, async (req, res) => send(res, await listComments(id(req.params.id), query(pageSchema, req.query), req.user?._id)));
router.post('/posts/:id/comments', requireAuth, mutationLimit, validate(commentSchema), async (req, res) => send(res, { comment: await createComment(id(req.params.id), req.body, req.user._id) }, 201));
router.delete('/comments/:id', requireAuth, mutationLimit, async (req, res) => { await deleteComment(id(req.params.id), req.user._id); res.status(204).end(); });
router.post('/comments/:id/like', requireAuth, mutationLimit, async (req, res) => send(res, { comment: await setCommentLike(id(req.params.id), req.user._id, true) }));
router.delete('/comments/:id/like', requireAuth, mutationLimit, async (req, res) => send(res, { comment: await setCommentLike(id(req.params.id), req.user._id, false) }));

router.get('/users/search', optionalAuth, async (req, res) => send(res, await userList(query(searchUsersSchema, req.query), req.user?._id)));
router.get('/users/me/blocked', requireAuth, async (req, res) => send(res, await blockedList(query(pageSchema, req.query), req.user._id)));
router.get('/users/:id/social', optionalAuth, async (req, res) => send(res, await getSocial(id(req.params.id), req.user?._id)));
for (const direction of ['followers', 'following']) router.get(`/users/:id/${direction}`, optionalAuth, async (req, res) => send(res, await userList(query(pageSchema, req.query), req.user?._id, id(req.params.id), direction)));
for (const [method, enabled] of [['post', true], ['delete', false]]) {
  router[method]('/users/:id/follow', requireAuth, mutationLimit, async (req, res) => send(res, await setFollow(req.user._id, id(req.params.id), enabled)));
  router[method]('/users/:id/block', requireAuth, mutationLimit, async (req, res) => send(res, await setBlock(req.user._id, id(req.params.id), enabled)));
}
router.post('/reports', requireAuth, mutationLimit, validate(reportSchema), async (req, res) => send(res, await submitReport(req.body, req.user._id), 201));

export default router;
