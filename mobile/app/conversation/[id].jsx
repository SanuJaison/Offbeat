import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, EmptyState, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import SharedReference from '../../src/components/messages/SharedReference';
import ReportSheet from '../../src/components/posts/ReportSheet';
import { api } from '../../src/lib/api';
import { getMessages, markConversationRead, mergeMessages, messageKey, otherParticipant, sendMessage } from '../../src/lib/messages';
import { useSession } from '../../src/session/SessionProvider';
import { useRealtime } from '../../src/session/RealtimeProvider';
import { fonts, useTheme, useThemedStyles } from '../../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function Conversation() {
  const params = useLocalSearchParams(); const id = first(params.id);
  const sharedPostId = first(params.sharedPostId); const sharedSpotId = sharedPostId ? undefined : first(params.sharedSpotId);
  const { user } = useSession(); const { connected, connectionVersion, subscribe } = useRealtime();
  const { colors: c, scheme } = useTheme(); const s = useThemedStyles(styles);
  const [conversation, setConversation] = useState(null); const [messages, setMessages] = useState([]); const [cursor, setCursor] = useState(null);
  const [draft, setDraft] = useState(''); const [attachment, setAttachment] = useState(null); const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [loading, setLoading] = useState(true); const [moreBusy, setMoreBusy] = useState(false); const [sending, setSending] = useState(false);
  const [error, setError] = useState(''); const [sendError, setSendError] = useState(''); const [denied, setDenied] = useState(false);
  const [attempt, setAttempt] = useState(0); const [newMessages, setNewMessages] = useState(false); const [toolsOpen, setToolsOpen] = useState(false); const [reportOpen, setReportOpen] = useState(false); const [reported, setReported] = useState(false);
  const list = useRef(null); const revision = useRef(0); const currentId = useRef(id); currentId.current = id;
  const requests = useRef(new Set()); const moreLock = useRef(false); const sendLock = useRef(false); const nearNewest = useRef(true); const lastRead = useRef(''); const draftKey = useRef(messageKey()); const focused = useRef(false);
  const person = otherParticipant(conversation, user?.id);
  const read = useCallback(async (messageId) => {
    if (!messageId || !focused.current || !nearNewest.current || AppState.currentState !== 'active' || lastRead.current === messageId) return;
    lastRead.current = messageId;
    try { const result = await markConversationRead(id, messageId); if (currentId.current === id && focused.current) setConversation(result.conversation); }
    catch { if (lastRead.current === messageId) lastRead.current = ''; }
  }, [id]);
  useEffect(() => {
    setConversation(null); setMessages([]); setCursor(null); setDraft(''); setSendError(''); setDenied(false); setToolsOpen(false); setReported(false); setNewMessages(false); lastRead.current = ''; nearNewest.current = true; draftKey.current = messageKey();
  }, [id]);
  useEffect(() => {
    const controller = new AbortController(); setAttachment(null); setAttachmentLoading(!!(sharedPostId || sharedSpotId));
    if (sharedPostId || sharedSpotId) api(sharedPostId ? `/posts/${encodeURIComponent(sharedPostId)}` : `/spots/${encodeURIComponent(sharedSpotId)}`, { signal: controller.signal }).then((data) => { if (!controller.signal.aborted) setAttachment(data); }).catch((failure) => { if (!controller.signal.aborted) setSendError(failure.message); }).finally(() => { if (!controller.signal.aborted) setAttachmentLoading(false); });
    return () => controller.abort();
  }, [id, sharedPostId, sharedSpotId]);
  useFocusEffect(useCallback(() => {
    const current = ++revision.current; focused.current = true;
    const controller = new AbortController(); requests.current.add(controller); moreLock.current = true; setLoading(true); setMoreBusy(false); setError(''); setCursor(null);
    getMessages(id, {}, { signal: controller.signal }).then((data) => {
      if (current !== revision.current) return;
      setConversation(data.conversation); setDenied(false); setMessages((previous) => mergeMessages(previous, data.messages)); setCursor(data.nextCursor); read(data.messages[0]?.id);
    }).catch((failure) => { if (current !== revision.current || controller.signal.aborted) return; setError(failure.message); if ([403, 404].includes(failure.status)) { setDenied(true); setMessages([]); setConversation(null); } }).finally(() => { requests.current.delete(controller); if (current === revision.current) { setLoading(false); moreLock.current = false; } });
    const unsubscribeMessage = subscribe('message:new', ({ message, conversation: nextConversation }) => {
      if (message?.conversationId !== id || current !== revision.current || AppState.currentState !== 'active') return;
      setMessages((previous) => mergeMessages(previous, [message])); if (nextConversation) setConversation(nextConversation);
      if (nearNewest.current) { list.current?.scrollToOffset({ offset: 0, animated: true }); read(message.id); } else setNewMessages(true);
    });
    const unsubscribeRead = subscribe('conversations:read', ({ conversation: next }) => { if (next?.id === id && current === revision.current) setConversation(next); });
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') setAttempt((value) => value + 1); });
    return () => { focused.current = false; revision.current++; requests.current.forEach((request) => request.abort()); requests.current.clear(); unsubscribeMessage(); unsubscribeRead(); appState.remove(); moreLock.current = false; };
  }, [id, attempt, connectionVersion, subscribe, read]));
  async function more() {
    if (!cursor || moreLock.current) return; const current = revision.current; const controller = new AbortController(); requests.current.add(controller); moreLock.current = true; setMoreBusy(true); setError('');
    try { const data = await getMessages(id, { cursor }, { signal: controller.signal }); if (current === revision.current) { setMessages((previous) => mergeMessages(previous, data.messages)); setCursor(data.nextCursor); } }
    catch (failure) { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }
    finally { requests.current.delete(controller); if (current === revision.current) { moreLock.current = false; setMoreBusy(false); } }
  }
  async function send() {
    if (sendLock.current || denied || !conversation || (!draft.trim() && !attachment) || attachmentLoading) return;
    const targetId = id; sendLock.current = true; setSending(true); setSendError('');
    const body = { content: draft.trim(), clientMessageId: draftKey.current, ...(attachment?.post ? { sharedPostId: attachment.post.id } : attachment?.spot ? { sharedSpotId: attachment.spot.id } : {}) };
    try {
      const result = await sendMessage(targetId, body);
      if (currentId.current !== targetId) return;
      setMessages((previous) => mergeMessages(previous, [result.message])); setConversation(result.conversation); setDraft(''); setAttachment(null); draftKey.current = messageKey();
      // Removing a draft link keeps reconnects and reloads from sending or reattaching it.
      if (sharedPostId || sharedSpotId) router.setParams({ sharedPostId: '', sharedSpotId: '' });
      nearNewest.current = true; setNewMessages(false); list.current?.scrollToOffset({ offset: 0, animated: true }); read(result.message.id);
    } catch (failure) { if (currentId.current === targetId) { setSendError(failure.message); if (failure.code === 'conversation_blocked') { setDenied(true); setMessages([]); } else if ([403, 404].includes(failure.status)) setAttempt((value) => value + 1); } }
    finally { sendLock.current = false; setSending(false); }
  }
  const newest = () => { nearNewest.current = true; setNewMessages(false); list.current?.scrollToOffset({ offset: 0, animated: true }); read(messages[0]?.id); };
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}>
    <View style={s.header}><IconButton name="arrow-left" label="Go back to conversations" onPress={() => router.dismissTo('/messages')} /><Pressable disabled={!person?.username} accessibilityRole="button" accessibilityLabel={`View ${person?.displayName || 'explorer'}’s profile`} onPress={() => router.push(`/user/${encodeURIComponent(person.username)}`)} style={[layout.row, { flex: 1, gap: 10 }]}><Avatar user={person} size={42} /><View style={{ flex: 1 }}><Text variant="label" numberOfLines={1}>{person?.displayName || 'Your conversation'}</Text><Text variant="caption" style={{ fontSize: 10 }}>{connected ? 'Private conversation · live updates' : 'Private conversation'}</Text></View></Pressable><IconButton name="more-horizontal" label="Conversation options" onPress={() => setToolsOpen(!toolsOpen)} /></View>
    {toolsOpen && person && <View style={s.options}><Text variant="caption">Manage your contact with @{person.username}.</Text><View style={layout.row}><Button title="View profile" variant="secondary" icon="user" style={{ flex: 1, minHeight: 44, paddingVertical: 9, paddingHorizontal: 12 }} onPress={() => router.push(`/user/${encodeURIComponent(person.username)}`)} /><Button title="Report" variant="secondary" icon="flag" style={{ flex: 1, minHeight: 44, paddingVertical: 9, paddingHorizontal: 12 }} onPress={() => { setReportOpen(true); setToolsOpen(false); }} /></View></View>}
    {(error || reported) && <View style={{ paddingHorizontal: 20, paddingVertical: 8 }}><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{reported && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Your report has been sent privately.</Text>}</View>}
    {loading && !messages.length ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={c.green} /></View> : <FlatList ref={list} inverted data={messages} keyExtractor={(message) => message.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingVertical: 22, gap: 12 }} renderItem={({ item }) => <MessageBubble message={item} own={item.sender?.id === user?.id} />} onScroll={(event) => { nearNewest.current = event.nativeEvent.contentOffset.y < 80; if (nearNewest.current) { setNewMessages(false); read(messages[0]?.id); } }} scrollEventThrottle={100} onContentSizeChange={() => { if (nearNewest.current) list.current?.scrollToOffset({ offset: 0, animated: false }); }} ListEmptyComponent={!error ? <EmptyState compact icon="message-circle" title="Every good plan starts somewhere." description={`Say hello${person?.displayName ? ` to ${person.displayName}` : ''}, ask for a local tip, or share a discovery.`} /> : null} ListFooterComponent={cursor ? <Button title="Earlier messages" variant="quiet" loading={moreBusy} onPress={more} /> : null} initialNumToRender={20} windowSize={9} />}
    {newMessages && <Button title="New messages" icon="arrow-down" variant="lime" onPress={newest} style={{ alignSelf: 'center', minHeight: 44, marginBottom: 10, paddingVertical: 9 }} />}
    <View style={s.composer}><Notice message={sendError} />{attachmentLoading && <Text variant="caption">Preparing your shared discovery…</Text>}{attachment && <View style={layout.row}><View style={{ flex: 1 }}><SharedReference post={attachment.post} spot={attachment.spot} disabled compact /></View><IconButton name="x" label="Remove shared discovery" disabled={sending} onPress={() => { setAttachment(null); draftKey.current = messageKey(); router.setParams({ sharedPostId: '', sharedSpotId: '' }); }} /></View>}{denied ? <Text variant="caption" style={{ textAlign: 'center' }}>This conversation is unavailable. You can manage contacts from their profile.</Text> : <View style={[layout.row, { alignItems: 'flex-end' }]}><TextInput accessibilityLabel="Your message" value={draft} editable={!sending && !!conversation} onChangeText={(value) => { setDraft(value); draftKey.current = messageKey(); setSendError(''); }} placeholder="A hello, a tip, a little plan…" placeholderTextColor={c.muted} selectionColor={c.green} keyboardAppearance={scheme} multiline maxLength={3000} style={s.input} /><Pressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: sending || !conversation || (!draft.trim() && !attachment) || attachmentLoading, busy: sending }} disabled={sending || !conversation || (!draft.trim() && !attachment) || attachmentLoading} onPress={send} style={[s.send, (!conversation || (!draft.trim() && !attachment) || attachmentLoading) && { opacity: 0.45 }]}>{sending ? <ActivityIndicator color={c.onAccent} /> : <Icon name="arrow-up" color={c.onAccent} size={23} />}</Pressable></View>}{draft.length > 2800 && <Text variant="caption" style={{ textAlign: 'right' }}>{draft.length}/3000</Text>}</View>
    <ReportSheet visible={reportOpen} targetType="user" targetId={person?.id} onClose={(sent) => { setReportOpen(false); if (sent) setReported(true); }} />
  </Screen>;
}
function MessageBubble({ message, own }) {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles); const date = new Date(message.createdAt);
  return <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '89%', gap: 5 }}><View style={[s.bubble, own ? s.outgoing : s.incoming]}>{!!message.content && <Text selectable style={{ color: own ? c.onAccent : c.text, fontSize: 14, lineHeight: 22 }}>{message.content}</Text>}{(message.sharedPost || message.sharedSpot) && <SharedReference post={message.sharedPost} spot={message.sharedSpot} compact />}{(message.sharedUnavailable || (!message.content && !message.sharedPost && !message.sharedSpot)) && <Text variant="caption" style={{ color: own ? c.onAccent : c.muted }}>This shared discovery is no longer available.</Text>}</View><Text variant="caption" style={{ alignSelf: own ? 'flex-end' : 'flex-start', fontSize: 9, paddingHorizontal: 3 }}>{Number.isFinite(date.getTime()) ? `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}</Text></View>;
}
const styles = (c) => ({ header: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: c.line }, options: { padding: 18, gap: 12, borderBottomWidth: 1, borderBottomColor: c.line }, bubble: { paddingHorizontal: 15, paddingVertical: 12, borderRadius: 20, gap: 9, minWidth: 58 }, outgoing: { backgroundColor: c.lime, borderBottomRightRadius: 6 }, incoming: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderBottomLeftRadius: 6 }, composer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.background, gap: 10 }, input: { flex: 1, minWidth: 0, minHeight: 50, maxHeight: 144, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, color: c.text, fontFamily: fonts.regular, fontSize: 14, textAlignVertical: 'top' }, send: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime } });
