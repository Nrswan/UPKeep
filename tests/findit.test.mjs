import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildBackup, parseBackup, photoNames } from '../src/lib/backup.ts';
import { buildIcs, eventTimes, icsText, upcomingEvents } from '../src/lib/calendar.ts';
import { choreDayText, planChoreDays } from '../src/lib/chores.ts';
import { buildInsuranceHtml, buildInventoryHtml, inventoryPhotoNames } from '../src/lib/insuranceReport.ts';
import { byRoom, inventoryTotal, itemGaps, itemWorth, matchesItem, needsRider } from '../src/lib/inventory.ts';
import { queryTerms, searchAll, stem } from '../src/lib/search.ts';

const today = '2026-11-28';

const items = [
  { id: 'tv', assetId: 'h', room: 'living', category: 'electronics', name: 'TV', brand: 'Samsung', model: 'QN65', serial: 'SN123', price: 900, value: 1100, photos: ['tv.jpg'] },
  { id: 'ring', assetId: 'h', room: 'bedroom', category: 'jewelry', name: 'Wedding ring', price: 2400, photos: [] },
  { id: 'chairs', assetId: 'h', room: 'dining', category: 'furniture', name: 'Dining chairs', price: 80, qty: 6, photos: ['c.jpg'] },
  { id: 'drill', assetId: 'h', room: 'garage', category: 'tools', name: 'Drill <set>', price: 199, photos: ['receipt.pdf'] },
  { id: 'other', assetId: 'x', room: 'garage', category: 'tools', name: 'Elsewhere saw', price: 50, photos: [] },
];

test('inventory: worth, rooms, riders and gaps', () => {
  assert.equal(itemWorth(items[0]), 1100);
  assert.equal(itemWorth(items[2]), 480);
  assert.equal(itemWorth({}), 0);
  const mine = items.slice(0, 4);
  assert.equal(inventoryTotal(mine), 1100 + 2400 + 480 + 199);
  assert.deepEqual(byRoom(mine).map((r) => r.label), ['Living room', 'Dining room', 'Bedroom', 'Garage']);
  assert.equal(byRoom(mine).find((r) => r.room === 'dining').count, 6);
  assert.deepEqual(needsRider(mine).map((i) => i.id), ['ring']);
  assert.deepEqual(itemGaps(items[0]), []);
  assert.deepEqual(itemGaps(items[1]), ['photo']);
  assert.deepEqual(itemGaps(items[3]), ['serial number']);
  assert.ok(matchesItem(items[0], 'sn12') && matchesItem(items[0], 'living') && !matchesItem(items[0], 'ring'));
  assert.deepEqual(inventoryPhotoNames(mine), ['tv.jpg', 'c.jpg']);
});

test('inventory PDF: rooms, totals, escaping and hidden costs', () => {
  const html = buildInventoryHtml({ title: 'Elm St', items: items.slice(0, 4), today, photoSrc: { 'tv.jpg': 'data:image/jpeg;base64,QQ==', 'c.jpg': 'javascript:x' } });
  for (const w of ['Belongings (9 items, $4,179.00)', 'Living room', 'Samsung QN65', 'SN123', '$1,100.00', 'Dining chairs x 6', 'Drill &lt;set&gt;', 'data:image/jpeg;base64,QQ==']) {
    assert.ok(html.includes(w), w);
  }
  assert.ok(!html.includes('javascript:') && !html.includes('<set>'));
  assert.ok(!buildInventoryHtml({ title: 'x', items, today, hideCosts: true }).includes('$'));
  // In the insurance summary, only this home's things.
  const ins = buildInsuranceHtml({
    asset: { id: 'h', kind: 'home', name: 'Elm St', createdAt: today },
    policies: [], claims: [], appliances: [], warranties: [], projects: [], expenses: [], proJobs: [], contacts: [], tasks: [], logs: [], docs: [],
    inventory: items,
    today,
  });
  assert.ok(ins.includes('Wedding ring') && !ins.includes('Elsewhere saw'));
});

