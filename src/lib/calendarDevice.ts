import * as Calendar from 'expo-calendar';
import * as LegacyCalendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';

import { buildIcs, type CalEvent, eventTimes } from './calendar';
import { shareCalendarFile } from './io';

/**
 * Puts maintenance on the phone's own calendar, which also syncs it to
 * iCloud or Google Calendar. The math lives in lib/calendar.ts.
 */
const native = Platform.OS === 'ios' || Platform.OS === 'android';

function details(e: CalEvent) {
  const { start, end } = eventTimes(e.date);
  return {
    title: e.title,
    notes: e.notes,
    startDate: start,
    endDate: end,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    alarms: [{ relativeOffset: 0 }],
  };
}

/**
 * Opens the phone's own "new event" screen filled in, so the person picks the
 * calendar and taps Add. No permission needed. On web it downloads a file.
 * Resolves to true when the event was saved.
 */
export async function addOneToCalendar(e: CalEvent): Promise<boolean> {
  if (!native) {
    await shareCalendarFile(buildIcs([e]));
    return true;
  }
  const result = await LegacyCalendar.createEventInCalendarAsync(details(e));
  // Android does not say whether the person saved it, so treat "done" as saved.
  return result.action === 'saved' || result.action === 'done';
}

export type AddManyResult = { added: string[]; problem?: 'denied' | 'no-calendar' | 'failed' };

/**
 * Adds many events straight to the default calendar. Skips keys added before
 * so running it twice does not make copies.
 */
export async function addManyToCalendar(events: CalEvent[], already: string[] = []): Promise<AddManyResult> {
  const todo = events.filter((e) => !already.includes(e.key));
  if (!native) {
    await shareCalendarFile(buildIcs(events));
    return { added: todo.map((e) => e.key) };
  }
  const perm = await Calendar.requestCalendarPermissions(Platform.OS === 'ios');
  if (!perm.granted) return { added: [], problem: 'denied' };

  let target: Calendar.ExpoCalendar | undefined;
  try {
    if (Platform.OS === 'ios') target = Calendar.getDefaultCalendarSync();
    else {
      const all = await Calendar.getCalendars();
      target = all.find((c) => c.isPrimary && c.allowsModifications) ?? all.find((c) => c.allowsModifications);
    }
  } catch {
    target = undefined;
  }
  if (!target) return { added: [], problem: 'no-calendar' };

  const added: string[] = [];
  for (const e of todo) {
    try {
      await target.createEvent(details(e));
      added.push(e.key);
    } catch {
      return { added, problem: 'failed' };
    }
  }
  return { added };
}
