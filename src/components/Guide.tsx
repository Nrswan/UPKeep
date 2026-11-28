import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_NAME, MASCOT_NAME } from '../lib/brand';
import { GUIDE } from '../lib/guide';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Mascot } from './Mascot';
import { Button } from './ui';

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * A short tour of what each button does. Page 0 is a hello from the dog,
 * then one page per part of the app.
 */
export function Guide({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const total = GUIDE.length + 1;
  const last = page === total - 1;
  const p = page > 0 ? GUIDE[page - 1] : undefined;

  return (
    <View style={[local.wrap, { backgroundColor: t.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <View style={local.top}>
        <Text style={[local.count, { color: t.sub }]}>
          {page + 1} of {total}
        </Text>
        {!last ? <Button small kind="plain" label="Skip the guide" onPress={onDone} /> : null}
      </View>

      <ScrollView contentContainerStyle={local.scroll} key={page}>
        {p ? (
          <>
            <View style={[local.badge, { backgroundColor: p.color }]}>
              <Ionicons name={p.icon as IconName} size={30} color="#FFFFFF" />
            </View>
            <Text style={[local.title, { color: t.text }]}>{p.title}</Text>
            <Text style={[local.lead, { color: t.sub }]}>{p.lead}</Text>
            <View style={local.list}>
              {p.buttons.map((b) => (
                <Row key={b.label}>
                  <View style={[local.fake, { backgroundColor: t.card, borderColor: t.line }]}>
                    <Ionicons name={b.icon as IconName} size={18} color={p.color} />
                    <Text style={[local.fakeText, { color: t.text }]} numberOfLines={2}>
                      {b.label}
                    </Text>
                  </View>
                  <Text style={[local.does, { color: t.text }]}>{b.does}</Text>
                </Row>
              ))}
            </View>
          </>
        ) : (
          <View style={local.hello}>
            <Mascot mood="happy" size={150} />
            <Text style={[local.title, local.center, { color: t.text }]}>Hi, I'm {MASCOT_NAME}!</Text>
            <Text style={[local.lead, local.center, { color: t.sub }]}>
              {APP_NAME} keeps the upkeep, records, pros and papers for your home and vehicles in one place. Here is a quick tour of what the buttons do. It takes
              about a minute.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={local.dots}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[local.dot, { backgroundColor: i === page ? t.primary : t.line, width: i === page ? 20 : 8 }]} />
        ))}
      </View>
      <View style={local.nav}>
        {page > 0 ? (
          <View style={local.flex}>
            <Button kind="plain" icon="arrow-back" label="Back" onPress={() => setPage(page - 1)} />
          </View>
        ) : null}
        <View style={local.flex}>
          {last ? (
            <Button icon="checkmark" label="Got it" onPress={onDone} />
          ) : (
            <Button label={page === 0 ? 'Show me' : 'Next'} onPress={() => setPage(page + 1)} />
          )}
        </View>
      </View>
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View style={local.row}>{children}</View>;
}

/** Shows the guide once, right after the safety notice, until it is finished or skipped. */
export function GuideGate({ children }: { children: ReactNode }) {
  const seen = useStore((s) => s.settings.guideSeen);
  const updateSettings = useStore((s) => s.updateSettings);
  if (seen) return <>{children}</>;
  return <Guide onDone={() => updateSettings({ guideSeen: true })} />;
}

const local = StyleSheet.create({
  wrap: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, minHeight: 40 },
  count: { fontSize: 13, fontWeight: '600' },
  scroll: { paddingHorizontal: 20, paddingVertical: 12, gap: 12 },
  hello: { alignItems: 'center', gap: 14, paddingTop: 24 },
  center: { textAlign: 'center' },
  badge: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800' },
  lead: { fontSize: 16, lineHeight: 23 },
  list: { gap: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fake: { width: 128, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 10 },
  fakeText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  does: { flex: 1, fontSize: 15, lineHeight: 21 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  dot: { height: 8, borderRadius: 4 },
  nav: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  flex: { flex: 1 },
});