const data = {
  assets: [
    { id: 'h', kind: 'home', name: 'Elm St', createdAt: '2025-01-01', facts: [{ label: 'Main water shutoff', value: 'Front yard' }] },
    { id: 'v', kind: 'vehicle', name: 'Jeep', createdAt: '2025-01-01' },
  ],
  tasks: [
    { id: 'f', assetId: 'h', title: 'Replace furnace filter', everyMonths: 3, startAt: '2026-10-01', specs: [{ label: 'Size', value: '20x25x1' }] },
    { id: 'o', assetId: 'v', title: 'Oil change', everyMonths: 6, startAt: '2026-07-01', specs: [{ label: 'Oil weight', value: '5W-30' }] },
    { id: 'c', assetId: 'h', title: 'Service swamp cooler', everyMonths: 12, startAt: '2027-05-01' },
  ],
  logs: [{ id: 'l', taskId: 'c', assetId: 'h', doneAt: '2026-05-02', contactId: 'k' }],
  appliances: [{ id: 'ap', assetId: 'h', category: 'cooling', option: 'swamp', name: 'Swamp cooler', brand: 'Champion', photos: [] }],
  purchases: [{ id: 'b', assetId: 'h', category: 'paint', name: 'Living room walls', brand: 'Sherwin-Williams', specs: [{ label: 'Color name', value: 'Agreeable Gray' }], photos: [] }],
  contacts: [{ id: 'k', name: 'Desert Air', trade: 'hvac' }],
  proJobs: [{ id: 'j', contactId: 'k', assetId: 'h', title: 'Replaced cooler motor', date: '2026-06-01', photos: [] }],
  warranties: [{ id: 'w', name: 'Water heater', purchasedAt: '2026-01-10', months: 11, photos: [] }],
  projects: [],
  expenses: [],
  docs: [{ id: 'd', assetId: 'h', category: 'deed', title: 'Warranty deed', photos: [] }],
  policies: [{ id: 'p', assetId: 'h', type: 'home', company: 'Acme', policyNumber: 'HO-123', renewsAt: '2027-01-20', photos: [] }],
  claims: [],
  inventory: items,
  chores: [{ id: 'ch', title: 'Take out the trash', everyDays: 7, startAt: today }],
};

test('search: plain questions find the answer', () => {
  assert.equal(stem('filters'), 'filter');
  assert.equal(stem('replaced'), stem('replace'));
  assert.deepEqual(queryTerms('What size is my furnace filter?'), ['size', 'furnac', 'filter']);

  const filter = searchAll(data, 'what size is my furnace filter');
  assert.equal(filter[0].title, 'Replace furnace filter');
  assert.equal(filter[0].answer, 'Size: 20x25x1');

  const who = searchAll(data, 'who fixed the cooler');
  assert.equal(who[0].kind, 'job');
  assert.ok(who[0].sub.includes('Desert Air'));

  assert.equal(searchAll(data, 'oil weight')[0].answer, 'Oil weight: 5W-30');
  assert.equal(searchAll(data, 'paint color')[0].answer, 'Color name: Agreeable Gray');
  assert.equal(searchAll(data, 'policy number')[0].answer, 'Policy number: HO-123');
  assert.equal(searchAll(data, 'tv serial')[0].answer, 'Serial: SN123');
  assert.equal(searchAll(data, 'water shutoff')[0].answer, 'Main water shutoff: Front yard');
  assert.equal(searchAll(data, 'deed')[0].kind, 'document');
  assert.equal(searchAll(data, 'trash')[0].kind, 'chore');
  assert.deepEqual(searchAll(data, 'the my'), []);
  assert.deepEqual(searchAll(data, 'zebra'), []);
  for (const h of searchAll(data, 'a', 100).concat(searchAll(data, 'elm'))) assert.ok(h.route.pathname.startsWith('/'));
});

