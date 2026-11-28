import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildBackup, describeBackup, parseBackup, photoNames } from '../src/lib/backup.ts';
import { dialable, tradeFor } from '../src/lib/contacts.ts';
import { normalizeRecalls } from '../src/lib/recalls.ts';
import { buildReportHtml, esc, spendingByYear } from '../src/lib/report.ts';
import { allSeasonItems, itemsFor, seasonForMonth, seasonKey } from '../src/lib/seasons.ts';

const data = () => ({
  assets: [
    { id: 'h', kind: 'home', name: 'Our <house>', createdAt: '2026-01-01', photo: 'a.jpg', rental: true, facts: [{ label: 'Main water shutoff', value: 'Front yard' }] },
    { id: 'c', kind: 'vehicle', name: 'Jeep', createdAt: '2026-01-01', year: 1999, make: 'Jeep', model: 'Wrangler', mileage: 120000 },
  ],
  tasks: [
    { id: 't1', assetId: 'h', applianceId: 'ap', title: 'Replace cooler pads', everyMonths: 12, startAt: '2026-01-01' },
    { id: 't2', assetId: 'c', title: 'Oil and filter change', everyMonths: 6, everyMiles: 5000, startAt: '2026-01-01' },
  ],
  logs: [
    { id: 'l1', taskId: 't1', assetId: 'h', doneAt: '2026-04-02', cost: 39.99, note: 'Aspen pads', photos: ['b.jpg', 'a.jpg'] },
    { id: 'l2', taskId: 't2', assetId: 'c', doneAt: '2026-05-01', miles: 121000, cost: 64.5, specs: [{ label: 'Oil weight', value: '10W-30' }] },
    { id: 'l3', taskId: 't1', assetId: 'h', doneAt: '2025-04-10', cost: 35 },
  ],
  warranties: [{ id: 'w', name: 'Dishwasher', purchasedAt: '2025-11-09', months: 24, photos: ['c.jpg'], retailer: 'Lowe\'s' }],
  appliances: [{ id: 'ap', assetId: 'h', category: 'cooling', option: 'swamp', name: 'Swamp cooler', brand: 'MasterCool', photos: [] }],
  projects: [{ id: 'p', assetId: 'h', name: 'Bathroom remodel', room: 'bathroom', startedAt: '2026-03-01', photos: ['d.jpg'] }],
  expenses: [
    { id: 'e1', projectId: 'p', category: 'Floors', amount: 412.38, date: '2026-03-05', photos: ['e.jpg'] },
    { id: 'e2', projectId: 'p', category: 'Paint', amount: 64.97, date: '2026-03-06', photos: [] },
  ],
  contacts: [{ id: 'k', name: 'Desert Air', trade: 'HVAC', phone: '(505) 555-0100' }],
  purchases: [{ id: 'pu', assetId: 'h', category: 'paint', name: 'Living room walls', brand: 'Sherwin-Williams', store: 'Home Depot', price: 54.98, specs: [{ label: 'Color name', value: 'Agreeable Gray' }], photos: ['g.jpg'] }],
  proJobs: [{ id: 'j', contactId: 'k', assetId: 'h', title: 'Replaced <the> blower motor', date: '2026-07-02', cost: 410, photos: ['f.jpg'] }],
  seasonChecks: { '2026-fall': ['fa-gutters'] },
  settings: { remindersOn: false, leadDays: 14 },
});

test('a backup round trips with every list and its photos', () => {
  const d = data();
  const text = buildBackup({ ...d, hydrated: true, addAsset() {} }, { 'a.jpg': 'QUJD' }, '2026-11-10T16:00:00.000Z');
  assert.ok(!text.includes('hydrated'), 'only saved data goes in the file');
  const back = parseBackup(text);
  // Lists added in version 1.1 come back empty when the app had none.
  assert.deepEqual(back.data, { ...d, docs: [], policies: [], claims: [], members: [], chores: [], choreLogs: [], inventory: [] });
  assert.deepEqual(back.photos, { 'a.jpg': 'QUJD' });
  assert.equal(back.exportedAt, '2026-11-10T16:00:00.000Z');
  assert.equal(describeBackup(back.data), '2 homes and vehicles, 2 tasks, 3 log entries, 1 warranty, 1 project');
});

