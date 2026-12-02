const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { transformSync } = require('@babel/core');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const author = { id: '111111111111111111111111', username: 'asha', displayName: 'Asha' };
const viewer = { id: '222222222222222222222222', username: 'maya', displayName: 'Maya' };
const reposter = { id: '333333333333333333333333', username: 'jordan', displayName: 'Jordan' };
const base = {
  id: '444444444444444444444444', author, type: 'spot', caption: 'An interesting place to explore.',
  media: [], moods: [], tags: [], counts: { likes: 0, comments: 0, reposts: 0, helpful: 0 },
  viewer: { liked: false, reposted: false, saved: false }, createdAt: '2026-12-01T12:00:00Z',
};

function cardComponent(result) {
  const filename = path.join(__dirname, 'PostCard.jsx');
  const colors = new Proxy({}, { get: (_, key) => String(key) });
  const ui = Object.fromEntries(['Avatar', 'Button', 'Icon', 'IconButton', 'Notice', 'Text'].map((name) => [name, name]));
  ui.layout = { row: {}, between: {} };
  const imports = {
    react: React, 'react/jsx-runtime': require('react/jsx-runtime'),
    'react-native': { ActivityIndicator: 'ActivityIndicator', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', View: 'View', StyleSheet: { create: (styles) => styles, absoluteFill: {} } },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    'expo-image': { Image: 'Image' }, 'expo-router': { router: { push() {} } },
    '../ui': ui, '../../theme': { useTheme: () => ({ colors }), useThemedStyles: (factory) => factory(colors) },
    '../../session/SessionProvider': { useSession: () => ({ user: viewer }) },
    '../../lib/posts': { postTypeLabel: () => 'A new discovery', shortDate: () => 'Dec 1', shortCalendarDate: () => 'Dec 1', sharePost: async () => 'copied', toggleReaction: result },
    '../../lib/saved-cache': { updateSavedPost: async () => {} },
    '../PhotoCredit': { __esModule: true, default: 'PhotoCredit' },
  };
  const code = transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, babelrc: false, configFile: false,
    plugins: [[require.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }], require.resolve('@babel/plugin-transform-modules-commonjs')],
  }).code;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    if (!Object.hasOwn(imports, name)) throw new Error(`Unexpected PostCard test import: ${name}`);
    return imports[name];
  }, module, module.exports);
  return module.exports.default;
}

async function render(t, post, mutate) {
  const Card = cardComponent(mutate); const changes = [];
  let tree;
  await act(async () => { tree = create(React.createElement(Card, { post, onChange: (value) => changes.push(value) })); });
  t.after(async () => { await act(async () => tree.unmount()); });
  return { tree, changes };
}
async function press(tree, label) {
  await act(async () => { await tree.root.findByProps({ accessibilityLabel: label }).props.onPress(); });
}
const badges = (tree, name) => tree.root.findAll((node) => node.type === 'Pressable' && node.props.accessibilityLabel === `View ${name}’s profile`);

test('Home reactions retain Following repost context while applying fresh post data', async (t) => {
  const incoming = { ...base, caption: 'The updated caption from the API.', counts: { ...base.counts, likes: 1 }, viewer: { ...base.viewer, liked: true } };
  const { tree, changes } = await render(t, { ...base, repostedBy: reposter }, async (post, kind) => {
    assert.equal(post.id, base.id); assert.equal(kind, 'like'); return { post: incoming };
  });
  assert.equal(badges(tree, 'Jordan').length, 1);
  await press(tree, 'Like, 0');
  assert.equal(badges(tree, 'Jordan').length, 1);
  assert.equal(tree.root.findByProps({ accessibilityLabel: 'Like, 1' }).props.accessibilityState.selected, true);
  assert.deepEqual(changes[0].repostedBy, reposter);
  assert.deepEqual(changes[0].author, author);
  assert.equal(changes[0].caption, incoming.caption);
});

test('unreposting clears only the current viewer’s repost context', async (t) => {
  const { tree, changes } = await render(t, { ...base, repostedBy: viewer, counts: { ...base.counts, reposts: 1 }, viewer: { ...base.viewer, reposted: true } }, async (_, kind) => {
    assert.equal(kind, 'repost'); return { post: { ...base } };
  });
  await press(tree, 'Repost, 1');
  assert.equal(badges(tree, 'Maya').length, 0);
  assert.equal(changes[0].repostedBy, undefined);
  assert.deepEqual(changes[0].author, author);
});

test('removing my repost preserves a followed explorer’s independent repost attribution', async (t) => {
  const { tree, changes } = await render(t, { ...base, repostedBy: reposter, counts: { ...base.counts, reposts: 2 }, viewer: { ...base.viewer, reposted: true } }, async () => ({ post: { ...base, counts: { ...base.counts, reposts: 1 } } }));
  await press(tree, 'Repost, 2');
  assert.equal(badges(tree, 'Jordan').length, 1);
  assert.deepEqual(changes[0].repostedBy, reposter);
  assert.equal(changes[0].viewer.reposted, false);
});
