import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, EmptyState, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { api } from '../src/lib/api';
import { fonts, useTheme, useThemedStyles } from '../src/theme';

const eventIcons = { spot: 'map-pin', experience: 'sun', photo: 'camera', helpful: 'thumbs-up', confirmed_visit: 'check-circle' };
const dateLabel = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const signedPoints = (points) => `${points > 0 ? '+' : ''}${points}`;
const friendly = (value) => value.replace(/[-_]/g, ' ').replace(/^./, (letter) => letter.toUpperCase());

export default function Reputation() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [summary, setSummary] = useState(null);
  const [events, setEvents] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [policyOpen, setPolicyOpen] = useState(false);
  const revision = useRef(0);
  const requests = useRef(new Set());
  const busy = useRef(false);

  useFocusEffect(useCallback(() => {
    const current = ++revision.current;
    const controller = new AbortController();
    requests.current.add(controller);
    busy.current = true;
    setLoading(true); setLoadingMore(false); setError(''); setCursor(null);
    api('/users/me/reputation?limit=20', { signal: controller.signal })
      .then((data) => {
        if (current !== revision.current || controller.signal.aborted) return;
        setSummary(data); setEvents(data.events); setCursor(data.nextCursor);
      })
      .catch((failure) => { if (current === revision.current && !controller.signal.aborted) setError(failure.message); })
      .finally(() => {
        requests.current.delete(controller);
        if (current === revision.current && !controller.signal.aborted) { busy.current = false; setLoading(false); }
      });
    return () => { revision.current += 1; for (const request of requests.current) request.abort(); requests.current.clear(); busy.current = false; };
  }, [version]));

  const refresh = () => setVersion((value) => value + 1);
  async function more() {
    if (!cursor || busy.current) return;
    const current = revision.current;
    const controller = new AbortController();
    requests.current.add(controller);
    busy.current = true; setLoadingMore(true); setError('');
    try {
      const data = await api(`/users/me/reputation?limit=20&cursor=${encodeURIComponent(cursor)}`, { signal: controller.signal });
      if (current !== revision.current || controller.signal.aborted) return;
      setSummary(data);
      setEvents((existing) => { const ids = new Set(existing.map((event) => event.id)); return [...existing, ...data.events.filter((event) => !ids.has(event.id))]; });
      setCursor(data.nextCursor);
    } catch (failure) { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }
    finally {
      requests.current.delete(controller);
      if (current === revision.current) { busy.current = false; setLoadingMore(false); }
    }
  }

  const header = <View style={{ gap: 26, paddingBottom: 22 }}>
    <Header title="Your contributions" onBack={() => router.canGoBack() ? router.back() : router.replace('/profile')} />
    <View style={{ gap: 11 }}>
      <Text variant="eyebrow" style={{ color: c.green }}>CURIOSITY LEAVES A MARK</Text>
      <Text variant="title">Good finds.{'\n'}Lasting contributions.</Text>
      <Text style={{ color: c.muted }}>A clear record of what you share and how it helps the community.</Text>
    </View>
    <Notice message={error} onRetry={refresh} />
    {loading && !summary ? <View style={s.loading}><ActivityIndicator color={c.green} /><Text variant="caption">Opening your contribution history…</Text></View> : null}
    {!!summary && <>
      <ScoreCard summary={summary} />
      <Badges earned={summary.badges} definitions={summary.policy.badges} />
      <View style={s.policy}>
        <Pressable accessibilityRole="button" accessibilityLabel="How contribution points work" accessibilityState={{ expanded: policyOpen }} aria-expanded={policyOpen} onPress={() => setPolicyOpen((value) => !value)} style={({ pressed }) => [s.policyToggle, pressed && { opacity: 0.7 }]}>
          <View style={s.policyIcon}><Icon name="sliders" color={c.green} /></View>
          <View style={{ flex: 1, gap: 3 }}><Text variant="label">How points work</Text><Text variant="caption">The rules, limits and ranks. In the open.</Text></View>
          <Icon name={policyOpen ? 'chevron-up' : 'chevron-down'} size={19} color={c.muted} />
        </Pressable>
        {policyOpen && <Policy policy={summary.policy} rank={summary.rank} />}
      </View>
      <View style={{ gap: 7 }}><View style={layout.row}><Text variant="heading" style={{ flex: 1 }}>Your history</Text><Icon name="lock" size={16} color={c.muted} /></View><Text variant="caption">Only you can see this history. Your score, rank and earned badges appear on your profile.</Text></View>
    </>}
  </View>;

  return <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}>
    <FlatList
      data={events} keyExtractor={(event) => event.id}
      contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }}
      ListHeaderComponent={header}
      renderItem={({ item }) => <ContributionEvent event={item} />}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      initialNumToRender={10} windowSize={7}
      refreshing={loading && !!summary} onRefresh={refresh}
      ListEmptyComponent={!loading && !!summary && !error ? <EmptyState icon="compass" title="Your next contribution starts here." description="Points you earn will appear here, along with any later reversals. Your score follows the published rules." action={<Button title="Find somewhere to share" variant="secondary" onPress={() => router.push('/explore')} />} /> : null}
      ListFooterComponent={!!cursor ? <Button title="Earlier contributions" variant="secondary" loading={loadingMore} onPress={more} style={{ marginTop: 22 }} /> : null}
    />
  </Screen>;
}

