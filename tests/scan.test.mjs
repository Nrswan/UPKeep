import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dailyJobs, todaysJob } from '../src/lib/dailyJobs.ts';
import { datesIn, parseInsuranceCard, parseLabel, parseReceipt } from '../src/lib/ocr.ts';
import { hybridTransmission, powerChanges, presetsFor } from '../src/lib/presets.ts';
import { cleanVin, findVin, niceMake, parseDecode, powerFromDecode, vinCheckDigitOk } from '../src/lib/vin.ts';

const titles = (power, make) => presetsFor('vehicle', power, make).map((p) => p.title);

test('hybrid transmission schedules follow each brand', () => {
  // Toyota and Lexus: inspection only, at 60,000 miles. No 50,000 mile change.
  assert.ok(!titles('hybrid', 'Toyota').includes('Change transmission fluid'));
  assert.ok(titles('hybrid', 'Toyota').includes('Inspect hybrid transmission fluid'));
  assert.equal(hybridTransmission('Lexus').everyMiles, 60000);
  // Ford: 150,000 miles.
  assert.equal(presetsFor('vehicle', 'hybrid', 'Ford').find((p) => p.title === 'Change hybrid transmission fluid').everyMiles, 150000);
  // Hyundai and Kia: nothing scheduled.
  assert.ok(!titles('hybrid', 'Kia').some((t) => /transmission/i.test(t)));
  assert.ok(!titles('plugin', 'Hyundai').some((t) => /transmission/i.test(t)));
  // Honda: the Maintenance Minder.
  assert.ok(titles('hybrid', 'Honda').includes('Change transmission fluid at Maintenance Minder code 3'));
  // Unknown brands and gas cars keep the general task.
  assert.ok(titles('hybrid', 'Subaru').includes('Change transmission fluid'));
  assert.ok(titles('gas', 'Toyota').includes('Change transmission fluid'));
  assert.ok(titles(undefined, undefined).includes('Change transmission fluid'));

  // A Prius set up with the general task gets it swapped, unless it has history.
  const tasks = [{ id: 't', title: 'Change transmission fluid' }, { id: 'o', title: 'Oil and filter change' }, { id: 'a', title: 'Replace engine air filter' }];
  const c = powerChanges(tasks, new Set(), 'hybrid', 'Toyota');
  assert.deepEqual(c.remove.map((r) => r.id), ['t']);
  assert.deepEqual(c.add.map((a) => a.title), ['Inspect hybrid transmission fluid']);
  assert.deepEqual(powerChanges(tasks, new Set(['t']), 'hybrid', 'Toyota').remove, []);
  // Hyundai hybrid: removed, nothing added.
  const k = powerChanges(tasks, new Set(), 'hybrid', 'Hyundai');
  assert.deepEqual(k.remove.map((r) => r.id), ['t']);
  assert.deepEqual(k.add, []);
  // Back to gas brings the general task back.
  const g = powerChanges([{ id: 'i', title: 'Inspect hybrid transmission fluid' }], new Set(), 'gas', 'Toyota');
  assert.deepEqual(g.remove.map((r) => r.id), ['i']);
  assert.ok(g.add.some((a) => a.title === 'Change transmission fluid'));
});

test('VIN check digit and finding a VIN in a barcode', () => {
  assert.ok(vinCheckDigitOk('1M8GDM9AXKP042788'));
  assert.ok(!vinCheckDigitOk('1M8GDM9A1KP042788'));
  assert.ok(!vinCheckDigitOk('1M8GDM9AXKP04278'));
  assert.ok(!vinCheckDigitOk('IM8GDM9AXKP042788'), 'I is never in a VIN');
  assert.equal(cleanVin(' 1m8-gdm9axkp 042788 '), '1M8GDM9AXKP042788');
  // Door jamb Code 39 barcodes often add a leading I.
  assert.equal(findVin('I1M8GDM9AXKP042788'), '1M8GDM9AXKP042788');
  // Registration barcodes hold a whole record.
  assert.equal(findVin('NM|REG|ABC1234|1M8GDM9AXKP042788|2026'), '1M8GDM9AXKP042788');
  assert.equal(findVin('HELLO WORLD 12345'), undefined);
});

