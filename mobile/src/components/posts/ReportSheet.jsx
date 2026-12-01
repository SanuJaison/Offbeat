import { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import { api } from '../../lib/api';
import { Button, Chip, Field, Header, Notice, Screen, Text, layout } from '../ui';
import { useTheme } from '../../theme';

const reasons = [{ id: 'spam', label: 'Spam' }, { id: 'misleading', label: 'Misleading information' }, { id: 'unsafe', label: 'Unsafe or private location' }, { id: 'harassment', label: 'Harassment' }, { id: 'other', label: 'Something else' }];
export default function ReportSheet({ visible, targetType, targetId, onClose }) {
  const { colors: c } = useTheme();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setReason(''); setDescription(''); setError(''); } }, [visible, targetId]);
  async function send() {
    if (busy) return;
    if (!reason) { setError('Choose the reason that fits best.'); return; }
    setBusy(true); setError('');
    try { await api('/reports', { method: 'POST', body: { targetType, targetId, reason, description: description.trim() } }); onClose?.(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <Modal visible={!!visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { if (!busy) onClose?.(false); }}><Screen keyboard edges={['top', 'bottom']}><Header title="Report a concern" onBack={busy ? undefined : () => onClose?.(false)} /><View style={{ gap: 12 }}><Text variant="title">Help keep this{ '\n' }a good place.</Text><Text style={{ color: c.muted }}>Tell us what needs a closer look. Your report is private and won’t be shown to the author.</Text></View><Notice message={error} /><View style={layout.wrap}>{reasons.map((item) => <Chip key={item.id} label={item.label} selected={reason === item.id} disabled={busy} onPress={() => setReason(item.id)} />)}</View><Field label="Anything else we should know? · optional" placeholder="A little context helps us understand your concern." multiline maxLength={1000} value={description} onChangeText={setDescription} editable={!busy} /><Button title="Send report" icon="flag" loading={busy} onPress={send} /></Screen></Modal>;
}