function ScoreCard({ summary }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const { score, rank, nextRank, policy } = summary;
  const currentThreshold = [...policy.ranks].sort((a, b) => a.minScore - b.minScore).filter((item) => item.minScore <= score).at(-1)?.minScore ?? 0;
  const progress = nextRank ? Math.max(0, Math.min(1, (score - currentThreshold) / Math.max(1, nextRank.minScore - currentThreshold))) : 1;
  const progressText = nextRank ? `${nextRank.remaining} points to ${nextRank.title}` : 'You’ve reached the highest current rank.';
  const progressValue = nextRank ? Math.min(nextRank.minScore, Math.max(currentThreshold, score)) : score;
  return <View style={s.hero}>
    <View style={layout.between}><View style={{ flex: 1, gap: 8 }}><Text variant="eyebrow" style={{ color: c.brandMuted }}>CONTRIBUTION POINTS</Text><Text style={s.score} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{score}</Text></View><View style={s.heroIcon}><Icon name="award" size={34} color={c.lime} /></View></View>
    <View style={{ alignItems: 'flex-start' }}><View style={s.rank}><Text variant="label" style={{ color: c.lime }}>{rank}</Text></View></View>
    <View style={s.progressSection}>
      <Text variant="label" style={{ color: c.onBrand }}>{progressText}</Text>
      {!!nextRank && <View accessible accessibilityRole="progressbar" accessibilityLabel={`Progress toward ${nextRank.title}`} accessibilityValue={{ min: currentThreshold, max: nextRank.minScore, now: progressValue, text: `${score} points. ${progressText}.` }} aria-valuemin={currentThreshold} aria-valuemax={nextRank.minScore} aria-valuenow={progressValue} aria-valuetext={`${score} points. ${progressText}.`} style={s.progressTrack}><View style={[s.progressFill, { width: `${progress * 100}%` }]} /></View>}
      <Text variant="caption" style={{ color: c.brandMuted }}>Contribution history is one signal. A score or title does not guarantee accuracy, safety or expertise.</Text>
    </View>
  </View>;
}

function Badges({ earned, definitions }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const byId = new Map(definitions.map((badge) => [badge.id, badge]));
  return <View style={{ gap: 14 }}>
    <Text variant="heading">A few things to be proud of.</Text>
    {earned.length > 0 ? earned.map((id) => {
      const badge = byId.get(id);
      return <View key={id} style={s.badge}><View style={s.badgeIcon}><Icon name="award" color={c.green} size={23} /></View><View style={{ flex: 1, gap: 4 }}><Text variant="label">{badge?.title || friendly(id)}</Text>{!!badge?.description && <Text variant="caption">{badge.description}</Text>}</View><Icon name="check" size={16} color={c.green} /></View>;
    }) : <View style={s.noBadges}><Icon name="award" color={c.muted} /><Text variant="caption" style={{ flex: 1 }}>No badges yet. Earned achievements will appear here as your contributions grow.</Text></View>}
  </View>;
}

function Policy({ policy, rank }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const limits = [
    ['contributionPostsPerDay', (value) => `Up to ${value} posts can earn contribution points each day.`],
    ['photosPerPost', (value) => `Up to ${value} photos per post can earn photo points.`],
    ['helpfulVotesPerVoterAuthorPerDay', (value) => `Up to ${value} helpful votes from the same person to the same author can earn points each day.`],
    ['helpfulVotesReceivedPerDay', (value) => `Up to ${value} helpful votes received can earn points each day.`],
    ['confirmedVisitRewardsPerSpot', (value) => `Location-confirmed visits can earn a reward ${value === 1 ? 'once' : `${value} times`} per place.`],
  ].filter(([key]) => Number.isFinite(policy.limits[key]));
  return <View style={s.policyBody}>
    <Text style={{ color: c.muted, fontSize: 14 }}>Likes and follows do not award reputation points. A published contribution is not necessarily independently reviewed.</Text>
    <View style={{ gap: 18 }}>
      {policy.scores.map((rule) => <View key={rule.id} style={{ gap: 6 }}><View style={[layout.between, { alignItems: 'flex-start' }]}><Text variant="label" style={{ flex: 1 }}>{rule.label}</Text><Text variant="label" style={{ color: c.green }}>{signedPoints(rule.points)} points</Text></View><Text variant="caption">{rule.description}</Text></View>)}
    </View>
    <View style={s.ruleSection}><Text variant="label">Fair limits</Text>{limits.map(([key, describe]) => <View key={key} style={[layout.row, { alignItems: 'flex-start', gap: 9 }]}><View style={s.dot} /><Text variant="caption" style={{ flex: 1 }}>{describe(policy.limits[key])}</Text></View>)}</View>
    <View style={s.ruleSection}><Text variant="label">The ranks</Text>{policy.ranks.map((item) => <View key={item.title} style={[layout.between, { gap: 8 }]}><View style={[layout.row, { flex: 1, gap: 7 }]}>{rank === item.title && <Icon name="arrow-right" size={14} color={c.green} />}<Text variant="caption" style={{ flexShrink: 1, color: rank === item.title ? c.green : c.text }}>{item.title}</Text></View><Text variant="caption">{item.minScore} points</Text></View>)}</View>
    <View style={s.ruleSection}><Text variant="label">Achievements to discover</Text>{policy.badges.map((badge) => <View key={badge.id} style={{ gap: 4 }}><Text variant="caption" style={{ color: c.text }}>{badge.title}</Text><Text variant="caption">{badge.description}</Text></View>)}</View>
    {policy.notes.length > 0 && <View style={s.ruleSection}>{policy.notes.map((note, index) => <Text key={`${index}-${note}`} variant="caption">{note}</Text>)}</View>}
    <Text variant="caption" style={{ fontSize: 10 }}>Policy {String(policy.version)}</Text>
  </View>;
}