test('chore reminders: one entry per day for the next week', () => {
  const members = [{ id: 'm', name: 'Jamie', role: 'kid', color: 'blue' }];
  const chores = [
    { id: 't', title: 'Trash', memberId: 'm', everyDays: 7, startAt: '2026-11-25' },
    { id: 'd', title: 'Dishes', everyDays: 1, startAt: '2026-11-01' },
    { id: 'g', title: 'Clean garage', startAt: '2026-11-30' },
    { id: 'x', title: 'Done once', startAt: '2026-11-01' },
  ];
  const logs = [
    { id: '1', choreId: 'd', doneAt: today },
    { id: '2', choreId: 'x', doneAt: '2026-11-20' },
  ];
  const days = planChoreDays(chores, logs, members, today, 7);
  assert.equal(days.length, 7);
  // Trash is late, so it counts today. Dishes were done today, so they start tomorrow.
  assert.deepEqual(days[0], { date: today, items: [{ title: 'Trash', who: 'Jamie' }] });
  assert.deepEqual(days[1].items.map((i) => i.title), ['Dishes']);
  assert.deepEqual(days[2].items.map((i) => i.title).sort(), ['Clean garage', 'Dishes']);
  assert.ok(days.every((d) => !d.items.some((i) => i.title === 'Done once')));
  assert.equal(days.filter((d) => d.items.some((i) => i.title === 'Trash')).length, 1);
  assert.deepEqual(choreDayText(days[0]), { title: 'Chore today: Trash', body: 'For Jamie' });
  const many = choreDayText({ date: today, items: [1, 2, 3, 4, 5, 6].map((n) => ({ title: `C${n}` })) });
  assert.equal(many.title, '6 chores today');
  assert.equal(many.body, 'C1. C2. C3. C4 and 2 more.');
});

test('calendar: upcoming events and a valid .ics file', () => {
  const events = upcomingEvents({ ...data, settings: { leadDays: 7 } }, today);
  const titles = events.map((e) => e.title);
  assert.ok(titles.includes('Replace furnace filter (Elm St)'));
  assert.ok(titles.includes('Oil change (Jeep)'));
  assert.ok(titles.includes('Warranty ends: Water heater'));
  assert.ok(titles.includes('Acme homeowners policy renews'));
  assert.ok(!titles.some((t) => t.startsWith('Service swamp cooler')), 'outside 3 months');
  assert.deepEqual(events.map((e) => e.date), [...events.map((e) => e.date)].sort());
  assert.ok(events.every((e) => e.date >= today));

  const { start, end } = eventTimes('2026-12-15');
  assert.equal(start.getHours(), 9);
  assert.equal(end.getTime() - start.getTime(), 30 * 60 * 1000);

  assert.equal(icsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const ics = buildIcs([{ key: 'f:2026-12-15', date: '2026-12-15', title: 'Filter, furnace', notes: 'x'.repeat(120) }], new Date('2026-11-28T12:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20261215T090000') && ics.includes('DTEND:20261215T093000'));
  assert.ok(ics.includes('SUMMARY:Filter\\, furnace'));
  assert.ok(ics.includes('UID:f:2026-12-15@yourhomee'));
  assert.ok(ics.split('\r\n').every((l) => l.length <= 75), 'lines folded');
});

test('backups carry the inventory and its photos', () => {
  const full = {
    assets: data.assets, tasks: [], logs: [], warranties: [], appliances: [], projects: [], expenses: [], contacts: [], proJobs: [], purchases: [],
    seasonChecks: {}, docs: [], policies: [], claims: [], members: [], chores: [], choreLogs: [],
    inventory: items,
    settings: { remindersOn: true, leadDays: 7 },
  };
  assert.ok(photoNames(full).includes('tv.jpg') && photoNames(full).includes('receipt.pdf'));
  const back = parseBackup(buildBackup(full, {}, 'now'));
  assert.equal(back.data.inventory.length, 5);
});

test('tip of the day: a new tip every day and no repeats until all are shown', async () => {
  const { tipOfDay, TIPS } = await import('../src/lib/fun.ts');
  const { addDays } = await import('../src/lib/due.ts');
  const seen = new Set();
  for (let i = 0; i < TIPS.length; i++) seen.add(tipOfDay(addDays('2026-12-30', i)));
  assert.equal(seen.size, TIPS.length);
  assert.equal(tipOfDay('2026-12-30'), tipOfDay(addDays('2026-12-30', TIPS.length)));
  assert.ok(TIPS.length >= 40);
});
