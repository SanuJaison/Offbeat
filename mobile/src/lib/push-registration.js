// Every asynchronous permission/token step rechecks the initiating session.
// Otherwise a permission dialog opened by account A could bind account B.
export async function withPushTimeout(operation, milliseconds = 20000) {
  let timer;
  try { return await Promise.race([Promise.resolve().then(operation), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Connecting phone notifications took too long. Check your connection and try again.')), milliseconds); })]); }
  finally { clearTimeout(timer); }
}
export async function registerForPush({ isCurrent, getStatus, prepare, permission, requestPermission, getToken, register, prompt = true }) {
  const check = () => { if (!isCurrent()) { const error = new Error('Your session changed. Please try again.'); error.code = 'session_changed'; throw error; } };
  check();
  const status = await getStatus(); check();
  if (!status.available) { const error = new Error('Phone notifications aren’t ready in this version yet. Your activity is still available in Offbeat.'); error.code = 'push_not_configured'; throw error; }
  await prepare(status); check();
  let allowed = await permission(); check();
  if (!allowed.granted && prompt && allowed.canAskAgain) { allowed = await requestPermission(); check(); }
  if (!allowed.granted) { const error = new Error('Phone notifications are off in your device settings. You can keep using Offbeat without them.'); error.code = 'push_permission'; error.permission = allowed; throw error; }
  const token = await getToken(); check();
  const result = await register(token); check();
  return { ...result, permission: allowed };
}
