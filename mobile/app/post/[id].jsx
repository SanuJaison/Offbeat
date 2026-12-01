import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, Header, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostCard from '../../src/components/posts/PostCard';
import CommentThread from '../../src/components/posts/CommentThread';
import ReportSheet from '../../src/components/posts/ReportSheet';
import { api } from '../../src/lib/api';
import { getPost } from '../../src/lib/posts';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme } from '../../src/theme';
import { usePosts } from '../../src/lib/usePosts';
import AddToCollectionSheet from '../../src/components/collections/AddToCollectionSheet';

export default function PostDetail() {
  const { id } = useLocalSearchParams();
  const postId = Array.isArray(id) ? id[0] : id;
  // Each story owns its menu, draft comments and pending operations.
  return <StoryDetail key={postId || 'missing'} postId={postId} />;
}

function StoryDetail({ postId }) {
  const { user } = useSession();
  const { colors: c } = useTheme();
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [menu, setMenu] = useState(false);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const scroll = useRef(null);
  const commentsY = useRef(0);
  const epoch = useRef(0);
  const request = useRef(0);
  const focused = useRef(false);
  const mutation = useRef(false);
  const inspired = usePosts({ originalPostId: postId, type: 'experience', limit: 3 });
  useFocusEffect(useCallback(() => {
    const generation = ++epoch.current;
    const serial = ++request.current;
    const controller = new AbortController();
    focused.current = true; mutation.current = false;
    setLoading(true); setError(''); setBusy(false);
    const current = () => focused.current && generation === epoch.current && !controller.signal.aborted;
    if (!postId) { setLoading(false); setError('This story could not be found.'); }
    else getPost(postId, { signal: controller.signal })
      .then((data) => { if (current() && serial === request.current) setPost(data.post); })
      .catch((err) => { if (current() && serial === request.current) { setError(err.message); setPost(null); } })
      .finally(() => { if (current()) setLoading(false); });
    return () => { focused.current = false; epoch.current += 1; request.current += 1; controller.abort(); };
  }, [postId, attempt]));
  const back = () => router.canGoBack() ? router.back() : router.replace('/discover');
  async function changeVisibility(hide) {
    if (mutation.current || !focused.current || !post) return;
    const generation = epoch.current;
    mutation.current = true; setBusy(true); setError('');
    const current = () => focused.current && generation === epoch.current;
    try {
      await api(`/posts/${post.id}${hide ? '/hide' : ''}`, { method: hide ? 'POST' : 'DELETE' });
      if (current()) router.replace(hide ? '/discover' : '/profile');
    } catch (err) { if (current()) setError(err.message); }
    finally { if (current()) { mutation.current = false; setBusy(false); } }
  }
  const deletePost = () => changeVisibility(false);
  const hidePost = () => changeVisibility(true);
  const updatePost = (value) => { if (focused.current && value.id === postId) { request.current += 1; setPost(value); } };
  const refreshCounts = () => {
    if (!focused.current) return;
    const generation = epoch.current; const serial = ++request.current;
    return getPost(postId).then((data) => { if (focused.current && generation === epoch.current && serial === request.current) setPost(data.post); }).catch(() => {});
  };
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 23 }}><Header title="A community story" onBack={back} action={post ? <IconButton name="more-horizontal" label="Post options" onPress={() => setMenu(!menu)} /> : undefined} /><Notice message={error} onRetry={!post ? () => setAttempt((value) => value + 1) : undefined} />{reported && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Thanks. Your report has been sent privately.</Text>}{loading && !post && <ActivityIndicator color={c.green} />}{post && <>
    {menu && <View style={{ gap: 8, padding: 16, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>{post.author?.id === user?.id ? <><Button title="Edit your story" icon="edit-2" variant="secondary" onPress={() => router.push({ pathname: '/post/edit', params: { id: post.id } })} /><Button title="Delete your post" icon="trash-2" variant="quiet" onPress={() => setRemove(true)} /></> : <><Button title="Report a concern" icon="flag" variant="secondary" onPress={() => setReporting(true)} /><Button title="Hide from my feed" icon="eye-off" variant="quiet" loading={busy} onPress={hidePost} /></>}</View>}
    {remove && <View style={{ gap: 12, padding: 20, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}><Text variant="heading">Remove this story?</Text><Text style={{ color: c.muted }}>Your post will no longer appear in the community. The place itself will stay on Offbeat.</Text><Button title="Keep my story" variant="secondary" disabled={busy} onPress={() => setRemove(false)} /><Button title="Delete post" icon="trash-2" loading={busy} onPress={deletePost} /></View>}
    <PostCard key={post.id} post={post} detail onChange={updatePost} onComments={() => scroll.current?.scrollTo({ y: commentsY.current, animated: true })} />
    <Button title="Send to an explorer" icon="send" variant="secondary" onPress={() => router.push({ pathname: '/conversation/new', params: { sharedPostId: post.id } })} />
    <Button title="Add to a collection" icon="layers" variant="quiet" onPress={() => setOrganizing(true)} />
    {post.spot && <Button title="I’ve been here" icon="check-circle" variant="secondary" onPress={() => router.push({ pathname: '/visit', params: { spotId: post.spot.id, ...(post.author?.id === user?.id ? { linkedPostId: post.id, ...(post.visitDate ? { visitDate: post.visitDate.slice(0, 10) } : {}) } : { originalPostId: post.id }) } })} />}
    {post.spot && <View style={{ gap: 12, padding: 20, borderRadius: 22, backgroundColor: c.softGreen }}><Text variant="heading">Your own perspective?</Text><Text style={{ color: c.muted }}>Add your experience to this discovery and keep the original explorer’s story connected.</Text><Button title="Share your experience" icon="camera" variant="secondary" onPress={() => router.push({ pathname: '/post/compose', params: { spotId: post.spot.id, originalPostId: post.id, type: 'experience' } })} /></View>}
    {!!post.counts?.linkedExperiences && <View style={{ gap: 16 }}><View style={layout.between}><Text variant="heading" style={{ flex: 1 }}>Inspired by this discovery.</Text><Text variant="caption">{post.counts.linkedExperiences} {post.counts.linkedExperiences === 1 ? 'experience' : 'experiences'}</Text></View><Notice message={inspired.error} onRetry={inspired.refresh} />{inspired.posts.map((item) => <PostCard key={item.id} post={item} compact onChange={inspired.update} />)}{inspired.cursor && <Button title="See all linked experiences" variant="quiet" icon="arrow-right" onPress={() => router.push({ pathname: '/stories', params: { originalPostId: post.id } })} />}</View>}
    <View onLayout={(event) => { commentsY.current = event.nativeEvent.layout.y; }}><CommentThread postId={post.id} onCountChange={refreshCounts} /></View>
  </>}<AddToCollectionSheet visible={organizing} postId={postId} onClose={() => setOrganizing(false)} /><ReportSheet visible={reporting} targetType="post" targetId={postId} onClose={(sent) => { setReporting(false); if (sent) setReported(true); }} /></ScrollView></Screen>;
}
