import * as SecureStore from 'expo-secure-store';

const LAST_TAB_KEY = 'offbeat_last_tab';

export const TAB_ROUTES = ['discover', 'explore', 'create', 'messages', 'profile'];

export async function saveLastTab(name) {
  if (!TAB_ROUTES.includes(name)) return;
  try {
    await SecureStore.setItemAsync(LAST_TAB_KEY, name);
  } catch {
    // Remembering the tab is a convenience, never a reason to break navigation.
  }
}

export async function loadLastTab() {
  try {
    const stored = await SecureStore.getItemAsync(LAST_TAB_KEY);
    return TAB_ROUTES.includes(stored) ? stored : null;
  } catch {
    return null;
  }
}
