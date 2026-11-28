import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, Screen, styles as ui } from '../components/ui';
import { KIND_LABELS, searchAll } from '../lib/search';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

const EXAMPLES = ['furnace filter size', 'who fixed the cooler', 'oil weight', 'paint color', 'policy number', 'TV serial'];

/** One box that searches every part of the app. */
export default function SearchScreen() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const assets = useStore((s) => s.assets);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const appliances = useStore((s) => s.appliances);
  const purchases = useStore((s) => s.purchases);
  const contacts = useStore((s) => s.contacts);
  const proJobs = useStore((s) => s.proJobs);
  const warranties = useStore((s) => s.warranties);
  const projects = useStore((s) => s.projects);
  const expenses = useStore((s) => s.expenses);
  const docs = useStore((s) => s.docs);
  const policies = useStore((s) => s.policies);
  const claims = useStore((s) => s.claims);
  const inventory = useStore((s) => s.inventory);
  const chores = useStore((s) => s.chores);

  const hits = useMemo(
    () =>
      searchAll(
        { assets, tasks, logs, appliances, purchases, contacts, proJobs, warranties, projects, expenses, docs, policies, claims, inventory, chores },
        q
      ),
    [q, assets, tasks, logs, appliances, purchases, contacts, proJobs, warranties, projects, expenses, docs, policies, claims, inventory, chores]
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Search' }} />
      <View style={[local.box, { backgroundColor: t.card, borderColor: t.primary }]}>
        <Ionicons name="search" size={20} color={t.sub} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus
          placeholder="Ask, like what size is my furnace filter"
          placeholderTextColor={t.sub}
          accessibilityLabel="Search everything"
          autoCorrect={false}
          returnKeyType="search"
          style={[local.input, { color: t.text }]}
        />
        {q ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQ('')}>
            <Ionicons name="close-circle" size={20} color={t.sub} />
          </Pressable>
        ) : null}
      </View>

      {!q.trim() ? (
        <View style={ui.field}>
          <Text style={[ui.label, { color: t.sub }]}>Try</Text>
          <View style={ui.row}>
            {EXAMPLES.map((e) => (
              <Pressable key={e} accessibilityRole="button" onPress={() => setQ(e)} style={[local.chip, { backgroundColor: t.muted }]}>
                <Text style={[local.chipText, { color: t.text }]}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : hits.length === 0 ? (
        <Text style={[ui.sub, { color: t.sub }]}>Nothing found. Try fewer words, like just "filter" or "cooler".</Text>
      ) : (
        <Card style={local.list}>
          {hits.map((h, i) => (
            <Pressable
              key={h.key}
              accessibilityRole="button"
              accessibilityLabel={`${h.title}. ${KIND_LABELS[h.kind]}${h.answer ? `. ${h.answer}` : ''}`}
              onPress={() => router.push(h.route as never)}
              style={[local.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
            >
              <View style={local.main}>
                <Text style={[local.kind, { color: t.primary }]}>{KIND_LABELS[h.kind]}</Text>
                <Text style={[local.title, { color: t.text }]} numberOfLines={2}>
                  {h.title}
                </Text>
                {h.answer ? <Text style={[local.answer, { color: t.text, backgroundColor: t.okBg }]}>{h.answer}</Text> : null}
                {h.sub ? (
                  <Text style={[ui.sub, { color: t.sub }]} numberOfLines={1}>
                    {h.sub}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.sub} />
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const local = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, minHeight: 50 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 14 },
  list: { paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  main: { flex: 1, gap: 2 },
  kind: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { fontSize: 16, fontWeight: '600' },
  answer: { alignSelf: 'flex-start', fontSize: 15, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
});
