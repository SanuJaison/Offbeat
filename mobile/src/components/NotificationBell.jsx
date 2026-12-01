import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { IconButton, Text } from './ui';
import { getNotifications } from '../lib/notifications';
import { useRealtime } from '../session/RealtimeProvider';
import { useTheme } from '../theme';

export default function NotificationBell() {
  const { colors: c } = useTheme();
  const { subscribe, connectionVersion } = useRealtime();
  const [unread, setUnread] = useState(0);
  const requestVersion = useRef(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    const reload = async () => {
      const id = ++requestVersion.current;
      try { const data = await getNotifications({ limit: 1 }); if (active && id === requestVersion.current) setUnread(data.unreadCount || 0); } catch { /* The notification screen offers retry. */ }
    };
    reload(); const unsubscribe = subscribe('notification:new', reload);
    return () => { active = false; requestVersion.current++; unsubscribe(); };
  }, [subscribe, connectionVersion]));
  return <View><IconButton name="bell" label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />{unread > 0 && <View pointerEvents="none" style={{ position: 'absolute', right: -2, top: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary }}><Text style={{ fontSize: 9, lineHeight: 12, color: c.onPrimary }}>{unread > 99 ? '99+' : unread}</Text></View>}</View>;
}