test('photo names are collected once from everywhere they are used', () => {
  assert.deepEqual(photoNames(data()).sort(), ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg']);
});

test('bad backup files are refused with a clear message', () => {
  assert.throws(() => parseBackup('not json'), /not a backup from Your Home-E/);
  assert.throws(() => parseBackup('{"app":"other","data":{}}'), /not a backup from Your Home-E/);
  assert.throws(() => parseBackup('[]'), /not a backup from Your Home-E/);
  assert.throws(() => parseBackup(JSON.stringify({ app: 'upkeep', version: 99, data: {} })), /newer version/);
  assert.throws(() => parseBackup(JSON.stringify({ app: 'upkeep', version: 1, data: { assets: 'nope' } })), /damaged/);
});

test('an older or partial backup fills in what is missing and drops unsafe photo names', () => {
  const back = parseBackup(
    JSON.stringify({ app: 'upkeep', version: 1, data: { assets: [{ id: 'h', kind: 'home', name: 'x', createdAt: '2026-01-01' }, null, { name: 'no id' }] }, photos: { 'ok.jpg': 'QQ==', '../evil.jpg': 'QQ==', 'sub/x.jpg': 'QQ==' } })
  );
  assert.equal(back.data.assets.length, 1);
  assert.deepEqual(back.data.contacts, []);
  assert.deepEqual(back.data.seasonChecks, {});
  assert.deepEqual(back.data.settings, { remindersOn: true, leadDays: 7 });
  assert.deepEqual(Object.keys(back.photos), ['ok.jpg']);
});

test('the report includes the right records and escapes what the owner typed', () => {
  const d = data();
  const html = buildReportHtml({ ...d, asset: d.assets[0], today: '2026-11-10' });
  assert.ok(html.includes('Our &lt;house&gt;'));
  assert.ok(!html.includes('<house>'));
  assert.ok(html.includes('Rental property'));
  assert.ok(html.includes('Main water shutoff'));
  assert.ok(html.includes('MasterCool'));
  assert.ok(html.includes('Replace cooler pads'));
  assert.ok(html.includes('Aspen pads'));
  assert.ok(html.includes('Bathroom remodel'));
  assert.ok(html.includes('$477.35'));
  assert.ok(html.includes('Lowe&#39;s'));
  assert.ok(html.includes('Service history (2)'));
  assert.ok(html.includes('Work by pros (1)'));
  assert.ok(html.includes('Replaced &lt;the&gt; blower motor'));
  assert.ok(html.includes('Desert Air'));
  assert.ok(!html.includes('Oil and filter change'), 'another asset\'s work stays out');

  const car = buildReportHtml({ ...d, asset: d.assets[1], today: '2026-11-10' });
  assert.ok(car.includes('1999 Jeep Wrangler'));
  assert.ok(car.includes('120,000 miles'));
  assert.ok(car.includes('Oil weight: 10W-30'));
  assert.ok(car.includes('121,000 mi'));
  assert.ok(!car.includes('Warranties on file'));
  assert.ok(!car.includes('Bathroom remodel'));
  assert.equal(esc(`<a href="x">&'</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

test('spending is grouped by year without float drift', () => {
  const d = data();
  const home = spendingByYear(d.logs.filter((l) => l.assetId === 'h'), d.expenses);
  assert.deepEqual(home, [
    { year: '2026', maintenance: 39.99, diy: 477.35, total: 517.34 },
    { year: '2025', maintenance: 35, diy: 0, total: 35 },
  ]);
  assert.deepEqual(spendingByYear([{ doneAt: '2026-01-01', cost: 0.1 }, { doneAt: '2026-02-01', cost: 0.2 }], []), [
    { year: '2026', maintenance: 0.3, diy: 0, total: 0.3 },
  ]);
});

test('seasons follow the calendar and December counts toward next winter', () => {
  assert.equal(seasonForMonth(3), 'spring');
  assert.equal(seasonForMonth(8), 'summer');
  assert.equal(seasonForMonth(11), 'fall');
  assert.equal(seasonForMonth(12), 'winter');
  assert.equal(seasonForMonth(2), 'winter');
  assert.equal(seasonKey('2026-11-10'), '2026-fall');
  assert.equal(seasonKey('2026-12-15'), '2027-winter');
  assert.equal(seasonKey('2027-01-15'), '2027-winter');
});

test('seasonal items fit what the user has', () => {
  const none = { hasVehicle: false, appliances: new Set() };
  const swamp = { hasVehicle: true, appliances: new Set(['cooling:swamp']) };
  const ids = (s, c) => itemsFor(s, c).map((i) => i.id);
  assert.ok(!ids('fall', none).includes('fa-swamp'));
  assert.ok(!ids('fall', none).includes('fa-battery'));
  assert.ok(ids('fall', swamp).includes('fa-swamp'));
  assert.ok(ids('fall', swamp).includes('fa-battery'));
  assert.ok(!ids('summer', swamp).includes('su-condenser'));
  assert.ok(ids('summer', { hasVehicle: false, appliances: new Set(['cooling:refrigerated']) }).includes('su-condenser'));
  for (const s of ['spring', 'summer', 'fall', 'winter']) assert.ok(ids(s, none).length >= 5, s);
  const all = allSeasonItems().map((i) => i.id);
  assert.equal(new Set(all).size, all.length, 'ids are unique');
});

test('jobs map to the right kind of pro', () => {
  assert.equal(tradeFor('Change brake fluid'), 'Mechanic');
  assert.equal(tradeFor('Oil and filter change'), 'Mechanic');
  assert.equal(tradeFor('Schedule gas furnace inspection'), 'HVAC');
  assert.equal(tradeFor('Schedule AC tune-up'), 'HVAC');
  assert.equal(tradeFor('Replace cooler pads'), 'HVAC');
  assert.equal(tradeFor('Check water heater burner and vent'), 'Plumber');
  assert.equal(tradeFor('Inspect roof'), 'Roofer');
  assert.equal(tradeFor('Check range gas line connector'), 'Appliance repair');
  // "coils" must not send a fridge job to a mechanic.
  assert.equal(tradeFor('Clean refrigerator coils'), 'Appliance repair');
  assert.equal(tradeFor('Test smoke and CO alarms'), undefined);
  assert.equal(dialable('(505) 555-0100'), '5055550100');
  assert.equal(dialable('+1 505.555.0100'), '+15055550100');
});

test('recall results are read whatever the key capitalization', () => {
  const upper = normalizeRecalls({
    Count: 1,
    results: [{ NHTSACampaignNumber: '12V345000', Component: 'AIR BAGS', Summary: ' Inflator may rupture. ', Consequence: 'Injury', Remedy: 'Dealer replaces it.', ReportReceivedDate: '01/02/2012' }],
  });
  assert.deepEqual(upper, [
    { campaign: '12V345000', component: 'AIR BAGS', summary: 'Inflator may rupture.', consequence: 'Injury', remedy: 'Dealer replaces it.', reported: '01/02/2012' },
  ]);
  const lower = normalizeRecalls({ Results: [{ nhtsaCampaignNumber: 'X', component: 'BRAKES', summary: 's' }, null, {}] });
  assert.equal(lower.length, 1);
  assert.equal(lower[0].component, 'BRAKES');
  assert.deepEqual(normalizeRecalls({ Count: 0, results: [] }), []);
  assert.deepEqual(normalizeRecalls(null), []);
  assert.deepEqual(normalizeRecalls('oops'), []);
});

test('every appliance has a setup question and every type has a how to tell guide', async () => {
  const { APPLIANCES, findOption, UNSURE } = await import('../src/lib/appliances.ts');
  const { questionFor } = await import('../src/lib/identify.ts');
  for (const c of APPLIANCES) {
    const q = questionFor(c.key);
    assert.ok(q, `question for ${c.key}`);
    if (c.options.length > 1) {
      assert.deepEqual(q.guide.map((g) => g.option).sort(), c.options.map((o) => o.key).sort(), `guide covers every ${c.key} type`);
      for (const g of q.guide) assert.ok(g.signs.length >= 2, `${c.key} ${g.option} has signs`);
      const unsure = findOption(c.key, UNSURE);
      assert.equal(unsure.label, `${c.label} (type not set)`);
    }
  }
  // Gas appliances always carry the safety line.
  for (const k of ['waterheater', 'range', 'dryer', 'heating']) assert.match(questionFor(k).safety, /smell gas/);
});

test('not sure only adds upkeep that is safe for every type', async () => {
  const { findOption, UNSURE } = await import('../src/lib/appliances.ts');
  const titles = (c) => findOption(c, UNSURE).tasks.map((x) => x.title);
  assert.deepEqual(titles('range'), ['Clean range hood filter']);
  assert.deepEqual(titles('waterheater'), ['Test water heater relief valve']);
  assert.ok(!titles('dryer').some((x) => /gas/i.test(x)));
  assert.ok(!titles('range').some((x) => /gas|burner/i.test(x)));
  assert.deepEqual(titles('cooling'), []);
});

test('changing type swaps tasks but keeps anything with history', async () => {
  const { planTypeChange } = await import('../src/lib/appliances.ts');
  const current = [
    { id: 'a', title: 'Clean range burner ports and igniters' },
    { id: 'b', title: 'Check range gas line connector' },
    { id: 'c', title: 'Clean range hood filter' },
  ];
  const plan = planTypeChange(current, new Set(['a']), 'range', 'electric');
  assert.deepEqual(plan.removeIds, ['b']);
  assert.deepEqual(plan.add.map((x) => x.title), ['Clean range drip pans and check elements']);
  const fromUnsure = planTypeChange([{ id: 'r', title: 'Test water heater relief valve' }], new Set(), 'waterheater', 'gas');
  assert.deepEqual(fromUnsure.removeIds, []);
  assert.equal(fromUnsure.add.length, 3);
});

test('who to call: the right search for each job', async () => {
  const { searchFor, googleUrl, tradeInfo, initials, webUrl, TRADES } = await import('../src/lib/contacts.ts');
  assert.equal(searchFor('Replace cooler pads', 'HVAC'), 'swamp cooler service near me');
  assert.equal(searchFor('Schedule AC tune-up', 'HVAC'), 'HVAC technician near me');
  assert.equal(searchFor('Clean dryer vent duct', 'Appliance repair'), 'dryer vent cleaning near me');
  assert.equal(searchFor('Inspect brakes', 'Mechanic'), 'brake repair near me');
  assert.equal(searchFor('Clean refrigerator coils', 'Appliance repair'), 'appliance repair near me');
  assert.equal(searchFor('Something odd', 'Pool service'), 'Pool service near me');
  assert.equal(googleUrl('HVAC technician near me'), 'https://www.google.com/search?q=HVAC%20technician%20near%20me');
  for (const k of TRADES) assert.ok(tradeInfo(k).search.endsWith('near me'), k);
  assert.equal(initials("Sal's Garage"), 'SG');
  assert.equal(initials('Mike'), 'MI');
  assert.equal(initials('  '), '?');
  assert.equal(webUrl('example.com'), 'https://example.com');
  assert.equal(webUrl('http://x.com'), 'http://x.com');
});

test('home screen score, level, greeting and tip', async () => {
  const { greeting, healthScore, healthLabel, level, tipOfDay, TIPS } = await import('../src/lib/fun.ts');
  assert.equal(greeting(2), 'Up late?');
  assert.equal(greeting(8), 'Good morning');
  assert.equal(greeting(13), 'Good afternoon');
  assert.equal(greeting(20), 'Good evening');
  assert.equal(healthScore([]), 100);
  assert.equal(healthScore(['ok', 'ok', 'unlogged', 'ok']), 100);
  assert.equal(healthScore(['overdue', 'ok', 'ok', 'ok']), 75);
  assert.equal(healthScore(['soon', 'ok']), 75);
  assert.equal(healthLabel(95), 'Great shape');
  assert.equal(healthLabel(40), 'Time to catch up');
  assert.deepEqual(level(0), { name: 'Rookie', next: 'Handy', toNext: 5, progress: 0 });
  assert.equal(level(5).name, 'Handy');
  assert.equal(level(14).toNext, 1);
  assert.deepEqual(level(100), { name: 'Master', toNext: 0, progress: 1 });
  assert.equal(tipOfDay('2026-11-26'), tipOfDay('2026-11-26'));
  assert.notEqual(tipOfDay('2026-11-26'), tipOfDay('2026-11-27'));
  assert.ok(TIPS.includes(tipOfDay('2027-02-28')));
});
