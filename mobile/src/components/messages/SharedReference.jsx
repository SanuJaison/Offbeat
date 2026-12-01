import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Icon, Text } from '../ui';
import { useTheme, useThemedStyles } from '../../theme';

export default function SharedReference({ post, spot, disabled = false, compact = false }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const place = spot || post?.spot;
  const photo = post?.media?.[0]?.url || post?.photo?.url || post?.photos?.[0]?.url || place?.photos?.[0]?.url;
  const title = post ? post.spot?.name || 'A community discovery' : spot?.name || 'A shared place';
  return <Pressable disabled={disabled || (!post?.id && !spot?.id)} accessibilityRole={disabled ? undefined : 'button'} accessibilityLabel={`Open ${post ? 'post about' : 'place'} ${title}`} onPress={() => router.push(post ? `/post/${post.id}` : `/spot/${spot.id}`)} style={[s.card, compact && { padding: 10 }]}>
    {photo ? <Image source={{ uri: photo }} contentFit="cover" style={s.photo} /> : <View style={[s.photo, s.placeholder]}><Icon name={post ? 'image' : 'map-pin'} color={c.green} /></View>}
    <View style={{ flex: 1, gap: 3 }}><Text variant="eyebrow" style={{ color: c.green, fontSize: 9, letterSpacing: 1 }}>{post ? 'SHARED DISCOVERY' : 'SHARED PLACE'}</Text><Text variant="label" numberOfLines={2}>{title}</Text>{post?.author?.username ? <Text variant="caption" numberOfLines={1}>By @{post.author.username}</Text> : place?.address ? <Text variant="caption" numberOfLines={1}>{place.address}</Text> : null}</View>{!disabled && <Icon name="arrow-up-right" color={c.muted} size={16} />}
  </Pressable>;
}
const styles = (c) => ({ card: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, photo: { width: 56, height: 65, borderRadius: 10 }, placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.softGreen } });
