const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { transformSync } = require('@babel/core');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
const root = path.resolve(__dirname, '..');

function setup({ platform = 'android', saved = 'system', readGate, failWrites = 0 } = {}) {
  let stored = saved; let current; let deviceScheme = 'light'; let failures = failWrites;
  const keys = [];
  const storage = {
    read: () => stored,
    write: (key, value) => { keys.push(key); if (failures-- > 0) throw new Error('Storage unavailable'); stored = value; },
  };
  const localStorage = { getItem: (key) => { keys.push(key); return storage.read(); }, setItem: storage.write };
  const cache = new Map();
  const native = { Platform: { OS: platform }, StyleSheet: { create: (value) => value }, useColorScheme: () => deviceScheme, Pressable: 'Pressable', View: 'View' };
  const ui = Object.fromEntries(['Button', 'Field', 'Header', 'Icon', 'Notice', 'Screen', 'Text'].map((name) => [name, name]));
  ui.layout = { row: {}, between: {} };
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
      if (name === 'expo-router') return { router: { canGoBack: () => false, replace() {} } };
      if (name === 'expo-secure-store') return { getItemAsync: async (key) => { keys.push(key); if (readGate) await readGate.promise; return storage.read(); }, setItemAsync: async (key, value) => storage.write(key, value) };
      const resolved = path.resolve(path.dirname(file), name);
      if (resolved === path.join(root, 'src/components/ui')) return ui;
      if (/\.(jpg|png)$/.test(resolved)) return resolved;
      if (resolved.startsWith(path.join(root, 'src') + path.sep)) return load(resolved.endsWith('.js') ? resolved : `${resolved}.js`);
      throw new Error(`Unexpected appearance test import: ${name}`);
    };
    new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
    return module.exports;
  }
  const theme = load(path.join(root, 'src/theme.js'));
  const Appearance = load(path.join(root, 'app/appearance.jsx')).default;
  function Probe() { current = theme.useTheme(); return null; }
  const element = () => React.createElement(theme.ThemeProvider, null, React.createElement(Probe), React.createElement(Appearance));
  return { element, localStorage, keys, get current() { return current; }, get saved() { return stored; }, setScheme: (scheme) => { deviceScheme = scheme; } };
}

async function render(t, options) {
  const harness = setup(options);
  const originalWindow = globalThis.window;
  if (options?.platform === 'web') globalThis.window = { localStorage: harness.localStorage };
  let tree;
  await act(async () => { tree = create(harness.element()); });
  t.after(async () => { await act(async () => tree.unmount()); globalThis.window = originalWindow; });
  return { harness, tree };
}

function control(tree, label) {
  return tree.root.findAll((node) => typeof node.type === 'string' && (node.props.accessibilityLabel === label || node.props.title === label || node.props.label === label))
    .find((node) => typeof node.props.onPress === 'function' || typeof node.props.onChangeText === 'function');
}
async function press(tree, label) { await act(async () => { await control(tree, label).props.onPress(); }); }

test('a late SecureStore restore preserves a new mode and the untouched saved accent', async (t) => {
  const gate = deferred();
  const { harness, tree } = await render(t, { saved: JSON.stringify({ version: 2, mode: 'light', accent: '#38BDF8' }), readGate: gate });
  await act(async () => { void control(tree, 'Black theme').props.onPress(); });
  assert.equal(harness.current.mode, 'dark');
  await act(async () => { gate.resolve(); await new Promise(setImmediate); });
  assert.equal(harness.current.mode, 'dark');
  assert.equal(harness.current.accent, '#38BDF8');
  assert.equal(harness.current.ready, true);
  assert.deepEqual(JSON.parse(harness.saved), { version: 2, mode: 'dark', accent: '#38BDF8' });
  await press(tree, 'Rose accent');
  assert.equal(harness.current.accent, '#F472B6');
  assert.ok(harness.keys.every((key) => key === 'offbeat.appearance.v1'));
});

test('visual custom colors and precise hex colors preview, apply, and persist on web', async (t) => {
  const { harness, tree } = await render(t, { platform: 'web', saved: 'dark' });
  const originalAccent = harness.current.accent;
  const originalPreview = tree.root.findByProps({ accessibilityLabel: 'Accent color preview' }).props.style.at(-1).backgroundColor;
  await press(tree, 'Hue 120 degrees');
  await press(tree, 'Shade #33FF33');
  assert.equal(control(tree, 'Custom hex color').props.value, '#33FF33');
  assert.equal(harness.current.accent, originalAccent, 'previewing a custom shade does not silently save it');
  assert.notEqual(tree.root.findByProps({ accessibilityLabel: 'Accent color preview' }).props.style.at(-1).backgroundColor, originalPreview);
  await press(tree, 'Apply custom color');
  assert.equal(harness.current.accent, '#33FF33');
  await act(async () => { control(tree, 'Custom hex color').props.onChangeText('#f0c'); });
  await press(tree, 'Apply custom color');
  assert.deepEqual(JSON.parse(harness.saved), { version: 2, mode: 'dark', accent: '#FF00CC' });
  await act(async () => { tree.update(React.createElement('Empty')); });
  await act(async () => { tree.update(harness.element()); });
  assert.equal(harness.current.accent, '#FF00CC');
  assert.equal(harness.current.mode, 'dark');
  await press(tree, 'System theme');
  harness.setScheme('dark');
  await act(async () => { tree.update(harness.element()); });
  assert.equal(harness.current.scheme, 'dark');
  harness.setScheme('light');
  await act(async () => { tree.update(harness.element()); });
  assert.equal(harness.current.scheme, 'light');
  assert.equal(harness.current.accent, '#FF00CC');
});

test('a failed accent save stays usable, then a mode save retains the color and clears the error', async (t) => {
  const { harness, tree } = await render(t, { failWrites: 1 });
  await press(tree, 'Ocean accent');
  assert.equal(harness.current.accent, '#2563EB');
  assert.ok(harness.current.saveError);
  await press(tree, 'Black theme');
  assert.equal(harness.current.saveError, null);
  assert.deepEqual(JSON.parse(harness.saved), { version: 2, mode: 'dark', accent: '#2563EB' });
  await act(async () => { control(tree, 'Custom hex color').props.onChangeText('#not'); });
  assert.equal(control(tree, 'Apply custom color').props.disabled, true);
  assert.equal(harness.current.accent, '#2563EB');
  await press(tree, 'Restore Offbeat color');
  assert.equal(harness.current.accent, '#D2F87A');
  assert.equal(harness.current.mode, 'dark');
});
