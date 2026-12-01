import { Platform, Linking } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';

let sdkPromise;
let deviceQueue = Promise.resolve();
export function runDeviceOperation(operation) { const next = deviceQueue.then(operation, operation); deviceQueue = next.catch(() => {}); return next; }
export function pushCapability() {
  if (Platform.OS === 'web') return { supported: false, reason: 'web', message: 'Phone notifications are available in the Offbeat mobile app. Your activity is always available here.' };
  if (isRunningInExpoGo()) return { supported: false, reason: 'expo-go', message: 'This preview keeps notifications inside Offbeat. Phone alerts become available in the installed Offbeat app.' };
  const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId || '')) return { supported: false, reason: 'configuration', message: 'Phone notifications aren’t ready in this version yet. Your activity is still available in Offbeat.' };
  return { supported: true, projectId };
}
export async function notificationSDK() {
  if (!pushCapability().supported) return null;
  if (!sdkPromise) sdkPromise = import('expo-notifications').catch((failure) => { sdkPromise = null; throw failure; });
  return sdkPromise;
}
export function permissionSummary(permission, sdk) {
  return { granted: permission.granted || [sdk.IosAuthorizationStatus.PROVISIONAL, sdk.IosAuthorizationStatus.EPHEMERAL].includes(permission.ios?.status), canAskAgain: permission.canAskAgain !== false };
}
export const openNotificationSettings = () => Linking.openSettings();

export async function clearDeviceNotifications(isCurrent = () => true) {
  return runDeviceOperation(async () => { try {
    const sdk = await notificationSDK();
    if (!sdk || !isCurrent()) return;
    sdk.clearLastNotificationResponse();
    await sdk.dismissAllNotificationsAsync();
    if (isCurrent()) await sdk.unregisterForNotificationsAsync();
  } catch { /* Server session revocation remains authoritative. */ } });
}

export async function initialNotificationResponse() {
  try { const sdk = await notificationSDK(); return sdk?.getLastNotificationResponse() || null; }
  catch { return null; }
}
