import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { deleteAvatar } from '../src/services/storage.service.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run the smoke test against a production environment.');
  process.exit(1);
}

await connectDatabase();

const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = {};
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, text };
}

// A real 1x1 PNG. The API validates magic bytes, so a fake file must be rejected.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function avatarForm(bytes, { type = 'image/png', name = 'avatar.png' } = {}) {
  const form = new FormData();
  form.append('avatar', new Blob([bytes], { type }), name);
  return form;
}

const suffix = Date.now().toString(36).slice(-6);
const account = {
  username: `prof_${suffix}`,
  email: `prof_${suffix}@example.com`,
  password: 'Offbeat123!',
  displayName: 'Profile Tester',
};

let userId = null;
const storedAvatars = [];

try {
  const interests = await api('/users/interests');
  check(
    'interest catalog is public',
    interests.status === 200 &&
      Array.isArray(interests.body?.data?.interests) &&
      interests.body.data.interests.length > 0,
    interests.text,
  );

  const register = await api('/auth/register', { method: 'POST', body: account });
  check('register for profile test returns 201', register.status === 201, register.text);
  const user = register.body?.data?.user;
  const token = register.body?.data?.tokens?.accessToken;
  userId = user?.id ?? null;

  const update = await api('/users/me', {
    method: 'PATCH',
    token,
    body: {
      displayName: '  Calicut Explorer  ',
      bio: 'Chasing filter coffee and quiet courtyards.',
      interests: ['coffee', 'heritage', 'coffee'],
    },
  });
  check('profile update returns 200', update.status === 200, update.text);
  const updated = update.body?.data?.user;
  check('display name is trimmed', updated?.displayName === 'Calicut Explorer');
  check('interests are deduplicated', updated?.interests?.length === 2, update.text);
  check('owner update may include email', updated?.email === account.email);

  const publicProfile = await api(`/users/${account.username.toUpperCase()}`);
  check(
    'public profile is readable by username, case-insensitively',
    publicProfile.status === 200 &&
      publicProfile.body?.data?.user?.username === account.username,
    publicProfile.text,
  );
  check(
    'public profile never exposes email or hash',
    publicProfile.status === 200 &&
      !('email' in publicProfile.body.data.user) &&
      !('passwordHash' in publicProfile.body.data.user),
    publicProfile.text,
  );

  const missing = await api(`/users/nobody_${suffix}`);
  check('unknown public profile returns 404', missing.status === 404);

  const badInterest = await api('/users/me', {
    method: 'PATCH',
    token,
    body: { interests: ['not_a_real_interest'] },
  });
  check(
    'unknown interests are rejected',
    badInterest.status === 400 &&
      Object.keys(badInterest.body?.fields ?? {}).some((key) => key.startsWith('interests')),
    badInterest.text,
  );

  const longBio = await api('/users/me', {
    method: 'PATCH',
    token,
    body: { bio: 'x'.repeat(161) },
  });
  check('overlong bio is rejected', longBio.status === 400 && Boolean(longBio.body.fields.bio));

  const emptyPatch = await api('/users/me', { method: 'PATCH', token, body: {} });
  check('empty profile update is rejected', emptyPatch.status === 400);

  const anonymousPatch = await api('/users/me', { method: 'PATCH', body: { bio: 'nope' } });
  check('profile update requires a session', anonymousPatch.status === 401);

  const upload = await api('/users/me/avatar', {
    method: 'POST',
    token,
    form: avatarForm(PNG),
  });
  check('avatar upload returns 201', upload.status === 201, upload.text);
  const uploadedUser = upload.body?.data?.user;
  const firstAvatar = uploadedUser?.avatar;
  if (firstAvatar?.url) storedAvatars.push(firstAvatar);
  check(
    `avatar is stored with a URL (${
      firstAvatar?.url?.startsWith('/uploads/') ? 'local disk fallback' : 'cloudinary'
    })`,
    Boolean(firstAvatar?.url && firstAvatar?.publicId),
    upload.text,
  );
  check(
    'avatar URL is relative or secure',
    typeof firstAvatar?.url === 'string' &&
      (firstAvatar.url.startsWith('/uploads/') || firstAvatar.url.startsWith('https://')),
    firstAvatar?.url,
  );

  const replace = await api('/users/me/avatar', {
    method: 'POST',
    token,
    form: avatarForm(PNG),
  });
  const secondAvatar = replace.body?.data?.user?.avatar;
  if (secondAvatar?.url) storedAvatars.push(secondAvatar);
  check(
    'replacing an avatar stores a different asset',
    replace.status === 201 && secondAvatar?.publicId !== firstAvatar?.publicId,
    replace.text,
  );

  const notAnImage = await api('/users/me/avatar', {
    method: 'POST',
    token,
    form: avatarForm(Buffer.from('this is definitely not an image'), {
      type: 'image/png',
      name: 'fake.png',
    }),
  });
  check(
    'files that only claim to be images are rejected',
    notAnImage.status === 400 && Boolean(notAnImage.body.fields?.avatar),
    notAnImage.text,
  );

  const tooLarge = await api('/users/me/avatar', {
    method: 'POST',
    token,
    form: avatarForm(Buffer.alloc(6 * 1024 * 1024, 1), { name: 'huge.png' }),
  });
  check('uploads over 5 MB are rejected', tooLarge.status === 413, tooLarge.text);

  const profileAfterUpload = await api(`/users/${account.username}`);
  check(
    'public profile shows the uploaded avatar',
    profileAfterUpload.body?.data?.user?.avatar?.publicId === secondAvatar?.publicId,
  );
} finally {
  if (userId) {
    await RefreshToken.deleteMany({ user: userId });
    await User.deleteOne({ _id: userId });
    console.log('cleanup: removed test account');
  }
  for (const avatar of storedAvatars) {
    await deleteAvatar(avatar);
  }
  if (storedAvatars.length > 0) console.log('cleanup: removed uploaded media');
  server.close();
  await disconnectDatabase();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
