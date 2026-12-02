import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, Chip, EmptyState, Header, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostTile from '../../src/components/posts/PostTile';
import ReportSheet from '../../src/components/posts/ReportSheet';
import { api } from '../../src/lib/api';
import { usePosts } from '../../src/lib/usePosts';
import { useSession } from '../../src/session/SessionProvider';
import { fonts, useTheme, useThemedStyles } from '../../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
const friendly = (value) => value.replace(/[-_]/g, ' ').replace(/^./, (letter) => letter.toUpperCase());

export default function PublicProfile() {
  const params = useLocalSearchParams();
  const username = first(params.username) || '';
  const { user: viewer, refreshUser } = useSession();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [profile, setProfile] = useState(null);
  const [social, setSocial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState('All posts');
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const profileRevision = useRef(0);
  const mutationLock = useRef(false);
  const ownProfile = profile?.id === viewer?.id;
  const blocked = !!social?.isBlocked;

  useFocusEffect(useCallback(() => {
    const revision = ++profileRevision.current;
    const controller = new AbortController();
    setLoading(true); setError(''); setActionError(''); setProfile(null); setSocial(null); setBusy('');
    setConfirmBlock(false); setReportOpen(false); setReportSent(false);
    api(`/users/${encodeURIComponent(username)}`, { signal: controller.signal })
      .then(async ({ user }) => {
        const relationship = await api(`/users/${encodeURIComponent(user.id)}/social`, { signal: controller.signal });
        if (profileRevision.current === revision && !controller.signal.aborted) { setProfile(user); setSocial(relationship); }
      })
      .catch((failure) => { if (profileRevision.current === revision && !controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (profileRevision.current === revision && !controller.signal.aborted) setLoading(false); });
    return () => { profileRevision.current += 1; controller.abort(); };
  }, [username, attempt]));

  async function toggleFollow() {
    if (mutationLock.current || !profile || ownProfile || blocked) return;
    mutationLock.current = true; setBusy('follow'); setActionError('');
    const revision = profileRevision.current;
    try {
      const result = await api(`/users/${profile.id}/follow`, { method: social.isFollowing ? 'DELETE' : 'POST' });
      if (revision === profileRevision.current) setSocial(result);
      refreshUser().catch(() => {});
    } catch (failure) { if (revision === profileRevision.current) setActionError(failure.message); }
    finally { mutationLock.current = false; if (revision === profileRevision.current) setBusy(''); }
  }

  async function changeBlock() {
    if (mutationLock.current || !profile || ownProfile) return;
    mutationLock.current = true; setBusy('block'); setActionError('');
    const revision = profileRevision.current;
    try {
      const result = await api(`/users/${profile.id}/block`, { method: blocked ? 'DELETE' : 'POST' });
      if (revision !== profileRevision.current) return;
      setSocial((current) => ({ ...current, ...result, ...(result.isBlocked ? { isFollowing: false } : {}) }));
      setConfirmBlock(false);
      refreshUser().catch(() => {});
      // Refresh authoritative counts after removal of any follow relationship.
      const relationship = await api(`/users/${profile.id}/social`);
      if (revision === profileRevision.current) setSocial(relationship);
    } catch (failure) { if (revision === profileRevision.current) setActionError(failure.message); }
    finally { mutationLock.current = false; if (revision === profileRevision.current) setBusy(''); }
  }

  const back = () => router.canGoBack() ? router.back() : router.replace('/discover');
  const openPeople = (kind) => router.push({ pathname: '/people', params: { userId: profile.id, kind, name: profile.displayName } });
  const profileHeader = profile ? <View style={{ gap: 24 }}>
    <View style={s.identity}><View style={layout.between}><Avatar user={profile} size={92} /><View style={s.rank}><Icon name="compass" size={15} color={c.green} /><Text variant="caption" style={{ color: c.green }}>{profile.rank}</Text></View></View><View style={{ gap: 4 }}><Text variant="title">{profile.displayName}</Text><Text style={{ color: c.muted }}>@{profile.username}</Text></View><Text style={{ color: profile.bio ? c.text : c.muted }}>{profile.bio || 'No bio yet. A whole world to discover.'}</Text></View>
    <View style={s.stats}><Stat value={profile.counts?.posts ?? 0} label="Posts" /><Stat value={social?.followerCount ?? profile.followerCount} label="Followers" onPress={() => openPeople('followers')} /><Stat value={social?.followingCount ?? profile.followingCount} label="Following" onPress={() => openPeople('following')} /></View>
    {ownProfile ? <Button title="Edit your profile" variant="secondary" icon="edit-2" onPress={() => router.push('/edit-profile')} /> : blocked ? <View style={s.blocked}><Icon name="slash" color={c.muted} /><Text variant="label">You’ve blocked this explorer.</Text><Text variant="caption">Their posts and interactions are hidden. You can change this whenever you like.</Text><Button title="Unblock explorer" variant="secondary" loading={busy === 'block'} disabled={!!busy} onPress={changeBlock} /></View> : <Button title={social?.isFollowing ? 'Following' : 'Follow their discoveries'} variant={social?.isFollowing ? 'secondary' : 'primary'} icon={social?.isFollowing ? 'check' : 'user-plus'} loading={busy === 'follow'} disabled={!!busy} onPress={toggleFollow} />}
    <Notice message={actionError} />
    {reportSent && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Thank you. Your report has been submitted for review.</Text>}
    <View style={s.contribution}><View style={layout.row}><Icon name="award" size={21} color={c.green} /><View style={{ flex: 1, gap: 3 }}><Text variant="label">{profile.reputationScore} contribution points</Text><Text variant="caption">Useful contributions. Separate from popularity.</Text></View></View>{profile.badges?.length > 0 && <View style={layout.wrap}>{profile.badges.map((badge) => <View key={badge} style={s.badge}><Text variant="caption" style={{ color: c.green }}>{friendly(badge)}</Text></View>)}</View>}</View>
    {profile.interests?.length > 0 && <View style={{ gap: 12 }}><Text variant="eyebrow">DRAWN TO</Text><View style={layout.wrap}>{profile.interests.map((interest) => <View key={interest} style={s.interest}><Text variant="caption">{friendly(interest)}</Text></View>)}</View></View>}
    {!blocked && <View style={{ gap: 11 }}><Button title={ownProfile ? 'Your collections' : 'Explore public collections'} variant="secondary" icon="layers" onPress={() => router.push({ pathname: '/collections', params: { userId: profile.id, name: profile.displayName } })} />{!ownProfile && <Button title="Message this explorer" variant="secondary" icon="message-circle" onPress={() => router.push({ pathname: '/conversation/new', params: { participantId: profile.id, username: profile.username } })} />}</View>}
    {!blocked && <View style={layout.row}>{['All posts', 'Experiences', 'Reposts'].map((item) => <Chip key={item} label={item} selected={tab === item} onPress={() => setTab(item)} style={{ flex: 1 }} />)}</View>}
  </View> : null;
  const footer = !ownProfile && !blocked ? <Button title="Block this explorer" variant="quiet" icon="slash" disabled={!!busy} onPress={() => { setActionError(''); setConfirmBlock(true); }} /> : null;

  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}>
    <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 14 }}><Header title="An explorer’s corner" onBack={back} action={!ownProfile && profile ? <IconButton name="flag" label="Report this explorer" onPress={() => setReportOpen(true)} /> : undefined} /></View>
    {loading ? <View style={s.loading}><ActivityIndicator color={c.green} /><Text variant="caption">Getting to know this explorer…</Text></View> : error ? <View style={{ padding: 24 }}><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} /></View> : profile && (blocked ? <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 10 }}>{profileHeader}</ScrollView> : <ProfileStories userId={profile.id} tab={tab} header={profileHeader} footer={footer} />)}
    <ReportSheet visible={reportOpen} targetType="user" targetId={profile?.id} onClose={(sent) => { setReportOpen(false); if (sent) setReportSent(true); }} />
    <Modal visible={confirmBlock} transparent animationType="fade" onRequestClose={() => { if (!busy) setConfirmBlock(false); }}>
      <SafeAreaView style={s.scrim}><ScrollView contentContainerStyle={s.modalScroll}><View style={s.modal} accessibilityViewIsModal><View style={layout.between}><Icon name="slash" color={c.green} size={27} /><IconButton name="x" label="Cancel blocking" disabled={!!busy} onPress={() => setConfirmBlock(false)} /></View><Text variant="heading">Block @{profile?.username}?</Text><Text style={{ color: c.muted }}>Your posts and interactions will be hidden from each other. Any follow connection will be removed. You can unblock them later.</Text><Notice message={actionError} /><Button title="Block explorer" icon="slash" loading={busy === 'block'} onPress={changeBlock} /><Button title="Keep exploring" variant="quiet" disabled={!!busy} onPress={() => setConfirmBlock(false)} /></View></ScrollView></SafeAreaView>
    </Modal>
  </Screen>;
}

