import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Avatar, Button, EmptyState, Field, Icon, Notice, Text, layout } from '../ui';
import ReportSheet from './ReportSheet';
import { api } from '../../lib/api';
import { shortDate } from '../../lib/posts';
import { useSession } from '../../session/SessionProvider';
import { useTheme } from '../../theme';

function mergeComments(previous, incoming) {
  const indexed = new Map(previous.map((comment) => [comment.id, comment]));
  incoming.forEach((comment) => indexed.set(comment.id, comment));
  return [...indexed.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
function threaded(comments) {
  const ids = new Set(comments.map((comment) => comment.id));
  const children = new Map();
  comments.forEach((comment) => { const parent = ids.has(comment.parentCommentId) ? comment.parentCommentId : null; children.set(parent, [...(children.get(parent) || []), comment]); });
  const result = []; const visited = new Set();
  const walk = (parent) => (children.get(parent) || []).forEach((comment) => { if (visited.has(comment.id)) return; visited.add(comment.id); result.push(comment); walk(comment.id); });
  walk(null); return result;
}
export default function CommentThread({ postId, onCountChange }) {
  const { colors: c } = useTheme();
  const { user } = useSession();
  const [comments, setComments] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [reply, setReply] = useState(null);
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [removeId, setRemoveId] = useState(null);
  const [reportId, setReportId] = useState(null);
  const [reported, setReported] = useState(false);
  const ordered = useMemo(() => threaded(comments), [comments]);
  useFocusEffect(useCallback(() => {
    let active = true; setLoading(true); setError('');
    api(`/posts/${postId}/comments?limit=30`).then((data) => { if (active) { setComments(data.comments); setCursor(data.nextCursor); } }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [postId, attempt]));
  async function loadMore() { if (!cursor || moreBusy) return; setMoreBusy(true); setError(''); try { const data = await api(`/posts/${postId}/comments?limit=30&cursor=${encodeURIComponent(cursor)}`); setComments((current) => mergeComments(current, data.comments)); setCursor(data.nextCursor); } catch (err) { setError(err.message); } finally { setMoreBusy(false); } }
  async function send() {
    if (sending) return; if (!content.trim()) { setError('Add a thought before posting.'); return; }
    setSending(true); setError('');
    try { const data = await api(`/posts/${postId}/comments`, { method: 'POST', body: { content: content.trim(), ...(reply ? { parentCommentId: reply.id } : {}) } }); setComments((current) => mergeComments(current, [data.comment])); setContent(''); setReply(null); onCountChange?.(); }
    catch (err) { setError(err.message); } finally { setSending(false); }
  }
  async function like(comment) { if (actionBusy) return; setActionBusy(comment.id); setError(''); try { const data = await api(`/comments/${comment.id}/like`, { method: comment.isLiked ? 'DELETE' : 'POST' }); setComments((current) => mergeComments(current, [data.comment])); } catch (err) { setError(err.message); } finally { setActionBusy(''); } }
  async function remove(comment) { if (actionBusy) return; setActionBusy(comment.id); setError(''); try { await api(`/comments/${comment.id}`, { method: 'DELETE' }); setComments((current) => current.map((item) => item.id === comment.id ? { ...item, isDeleted: true, content: '', author: null } : item)); setRemoveId(null); if (reply?.id === comment.id) setReply(null); onCountChange?.(); } catch (err) { setError(err.message); } finally { setActionBusy(''); } }
  const editor = <View style={{ gap: 11, padding: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 19 }}>{reply && <View style={layout.between}><Text variant="caption" style={{ flex: 1 }}>Replying to @{reply.author?.username}</Text><Button title="Cancel" variant="quiet" disabled={sending} onPress={() => { setReply(null); setContent(''); }} style={{ minHeight: 44, paddingHorizontal: 5, paddingVertical: 0 }} /></View>}<Field label={reply ? 'Your reply' : 'Add to the conversation'} placeholder="A question, a useful tip, a little appreciation…" multiline value={content} onChangeText={setContent} maxLength={1500} editable={!sending} /><Button title={reply ? 'Post reply' : 'Post comment'} icon="arrow-up-right" onPress={send} loading={sending} /></View>;
  return <View style={{ gap: 18 }}><View style={layout.between}><Text variant="heading">A little conversation.</Text><Icon name="message-circle" color={c.green} /></View><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{reported && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Thanks. Your report has been sent privately.</Text>}{loading && !comments.length ? <ActivityIndicator color={c.green} /> : !comments.length ? <EmptyState compact icon="message-circle" title="Say the first hello." description="Ask a question or share a useful thought. Good discoveries get better together." /> : null}
    {ordered.map((comment) => <View key={comment.id} style={{ marginLeft: Math.min(comment.depth || 0, 2) * 13, gap: 10, paddingBottom: 17, borderBottomWidth: 1, borderBottomColor: c.line }}><View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}><Pressable accessibilityRole="button" accessibilityLabel={`View ${comment.author?.displayName || 'explorer'}’s profile`} disabled={!comment.author?.username} onPress={() => router.push(`/user/${encodeURIComponent(comment.author.username)}`)}><Avatar user={comment.author} size={32} /></Pressable><View style={{ flex: 1, gap: 6 }}><View style={layout.between}><Text variant="label" style={{ flex: 1, fontSize: 13 }}>{comment.isDeleted ? 'Comment removed' : comment.author?.displayName || 'Explorer'}</Text><Text variant="caption" style={{ fontSize: 10 }}>{shortDate(comment.createdAt)}</Text></View>{comment.parentCommentId && <Text variant="caption" style={{ fontSize: 10 }}>Reply{comments.find((item) => item.id === comment.parentCommentId)?.author?.username ? ` to @${comments.find((item) => item.id === comment.parentCommentId).author.username}` : ''}</Text>}<Text style={{ color: comment.isDeleted ? c.muted : c.text, fontSize: 14, lineHeight: 22 }}>{comment.isDeleted ? 'This comment was deleted. The replies remain part of the conversation.' : comment.content}</Text>{!comment.isDeleted && <View style={[layout.row, { flexWrap: 'wrap', gap: 12 }]}><Pressable accessibilityRole="button" accessibilityLabel={`Like comment, ${comment.likeCount || 0} likes`} accessibilityState={{ selected: !!comment.isLiked, disabled: !!actionBusy }} disabled={!!actionBusy} onPress={() => like(comment)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 }}>{actionBusy === comment.id ? <ActivityIndicator size="small" color={c.green} /> : <Icon name="heart" color={comment.isLiked ? c.green : c.muted} size={14} />}<Text variant="caption">{comment.likeCount || 0}</Text></Pressable>{comment.depth < 2 && <TextAction label="Reply" onPress={() => { setReply(comment); setContent(''); setError(''); }} disabled={sending} />}{comment.author?.id === user?.id ? <TextAction label="Delete" onPress={() => setRemoveId(comment.id)} disabled={!!actionBusy} /> : <TextAction label="Report" onPress={() => setReportId(comment.id)} />}</View>}</View></View>{reply?.id === comment.id && editor}{removeId === comment.id && <View style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: c.subtle }}><Text variant="label">Delete your comment?</Text><Text variant="caption">Replies will stay visible.</Text><Button title="Delete comment" loading={actionBusy === comment.id} onPress={() => remove(comment)} /><Button title="Keep it" variant="quiet" disabled={!!actionBusy} onPress={() => setRemoveId(null)} /></View>}</View>)}
    {cursor && <Button title="More of the conversation" variant="secondary" icon="arrow-down" loading={moreBusy} onPress={loadMore} />}{!reply && editor}
    <ReportSheet visible={!!reportId} targetType="comment" targetId={reportId} onClose={(sent) => { setReportId(null); if (sent) setReported(true); }} />
  </View>;
}
function TextAction({ label, onPress, disabled }) { const { colors: c } = useTheme(); return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}><Text variant="caption" style={{ color: c.muted }}>{label}</Text></Pressable>; }
