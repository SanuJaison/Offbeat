import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Button, Chip, Field, Icon, IconButton, Notice, Text, layout } from '../ui';
import { api, getCatalog } from '../../lib/api';
import { chooseSpotPhotos, currentCoordinates, uploadSpotPhotos } from '../../lib/spots';
import { useTheme, useThemedStyles } from '../../theme';

const emptyForm = { name: '', description: '', category: '', address: '', latitude: '', longitude: '', moods: [], priceRange: 'budget', setting: 'both', amenities: '', activities: '', bestTime: '', tips: '' };
const list = (value) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
const discardMedia = (ids) => Promise.allSettled(ids.map((id) => api(`/media/${encodeURIComponent(id)}`, { method: 'DELETE' })));

export default function SpotForm({ initialSpot, onSaved, onCancel, onStepChange }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [form, setForm] = useState(() => initialSpot ? { ...emptyForm, ...initialSpot, latitude: String(initialSpot.coordinates.latitude), longitude: String(initialSpot.coordinates.longitude), amenities: (initialSpot.amenities || []).join(', '), activities: (initialSpot.activities || []).join(', ') } : { ...emptyForm });
  const [photos, setPhotos] = useState(initialSpot?.photos || []);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [duplicate, setDuplicate] = useState(null);
  const [discard, setDiscard] = useState(false);
  const staged = useRef(new Set());
  const mounted = useRef(true);
  const locked = busy || uploading || locating;

  function loadCatalog() { setCatalogError(''); getCatalog().then((data) => { if (mounted.current) setCatalog(data); }).catch((err) => { if (mounted.current) setCatalogError(err.message); }); }
  useEffect(() => { mounted.current = true; loadCatalog(); return () => { mounted.current = false; discardMedia([...staged.current]); }; }, []);
  useEffect(() => { onStepChange?.(step); }, [step]);
  const change = (key, value) => { setForm((current) => ({ ...current, [key]: value })); setFields((current) => ({ ...current, [key]: undefined })); setDuplicate(null); };
  const field = (key) => ({ value: form[key], onChangeText: (value) => change(key, value), error: fields[key], editable: !locked });

  async function addPhotos() {
    if (locked || photos.length >= 6) return;
    setError(''); setUploading(true); setFields((current) => ({ ...current, mediaIds: undefined }));
    try {
      const selected = await chooseSpotPhotos(6 - photos.length);
      if (!selected.length) return;
      const result = await uploadSpotPhotos(selected);
      if (!mounted.current) { await discardMedia(result.media.map((image) => image.id)); return; }
      result.media.forEach((image) => staged.current.add(image.id));
      setPhotos((current) => [...current, ...result.media].slice(0, 6));
    } catch (err) { if (mounted.current) setError(err.message); }
    finally { if (mounted.current) setUploading(false); }
  }
  function removePhoto(photo) {
    setPhotos((current) => current.filter((item) => item.id !== photo.id));
    if (staged.current.has(photo.id)) {
      api(`/media/${encodeURIComponent(photo.id)}`, { method: 'DELETE' }).then(() => staged.current.delete(photo.id)).catch(() => {});
    }
  }
  async function locate() {
    setLocating(true); setError('');
    try { const point = await currentCoordinates(); if (mounted.current) { change('latitude', point.latitude.toFixed(6)); change('longitude', point.longitude.toFixed(6)); } }
    catch (err) { if (mounted.current) setError(err.message); } finally { if (mounted.current) setLocating(false); }
  }
  function validate(target = step) {
    const errors = {};
    if (target === 0 || target === 'all') {
      if (form.name.trim().length < 3) errors.name = 'Give the place a name of at least 3 characters.';
      if (form.description.trim().length < 20) errors.description = 'Tell us a little more — at least 20 characters.';
      if (!form.category) errors.category = 'Choose the category that fits best.';
      if (!photos.length) errors.mediaIds = 'Add at least one photo of this public place.';
    }
    if (target === 1 || target === 'all') {
      if (form.address.trim().length < 5) errors.address = 'Add a useful address or landmark.';
      if (!String(form.latitude).trim() || !Number.isFinite(Number(form.latitude)) || Math.abs(Number(form.latitude)) > 90) errors.latitude = 'Enter a latitude between −90 and 90.';
      if (!String(form.longitude).trim() || !Number.isFinite(Number(form.longitude)) || Math.abs(Number(form.longitude)) > 180) errors.longitude = 'Enter a longitude between −180 and 180.';
    }
    if (target === 2 || target === 'all') {
      if (list(form.amenities).length > 12 || list(form.amenities).some((item) => item.length > 40)) errors.amenities = 'Use up to 12 amenities, each under 40 characters.';
      if (list(form.activities).length > 10 || list(form.activities).some((item) => item.length > 60)) errors.activities = 'Use up to 10 activities, each under 60 characters.';
    }
    setFields(errors);
    if (errors.name || errors.description || errors.category || errors.mediaIds) setStep(0);
    else if (errors.address || errors.latitude || errors.longitude) setStep(1);
    if (Object.keys(errors).length) onStepChange?.(step);
    return !Object.keys(errors).length;
  }
  async function publish() {
    if (locked || !validate('all')) return;
    setBusy(true); setError(''); setDuplicate(null);
    try {
      const body = { name: form.name.trim(), description: form.description.trim(), category: form.category, address: form.address.trim(), latitude: Number(form.latitude), longitude: Number(form.longitude), mediaIds: photos.map((photo) => photo.id), moods: form.moods, priceRange: form.priceRange, setting: form.setting, amenities: list(form.amenities), activities: list(form.activities), bestTime: form.bestTime.trim(), tips: form.tips.trim() };
      const result = await api(initialSpot ? `/spots/${initialSpot.id}` : '/spots', { method: initialSpot ? 'PATCH' : 'POST', body });
      const unused = [...staged.current].filter((id) => !photos.some((photo) => photo.id === id));
      const removed = (initialSpot?.photos || []).filter((photo) => !photos.some((item) => item.id === photo.id)).map((photo) => photo.id);
      staged.current.clear();
      discardMedia([...unused, ...removed]);
      onSaved(result.spot);
    } catch (err) {
      setError(err.message); setFields(err.fields || {}); setDuplicate(err.meta?.existingSpotId || null);
      if (err.fields?.name || err.fields?.category || err.fields?.description || err.fields?.mediaIds) setStep(0);
      else if (err.fields?.address || err.fields?.latitude || err.fields?.longitude) setStep(1);
    } finally { if (mounted.current) setBusy(false); }
  }
  return <View style={{ gap: 24 }}>
    <View style={{ gap: 13 }}><View style={layout.between}><Text variant="eyebrow" style={{ color: c.green }}>{initialSpot ? 'REFINE YOUR DISCOVERY' : 'INTRODUCE A SPOT'}</Text><Text variant="caption">{step + 1} of 3</Text></View><View style={[layout.row, { gap: 6 }]}>{['The place', 'The pin', 'The details'].map((label, index) => <View key={label} style={{ flex: 1, gap: 7 }}><View style={{ height: 3, borderRadius: 2, backgroundColor: index <= step ? c.green : c.line }} /><Text variant="caption" style={{ color: index === step ? c.ink : c.muted, fontSize: 10 }}>{label}</Text></View>)}</View></View>
    <View style={{ gap: 9 }}><Text variant="title">{step === 0 ? 'A good find deserves\na little spotlight.' : step === 1 ? 'Put a pin in\nsomewhere special.' : 'Little details.\nBig difference.'}</Text><Text style={{ color: c.muted }}>{step === 0 ? 'Show the place as it really is. Your perspective helps the next person find theirs.' : step === 1 ? 'Use the public place’s location. Only use your current location when you’re there.' : 'A few thoughtful tips make a good recommendation feel personal.'}</Text></View>
    <Notice message={error} />{duplicate && <Button title="Open the existing place" icon="arrow-up-right" variant="secondary" onPress={() => router.push(`/spot/${duplicate}`)} />}
    <Notice message={catalogError} onRetry={loadCatalog} />
    {!catalog && !catalogError && <ActivityIndicator color={c.green} />}
    {step === 0 && <>
      <View style={{ gap: 12 }}><View style={layout.between}><Text variant="label">Photos of the place</Text><Text variant="caption">{photos.length}/6</Text></View>{photos.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>{photos.map((photo, index) => <View key={photo.id} style={s.photo}><Image source={{ uri: photo.url }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`Place photo ${index + 1}`} /><IconButton name="x" label={`Remove photo ${index + 1}`} disabled={locked} onPress={() => removePhoto(photo)} style={s.remove} />{index === 0 && <View style={s.coverLabel}><Text variant="caption" style={{ color: c.photoText, fontSize: 10 }}>Cover photo</Text></View>}</View>)}</ScrollView>}{photos.length < 6 && <Pressable accessibilityRole="button" accessibilityLabel="Add place photos" disabled={locked} onPress={addPhotos} style={s.upload}>{uploading ? <ActivityIndicator color={c.green} /> : <Icon name="camera" size={26} color={c.green} />}<Text variant="label">{uploading ? 'Finding a home for your photos…' : photos.length ? 'Add another perspective' : 'Start with a photograph'}</Text><Text variant="caption">JPEG, PNG or WebP · up to 5 MB each</Text></Pressable>}{fields.mediaIds && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{fields.mediaIds}</Text>}</View>
      <Field label="What’s this place called?" placeholder="The name you’d tell a friend" {...field('name')} maxLength={100} />
      <View style={{ gap: 11 }}><Text variant="label">What kind of place is it?</Text><View style={layout.wrap}>{catalog?.categories.map((item) => <Chip key={item.id} label={item.label} selected={form.category === item.id} disabled={locked} onPress={() => change('category', item.id)} />)}</View>{fields.category && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{fields.category}</Text>}</View>
      <Field label="What makes it worth finding?" placeholder="The atmosphere, the view, the little thing you loved…" {...field('description')} multiline maxLength={3000} /><Text variant="caption" style={{ textAlign: 'right', marginTop: -15 }}>{form.description.length}/3000</Text>
    </>}
    {step === 1 && <>
      <Field label="Address or a helpful landmark" placeholder="Street, neighbourhood, city" {...field('address')} maxLength={300} />
      <View style={s.locationCard}><View style={layout.row}><Icon name="navigation" color={c.green} /><Text variant="label">Standing at the place?</Text></View><Text variant="caption">A one-time location reading fills the pin below. Your location is never tracked in the background.</Text><Button title="Use my current location" icon="crosshair" variant="secondary" onPress={locate} loading={locating} disabled={busy || uploading} /></View>
      <View style={[layout.row, { alignItems: 'flex-start' }]}><Field label="Latitude" placeholder="11.2588" {...field('latitude')} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} /><Field label="Longitude" placeholder="75.7804" {...field('longitude')} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} /></View><Text variant="caption">You can copy the coordinates from a map. Check that the pin represents the place, not your home.</Text>
      <View style={s.note}><Icon name="map-pin" size={19} color={c.green} /><Text style={{ flex: 1, fontSize: 13, lineHeight: 20 }}>Share public places people are welcome to visit. Keep private homes and sensitive locations private.</Text></View>
    </>}
    {step === 2 && <>
      <View style={{ gap: 12 }}><Text variant="label">Set the mood</Text><View style={layout.wrap}>{catalog?.moods.map((item) => <Chip key={item.id} label={item.label} selected={form.moods.includes(item.id)} disabled={locked} onPress={() => change('moods', form.moods.includes(item.id) ? form.moods.filter((mood) => mood !== item.id) : [...form.moods, item.id])} />)}</View></View>
      <View style={{ gap: 12 }}><Text variant="label">What’s the budget like?</Text><View style={layout.wrap}>{catalog?.priceRanges?.map((item) => <Chip key={item.id} label={item.label} selected={form.priceRange === item.id} disabled={locked} onPress={() => change('priceRange', item.id)} />)}</View></View>
      <View style={{ gap: 12 }}><Text variant="label">Indoors or open skies?</Text><View style={layout.wrap}>{catalog?.settings?.map((item) => <Chip key={item.id} label={item.label} selected={form.setting === item.id} disabled={locked} onPress={() => change('setting', item.id)} />)}</View></View>
      <Field label="Amenities · optional" placeholder="Wi-Fi, parking, accessible entrance" {...field('amenities')} maxLength={490} /><Field label="Good for · optional" placeholder="Reading, catching up, watching the sunset" {...field('activities')} maxLength={610} /><Text variant="caption" style={{ marginTop: -15 }}>Separate each amenity or activity with a comma.</Text>
      <Field label="Best time to go · optional" placeholder="Early mornings, just before sunset…" {...field('bestTime')} maxLength={160} /><Field label="A tip for the next explorer · optional" placeholder="The little thing you wish you’d known…" {...field('tips')} multiline maxLength={1000} />
      <View style={s.note}><Icon name="check-circle" size={21} color={c.green} /><Text style={{ flex: 1, fontSize: 13 }}>Your place will be visible to the community. Photos and the location stay together on one shared place page.</Text></View>
    </>}
    <View style={{ gap: 9 }}><Button title={step === 2 ? initialSpot ? 'Save this discovery' : 'Share this spot' : 'Keep going'} icon={step === 2 ? 'check' : 'arrow-right'} loading={busy} disabled={uploading || locating || !catalog} onPress={step === 2 ? publish : () => { if (validate()) { setStep(step + 1); setError(''); } }} />{step > 0 && <Button title="Back a little" icon="arrow-left" variant="quiet" disabled={locked} onPress={() => { setStep(step - 1); setError(''); }} />}<Button title={initialSpot ? 'Cancel changes' : 'Discard this draft'} variant="quiet" disabled={locked} onPress={() => setDiscard(true)} /></View>
    {discard && <View style={s.locationCard}><Text variant="heading">Leave this draft?</Text><Text style={{ color: c.muted }}>Your unsaved changes and new photos will be discarded.</Text><Button title="Keep working on it" onPress={() => setDiscard(false)} /><Button title="Discard draft" variant="secondary" onPress={onCancel} /></View>}
  </View>;
}
const styles = (c) => StyleSheet.create({ photo: { width: 154, height: 190, borderRadius: 18, backgroundColor: c.subtle, overflow: 'hidden' }, remove: { position: 'absolute', top: 7, right: 7, width: 36, height: 36, borderRadius: 18, backgroundColor: c.background }, coverLabel: { position: 'absolute', bottom: 10, left: 10, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, backgroundColor: c.photoScrim }, upload: { minHeight: 150, borderWidth: 1, borderStyle: 'dashed', borderColor: c.green, backgroundColor: c.softGreen, borderRadius: 22, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 9 }, locationCard: { padding: 20, gap: 14, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, note: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18, backgroundColor: c.softGreen, borderRadius: 18 } });
