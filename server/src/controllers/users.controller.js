import { INTERESTS } from '../config/interests.js';
import { User } from '../models/User.js';
import { deleteAvatar, storeAvatar } from '../services/storage.service.js';
import { ApiError } from '../utils/ApiError.js';

// Everything a stranger is allowed to see. `email` is select:false in the schema,
// and this list makes that guarantee explicit at the query.
const PUBLIC_FIELDS =
  'username displayName bio avatar interests followerCount followingCount reputationScore rank badges createdAt';

export function listInterests(req, res) {
  res.json({ success: true, data: { interests: INTERESTS } });
}

export async function getByUsername(req, res) {
  const username = String(req.params.username ?? '').trim().toLowerCase();

  if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
    throw ApiError.notFound('That profile does not exist');
  }

  const user = await User.findOne({ username }).select(PUBLIC_FIELDS);
  if (!user) throw ApiError.notFound('That profile does not exist');

  res.json({ success: true, data: { user } });
}

export async function updateMe(req, res) {
  // The owner may see their own email, which is why this one selects it.
  const user = await User.findById(req.user.id).select('+email');
  if (!user) throw ApiError.unauthorized('This account no longer exists');

  const { displayName, bio, interests } = req.body;

  if (displayName !== undefined) user.displayName = displayName;
  if (bio !== undefined) user.bio = bio;
  if (interests !== undefined) user.interests = [...new Set(interests)];

  await user.save();
  res.json({ success: true, data: { user } });
}

export async function uploadMyAvatar(req, res) {
  if (!req.file) {
    throw ApiError.validation({ avatar: 'Choose an image to upload' });
  }

  const user = await User.findById(req.user.id).select('+email');
  if (!user) throw ApiError.unauthorized('This account no longer exists');

  const previous = user.avatar;
  const stored = await storeAvatar(req.file.buffer, user.id);

  try {
    user.avatar = stored;
    await user.save();
  } catch (error) {
    // The save failed, so the new asset would otherwise be orphaned.
    await deleteAvatar(stored);
    throw error;
  }

  await deleteAvatar(previous);

  res.status(201).json({ success: true, data: { user } });
}
