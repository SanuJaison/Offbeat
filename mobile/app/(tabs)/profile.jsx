import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useSession } from '../../src/session/SessionProvider';
import { Avatar, Button, Chip, EmptyState, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostTile from '../../src/components/posts/PostTile';
import { usePosts } from '../../src/lib/usePosts';
import { fonts, useTheme, useThemedStyles } from '../../src/theme';

export default function Profile() {
  const { colors: c, mode } = useTheme();
  const s = useThemedStyles(styles);
  const { user, signOut, refreshUser } = useSession();
  const [tab, setTab] = useState('Posts');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const appearanceLabel = { system: 'System', dark: 'Black', light: 'White' }[mode];
  const feed = usePosts(tab === 'Saved' ? { saved: true } : tab === 'Reposts' ? { repostedBy: user?.id } : { authorId: user?.id, ...(tab === 'Experiences' ? { type: 'experience' } : {}) });
  useFocusEffect(useCallback(() => { refreshUser().catch(() => {}); return () => setSettingsOpen(false); }, [refreshUser]));
  const openSetting = (destination) => { setSettingsOpen(false); router.push(destination); };
  if (!user) return null;
  const header = <View style={{ gap: 22, paddingBottom: 22 }}>
    <View style={layout.between}><Text variant="eyebrow" style={{ color: c.green }}>YOUR LITTLE CORNER</Text><IconButton name="menu" label="Open profile menu" accessibilityState={{ expanded: settingsOpen }} onPress={() => setSettingsOpen(true)} /></View>
    <View style={layout.between}><View style={{ gap: 13, flex: 1 }}><Avatar user={user} size={88} /><View><Text variant="title">{user.displayName}</Text><Text style={{ color: c.muted }}>@{user.username}</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel="Edit profile" style={s.edit} onPress={() => router.push('/edit-profile')}><Icon name="edit-2" size={15} /><Text variant="caption" style={{ color: c.ink }}>Edit profile</Text></Pressable></View>
    <Text style={{ color: user.bio ? c.text : c.muted }}>{user.bio || 'Every explorer has a story. Make this space yours.'}</Text>
    <View style={s.stats}><Stat value={user.counts?.posts ?? 0} label="Posts" /><View style={s.statLine} /><Stat value={user.followerCount ?? 0} label="Followers" onPress={() => router.push({ pathname: '/people', params: { userId: user.id, kind: 'followers' } })} /><View style={s.statLine} /><Stat value={user.followingCount ?? 0} label="Following" onPress={() => router.push({ pathname: '/people', params: { userId: user.id, kind: 'following' } })} /></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Learn about your contribution reputation" onPress={() => router.push('/reputation')} style={s.rankCard}><View style={[layout.row, { alignItems: 'flex-start' }]}><View style={s.rankIcon}><Icon name="compass" size={24} color={c.lime} /></View><View style={{ flex: 1, gap: 4 }}><Text variant="eyebrow" style={{ color: c.lime, fontSize: 9 }}>YOUR EXPLORER JOURNEY</Text><Text variant="heading" style={{ color: c.onBrand }}>{user.rank}</Text><Text variant="caption" style={{ color: c.brandMuted }}>Every meaningful contribution counts.</Text></View><Icon name="arrow-up-right" color={c.lime} size={19} /></View><View style={s.rankBottom}><Text variant="caption" style={{ color: c.brandMuted }}>Contribution reputation</Text><Text variant="label" style={{ color: c.lime }}>{user.reputationScore ?? 0} points</Text></View></Pressable>
    {!!user.badges?.length && <View style={layout.wrap}>{user.badges.map((badge) => <Chip key={badge} label={badge.replace(/[-_]/g, ' ')} icon="award" />)}</View>}
    <View style={{ height: 1, backgroundColor: c.line }} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{['Posts', 'Experiences', 'Reposts', 'Saved'].map((item) => <Chip key={item} label={item} selected={tab === item} onPress={() => setTab(item)} style={{ paddingHorizontal: 14 }} />)}</ScrollView>
    <Notice message={feed.error || error} onRetry={feed.refresh} />
  </View>;
  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}>
    <FlatList data={feed.posts} keyExtractor={(post) => post.id} contentContainerStyle={{ padding: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} numColumns={3} columnWrapperStyle={{ gap: 3 }} renderItem={({ item }) => <PostTile post={item} />} ItemSeparatorComponent={() => <View style={{ height: 3 }} />} refreshing={feed.loading && feed.posts.length > 0} onRefresh={() => { feed.refresh(); refreshUser().catch(() => {}); }} initialNumToRender={3} windowSize={7} ListEmptyComponent={feed.loading ? <ActivityIndicator color={c.green} style={{ padding: 35 }} /> : !feed.error ? <EmptyState compact icon={tab === 'Saved' ? 'bookmark' : 'camera'} title={tab === 'Saved' ? 'A collection of possibilities.' : 'Your stories start somewhere.'} description={tab === 'Saved' ? 'Tap the bookmark on a post to keep it here for another day.' : 'Share a place or a little moment from your day out.'} action={<Button title={tab === 'Saved' ? 'Find a little inspiration' : 'Share your story'} variant="secondary" onPress={() => router.push(tab === 'Saved' ? '/discover' : '/create')} />} /> : null} ListFooterComponent={feed.cursor ? <Button title="See more" variant="secondary" loading={feed.loadingMore} onPress={feed.more} style={{ marginTop: 22 }} /> : null} />
    <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.photoScrim, justifyContent: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss profile menu" onPress={() => setSettingsOpen(false)} style={StyleSheet.absoluteFillObject} />
        <View accessibilityViewIsModal style={{ maxHeight: '94%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.background, paddingTop: 20 }}>
          <View style={[layout.between, { paddingHorizontal: 24, paddingBottom: 14 }]}><View style={{ gap: 4 }}><Text variant="heading">Make it yours.</Text><Text variant="caption">Settings and account</Text></View><IconButton name="x" label="Close profile menu" onPress={() => setSettingsOpen(false)} /></View>
          <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 18 }}>
            <Setting icon={mode === 'dark' ? 'moon' : mode === 'light' ? 'sun' : 'monitor'} title="Appearance" subtitle={appearanceLabel} onPress={() => openSetting('/appearance')} />
            <Setting icon="bell" title="Notifications" subtitle="Catch up, and choose what reaches you" onPress={() => openSetting('/notifications')} />
            <Setting icon="sliders" title="Your kind of places" subtitle={user.interests?.length ? user.interests.length + ' interests picked for your next adventure' : 'Choose what sparks your curiosity'} onPress={() => openSetting('/interests')} />
            <Setting icon="map-pin" title="Your visits" subtitle="A private journal of places you’ve been" onPress={() => openSetting('/visits')} />
            <Setting icon="layers" title="Your collections" subtitle="Gather places and stories into little plans" onPress={() => openSetting('/collections')} />
            <Setting icon="download" title="Saved for offline" subtitle="Read your saved stories on this device" onPress={() => openSetting('/saved-offline')} />
            <Setting icon="user-x" title="Blocked explorers" subtitle="Manage who you see and hear from" onPress={() => openSetting({ pathname: '/people', params: { kind: 'blocked' } })} />
            <Setting icon="shield" title="Account" subtitle="Your account and deletion controls" onPress={() => openSetting('/account')} />
            <Setting icon="info" title="About Offbeat" subtitle="A little about this corner of the world" onPress={() => openSetting('/about')} />
            <Notice message={error} />
            <Button title="Sign out" variant="quiet" icon="log-out" loading={busy} onPress={async () => { setBusy(true); setError(''); try { await signOut(); } catch (failure) { setError(failure.message); } finally { setBusy(false); } }} />
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  </Screen>;
}
function Stat({ value, label, onPress }) {
  const { colors: c } = useTheme();
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={value + ' ' + label} style={{ flex: 1, gap: 4, alignItems: 'center', minHeight: 48 }}><Text style={{ fontFamily: fonts.bold, color: c.ink, fontSize: 24, lineHeight: 29 }}>{value}</Text><Text variant="caption">{label}</Text></Pressable>;
}
function Setting({ icon, title, subtitle, onPress }) {
  const s = useThemedStyles(styles);
  return <Pressable accessibilityRole="button" accessibilityLabel={title + ', ' + subtitle} onPress={onPress} style={[layout.between, { paddingVertical: 5 }]}><View style={[layout.row, { flex: 1 }]}><View style={s.settingIcon}><Icon name={icon} size={19} /></View><View style={{ flex: 1 }}><Text variant="label">{title}</Text><Text variant="caption">{subtitle}</Text></View></View><Icon name="chevron-right" size={18} /></Pressable>;
}
const styles = (c) => StyleSheet.create({ edit: { minHeight: 42, borderWidth: 1, borderColor: c.line, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.surface }, stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 20, backgroundColor: c.surface, borderRadius: 20, borderWidth: 1, borderColor: c.line }, statLine: { width: 1, height: 30, backgroundColor: c.line }, rankCard: { backgroundColor: c.brandSurface, borderRadius: 23, padding: 22, gap: 20 }, rankIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: c.brandOverlay, borderRadius: 15 }, rankBottom: { borderTopWidth: 1, borderTopColor: c.brandBorder, paddingTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, settingIcon: { width: 44, height: 44, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center', borderRadius: 15 } });
