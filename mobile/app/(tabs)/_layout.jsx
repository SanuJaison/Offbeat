import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/ui';
import { fonts, useTheme, useThemedStyles } from '../../src/theme';

const icons = { discover: 'compass', explore: 'search', create: 'plus', messages: 'message-circle', profile: 'user' };
export default function TabLayout() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  return <Tabs initialRouteName="discover" screenOptions={({ route }) => ({ headerShown: false, tabBarHideOnKeyboard: true, sceneStyle: { backgroundColor: c.background }, tabBarActiveTintColor: c.ink, tabBarInactiveTintColor: c.muted, tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 10, marginTop: 3 }, tabBarItemStyle: { paddingTop: 8 }, tabBarStyle: { backgroundColor: c.background, borderTopColor: c.line, height: 73 + Math.max(insets.bottom, 6), paddingBottom: Math.max(insets.bottom, 6), elevation: 0 }, tabBarIcon: ({ focused }) => <View style={[s.icon, focused && route.name !== 'create' && s.active, route.name === 'create' && s.create]}><Icon name={icons[route.name]} size={21} color={route.name === 'create' ? c.onPrimary : focused ? c.ink : c.muted} /></View> })}>
    <Tabs.Screen name="discover" options={{ title: 'Discover' }} /><Tabs.Screen name="explore" options={{ title: 'Explore' }} /><Tabs.Screen name="create" options={{ title: 'Create' }} /><Tabs.Screen name="messages" options={{ title: 'Messages' }} /><Tabs.Screen name="profile" options={{ title: 'Profile' }} />
  </Tabs>;
}
const createStyles = (c) => StyleSheet.create({ icon: { width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, active: { backgroundColor: c.softGreen }, create: { width: 44, height: 36, borderRadius: 13, backgroundColor: c.primary, marginTop: -3 } });
