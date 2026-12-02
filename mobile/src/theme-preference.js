const modes = new Set(['system', 'light', 'dark']);

export function normalizeThemeMode(value) {
  return modes.has(value) ? value : 'system';
}

export function resolveThemeScheme(mode, systemScheme) {
  const preference = normalizeThemeMode(mode);
  return preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
}

export function normalizeThemePreference(value) {
  return {
    mode: normalizeThemeMode(typeof value === 'string' ? value : value?.mode),
    accent: normalizeHexColor(value?.accent) || DEFAULT_ACCENT,
  };
}

export function parseThemePreference(value) {
  if (modes.has(value)) return normalizeThemePreference(value);
  if (typeof value === 'string') {
    try {
      const saved = JSON.parse(value);
      if (saved?.version === 2) return normalizeThemePreference(saved);
    } catch {}
  }
  return normalizeThemePreference(null);
}

const serialize = (value) => JSON.stringify({ version: 2, ...value });

// Queue writes so a slow old selection cannot overwrite the latest one.
// A failed write must not prevent subsequent selections from being saved.
export function createThemePreferenceStore(adapter) {
  let queue = Promise.resolve();
  let current;
  const serial = (operation) => {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  };
  return {
    read: () => serial(async () => { current = parseThemePreference(await adapter.read()); return { ...current }; }),
    write: (value) => {
      const selection = normalizeThemePreference(value);
      return serial(async () => { current = selection; await adapter.write(serialize(selection)); return { ...selection }; });
    },
    update: (changes) => {
      const patch = { ...changes };
      return serial(async () => {
        if (!current) current = parseThemePreference(await adapter.read());
        current = normalizeThemePreference({ ...current, ...patch });
        await adapter.write(serialize(current));
        return { ...current };
      });
    },
  };
}
import { DEFAULT_ACCENT, normalizeHexColor } from './accent-colors.js';
