import type { AssetKind, Power } from './types';

export type Preset = {
  title: string;
  everyMonths?: number;
  everyMiles?: number;
  note?: string;
  /** Not shown at all for these, because the part does not exist. An electric car has no engine oil. */
  skip?: Power[];
  /** Shown but switched off to start for these, because many do not need it. */
  offFor?: Power[];
  /** Only shown for these. */
  only?: Power[];
};

/**
 * Starter schedules. These are common rules of thumb, not manufacturer specs.
 * Every interval can be changed in the app.
 */
export const PRESETS: Record<AssetKind, Preset[]> = {
  // Appliance upkeep is not here. It comes from lib/appliances.ts based on what the home has.
  home: [
    { title: 'Test smoke and CO alarms', everyMonths: 1 },
    { title: 'Replace smoke alarm batteries', everyMonths: 12 },
    { title: 'Clean gutters', everyMonths: 6 },
    { title: 'Check fire extinguisher', everyMonths: 12 },
    { title: 'Inspect roof', everyMonths: 12 },
    { title: 'Check caulk around tubs and windows', everyMonths: 12 },
    { title: 'Check under sinks for leaks', everyMonths: 6 },
  ],
  vehicle: [
    { title: 'Oil and filter change', everyMonths: 6, everyMiles: 5000, skip: ['electric'] },
    { title: 'Rotate tires', everyMonths: 6, everyMiles: 6000 },
    { title: 'Check tire pressure', everyMonths: 1 },
    { title: 'Replace engine air filter', everyMonths: 12, everyMiles: 15000, skip: ['electric'] },
    { title: 'Replace cabin air filter', everyMonths: 12, everyMiles: 15000 },
    { title: 'Inspect brakes', everyMonths: 12, everyMiles: 12000 },
    {
      title: 'Clean and lube brake calipers',
      everyMonths: 12,
      only: ['electric', 'plugin', 'hybrid'],
      offFor: ['hybrid', 'plugin'],
      note: 'Regenerative braking means the brakes get little use, so they can stick or rust. Most important where roads are salted.',
    },
    { title: 'Replace wiper blades', everyMonths: 12 },
    { title: 'Test battery', everyMonths: 12, note: 'Electric and hybrid vehicles still have a small 12-volt battery that runs the electronics.' },
    { title: 'Check charging cable and port', everyMonths: 12, only: ['electric', 'plugin'] },
    { title: 'Change brake fluid', everyMonths: 24, everyMiles: 30000 },
    { title: 'Change transmission fluid', everyMonths: 48, everyMiles: 50000, skip: ['electric'] },
    {
      title: 'Flush coolant',
      everyMonths: 60,
      everyMiles: 60000,
      offFor: ['electric'],
      note: 'Some electric vehicles have battery coolant with a long service interval and some have none. Check your manual.',
    },
    { title: 'Replace fuel filter', everyMonths: 24, everyMiles: 30000, only: ['diesel'] },
    { title: 'Check diesel exhaust fluid (DEF)', everyMonths: 3, everyMiles: 5000, only: ['diesel'], note: 'Most diesels from 2010 on use DEF. Turn this off if yours does not.' },
    { title: 'Drain water from the fuel separator', everyMonths: 6, everyMiles: 10000, only: ['diesel'] },
    { title: 'Renew registration', everyMonths: 12 },
  ],
};

const GENERIC_TRANSMISSION = 'Change transmission fluid';

/**
 * The hybrid transmission task, by brand. Hybrid transmissions work very
 * differently from a regular automatic, and each brand schedules them
 * differently. From the owner's manuals and maintenance guides:
 *
 * Toyota and Lexus: no replacement on the normal schedule, inspection only.
 * Ford and Lincoln: replace at 150,000 miles, or every 30,000 when towing.
 * Hyundai, Kia and Genesis: "No service required" on the normal schedule.
 * Honda and Acura: replace when the Maintenance Minder shows code 3.
 *
 * Returns null when the brand has no task at all.
 */
