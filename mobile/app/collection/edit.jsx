import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Header, Icon, Notice, Screen, Text, layout } from '../../src/components/ui';
import { createCollection, deleteCollection, getCollection, updateCollection } from '../../src/lib/collections';
import { useTheme, useThemedStyles } from '../../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function EditCollection() {
  const params = useLocalSearchParams(); const id = first(params.id);
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [visibility, setVisibility] = useState('private');
  const [loading, setLoading] = useState(!!id); const [allowed, setAllowed] = useState(!id); const [busy, setBusy] = useState('');
  const [error, setError] = useState(''); const [fields, setFields] = useState({}); const [attempt, setAttempt] = useState(0); const [confirmDelete, setConfirmDelete] = useState(false);
  const revision = useRef(0); const lock = useRef(false);
  useEffect(() => {
    const generation = ++revision.current; const controller = new AbortController();
    setError(''); setFields({}); setAllowed(!id); setLoading(!!id); setConfirmDelete(false);
    if (!id) { setTitle(''); setDescription(''); setVisibility('private'); return () => { revision.current += 1; }; }
    getCollection(id, { signal: controller.signal }).then(({ collection }) => { if (generation !== revision.current || controller.signal.aborted) return; if (!collection.canEdit) { setError('Only the owner can edit this collection.'); return; } setAllowed(true); setTitle(collection.title); setDescription(collection.description); setVisibility(collection.visibility); })
      .catch((failure) => { if (generation === revision.current && !controller.signal.aborted) setError(failure.message); }).finally(() => { if (generation === revision.current && !controller.signal.aborted) setLoading(false); });
    return () => { revision.current += 1; controller.abort(); };
  }, [id, attempt]);
  async function save() {
    if (lock.current || !allowed) return;
    if (title.trim().length < 2) { setFields({ title: 'Give your collection a name with at least 2 characters.' }); return; }
    lock.current = true; setBusy('save'); setError(''); setFields({}); const generation = revision.current;
    try { const body = { title: title.trim(), description: description.trim(), visibility }; const data = id ? await updateCollection(id, body) : await createCollection(body); if (generation === revision.current) router.replace(`/collection/${data.collection.id}`); }
    catch (failure) { if (generation === revision.current) { setError(failure.message); setFields(failure.fields || {}); } }
    finally { lock.current = false; if (generation === revision.current) setBusy(''); }
  }
  async function remove() {
    if (lock.current || !id || !allowed) return; lock.current = true; setBusy('delete'); setError(''); const generation = revision.current;
    try { await deleteCollection(id); if (generation === revision.current) { setConfirmDelete(false); router.replace('/collections'); } }
    catch (failure) { if (generation === revision.current) setError(failure.message); }
    finally { lock.current = false; if (generation === revision.current) setBusy(''); }
  }
  return <Screen keyboard edges={['top', 'bottom']}><Header title={id ? 'Edit collection' : 'A new collection'} onBack={busy ? undefined : () => router.canGoBack() ? router.back() : router.replace('/collections')} /><View style={{ gap: 12 }}><Text variant="eyebrow" style={{ color: c.green }}>FOR A DAY YOU’RE DREAMING ABOUT</Text><Text variant="title">Give your good{'\n'}finds a home.</Text><Text style={{ color: c.muted }}>A weekend plan, a favourite corner, or a little list of someday.</Text></View><Notice message={error} onRetry={!allowed && id ? () => setAttempt((value) => value + 1) : undefined} />{loading ? <ActivityIndicator color={c.green} style={{ paddingVertical: 35 }} /> : allowed && <>
    <Field label="Collection name" placeholder="Slow mornings & good coffee" value={title} onChangeText={(value) => { setTitle(value); setFields({}); }} maxLength={80} error={fields.title} editable={!busy} /><Field label="A little context · optional" placeholder="What brings these places and stories together?" multiline value={description} onChangeText={setDescription} maxLength={500} error={fields.description} editable={!busy} />
    <View style={{ gap: 12 }} accessibilityRole="radiogroup" accessibilityLabel="Collection visibility"><Text variant="label">Who can explore this collection?</Text>{[{ id: 'private', title: 'Just me', icon: 'lock', text: 'A private collection, only visible to you.' }, { id: 'public', title: 'Everyone', icon: 'globe', text: 'Anyone can discover it or open its shared link.' }].map((option) => { const selected = visibility === option.id; return <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={`${option.title}. ${option.text}`} accessibilityState={{ checked: selected, disabled: !!busy }} aria-checked={selected} disabled={!!busy} onPress={() => setVisibility(option.id)} style={[s.option, selected && { borderColor: c.green, backgroundColor: c.softGreen }]}><Icon name={option.icon} color={selected ? c.green : c.muted} /><View style={{ flex: 1, gap: 3 }}><Text variant="label">{option.title}</Text><Text variant="caption">{option.text}</Text></View><Icon name={selected ? 'check-circle' : 'circle'} size={20} color={selected ? c.green : c.muted} /></Pressable>; })}</View>
    <Text variant="caption">The cover comes from an available photograph in your collection. You can add posts and places after saving.</Text><Button title={id ? 'Save collection' : 'Create collection'} icon="check" loading={busy === 'save'} disabled={!!busy} onPress={save} />{!!id && <Button title="Delete collection" variant="quiet" icon="trash-2" disabled={!!busy} onPress={() => setConfirmDelete(true)} />}
  </>}
  <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => { if (!busy) setConfirmDelete(false); }}><ScrollView style={{ backgroundColor: c.photoScrim }} contentContainerStyle={s.scrim}><View style={s.modal} accessibilityViewIsModal><Icon name="trash-2" size={27} color={c.error} /><Text variant="heading">Delete this collection?</Text><Text style={{ color: c.muted }}>“{title}” will be removed. Its posts, places and your bookmarks will stay available.</Text><Notice message={error} /><Button title="Delete collection" loading={busy === 'delete'} disabled={!!busy} onPress={remove} /><Button title="Keep collection" variant="quiet" disabled={!!busy} onPress={() => setConfirmDelete(false)} /></View></ScrollView></Modal>
  </Screen>;
}
const styles = (c) => ({ option: { padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', gap: 13 }, scrim: { flexGrow: 1, justifyContent: 'center', padding: 24 }, modal: { width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: c.background, borderRadius: 25, padding: 24, gap: 19 } });
