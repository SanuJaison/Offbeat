import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Header, Notice, Screen } from '../../src/components/ui';
import PostComposer from '../../src/components/posts/PostComposer';
import { getPost } from '../../src/lib/posts';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme } from '../../src/theme';

export default function EditPost() {
  const { id } = useLocalSearchParams();
  const postId = Array.isArray(id) ? id[0] : id;
  const { colors: c } = useTheme();
  const { user } = useSession();
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { let active = true; setPost(null); setError(''); if (!postId) { setError('Choose a post to edit.'); return; } getPost(postId).then((data) => { if (active) setPost(data.post); }).catch((err) => { if (active) setError(err.message); }); return () => { active = false; }; }, [postId, attempt]);
  const back = () => router.canGoBack() ? router.back() : router.replace('/profile');
  return <Screen keyboard edges={['top', 'bottom']}><Header title="Edit your story" onBack={back} /><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{!post && !error && <ActivityIndicator color={c.green} />}{post && (post.author?.id === user?.id ? <PostComposer key={post.id} initialPost={post} onSaved={(next) => router.dismissTo(`/post/${next.id}`)} /> : <EmptyState icon="lock" title="This is someone else’s story." description="Only the author can edit this post." action={<Button title="Go back" onPress={back} />} />)}</Screen>;
}
