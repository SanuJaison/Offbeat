import { useCallback } from 'react';
import { router, useFocusEffect } from 'expo-router';
import OfflineSaved from '../src/components/OfflineSaved';
import { syncSavedPosts } from '../src/lib/saved-cache';
import { useSession } from '../src/session/SessionProvider';

export default function SavedOffline() {
  const { user } = useSession();
  // Keep the local copy readable while an online refresh reconciles removals.
  // The standalone cold-start reader never mounts this authenticated wrapper.
  useFocusEffect(useCallback(() => { if (user?.id) syncSavedPosts(user.id).catch(() => {}); }, [user?.id]));
  return <OfflineSaved ownerId={user?.id} onBack={() => router.canGoBack() ? router.back() : router.replace('/profile')} onReconnect={user?.id ? () => syncSavedPosts(user.id) : undefined} />;
}
