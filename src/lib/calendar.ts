import { APP_NAME } from './brand';
import { addDays, computeDue, latestLog, parseDate, warrantyInfo } from './due';
import { policyType } from './insurance';
import type { Asset, LogEntry, Policy, Settings, Task, WarrantyItem } from './types';

/**
 * Upcoming maintenance as calendar events, and the .ics text for calendar
 * apps. Events are 30 minutes at 9 AM local time rather than all day, which
 * works the same in every calendar app.
 */
export type CalEvent = {
  /** Stable across exports, so a calendar app updates instead of duplicating. */
  key: string;
  date: string;
  title: string;
  notes: string;
};

export const CAL_HOUR = 9;
export const CAL_MONTHS = 3;

type Data = { assets: Asset[]; tasks: Task[]; logs: LogEntry[]; warranties: WarrantyItem[]; policies: Policy[]; settings: Pick<Settings, 'leadDays'> };

/** The next due date of every task, plus warranty ends and policy renewals, within the window. */
export function upcomingEvents(d: Data, today: string, months = CAL_MONTHS): CalEvent[] {
  const end = addDays(today, Math.round(months * 30.5));
  const assetById = new Map(d.assets.map((a) => [a.id, a]));
  const out: CalEvent[] = [];
  for (const t of d.tasks) {
    const asset = assetById.get(t.assetId);
    if (!asset) continue;
    const due = computeDue(t, latestLog(d.logs, t.id), asset, today, d.settings.leadDays);
    if (!due.dueDate) continue;
    // Late work goes on today so it still shows up.
    const date = due.dueDate < today ? today : due.dueDate;
    if (date > end) continue;
    out.push({
      key: `${t.id}:${date}`,
      date,
      title: `${t.title} (${asset.name})`,
      notes: [t.note, `Check it off in ${APP_NAME} when it is done.`].filter(Boolean).join('\n'),
    });
  }
  for (const w of d.warranties) {
    const info = warrantyInfo(w, today);
    if (info.status === 'expired' || info.expiresAt > end) continue;
    out.push({ key: `${w.id}:${info.expiresAt}`, date: info.expiresAt, title: `Warranty ends: ${w.name}`, notes: 'Last day to make a warranty claim.' });
  }
  for (const p of d.policies) {
    if (!p.renewsAt || p.renewsAt < today || p.renewsAt > end) continue;
    out.push({
      key: `${p.id}:${p.renewsAt}`,
      date: p.renewsAt,
      title: `${p.company} ${policyType(p.type).label.toLowerCase()} policy renews`,
      notes: [p.policyNumber && `Policy #${p.policyNumber}`, 'Compare quotes before it renews.'].filter(Boolean).join('\n'),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** Start and end of the event as Date objects in local time. */
export function eventTimes(date: string, hour = CAL_HOUR): { start: Date; end: Date } {
  const start = parseDate(date);
  start.setHours(hour, 0, 0, 0);
  return { start, end: new Date(start.getTime() + 30 * 60 * 1000) };
}

/** Escapes text the way the iCalendar format needs. */
export function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 characters are folded onto the next line with a leading space. */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += i === 0 ? 75 : 74) parts.push(line.slice(i, i === 0 ? 75 : i + 74));
  return parts.join('\r\n ');
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const local = (date: string, hour: number, minute: number) => `${date.replace(/-/g, '')}T${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}00`;

/** An .ics calendar file. Times are "floating" local times, so 9 AM stays 9 AM wherever the phone is. */
export function buildIcs(events: CalEvent[], now: Date = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_NAME}//Maintenance//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(APP_NAME)}`];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.key.replace(/[^\w:.-]/g, '')}@yourhomee`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${local(e.date, CAL_HOUR, 0)}`,
      `DTEND:${local(e.date, CAL_HOUR, 30)}`,
      `SUMMARY:${icsText(e.title)}`,
      `DESCRIPTION:${icsText(e.notes)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(e.title)}`,
      'TRIGGER:-PT0M',
      'END:VALARM',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
