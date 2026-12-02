const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { transformSync } = require('@babel/core');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Exercise the real screen and map components. Only platform bridges, navigation,
// network calls and presentational primitives are replaced with test hosts.
const mobileRoot = path.resolve(__dirname, '../../..');
const exploreFile = path.join(mobileRoot, 'app/(tabs)/explore.jsx');
const mapFile = path.join(mobileRoot, 'src/components/spots/SpotMap.native.jsx');
const geometryFile = path.join(mobileRoot, 'src/lib/native-map.js');

function harness({ results = () => [], coordinates = { latitude: 10, longitude: 76 }, feedResults, screenFile = exploreFile, screenParams = {}, realTiles = false } = {}) {
  const cache = new Map();
  const calls = { location: 0, camera: [], filters: [], feeds: [], navigation: [], geography: [] };
  const colors = new Proxy({}, { get: (_, name) => String(name) });
  const router = { push(value) { calls.navigation.push(value); }, canGoBack: () => false, replace(value) { calls.navigation.push(value); } };
  const native = {
    ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable', RefreshControl: 'RefreshControl', TextInput: 'TextInput',
    ScrollView: 'ScrollView', View: 'View', Modal: ({ visible, children, ...props }) => visible ? React.createElement('Modal', props, children) : null, StyleSheet: { create: (styles) => styles },
    Linking: { openURL: async () => {} },
    FlatList: ({ data, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, renderItem, ...rest }) =>
      React.createElement('FlatList', rest, ListHeaderComponent,
        data.length ? data.map((item) => React.createElement(React.Fragment, { key: item.id }, renderItem({ item }))) : ListEmptyComponent,
        ListFooterComponent),
  };
  const ui = Object.fromEntries(['Header', 'Avatar', 'Brand', 'Button', 'Chip', 'EmptyState', 'Field', 'Icon', 'IconButton', 'Notice', 'Screen', 'Text'].map((name) => [name, name]));
  ui.layout = { row: {}, between: {}, wrap: {} };
  const sdk = {
    Map: 'NativeMap',
    Marker: 'NativeMarker',
    Camera: React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({ jumpTo: (frame) => { calls.camera.push(frame); } }), []);
      return React.createElement('NativeCamera', props);
    }),
  };
  const session = { user: { id: 'viewer', displayName: 'Maya', username: 'maya', rank: 'Local Explorer', badges: ['photography-enthusiast'] }, refreshUser: async () => {}, signOut: async () => {} };
  const shared = new Map([
    [path.join(mobileRoot, 'src/components/ui'), ui],
    [path.join(mobileRoot, 'src/components/posts/PostCard'), { default: 'PostCard', __esModule: true }],
    [path.join(mobileRoot, 'src/components/NotificationBell'), { default: 'NotificationBell', __esModule: true }],
    [path.join(mobileRoot, 'src/session/SessionProvider'), { useSession: () => session }],
    [path.join(mobileRoot, 'src/components/posts/PostTile'), { default: 'PostTile', __esModule: true }],
    [path.join(mobileRoot, 'src/lib/api'), { getCatalog: async () => ({ categories: [{ id: 'parks', label: 'Parks' }], moods: [], priceRanges: [], settings: [] }) }],
    [path.join(mobileRoot, 'src/lib/spots'), {
      getMapSpots: async (filters) => { calls.filters.push(filters); return { spots: results(filters).map((spot) => ({ ...spot, authors: spot.authors || [{ id: 'author-1', displayName: 'Asha', postId: '111111111111111111111111', postCount: 1 }], postCount: 1 })), truncated: false }; },
      getLocationSuggestions: async (q) => { calls.geography.push(q); return { locations: [{ id: 'geonames:1', name: 'Kochi', label: 'Kochi, Kerala, India', country: 'India', region: 'Kerala', coordinates: { latitude: 9.97, longitude: 76.28 } }], attribution: { label: 'GeoNames' } }; },
      currentCoordinates: async () => { calls.location++; return coordinates; },
      openSpotMap: async () => {},
    }],
    [path.join(mobileRoot, 'src/lib/posts'), { getPosts: async (filters) => { calls.feeds.push(filters); if (feedResults) return feedResults(filters); return { posts: results(filters).map((spot) => ({ id: 'post-' + spot.id, spot, author: { displayName: 'Asha' } })), nextCursor: null }; } }],
    [path.join(mobileRoot, 'src/theme'), { fonts: { bold: 'bold' }, useTheme: () => ({ colors, isDark: true, mode: 'dark' }), useThemedStyles: (factory) => factory(colors) }],
  ]);
  if (realTiles) shared.delete(path.join(mobileRoot, 'src/components/posts/PostTile'));
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} }; cache.set(file, module);
    const code = transformSync(fs.readFileSync(file, 'utf8'), {
      filename: file, babelrc: false, configFile: false,
      plugins: [[require.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }], require.resolve('@babel/plugin-transform-modules-commonjs')],
    }).code;
    const localRequire = (name) => {
      if (name === 'react' || name === 'react/jsx-runtime') return require(name);
      if (name === 'react-native') return native;
      if (name === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
      if (name === 'expo-image') return { Image: 'Image' };
      if (name === 'expo') return { isRunningInExpoGo: () => false };
      if (name === '@maplibre/maplibre-react-native') return sdk;
      if (name === 'expo-router') return { router, useRouter: () => router, useLocalSearchParams: () => screenParams, useFocusEffect: (effect) => React.useEffect(effect, [effect]) };
      const resolved = path.resolve(path.dirname(file), name);
      if (shared.has(resolved)) return shared.get(resolved);
      if (resolved === path.join(mobileRoot, 'src/components/posts/PostTile')) return load(resolved + '.jsx');
      if (resolved === path.join(mobileRoot, 'src/components/spots/SpotMap')) return load(mapFile);
      if (resolved === path.join(mobileRoot, 'src/lib/native-map')) return load(geometryFile);
      if (resolved === path.join(mobileRoot, 'src/lib/usePosts') || resolved === path.join(mobileRoot, 'src/lib/feed-session')) return load(resolved + '.js');
      throw new Error(`Unexpected test import: ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
    return module.exports;
  }
  return { Screen: load(screenFile).default, calls };
}

async function renderScreen(t, options) {
  const setup = harness(options);
  let tree;
  await act(async () => { tree = create(React.createElement(setup.Screen)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  return { ...setup, tree };
}

async function press(tree, label) {
  const control = tree.root.findAll((node) => node.props.accessibilityLabel === label || node.props.label === label || node.props.title === label)
    .find((node) => typeof node.type === 'string' && typeof node.props.onPress === 'function');
  assert.ok(control, `Missing pressable control: ${label}`);
  await act(async () => { await control.props.onPress(); });
}

test('an empty Explore grid switches to an actual native basemap and back to the grid', async (t) => {
  const { tree, calls } = await renderScreen(t);
  assert.equal(tree.root.findAllByType('NativeMap').length, 0);
  await press(tree, 'Map view');
  assert.equal(tree.root.findByProps({ accessibilityLabel: 'Map view' }).props.accessibilityState.selected, true);
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 0, 'empty data must not create fake place pins');
  assert.deepEqual(tree.root.findByType('NativeCamera').props.initialViewState.center, [0, 20]);
  assert.equal(calls.location, 0, 'opening the map must not request GPS');
  await act(async () => { tree.root.findByType('NativeMap').props.onDidFinishLoadingStyle(); });
  assert.equal(calls.camera.length, 1);
  await press(tree, 'Grid view');
  assert.equal(tree.root.findAllByType('NativeMap').length, 0);
  await press(tree, 'Map view');
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
});

test('Near me recenters an empty map without needing any community places', async (t) => {
  const { tree, calls } = await renderScreen(t, { coordinates: { latitude: 9.97, longitude: 76.28 } });
  await press(tree, 'Map view');
  await act(async () => { tree.root.findByType('NativeMap').props.onDidFinishLoadingStyle(); });
  await press(tree, 'Near me');
  assert.equal(calls.location, 1);
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 0);
  assert.deepEqual(calls.camera.at(-1).center, [76.28, 9.97]);
  assert.equal(calls.camera.at(-1).zoom, 12);
});

test('filtering the last place out keeps the basemap visible, and clearing restores its marker', async (t) => {
  const place = { id: 'place-1', name: 'A community place', coordinates: { latitude: 10, longitude: 76 } };
  const { tree } = await renderScreen(t, { results: ({ category }) => category ? [] : [place] });
  await press(tree, 'Map view');
  assert.equal(tree.root.findAllByType('NativeMarker').length, 1);
  await press(tree, 'Parks');
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 0);
  await press(tree, 'All places');
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 1);
});


test('only post-backed authors appear as map pins, and tapping opens the actual post', async (t) => {
  const coordinates = { latitude: 10, longitude: 76 };
  const { tree, calls } = await renderScreen(t, { results: () => [
    { id: 'no-story', name: 'No published story', coordinates, authors: [] },
    { id: 'with-story', name: 'A shared place', coordinates, authors: [{ id: 'author-1', displayName: 'Asha', postId: '111111111111111111111111' }] },
  ] });
  await press(tree, 'Map view');
  assert.equal(tree.root.findAllByType('NativeMarker').length, 1);
  await act(async () => tree.root.findByType('NativeMarker').props.onPress());
  assert.deepEqual(calls.navigation.at(-1), { pathname: '/post/feed', params: { id: '111111111111111111111111' } });
});

test('searching a panned map sends the same viewport to map and post feeds without GPS', async (t) => {
  const { tree, calls } = await renderScreen(t);
  await press(tree, 'Map view');
  const map = () => tree.root.findByType('NativeMap');
  await act(async () => map().props.onDidFinishLoadingStyle());
  const viewport = { bounds: [75, 9, 77, 11], center: [76, 10], zoom: 8, userInteraction: false };
  await act(async () => map().props.onRegionDidChange({ nativeEvent: viewport }));
  assert.equal(tree.root.findAllByProps({ title: 'Search this map area' }).length, 0);
  await act(async () => map().props.onRegionDidChange({ nativeEvent: { ...viewport, userInteraction: true } }));
  await press(tree, 'Search this map area');
  for (const request of [calls.filters.at(-1), calls.feeds.at(-1)]) {
    assert.deepEqual([request.west, request.south, request.east, request.north], viewport.bounds);
  }
  assert.deepEqual(calls.camera.at(-1).center, viewport.center);
  assert.equal(calls.camera.at(-1).zoom, 8);
  assert.equal(calls.location, 0);
});

test('Explore refresh starts a new feed mix while cursor pages retain the same seed', async (t) => {
  const { tree, calls } = await renderScreen(t, { feedResults: ({ cursor }) => ({
    posts: [{ id: cursor ? 'second' : 'first' }], nextCursor: cursor ? null : 'page-two',
  }) });
  const list = () => tree.root.findByType('FlatList');
  const firstSeed = calls.feeds.at(-1).seed;
  assert.match(firstSeed, /^[a-z0-9_-]{1,64}$/i);
  await act(async () => list().props.onEndReached());
  assert.equal(calls.feeds.at(-1).cursor, 'page-two');
  assert.equal(calls.feeds.at(-1).seed, firstSeed);
  await act(async () => list().props.onRefresh());
  assert.notEqual(calls.feeds.at(-1).seed, firstSeed);
  assert.equal(calls.feeds.at(-1).cursor, undefined);
});


test('Discover is a full-post home feed with live card updates, source tabs and stable pagination', async (t) => {
  const post = { id: '111111111111111111111111', caption: 'A quiet place by the water.', author: { displayName: 'Asha' }, spot: { name: 'A shared place' }, counts: { likes: 1 }, viewer: { liked: false } };
  const { tree, calls } = await renderScreen(t, { screenFile: path.join(mobileRoot, 'app/(tabs)/discover.jsx'), feedResults: ({ cursor }) => ({ posts: cursor ? [{ ...post, id: '222222222222222222222222' }] : [post], nextCursor: cursor ? null : 'page-two' }) });
  const list = () => tree.root.findByType('FlatList');
  const cards = () => tree.root.findAllByType('PostCard');
  assert.equal(list().props.numColumns, undefined, 'home must use one full-width card per row');
  assert.equal(tree.root.findAllByType('PostTile').length, 0);
  assert.equal(cards()[0].props.detail, undefined, 'home uses the regular post card with a caption preview and detail navigation');
  assert.equal(calls.feeds.at(-1).source, 'for-you');
  await act(async () => cards()[0].props.onChange({ ...post, counts: { likes: 2 }, viewer: { liked: true } }));
  assert.equal(cards()[0].props.post.counts.likes, 2);
  assert.equal(cards()[0].props.post.viewer.liked, true);
  await act(async () => cards()[0].props.onComments());
  assert.equal(calls.navigation.at(-1), '/post/' + post.id);
  const seed = calls.feeds.at(-1).seed;
  await act(async () => list().props.onEndReached());
  assert.equal(cards().length, 2);
  assert.equal(calls.feeds.at(-1).cursor, 'page-two');
  assert.equal(calls.feeds.at(-1).seed, seed);
  await act(async () => list().props.onRefresh());
  assert.equal(cards().length, 1);
  assert.notEqual(calls.feeds.at(-1).seed, seed);
  assert.equal(calls.feeds.at(-1).cursor, undefined);
  await press(tree, 'Following');
  assert.equal(calls.feeds.at(-1).source, 'following');
  assert.equal(tree.root.findByProps({ accessibilityLabel: 'Following' }).props.accessibilityState.selected, true);
});

test('Explore keeps the square photo grid and opens its selected post in the related reader', async (t) => {
  const post = { id: '111111111111111111111111', author: { displayName: 'Asha' }, spot: { name: 'A shared place' }, media: [{ url: 'https://example.org/photo.jpg' }] };
  const { tree, calls } = await renderScreen(t, { realTiles: true, feedResults: () => ({ posts: [post], nextCursor: null }) });
  assert.equal(tree.root.findByType('FlatList').props.numColumns, 3);
  const tile = tree.root.findByProps({ accessibilityLabel: 'A shared place, posted by Asha' });
  assert.equal(tile.props.style.aspectRatio, 1);
  await press(tree, 'A shared place, posted by Asha');
  assert.deepEqual(calls.navigation.at(-1), { pathname: '/post/feed', params: { id: post.id } });
});

test('the profile menu keeps settings off the profile and closes on close, back, and navigation', async (t) => {
  const { tree, calls } = await renderScreen(t, { screenFile: path.join(mobileRoot, 'app/(tabs)/profile.jsx') });
  assert.equal(tree.root.findAllByType('Modal').length, 0);
  assert.equal(tree.root.findAllByProps({ title: 'Settings and account' }).length, 0);
  assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'About Offbeat, A little about this corner of the world' }).length, 0);
  await press(tree, 'Open profile menu');
  assert.equal(tree.root.findAllByType('Modal').length, 1);
  assert.equal(tree.root.findByProps({ label: 'Open profile menu' }).props.accessibilityState.expanded, true);
  for (const title of ['Appearance', 'Notifications', 'Your kind of places', 'Your visits', 'Your collections', 'Saved for offline', 'Blocked explorers', 'Account', 'About Offbeat']) {
    assert.ok(tree.root.findAllByType('Pressable').some((node) => node.props.accessibilityLabel?.startsWith(title + ', ')), title + ' must be reachable in the menu');
  }
  await press(tree, 'Close profile menu');
  assert.equal(tree.root.findAllByType('Modal').length, 0);
  await press(tree, 'Open profile menu');
  await act(async () => tree.root.findByType('Modal').props.onRequestClose());
  assert.equal(tree.root.findAllByType('Modal').length, 0, 'Android back dismisses the menu');
  await press(tree, 'Open profile menu');
  await press(tree, 'About Offbeat, A little about this corner of the world');
  assert.equal(calls.navigation.at(-1), '/about');
  assert.equal(tree.root.findAllByType('Modal').length, 0, 'navigation must close the overlay');
  await press(tree, 'Open profile menu');
  await press(tree, 'Dismiss profile menu');
  assert.equal(tree.root.findAllByType('Modal').length, 0);
});

test('the related reader requests the selected post context and keeps its scroll feed in order', async (t) => {
  const selected = '111111111111111111111111';
  const { tree, calls } = await renderScreen(t, { screenFile: path.join(mobileRoot, 'app/post/feed.jsx'), screenParams: { id: selected }, feedResults: () => ({ posts: [{ id: selected }, { id: '222222222222222222222222' }], nextCursor: null }) });
  assert.equal(calls.feeds[0].relatedTo, selected);
  assert.deepEqual(tree.root.findAllByType('PostCard').map((card) => card.props.post.id), [selected, '222222222222222222222222']);
  await act(async () => tree.root.findAllByType('PostCard')[1].props.onComments());
  assert.equal(calls.navigation.at(-1), '/post/222222222222222222222222');
});


test('explicit city search can open an area with no posts and never requests device location', async (t) => {
  const { tree, calls } = await renderScreen(t);
  await act(async () => tree.root.findByProps({ accessibilityLabel: 'A city, neighbourhood or place' }).props.onChangeText('Kochi'));
  assert.equal(calls.geography.length, 0, 'typing must not contact geographic search');
  await press(tree, 'Find a city on the map');
  assert.deepEqual(calls.geography, ['Kochi']);
  await press(tree, 'Explore Kochi, Kerala, India');
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 0);
  assert.deepEqual(tree.root.findByType('NativeCamera').props.initialViewState.center, [76.28, 9.97]);
  const request = calls.feeds.at(-1);
  assert.equal(request.lat, 9.97);
  assert.equal(request.lng, 76.28);
  assert.equal(request.radiusKm, 25);
  assert.equal(request.q, '');
  assert.equal(calls.location, 0);
});

test('worldwide posts retain a browsable native basemap and every valid marker', async (t) => {
  const places = [-120, 0, 120].map((longitude, index) => ({ id: `global-${index}`, name: `A shared place ${index}`, coordinates: { latitude: 0, longitude } }));
  const { tree } = await renderScreen(t, { results: () => places });
  await press(tree, 'Map view');
  assert.equal(tree.root.findAllByType('NativeMap').length, 1);
  assert.equal(tree.root.findAllByType('NativeMarker').length, 3);
  assert.equal(tree.root.findByType('NativeCamera').props.initialViewState.zoom, 0);
});