// Mount only after the author is known, so the initial request cannot fetch a
// general feed while the public profile is still loading.
function ProfileStories({ userId, tab, header, footer }) {
  const { colors: c } = useTheme();
  const feed = usePosts(tab === 'Reposts' ? { repostedBy: userId } : { authorId: userId, ...(tab === 'Experiences' ? { type: 'experience' } : {}) });
  return <FlatList data={feed.posts} keyExtractor={(post) => post.id} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: 32 }} initialNumToRender={3} windowSize={7} ListHeaderComponent={<View style={{ gap: 20, paddingBottom: 20 }}>{header}<Notice message={feed.error} onRetry={feed.refresh} /></View>} numColumns={3} columnWrapperStyle={{ gap: 3 }} renderItem={({ item }) => <PostTile post={item} />} ItemSeparatorComponent={() => <View style={{ height: 3 }} />} refreshing={feed.loading && feed.posts.length > 0} onRefresh={feed.refresh} ListEmptyComponent={feed.loading ? <View style={{ padding: 36 }}><ActivityIndicator color={c.green} /></View> : !feed.error ? <EmptyState compact icon={tab === 'Experiences' ? 'sun' : 'camera'} title="Their next story is still ahead." description={tab === 'Experiences' ? 'Experiences this explorer shares will appear here.' : 'Posts from this explorer will find a home here.'} /> : null} ListFooterComponent={<View style={{ gap: 18, paddingTop: 22 }}>{!!feed.cursor && <Button title="More stories" variant="secondary" loading={feed.loadingMore} onPress={feed.more} />}{footer}</View>} />;
}

function Stat({ value = 0, label, onPress }) {
  const { colors: c } = useTheme();
  const content = <><Text style={{ fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: c.ink }}>{value}</Text><Text variant="caption">{label}</Text></>;
  const style = { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 };
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`${value} ${label}`} onPress={onPress} style={style}>{content}</Pressable> : <View style={style}>{content}</View>;
}

const styles = (c) => ({
  loading: { paddingVertical: 42, alignItems: 'center', gap: 13 }, identity: { gap: 19 },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.softGreen, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  stats: { flexDirection: 'row', paddingVertical: 15, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 23 },
  contribution: { gap: 13, paddingVertical: 21, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line },
  badge: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: c.softGreen }, interest: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, backgroundColor: c.subtle },
  blocked: { gap: 14, padding: 22, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  scrim: { flex: 1, backgroundColor: c.photoScrim }, modalScroll: { flexGrow: 1, justifyContent: 'center', padding: 24 }, modal: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 24, borderRadius: 26, backgroundColor: c.background, gap: 18 },
});