test('reading the VIN lookup', () => {
  assert.equal(niceMake('TOYOTA'), 'Toyota');
  assert.equal(niceMake('MERCEDES-BENZ'), 'Mercedes-Benz');
  assert.equal(niceMake('LAND ROVER'), 'Land Rover');
  assert.equal(niceMake('POLARIS'), 'Polaris');
  assert.equal(powerFromDecode({ ElectrificationLevel: 'BEV (Battery Electric Vehicle)', FuelTypePrimary: 'Electric' }), 'electric');
  assert.equal(powerFromDecode({ ElectrificationLevel: 'PHEV (Plug-in Hybrid Electric Vehicle)', FuelTypePrimary: 'Gasoline' }), 'plugin');
  assert.equal(powerFromDecode({ ElectrificationLevel: 'HEV (Strong Hybrid)', FuelTypePrimary: 'Gasoline' }), 'hybrid');
  assert.equal(powerFromDecode({ ElectrificationLevel: 'Mild HEV (Mild Hybrid)', FuelTypePrimary: 'Gasoline' }), 'gas');
  assert.equal(powerFromDecode({ FuelTypePrimary: 'Diesel' }), 'diesel');
  assert.equal(powerFromDecode({ FuelTypePrimary: 'Gasoline' }), 'gas');
  assert.equal(powerFromDecode({ FuelTypePrimary: 'Electric' }), 'electric');
  assert.equal(powerFromDecode({ FuelTypePrimary: 'Electric', FuelTypeSecondary: 'Gasoline' }), undefined);
  assert.equal(powerFromDecode({}), undefined);
  const info = parseDecode('JTDKARFU5H3528700', {
    ModelYear: '2017', Make: 'TOYOTA', Model: 'Prius', Trim: 'Two', ElectrificationLevel: 'HEV (Strong Hybrid)',
    FuelTypePrimary: 'Gasoline', DisplacementL: '1.8', EngineCylinders: '4',
  });
  assert.deepEqual(info, { vin: 'JTDKARFU5H3528700', year: 2017, make: 'Toyota', model: 'Prius', trim: 'Two', power: 'hybrid', engine: '1.8L 4 cylinder' });
  assert.equal(parseDecode('X', { ModelYear: '', Make: '', Model: 'Not Applicable' }).model, undefined);
});

test('reading appliance labels', () => {
  assert.deepEqual(parseLabel(['RHEEM MANUFACTURING CO.', 'MODEL NO. XG50T06EC36U1', 'SERIAL NO.', 'Q141906123', '50 GAL NATURAL GAS']), {
    brand: 'Rheem', model: 'XG50T06EC36U1', serial: 'Q141906123',
  });
  assert.deepEqual(parseLabel(['A.O. SMITH', 'Model: GCR-50', 'S/N: 1234A567890']), { brand: 'A.O. Smith', model: 'GCR-50', serial: '1234A567890' });
  assert.deepEqual(parseLabel(['Champion Cooler', 'MOD 6700', 'SN 22H0034']), { brand: 'Champion', model: '6700', serial: '22H0034' });
  // Words are never taken as a model or serial.
  assert.deepEqual(parseLabel(['Model', 'see manual', 'Serial', 'inside door']), { brand: undefined, model: undefined, serial: undefined });
  // "State" only counts as a brand in capitals, not inside a sentence.
  assert.equal(parseLabel(['check state and local codes']).brand, undefined);
  assert.equal(parseLabel(['STATE WATER HEATERS', 'MODEL GS640YBRT']).brand, 'State');
  assert.equal(parseInsuranceCard(['Target practice', 'Policy # 12345']).company, undefined);
});

