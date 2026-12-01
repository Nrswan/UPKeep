import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { guessPower, POWER_OPTIONS, powerLabel } from '../lib/powertrain';
import { listText, powerChanges } from '../lib/presets';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Asset, LogEntry, Power, Task } from '../lib/types';
import { Card, confirmAction, styles as ui } from './ui';

/** Starter tasks to remove or add so a vehicle's schedule fits its power and brand. */
export function changesFor(asset: Asset, power: Power, tasks: Task[], logs: LogEntry[]) {
  const mine = tasks.filter((t) => t.assetId === asset.id && !t.applianceId);
  const logged = new Set(logs.filter((l) => l.assetId === asset.id).map((l) => l.taskId));
  return powerChanges(mine, logged, power, asset.make);
}

/**
 * Sets a vehicle's power and fixes its starter tasks to match. Saves the power
 * first, then asks before removing or adding any tasks.
 */
export function useApplyPower() {
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const updateAsset = useStore((s) => s.updateAsset);
  const addTask = useStore((s) => s.addTask);
  const removeTask = useStore((s) => s.removeTask);

  return (asset: Asset, power: Power, after?: () => void) => {
    updateAsset(asset.id, { power, keepTasks: undefined });
    const c = changesFor(asset, power, tasks, logs);
    if (!c.remove.length && !c.add.length) {
      after?.();
      return;
    }
    const parts = [
      c.remove.length ? `Remove ${listText(c.remove.map((r) => r.title.toLowerCase()))}.` : '',
      c.add.length ? `Add ${listText(c.add.map((a) => a.title.toLowerCase()))}.` : '',
    ].filter(Boolean);
    confirmAction(
      `Update tasks for ${powerLabel(power).toLowerCase()}?`,
      parts.join(' '),
      'Update tasks',
      () => {
        c.remove.forEach((r) => removeTask(r.id));
        c.add.forEach((p) => addTask({ assetId: asset.id, title: p.title, note: p.note, everyMonths: p.everyMonths, everyMiles: p.everyMiles }));
        after?.();
      },
      false
    );
  };
}

/**
 * Shown on a vehicle added before the app asked what powers it, so an
 * electric car can drop its oil changes with one tap.
 */
export function PowerCard({ asset }: { asset: Asset }) {
  const t = useTheme();
  const apply = useApplyPower();
  const guess = guessPower(asset.make, asset.model);
  return (
    <Card style={local.card}>
      <Text style={[ui.title, { color: t.text }]}>What powers it?</Text>
      <Text style={[ui.sub, { color: t.sub }]}>
        {guess ? `Looks ${guess === 'electric' ? 'electric' : `like a ${powerLabel(guess).toLowerCase()}`} from the model. ` : ''}
        Pick one so the schedule fits. An electric car does not need oil changes.
      </Text>
      <View style={local.grid}>
        {POWER_OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={`It is ${o.label.toLowerCase()}`}
            onPress={() => apply(asset, o.key)}
            style={[local.choice, { backgroundColor: o.key === guess ? t.okBg : t.muted, borderColor: o.key === guess ? t.primary : 'transparent' }]}
          >
            <Ionicons name={o.icon as keyof typeof Ionicons.glyphMap} size={18} color={o.key === guess ? t.primary : t.text} />
            <Text style={[local.label, { color: o.key === guess ? t.primary : t.text }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const local = StyleSheet.create({
  card: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 12, minHeight: 38 },
  label: { fontSize: 14, fontWeight: '700' },
});

/**
 * Shown when a vehicle's power is set but its schedule still has starter
 * tasks that do not fit, like the general transmission task on a Prius.
 * This happens for vehicles added before brand-specific hybrid schedules.
 */
export function ScheduleFixCard({ asset }: { asset: Asset }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const updateAsset = useStore((s) => s.updateAsset);
  const apply = useApplyPower();
  if (!asset.power || asset.keepTasks) return null;
  const c = changesFor(asset, asset.power, tasks, logs);
  if (!c.remove.length) return null;
  const brand = asset.make ? `${asset.make} ` : '';
  return (
    <Card style={local.card}>
      <Text style={[ui.title, { color: t.text }]}>Schedule update</Text>
      <Text style={[ui.sub, { color: t.text }]}>
        {`${listText(c.remove.map((r) => `"${r.title}"`))} ${c.remove.length === 1 ? 'is' : 'are'} not on the schedule for a ${brand}${powerLabel(asset.power).toLowerCase()}.`}
        {c.add.length ? ` We would swap in ${listText(c.add.map((a) => `"${a.title}"`))}.` : ''}
      </Text>
      <View style={local.grid}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Update my schedule"
          onPress={() => apply(asset, asset.power!)}
          style={[local.choice, { backgroundColor: t.okBg, borderColor: t.primary }]}
        >
          <Text style={[local.label, { color: t.primary }]}>Update my schedule</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keep my tasks"
          onPress={() => updateAsset(asset.id, { keepTasks: true })}
          style={[local.choice, { backgroundColor: t.muted, borderColor: 'transparent' }]}
        >
          <Text style={[local.label, { color: t.text }]}>Keep my tasks</Text>
        </Pressable>
      </View>
    </Card>
  );
}
