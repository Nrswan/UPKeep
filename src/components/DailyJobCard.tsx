import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dailyJobs, todaysJob } from '../lib/dailyJobs';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { useToday } from '../lib/useToday';
import { Button, Card, styles as ui } from './ui';

/** One small job a day, so the details fill in a couple of minutes at a time. */
export function DailyJobCard() {
  const t = useTheme();
  const today = useToday();
  const assets = useStore((s) => s.assets);
  const appliances = useStore((s) => s.appliances);
  const policies = useStore((s) => s.policies);
  const docs = useStore((s) => s.docs);
  const inventory = useStore((s) => s.inventory);
  const logs = useStore((s) => s.logs);
  const warranties = useStore((s) => s.warranties);
  const lastBackupAt = useStore((s) => s.settings.lastBackupAt);
  const skipped = useStore((s) => s.settings.skippedJobs);
  const updateSettings = useStore((s) => s.updateSettings);

  const purchases = useStore((s) => s.purchases);
  const proJobs = useStore((s) => s.proJobs);
  // Only things the person typed in count. Starter appliances and tasks are not worth a backup nudge yet.
  const recordCount = logs.length + warranties.length + docs.length + inventory.length + policies.length + purchases.length + proJobs.length;
  const jobs = dailyJobs({ assets, appliances, policies, docs, inventory, lastBackupAt, recordCount }, today);
  const job = todaysJob(jobs, today, skipped);
  if (!job) return null;
  const left = jobs.length;

  const skip = () => {
    const keys = skipped?.date === today ? skipped.keys : [];
    updateSettings({ skippedJobs: { date: today, keys: [...keys, job.key] } });
  };

  return (
    <Card style={local.card}>
      <View style={local.head}>
        <Text style={[ui.label, { color: t.primary }]}>TODAY'S 2-MINUTE JOB</Text>
        <Text style={[local.time, { color: t.sub }]}>about {job.minutes} min</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${job.title}. Do it now`} onPress={() => router.push(job.route as never)} style={local.row}>
        <View style={[local.icon, { backgroundColor: t.okBg }]}>
          <Ionicons name={job.icon as keyof typeof Ionicons.glyphMap} size={24} color={t.primary} />
        </View>
        <View style={local.main}>
          <Text style={[ui.title, { color: t.text }]}>{job.title}</Text>
          <Text style={[ui.sub, { color: t.sub }]}>{job.why}</Text>
        </View>
      </Pressable>
      <View style={ui.row}>
        <View style={local.flex}>
          <Button small label="Do it now" onPress={() => router.push(job.route as never)} />
        </View>
        <View style={local.flex}>
          <Button small kind="plain" label="Something else" onPress={skip} />
        </View>
      </View>
      {left > 1 ? <Text style={[local.time, { color: t.sub }]}>Do one when you have a minute. No rush.</Text> : null}
    </Card>
  );
}

const local = StyleSheet.create({
  card: { gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  time: { fontSize: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 2 },
  flex: { flex: 1 },
});
