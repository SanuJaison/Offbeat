const VERSION = 1;
export const MAX_SAVED_POSTS = 100;
const idPattern = /^[a-f0-9]{24}$/i;
const string = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';

// An explicit allow-list keeps tokens, private visit evidence, exact coordinates,
// reactions and conversations out of the on-device reading copy.
export function savedSnapshot(post, at) {
  if (!idPattern.test(post?.id || '') || !post.spot?.name) return null;
  const photos = (post.media?.length ? post.media : post.spot.photos || []).slice(0, 1).filter((photo) => {
    try { return new URL(photo.url).protocol === 'https:'; } catch { return false; }
  }).map((photo) => ({ url: string(photo.url, 2000), width: Number(photo.width) || undefined, height: Number(photo.height) || undefined }));
  return { id: post.id, type: string(post.type, 30), caption: string(post.caption, 3000), createdAt: string(post.createdAt, 40), cachedAt: string(at, 40),
    author: { id: string(post.author?.id, 24), username: string(post.author?.username, 24), displayName: string(post.author?.displayName, 80) },
    spot: { id: string(post.spot.id, 24), name: string(post.spot.name, 100), address: string(post.spot.address, 300) }, media: photos };
}

export function createSavedCache({ read, write, remove, now = () => new Date().toISOString() }) {
  let owner = null;
  let epoch = 0;
  let revision = 0;
  let queue = Promise.resolve();
  const listeners = new Set();
  const empty = (ownerId) => ({ ownerId, posts: [], lastSynced: null });
  const serial = (operation) => { const result = queue.then(operation, operation); queue = result.catch(() => {}); return result; };
  const notify = () => listeners.forEach((listener) => listener());
  async function stored(ownerId) {
    if (!idPattern.test(ownerId || '')) return empty(ownerId);
    try {
      const data = JSON.parse(await read());
      if (data?.version !== VERSION || data.ownerId !== ownerId || !Array.isArray(data.posts)) return empty(ownerId);
      return { ownerId, lastSynced: typeof data.lastSynced === 'string' ? data.lastSynced : null,
        posts: data.posts.slice(0, MAX_SAVED_POSTS).map((post) => savedSnapshot(post, post.cachedAt)).filter(Boolean) };
    } catch { return empty(ownerId); }
  }
  async function save(data) { await write(JSON.stringify({ ...data, version: VERSION })); notify(); }
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot(ownerId) { return serial(() => stored(ownerId)); },
    ticket(ownerId) { return owner === ownerId ? { owner, epoch, revision } : null; },
    activate(ownerId) {
      if (owner === ownerId) return queue;
      owner = ownerId; const current = ++epoch; revision++;
      return serial(async () => {
        let data; try { data = JSON.parse(await read()); } catch { data = null; }
        if (current === epoch && data && data.ownerId !== ownerId) { await remove(); notify(); }
      });
    },
    clear() {
      owner = null; epoch++; revision++;
      return serial(async () => { await remove(); notify(); });
    },
    replace(ownerId, posts, ticket) {
      return serial(async () => {
        if (!ticket || ticket.owner !== ownerId || owner !== ownerId || ticket.epoch !== epoch || ticket.revision !== revision) return false;
        const at = now(); const unique = new Map();
        for (const post of posts) { const snapshot = savedSnapshot(post, at); if (snapshot) unique.set(snapshot.id, snapshot); }
        await save({ ownerId, posts: [...unique.values()].slice(0, MAX_SAVED_POSTS), lastSynced: at });
        return true;
      });
    },
    update(ownerId, post, enabled) {
      if (owner !== ownerId) return Promise.resolve(false);
      const current = epoch; revision++;
      return serial(async () => {
        if (owner !== ownerId || current !== epoch) return false;
        const data = await stored(ownerId);
        if (owner !== ownerId || current !== epoch) return false;
        const snapshot = enabled ? savedSnapshot(post, now()) : null;
        const posts = data.posts.filter((item) => item.id !== post.id);
        if (snapshot) posts.unshift(snapshot);
        await save({ ...data, posts: posts.slice(0, MAX_SAVED_POSTS) });
        return true;
      });
    },
  };
}
