import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { RefreshToken } from '../src/models/RefreshToken.js';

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

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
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

const suffix = Date.now().toString(36).slice(-6);
const account = {
  username: `smoke_${suffix}`,
  email: `smoke_${suffix}@example.com`,
  password: 'Offbeat123!',
  displayName: 'Smoke Tester',
};

let userId = null;

try {
  const health = await api('/health');
  check('health returns ok', health.status === 200 && health.body.data.status === 'ok');

  const register = await api('/auth/register', { method: 'POST', body: account });
  check('register returns 201', register.status === 201, register.text);
  const user = register.body?.data?.user;
  const tokens = register.body?.data?.tokens;
  userId = user?.id ?? null;
  check('register returns user id', Boolean(userId));
  check('register never returns passwordHash', user && !('passwordHash' in user));
  check('registered username is lowercase', user?.username === account.username);
  check('register returns token pair', Boolean(tokens?.accessToken && tokens?.refreshToken));
  check(
    'access token expiry is in the future',
    new Date(tokens?.accessTokenExpiresAt).getTime() > Date.now(),
  );

  const duplicate = await api('/auth/register', { method: 'POST', body: account });
  check(
    'duplicate register returns field errors',
    duplicate.status === 400 &&
      duplicate.body.code === 'validation_error' &&
      Boolean(duplicate.body.fields.username) &&
      Boolean(duplicate.body.fields.email),
    duplicate.text,
  );

  const me = await api('/auth/me', { token: tokens.accessToken });
  check('me returns the signed-in user', me.status === 200 && me.body.data.user.id === userId);
  check('me includes the owner email', me.body?.data?.user?.email === account.email);

  const anonymous = await api('/auth/me');
  check('me without a token returns 401', anonymous.status === 401);

  const wrongTokenType = await api('/auth/me', { token: tokens.refreshToken });
  check('refresh token cannot be used as an access token', wrongTokenType.status === 401);

  const wrongPassword = await api('/auth/login', {
    method: 'POST',
    body: { email: account.email, password: 'not-the-password' },
  });
  check(
    'wrong password returns invalid_credentials',
    wrongPassword.status === 401 && wrongPassword.body.code === 'invalid_credentials',
  );

  const unknownAccount = await api('/auth/login', {
    method: 'POST',
    body: { email: `nobody_${suffix}@example.com`, password: 'Offbeat123!' },
  });
  check('unknown email returns the same error', unknownAccount.status === 401);

  const login = await api('/auth/login', {
    method: 'POST',
    body: { email: `  ${account.email.toUpperCase()}  `, password: account.password },
  });
  check('login is case-insensitive for email', login.status === 200, login.text);

  const rotated = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: tokens.refreshToken },
  });
  check('refresh returns a new session', rotated.status === 200, rotated.text);
  const rotatedTokens = rotated.body?.data?.tokens;
  check('rotated tokens differ', rotatedTokens?.refreshToken !== tokens.refreshToken);

  const newMe = await api('/auth/me', { token: rotatedTokens?.accessToken });
  check('new access token works', newMe.status === 200);

  const replay = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: tokens.refreshToken },
  });
  check('replayed refresh token is rejected', replay.status === 401, replay.text);

  const afterReplay = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: rotatedTokens?.refreshToken },
  });
  check('replay revokes every session for the user', afterReplay.status === 401);

  const freshLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: account.email, password: account.password },
  });
  const freshTokens = freshLogin.body?.data?.tokens;

  const logout = await api('/auth/logout', {
    method: 'POST',
    body: { refreshToken: freshTokens?.refreshToken },
  });
  check('logout returns 204', logout.status === 204);

  const afterLogout = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: freshTokens?.refreshToken },
  });
  check('refresh after logout is rejected', afterLogout.status === 401);

  const invalidPayload = await api('/auth/register', {
    method: 'POST',
    body: { username: 'A!', email: 'not-an-email', password: '123', displayName: '' },
  });
  check(
    'invalid register payload returns every field error',
    invalidPayload.status === 400 &&
      Boolean(invalidPayload.body.fields.username) &&
      Boolean(invalidPayload.body.fields.email) &&
      Boolean(invalidPayload.body.fields.password) &&
      Boolean(invalidPayload.body.fields.displayName),
    invalidPayload.text,
  );

  const reserved = await api('/auth/register', {
    method: 'POST',
    body: { ...account, username: 'admin' },
  });
  check('reserved usernames are rejected', reserved.status === 400 && Boolean(reserved.body.fields.username));

  const storedHash = await User.findById(userId).select('+passwordHash');
  check('password is stored as a bcrypt hash', /^\$2[aby]\$/.test(storedHash?.passwordHash ?? ''));
  check('plain password is never stored', !JSON.stringify(storedHash?.toObject()).includes(account.password));
} finally {
  if (userId) {
    await RefreshToken.deleteMany({ user: userId });
    await User.deleteOne({ _id: userId });
    console.log('cleanup: removed test account');
  }
  server.close();
  await disconnectDatabase();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