export function hybridTransmission(make?: string): Preset | null | undefined {
  const m = (make ?? '').trim().toLowerCase();
  if (m === 'toyota' || m === 'lexus') {
    return {
      title: 'Inspect hybrid transmission fluid',
      everyMonths: 72,
      everyMiles: 60000,
      only: ['hybrid', 'plugin'],
      note: 'Toyota and Lexus do not schedule a fluid change for normal driving. Have it looked at during service. It needs changing if you tow or drive in severe conditions.',
    };
  }
  if (m === 'ford' || m === 'lincoln') {
    return {
      title: 'Change hybrid transmission fluid',
      everyMiles: 150000,
      only: ['hybrid', 'plugin'],
      note: 'Ford schedules this at 150,000 miles. If you tow or drive in severe conditions, Ford says every 30,000 miles.',
    };
  }
  if (m === 'hyundai' || m === 'kia' || m === 'genesis') return null;
  if (m === 'honda' || m === 'acura') {
    return {
      title: 'Change transmission fluid at Maintenance Minder code 3',
      everyMonths: 12,
      only: ['hybrid', 'plugin'],
      note: 'Honda decides this with the Maintenance Minder on your dash. This is a yearly reminder to look for code 3 and change the fluid when it shows.',
    };
  }
  // Any other brand: undefined means keep the general task.
  return undefined;
}

/** Brands whose hybrid transmission schedule replaces the general one. */
const HYBRID_TRANSMISSION_TITLES = [
  'Inspect hybrid transmission fluid',
  'Change hybrid transmission fluid',
  'Change transmission fluid at Maintenance Minder code 3',
];

/** Starter tasks that fit a vehicle with this kind of power and brand. */
export function presetsFor(kind: AssetKind, power?: Power, make?: string): Preset[] {
  if (kind === 'home') return PRESETS.home;
  const p = power ?? 'gas';
  const list = PRESETS.vehicle.filter((x) => !x.skip?.includes(p) && (!x.only || x.only.includes(p)));
  if (p !== 'hybrid' && p !== 'plugin') return list;
  const special = hybridTransmission(make);
  if (special === undefined) return list;
  const at = list.findIndex((x) => x.title === GENERIC_TRANSMISSION);
  const out = list.filter((x) => x.title !== GENERIC_TRANSMISSION);
  if (special) out.splice(at === -1 ? out.length : at, 0, special);
  return out;
}

/** Whether a starter task begins switched on. */
export function presetStartsOn(preset: Preset, power?: Power): boolean {
  return !preset.offFor?.includes(power ?? 'gas');
}

export type PowerChanges = {
  /** Starter tasks on this vehicle that do not fit the new power, like oil changes on an electric car. */
  remove: { id: string; title: string }[];
  /** Starter tasks the new power needs that the vehicle does not have yet. */
  add: Preset[];
};

/**
 * What to change when a vehicle's power is set or corrected. Only starter
 * tasks are touched, matched by title, so tasks the owner made are left alone.
 * Tasks with history are kept, since that history is the owner's record.
 */
export function powerChanges(
  tasks: { id: string; title: string }[],
  loggedTaskIds: Set<string>,
  power: Power,
  make?: string
): PowerChanges {
  const fits = presetsFor('vehicle', power, make);
  const fitTitles = new Set(fits.map((p) => p.title.toLowerCase()));
  const allTitles = new Set([...PRESETS.vehicle.map((p) => p.title), ...HYBRID_TRANSMISSION_TITLES].map((t) => t.toLowerCase()));
  const have = new Set(tasks.map((t) => t.title.toLowerCase()));
  return {
    remove: tasks.filter((t) => allTitles.has(t.title.toLowerCase()) && !fitTitles.has(t.title.toLowerCase()) && !loggedTaskIds.has(t.id)),
    // Only tasks that depend on power. A gas car that dropped "Rotate tires" by choice does not get it back.
    add: fits.filter(
      (p) =>
        (p.only || p.skip || HYBRID_TRANSMISSION_TITLES.includes(p.title) || p.title === GENERIC_TRANSMISSION) &&
        presetStartsOn(p, power) &&
        !have.has(p.title.toLowerCase())
    ),
  };
}

/** "a, b and c" without an Oxford comma. */
export function listText(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
