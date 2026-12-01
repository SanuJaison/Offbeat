const modes = new Set(['system', 'light', 'dark']);

export function normalizeThemeMode(value) {
  return modes.has(value) ? value : 'system';
}

export function resolveThemeScheme(mode, systemScheme) {
  const preference = normalizeThemeMode(mode);
  return preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
}

// Queue writes so a slow old selection cannot overwrite the latest one.
// A failed write must not prevent subsequent selections from being saved.
export function createThemePreferenceStore(adapter) {
  let queue = Promise.resolve();
  const serial = (operation) => {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  };
  return {
    read: () => serial(async () => normalizeThemeMode(await adapter.read())),
    write: (mode) => serial(() => adapter.write(normalizeThemeMode(mode))),
  };
}
