import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text } from 'react-native';

import { APP_NAME } from '../lib/brand';
import { buildIcs, CAL_MONTHS, upcomingEvents } from '../lib/calendar';
import { addManyToCalendar } from '../lib/calendarDevice';
import { todayStr } from '../lib/due';
import { shareCalendarFile } from '../lib/io';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Button, Card, styles as ui } from './ui';

/** Sends the next few months of upkeep, warranty ends and renewals to the phone calendar. */
export function CalendarCard() {
  const t = useTheme();
  const assets = useStore((s) => s.assets);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const warranties = useStore((s) => s.warranties);
  const policies = useStore((s) => s.policies);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);

  const today = todayStr();
  const events = upcomingEvents({ assets, tasks, logs, warranties, policies, settings }, today);
  const already = settings.calendarAdded ?? [];
  const fresh = events.filter((e) => !already.includes(e.key));
  const native = Platform.OS !== 'web';

  const add = async (again = false) => {
    if (busy) return;
    setBusy(true);
    setNote('');
    setDenied(false);
    try {
      const r = await addManyToCalendar(events, again ? [] : already);
      // Keep only keys for dates still ahead so the list does not grow forever.
      // A downloaded file on web is not the phone calendar, so nothing is remembered there.
      const keep = [...already, ...r.added].filter((k) => (k.split(':').pop() ?? '') >= today);
      if (native && r.added.length) updateSettings({ calendarAdded: [...new Set(keep)] });
      if (r.problem === 'denied') {
        setDenied(true);
        setNote(`Calendar access is off for ${APP_NAME}. Turn it on in your phone settings, or share a calendar file instead.`);
      } else if (r.problem === 'no-calendar') setNote('Could not find a calendar to add to. Share a calendar file instead.');
      else if (r.problem === 'failed') setNote(`Added ${r.added.length}, then something went wrong. Try again.`);
      else setNote(native ? `Added ${r.added.length} to your calendar.` : 'Downloaded a calendar file. Open it to add the events.');
    } catch {
      setNote('Something went wrong. Try sharing a calendar file instead.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={local.gap}>
      <Text style={[ui.sub, { color: t.text }]}>
        {events.length
          ? `${events.length} thing${events.length === 1 ? '' : 's'} due in the next ${CAL_MONTHS} months${already.length && !fresh.length ? ', all already added' : fresh.length < events.length ? `, ${fresh.length} not added yet` : ''}.`
          : `Nothing due in the next ${CAL_MONTHS} months.`}
      </Text>
      <Button icon="calendar-outline" label={busy ? 'Working' : 'Add to my calendar'} disabled={busy || !fresh.length} onPress={() => add()} />
      {events.length && !fresh.length ? (
        <Button small kind="plain" label="Deleted them? Add them all again" disabled={busy} onPress={() => add(true)} />
      ) : null}
      {native && events.length ? (
        <Button small kind="plain" icon="share-outline" label="Share a calendar file" onPress={() => shareCalendarFile(buildIcs(events)).catch(() => {})} />
      ) : null}
      {note ? <Text style={[ui.sub, { color: t.text }]}>{note}</Text> : null}
      {denied ? <Button small kind="plain" label="Open phone settings" onPress={() => Linking.openSettings()} /> : null}
      <Text style={[local.small, { color: t.sub }]}>
        Events land at 9 AM on the due date. If you do something early or late, add again later to get the new dates. Copies are skipped.
      </Text>
    </Card>
  );
}

const local = StyleSheet.create({
  gap: { gap: 10 },
  small: { fontSize: 12 },
});
