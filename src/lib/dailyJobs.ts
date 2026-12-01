import { diffDays } from './due';
import type { Appliance, Asset, HomeDoc, InventoryItem, Policy } from './types';

/**
 * One small job a day on the home screen, so filling in the details takes a
 * couple of minutes at a time instead of one long setup. Each job disappears
 * on its own once the thing it asks for is saved.
 */
export type DailyJob = {
  key: string;
  title: string;
  why: string;
  /** Rough minutes, shown as "about N min". */
  minutes: number;
  icon: string;
  route: { pathname: string; params?: Record<string, string> };
};

type Data = {
  assets: Asset[];
  appliances: Appliance[];
  policies: Policy[];
  docs: HomeDoc[];
  inventory: InventoryItem[];
  lastBackupAt?: string;
  /** How many things the person has entered. A backup only matters once there is something to lose. */
  recordCount: number;
};

const hasFact = (a: Asset, label: string) => (a.facts ?? []).some((f) => f.label.toLowerCase() === label.toLowerCase() && f.value.trim());

/** Every job that still applies, most useful first. */
export function dailyJobs(d: Data, today: string): DailyJob[] {
  const jobs: DailyJob[] = [];
  const homes = d.assets.filter((a) => a.kind === 'home');
  const vehicles = d.assets.filter((a) => a.kind === 'vehicle');

  // A backup comes first once there is real data, because losing the phone loses everything.
  const stale = !d.lastBackupAt || diffDays(d.lastBackupAt, today) > 30;
  if (d.recordCount >= 5 && stale) {
    jobs.push({
      key: 'backup',
      title: d.lastBackupAt ? 'Make a fresh backup' : 'Make your first backup',
      why: 'Everything lives on this phone. A backup in iCloud Drive or Google Drive means a lost phone does not lose your records.',
      minutes: 1,
      icon: 'cloud-upload-outline',
      route: { pathname: '/settings' },
    });
  }

  for (const a of d.appliances.filter((x) => x.option === 'unsure')) {
    const what = a.name.replace(' (type not set)', '').toLowerCase();
    jobs.push({
      key: `type:${a.id}`,
      title: `What kind of ${what} do you have?`,
      why: 'Each kind needs different upkeep. We show you what to look for, or you can say you do not have one.',
      minutes: 1,
      icon: 'help-circle-outline',
      route: { pathname: '/appliance/[id]', params: { id: a.id } },
    });
  }

  for (const v of vehicles.filter((x) => !x.power)) {
    jobs.push({
      key: `power:${v.id}`,
      title: `Tell us what powers your ${v.name}`,
      why: 'Gas, hybrid, electric or diesel. It decides which tasks your vehicle actually needs.',
      minutes: 1,
      icon: 'flash-outline',
      route: { pathname: '/asset/[id]', params: { id: v.id } },
    });
  }

  for (const h of homes) {
    if (!hasFact(h, 'Main water shutoff')) {
      jobs.push({
        key: `shutoff:${h.id}`,
        title: 'Find your main water shutoff',
        why: 'In a leak, finding it fast is what limits the damage. It is often near the water heater, in the garage or by the street.',
        minutes: 2,
        icon: 'water-outline',
        route: { pathname: '/asset/[id]', params: { id: h.id } },
      });
    }
  }

  for (const a of d.appliances.filter((x) => x.option !== 'unsure' && !x.model && !x.photos.length)) {
    jobs.push({
      key: `label:${a.id}`,
      title: `Snap the label on your ${a.name.toLowerCase()}`,
      why: 'The model and serial number are what a repair person asks for first. Scanning the label fills them in.',
      minutes: 2,
      icon: 'scan-outline',
      route: { pathname: '/appliance/[id]', params: { id: a.id } },
    });
  }

  for (const v of vehicles.filter((x) => !hasFact(x, 'VIN'))) {
    jobs.push({
      key: `vin:${v.id}`,
      title: `Scan the VIN on your ${v.name}`,
      why: 'It is on the sticker inside the driver door. One scan saves the VIN and fills in the details.',
      minutes: 1,
      icon: 'barcode-outline',
      route: { pathname: '/asset/edit', params: { id: v.id } },
    });
  }

  for (const a of d.assets.filter((x) => !d.policies.some((p) => p.assetId === x.id))) {
    jobs.push({
      key: `policy:${a.id}`,
      title: `Add the insurance for your ${a.kind === 'home' ? 'home' : a.name}`,
      why: 'Scan the insurance card and the policy number and claims line are one tap away when you need them.',
      minutes: 2,
      icon: 'umbrella-outline',
      route: { pathname: '/policy', params: { assetId: a.id } },
    });
  }

  for (const h of homes.filter((x) => !d.inventory.some((i) => i.assetId === x.id))) {
    jobs.push({
      key: `inventory:${h.id}`,
      title: 'List what is in one room',
      why: 'Start with the living room. After a fire or break-in, insurance asks for a list of what you owned.',
      minutes: 5,
      icon: 'cube-outline',
      route: { pathname: '/item', params: { assetId: h.id, room: 'living' } },
    });
  }

  for (const h of homes.filter((x) => !d.docs.some((doc) => doc.assetId === x.id))) {
    jobs.push({
      key: `doc:${h.id}`,
      title: 'Save one important paper',
      why: 'Your deed, closing papers or insurance declarations page. Snap a photo or add the PDF.',
      minutes: 2,
      icon: 'folder-outline',
      route: { pathname: '/doc', params: { assetId: h.id } },
    });
  }

  return jobs;
}

/** Today's job: the first one not skipped today. */
export function todaysJob(jobs: DailyJob[], today: string, skipped?: { date: string; keys: string[] }): DailyJob | undefined {
  const skip = skipped?.date === today ? skipped.keys : [];
  return jobs.find((j) => !skip.includes(j.key));
}
