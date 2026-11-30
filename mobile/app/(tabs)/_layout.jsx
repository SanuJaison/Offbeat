import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../../src/auth/AuthContext';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { saveLastTab, TAB_ROUTES } from '../../src/navigation/lastTab';
import { useTheme } from '../../src/theme';

const TABS = [
  { name: 'discover', title: 'Discover', icon: 'compass' },
  { name: 'explore', title: 'Explore', icon: 'map' },
  { name: 'create', title: 'Create', icon: 'add-circle' },
  { name: 'messages', title: 'Messages', icon: 'chatbubble' },
  { name: 'profile', title: 'Profile', icon: 'person' },
];

export default function TabsLayout() {
  const { status } = useAuth();
  const { colors, fonts } = useTheme();
  const pathname = usePathname();

  useEffect(() => {
    const name = pathname.split('/').filter(Boolean)[0];
    if (TAB_ROUTES.includes(name)) saveLastTab(name);
  }, [pathname]);

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'signedOut') return <Redirect href="/sign-in" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.semibold,
          fontSize: 10,
          letterSpacing: 0.1,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons
                name={focused ? tab.icon : `${tab.icon}-outline`}
                size={size}
                color={color}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
