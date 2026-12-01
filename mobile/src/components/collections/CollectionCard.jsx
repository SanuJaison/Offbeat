import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Icon, Text, layout } from '../ui';
import { useTheme, useThemedStyles } from '../../theme';

export default function CollectionCard({ collection }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${collection.title}, ${collection.visibility} collection`} onPress={() => router.push(`/collection/${collection.id}`)} style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
    <View style={s.cover}>{collection.coverImage?.url ? <Image source={{ uri: collection.coverImage.url }} contentFit="cover" style={{ width: '100%', height: '100%' }} /> : <><Icon name="layers" size={42} color={c.lime} /><Text variant="eyebrow" style={{ color: c.brandMuted }}>A LITTLE ROOM FOR POSSIBILITY</Text></>}<View style={s.visibility}><Icon name={collection.visibility === 'public' ? 'globe' : 'lock'} size={12} color={c.photoText} /><Text variant="caption" style={{ color: c.photoText }}>{collection.visibility === 'public' ? 'Public' : 'Private'}</Text></View></View>
    <View style={s.body}><View style={[layout.between, { alignItems: 'flex-start' }]}><Text variant="heading" style={{ flex: 1 }} numberOfLines={2}>{collection.title}</Text><Icon name="arrow-up-right" size={20} color={c.green} /></View>{!!collection.description && <Text variant="caption" numberOfLines={2}>{collection.description}</Text>}<View style={[layout.between, { flexWrap: 'wrap' }]}><Text variant="caption">{collection.postCount} {collection.postCount === 1 ? 'post' : 'posts'} · {collection.spotCount} {collection.spotCount === 1 ? 'place' : 'places'}</Text><Text variant="caption" numberOfLines={1}>@{collection.owner.username}</Text></View></View>
  </Pressable>;
}
const styles = (c) => ({ card: { borderWidth: 1, borderColor: c.line, borderRadius: 25, overflow: 'hidden', backgroundColor: c.surface }, cover: { aspectRatio: 1.75, backgroundColor: c.brandSurface, alignItems: 'center', justifyContent: 'center', gap: 12 }, visibility: { position: 'absolute', left: 15, top: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 16, backgroundColor: c.photoScrim }, body: { padding: 19, gap: 11 } });
