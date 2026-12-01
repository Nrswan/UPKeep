import { extractTextFromImage, isSupported } from 'expo-text-extractor';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { todayStr } from '../lib/due';
import { type CardFields, type LabelFields, parseInsuranceCard, parseLabel, parseReceipt, type ReceiptFields } from '../lib/ocr';
import { addPhoto, photoUri } from '../lib/photos';
import { useTheme } from '../lib/theme';
import { Button, styles as ui } from './ui';

type Kind = 'label' | 'receipt' | 'card';
type Fields<K extends Kind> = K extends 'label' ? LabelFields : K extends 'receipt' ? ReceiptFields : CardFields;

const LABELS: Record<Kind, { button: string; from: string }> = {
  label: { button: 'Scan the label', from: 'the label' },
  receipt: { button: 'Scan the receipt', from: 'the receipt' },
  card: { button: 'Scan the insurance card', from: 'the card' },
};

/** Text recognition runs on the phone: Apple's on iPhone, Google's on Android. Not on web. */
const canScan = Platform.OS === 'ios' || Platform.OS === 'android';

async function readText(uri: string): Promise<string[]> {
  if (!isSupported) return [];
  return extractTextFromImage(uri);
}

/**
 * Takes a photo, keeps it with the record, reads the text on it and hands
 * back the fields it found. The caller fills only fields that are still blank.
 */
export function ScanButton<K extends Kind>({
  kind,
  onPhoto,
  onFields,
}: {
  kind: K;
  /** The saved photo, to add to the record's photos. */
  onPhoto: (name: string) => void;
  /** What was read. Returns the names of the fields it filled, for the message. */
  onFields: (fields: Fields<K>) => string[];
}) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!canScan) return null;

  const scan = async () => {
    if (busy) return;
    setNote('');
    const name = await addPhoto('camera');
    if (!name) return;
    onPhoto(name);
    setBusy(true);
    try {
      const lines = await readText(photoUri(name));
      const fields = (kind === 'label' ? parseLabel(lines) : kind === 'receipt' ? parseReceipt(lines, todayStr()) : parseInsuranceCard(lines)) as Fields<K>;
      const filled = onFields(fields);
      setNote(
        filled.length
          ? `Filled in ${filled.join(', ')} from ${LABELS[kind].from}. Check them before saving.`
          : `Saved the photo, but could not read the details. Try again closer and in good light, or type them in.`
      );
    } catch {
      setNote('Saved the photo, but could not read it. You can type the details in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={local.wrap}>
      <Button small kind="plain" icon="scan-outline" label={LABELS[kind].button} disabled={busy} onPress={scan} />
      {busy ? (
        <View style={local.row}>
          <ActivityIndicator color={t.primary} />
          <Text style={[ui.sub, { color: t.sub }]}>Reading it</Text>
        </View>
      ) : null}
      {note ? <Text style={[ui.hint, { color: t.sub }]}>{note}</Text> : null}
    </View>
  );
}

/** Puts a value in a blank field and records that it did. */
export function fill(filled: string[], name: string, current: string, value: string | number | undefined, set: (v: string) => void) {
  if (value == null || value === '' || current.trim()) return;
  set(String(value));
  filled.push(name);
}

const local = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