function ContributionEvent({ event }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const reversed = !event.active;
  const canOpen = event.active && !!event.postId;
  const content = <>
    <View style={[s.eventIcon, reversed && { backgroundColor: c.subtle }]}><Icon name={reversed ? 'rotate-ccw' : eventIcons[event.kind] || 'award'} size={19} color={reversed ? c.muted : c.green} /></View>
    <View style={{ flex: 1, gap: 6 }}>
      <View style={[layout.between, { alignItems: 'flex-start', gap: 10 }]}><Text variant="label" style={{ flex: 1 }}>{event.label}</Text><Text variant="label" style={{ color: reversed ? c.muted : c.green, textDecorationLine: reversed ? 'line-through' : 'none' }}>{signedPoints(event.points)}</Text></View>
      <Text variant="caption">{dateLabel(event.createdAt)}</Text>
      {reversed && <View style={{ gap: 4 }}><Text variant="caption" style={{ color: c.orange }}>Reversed · no longer counted</Text>{!!event.reversalReason && <Text variant="caption">{event.reversalReason}</Text>}{!!event.reversedAt && <Text variant="caption">Updated {dateLabel(event.reversedAt)}</Text>}</View>}
      {canOpen && <View style={[layout.row, { gap: 5 }]}><Text variant="caption" style={{ color: c.green }}>View contribution</Text><Icon name="arrow-up-right" size={13} color={c.green} /></View>}
    </View>
  </>;
  return canOpen ? <Pressable accessibilityRole="button" accessibilityLabel={`${event.label}, ${signedPoints(event.points)} points, ${dateLabel(event.createdAt)}. View contribution.`} onPress={() => router.push(`/post/${encodeURIComponent(event.postId)}`)} style={({ pressed }) => [s.event, pressed && { opacity: 0.7 }]}>{content}</Pressable> : <View style={s.event}>{content}</View>;
}

const styles = (c) => ({
  loading: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  hero: { backgroundColor: c.brandSurface, borderRadius: 28, padding: 25, gap: 19 },
  score: { fontFamily: fonts.display, fontSize: 58, lineHeight: 66, letterSpacing: -2.4, color: c.lime },
  heroIcon: { width: 70, height: 70, borderRadius: 24, borderWidth: 1, borderColor: c.brandBorder, backgroundColor: c.brandOverlay, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  rank: { borderWidth: 1, borderColor: c.brandBorder, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  progressSection: { gap: 13, paddingTop: 19, borderTopWidth: 1, borderTopColor: c.brandBorder },
  progressTrack: { height: 7, backgroundColor: c.brandBorder, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: c.lime, borderRadius: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: c.softGreen, padding: 16, borderRadius: 20 },
  badgeIcon: { width: 45, height: 45, borderRadius: 16, backgroundColor: c.surface, justifyContent: 'center', alignItems: 'center' },
  noBadges: { flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 1, borderColor: c.line, borderRadius: 20, padding: 18 },
  policy: { borderWidth: 1, borderColor: c.line, borderRadius: 22, backgroundColor: c.surface, overflow: 'hidden' },
  policyToggle: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 18, minHeight: 88 },
  policyIcon: { width: 40, height: 40, backgroundColor: c.softGreen, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  policyBody: { borderTopWidth: 1, borderTopColor: c.line, padding: 20, gap: 23 },
  ruleSection: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 18, gap: 12 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: c.muted, marginTop: 7 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: 13, padding: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 21 },
  eventIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center' },
});
