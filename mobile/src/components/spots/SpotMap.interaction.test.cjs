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

function harness({ results = () => [], coordinates = { latitude: 10, longitude: 76 } } = {}) {
  const cache = new Map();
  const calls = { location: 0, camera: [], filters: [] };
  const colors = new Proxy({}, { get: (_, name) => String(name) });
  const router = { push() {} };
  const native = {
    ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable', RefreshControl: 'RefreshControl',
    ScrollView: 'ScrollView', View: 'View', StyleSheet: { create: (styles) => styles },
    Linking: { openURL: async () => {} },
    FlatList: ({ data, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, renderItem }) =>
      React.createElement('FlatList', null, ListHeaderComponent,
        data.length ? data.map((item) => React.createElement(React.Fragment, { key: item.id }, renderItem({ item }))) : ListEmptyComponent,
        ListFooterComponent),
  };
  const ui = Object.fromEntries(['Brand', 'Button', 'Chip', 'EmptyState', 'Field', 'Icon', 'IconButton', 'Notice', 'Screen', 'Text'].map((name) => [name, name]));
  ui.layout = { row: {}, between: {}, wrap: {} };
  const sdk = {
    Map: 'NativeMap',
    Marker: 'NativeMarker',
    Camera: React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({ jumpTo: (frame) => { calls.camera.push(frame); } }), []);
      return React.createElement('NativeCamera', props);
    }),
  };
  const shared = new Map([
    [path.join(mobileRoot, 'src/components/ui'), ui],
    [path.join(mobileRoot, 'src/components/spots/SpotCard'), { default: 'SpotCard', __esModule: true }],
    [path.join(mobileRoot, 'src/lib/api'), { getCatalog: async () => ({ categories: [{ id: 'parks', label: 'Parks' }], moods: [], priceRanges: [], settings: [] }) }],
    [path.join(mobileRoot, 'src/lib/spots'), {
      getSpots: async (filters) => { calls.filters.push(filters); return { spots: results(filters), nextCursor: null }; },
      currentCoordinates: async () => { calls.location++; return coordinates; },
      openSpotMap: async () => {},
    }],
    [path.join(mobileRoot, 'src/theme'), { useTheme: () => ({ colors, isDark: true }), useThemedStyles: (factory) => factory(colors) }],
  ]);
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
      if (name === 'expo') return { isRunningInExpoGo: () => false };
      if (name === '@maplibre/maplibre-react-native') return sdk;
      if (name === 'expo-router') return { useRouter: () => router, useFocusEffect: (effect) => React.useEffect(effect, [effect]) };
      const resolved = path.resolve(path.dirname(file), name);
      if (shared.has(resolved)) return shared.get(resolved);
      if (resolved === path.join(mobileRoot, 'src/components/spots/SpotMap')) return load(mapFile);
      if (resolved === path.join(mobileRoot, 'src/lib/native-map')) return load(geometryFile);
      throw new Error(`Unexpected test import: ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
    return module.exports;
  }
  return { Screen: load(exploreFile).default, calls };
}

async function renderScreen(t, options) {
  const setup = harness(options);
  let tree;
  await act(async () => { tree = create(React.createElement(setup.Screen)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  return { ...setup, tree };
}

async function press(tree, label) {
  const control = tree.root.findAll((node) => node.props.accessibilityLabel === label || node.props.label === label)
    .find((node) => typeof node.type === 'string' && typeof node.props.onPress === 'function');
  assert.ok(control, `Missing pressable control: ${label}`);
  await act(async () => { await control.props.onPress(); });
}

test('an empty Explore feed switches to an actual native basemap and back to list', async (t) => {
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
  await press(tree, 'List view');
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
