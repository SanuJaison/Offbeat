import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Avatar, Icon, Text } from '../ui';
import { useTheme } from '../../theme';

export default function PostTile({ post, onPress }) {
  const { colors: c } = useTheme();
  const photo = post.media?.[0]?.url;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${post.spot?.name || 'A discovery'}, posted by ${post.author?.displayName || 'an explorer'}`} onPress={onPress || (() => router.push({ pathname: '/post/feed', params: { id: post.id } }))} style={{ flex: 1 / 3, aspectRatio: 1, overflow: 'hidden', borderRadius: 5, backgroundColor: c.softGreen }}>
    {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}><Icon name="map-pin" color={c.green} size={24} /><Text variant="caption" numberOfLines={3} style={{ textAlign: 'center' }}>{post.spot?.name || post.caption}</Text></View>}
    <View pointerEvents="none" style={{ position: 'absolute', top: 7, left: 7, padding: 2, borderRadius: 20, backgroundColor: c.photoScrim }}><Avatar user={post.author} size={23} /></View>
    {post.media?.length > 1 && <View pointerEvents="none" style={{ position: 'absolute', top: 8, right: 8 }}><Icon name="layers" size={15} color={c.white} /></View>}
    {photo && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 8, paddingVertical: 7, backgroundColor: c.photoScrim }}><Text variant="caption" numberOfLines={1} style={{ color: c.photoText, fontSize: 10 }}>{post.spot?.name || 'A shared discovery'}</Text></View>}
  </Pressable>;
}
