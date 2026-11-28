import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../lib/theme';
import { Mascot } from './Mascot';
import { Button } from './ui';

const TAPS = 5;
/** Taps further apart than this start the count over. */
const WINDOW_MS = 1500;

/**
 * The dog on the tip of the day card. Tap it five times in a row for a
 * hidden thank-you.
 */
export function SecretThanks({ size = 52 }: { size?: number }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const taps = useRef<{ count: number; last: number }>({ count: 0, last: 0 });

  const tap = () => {
    const now = Date.now();
    const c = taps.current;
    c.count = now - c.last > WINDOW_MS ? 1 : c.count + 1;
    c.last = now;
    if (c.count >= TAPS) {
      c.count = 0;
      setOpen(true);
    }
  };

  return (
    <>
      <Pressable onPress={tap} testID="tip-dog" accessible={false}>
        <Mascot mood="happy" size={size} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={local.back} onPress={() => setOpen(false)}>
          <View style={[local.box, { backgroundColor: t.card }]}>
            <Mascot mood="happy" size={110} />
            <Text style={local.heart}>❤️</Text>
            <Text style={[local.text, { color: t.text }]}>Thank you to my amazing wife Rebecca</Text>
            <Button label="Close" onPress={() => setOpen(false)} />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const local = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 340, borderRadius: 22, padding: 24, gap: 12, alignItems: 'center' },
  heart: { fontSize: 32 },
  text: { fontSize: 22, fontWeight: '800', textAlign: 'center', lineHeight: 30 },
});
