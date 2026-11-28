import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guessPower } from '../src/lib/powertrain.ts';
import { powerChanges, presetStartsOn, presetsFor, listText } from '../src/lib/presets.ts';

const titles = (power) => presetsFor('vehicle', power).map((p) => p.title);

test('guessing power from make and model', () => {
  assert.equal(guessPower('Tesla', 'Model Y'), 'electric');
  assert.equal(guessPower('Chevrolet', 'Bolt EV'), 'electric');
  assert.equal(guessPower('Chevrolet', 'Bolt EUV'), 'electric');
  assert.equal(guessPower('Nissan', 'Leaf'), 'electric');
  assert.equal(guessPower('Ford', 'Mustang Mach-E'), 'electric');
  assert.equal(guessPower('Ford', 'F-150 Lightning'), 'electric');
  assert.equal(guessPower('Hyundai', 'Ioniq 5'), 'electric');
  assert.equal(guessPower('Kia', 'EV6'), 'electric');
  assert.equal(guessPower('Volkswagen', 'ID.4'), 'electric');
  assert.equal(guessPower('BMW', 'i4'), 'electric');
  assert.equal(guessPower('Volvo', 'XC40 Recharge'), 'electric');
  assert.equal(guessPower('Jeep', 'Wrangler 4xe'), 'plugin');
  assert.equal(guessPower('Toyota', 'RAV4 Prime'), 'plugin');
  assert.equal(guessPower('Chevrolet', 'Volt'), 'plugin');
  assert.equal(guessPower('Toyota', 'Prius'), 'hybrid');
  assert.equal(guessPower('Toyota', 'Camry Hybrid'), 'hybrid');
  assert.equal(guessPower('Hyundai', 'Ioniq Hybrid'), 'hybrid');
  assert.equal(guessPower('Ram', '2500 Cummins'), 'diesel');
  assert.equal(guessPower('Volkswagen', 'Jetta TDI'), 'diesel');
  // Plain models are left for the owner to pick.
  assert.equal(guessPower('Jeep', 'Wrangler'), undefined);
  assert.equal(guessPower('Ford', 'F-150'), undefined);
  assert.equal(guessPower('Ford', 'F-250'), undefined);
  assert.equal(guessPower('Chevrolet', 'Bolt'), 'electric');
  assert.equal(guessPower('Honda', 'Civic'), undefined);
  assert.equal(guessPower('', ''), undefined);
});

test('starter tasks fit what powers the vehicle', () => {
  const ev = titles('electric');
  for (const gone of ['Oil and filter change', 'Replace engine air filter', 'Change transmission fluid']) assert.ok(!ev.includes(gone), gone);
  for (const kept of ['Rotate tires', 'Replace cabin air filter', 'Change brake fluid', 'Test battery', 'Check charging cable and port', 'Clean and lube brake calipers']) {
    assert.ok(ev.includes(kept), kept);
  }
  const coolant = presetsFor('vehicle', 'electric').find((p) => p.title === 'Flush coolant');
  assert.equal(presetStartsOn(coolant, 'electric'), false);
  assert.equal(presetStartsOn(coolant, 'gas'), true);

  const gas = titles('gas');
  assert.ok(gas.includes('Oil and filter change') && !gas.includes('Check charging cable and port') && !gas.includes('Replace fuel filter'));
  assert.deepEqual(titles(undefined), gas);
  assert.ok(titles('diesel').includes('Replace fuel filter') && titles('diesel').includes('Oil and filter change'));
  const plug = titles('plugin');
  assert.ok(plug.includes('Oil and filter change') && plug.includes('Check charging cable and port'));
  const calipers = presetsFor('vehicle', 'hybrid').find((p) => p.title === 'Clean and lube brake calipers');
  assert.equal(presetStartsOn(calipers, 'hybrid'), false);
});

test('switching an existing vehicle to electric', () => {
  const tasks = [
    { id: 'oil', title: 'Oil and filter change' },
    { id: 'trans', title: 'Change transmission fluid' },
    { id: 'air', title: 'Replace engine air filter' },
    { id: 'tires', title: 'Rotate tires' },
    { id: 'mine', title: 'Wash the car' },
  ];
  const c = powerChanges(tasks, new Set(['air']), 'electric');
  // The air filter has history, so it stays. Owner tasks are never touched.
  assert.deepEqual(c.remove.map((r) => r.id), ['oil', 'trans']);
  assert.deepEqual(c.add.map((p) => p.title).sort(), ['Check charging cable and port', 'Clean and lube brake calipers']);
  // And back to gas.
  const back = powerChanges([{ id: 'ch', title: 'Check charging cable and port' }, { id: 'tires', title: 'Rotate tires' }], new Set(), 'gas');
  assert.deepEqual(back.remove.map((r) => r.id), ['ch']);
  assert.ok(back.add.some((p) => p.title === 'Oil and filter change'));
  assert.ok(!back.add.some((p) => p.title === 'Inspect brakes'));
  assert.equal(listText(['a', 'b', 'c']), 'a, b and c');
  assert.equal(listText(['a']), 'a');
});