test('reading receipts', () => {
  const today = '2026-11-30';
  assert.deepEqual(
    parseReceipt(['THE HOME DEPOT', '2300 WYOMING NE', 'ALBUQUERQUE NM 87112', '11/14/26 10:42 AM', 'RHEEM 50 GAL WH  599.00', 'SUBTOTAL 599.00', 'SALES TAX 47.17', 'TOTAL $646.17', 'VISA 646.17'], today),
    { store: 'Home Depot', date: '2026-11-14', total: 646.17 }
  );
  assert.deepEqual(parseReceipt(["Joe's Tires", 'Nov 2, 2026', 'Tires 4 @ 150.00', '600.00', 'Tax 48.00', 'Total', '648.00'], today), {
    store: "Joe's Tires", date: '2026-11-02', total: 648,
  });
  assert.equal(parseReceipt(["LOWE'S HOME CENTERS", 'Total 1,249.99'], today).total, 1249.99);
  assert.equal(parseReceipt(['Lowes #1234', 'Total 12.00'], today).store, "Lowe's");
  // A date in the future is a return-by date, not the purchase date.
  assert.equal(parseReceipt(['Store', 'Return by 01/15/2027', 'Total 5.00'], today).date, undefined);
  assert.deepEqual(datesIn('from 2026-01-31 to 13/45/2026'), ['2026-01-31']);
});

test('reading insurance cards', () => {
  assert.deepEqual(
    parseInsuranceCard(['STATE FARM', 'INSURANCE IDENTIFICATION CARD', 'POLICY NUMBER', '123 4567-B01-31', 'EFFECTIVE 06/01/2026 EXPIRES 12/01/2026', 'To report a claim call 1-800-732-5246']),
    { company: 'State Farm', policyNumber: '123 4567-B01-31', expires: '2026-12-01', phone: '(800) 732-5246' }
  );
  assert.deepEqual(parseInsuranceCard(['Progressive', 'Policy #: 912345678', 'Policy Period: 05/14/2026 - 11/14/2026', 'Claims: (800) 776-4737']), {
    company: 'Progressive', policyNumber: '912345678', expires: '2026-11-14', phone: '(800) 776-4737',
  });
  assert.equal(parseInsuranceCard(['GEICO', 'Policy Number 6012-34-56-78']).company, 'GEICO');
});

test('daily jobs: one small thing at a time', () => {
  const today = '2026-11-30';
  const home = { id: 'h', kind: 'home', name: 'Elm St', createdAt: today };
  const car = { id: 'v', kind: 'vehicle', name: 'Prius', createdAt: today };
  const base = { assets: [home, car], appliances: [], policies: [], docs: [], inventory: [], recordCount: 2 };
  const keys = (d) => dailyJobs(d, today).map((j) => j.key);
  assert.deepEqual(keys(base), ['power:v', 'shutoff:h', 'vin:v', 'policy:h', 'policy:v', 'inventory:h', 'doc:h']);
  // Unsure appliances come before the rest. A backup comes first once there is data.
  const unsure = { id: 'a', assetId: 'h', category: 'cooling', option: 'unsure', name: 'Cooling (type not set)', photos: [] };
  assert.equal(keys({ ...base, appliances: [unsure] })[0], 'type:a');
  assert.equal(keys({ ...base, recordCount: 6 })[0], 'backup');
  assert.ok(!keys({ ...base, recordCount: 6, lastBackupAt: '2026-11-20' }).includes('backup'));
  assert.ok(keys({ ...base, recordCount: 6, lastBackupAt: '2026-09-01' }).includes('backup'));
  // Jobs go away once done.
  const done = {
    ...base,
    assets: [{ ...home, facts: [{ label: 'Main water shutoff', value: 'Garage' }] }, { ...car, power: 'hybrid', facts: [{ label: 'VIN', value: 'X' }] }],
    policies: [{ id: 'p', assetId: 'h' }, { id: 'q', assetId: 'v' }],
    docs: [{ id: 'd', assetId: 'h' }],
    inventory: [{ id: 'i', assetId: 'h' }],
  };
  assert.deepEqual(keys(done), []);
  // Something else moves to the next one, just for today.
  const jobs = dailyJobs(base, today);
  assert.equal(todaysJob(jobs, today, { date: today, keys: ['power:v'] }).key, 'shutoff:h');
  assert.equal(todaysJob(jobs, today, { date: '2026-11-29', keys: ['power:v'] }).key, 'power:v');
});
