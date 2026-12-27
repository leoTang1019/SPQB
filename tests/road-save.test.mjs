import test from 'node:test';
import assert from 'node:assert/strict';
import { restore, settle } from '../src/data.ts';
import { UI } from '../src/ui.ts';

const newUI = (save) => new UI({}, [], save, () => true, () => {});
const stageSave = (extra = {}) => restore({
  version: 2, routeVersion: 1, cleared: 2, best: [60, 90, 0, 0, 0, 0],
  loadout: [0, 1, -1, -1, -1], ...extra,
});

test('migrates a legacy version 2 save and roundtrips it', () => {
  const skills = [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const legacy = {
    version: 2, cleared: 2, coins: 987, levels: [2, 1, 1, 1, 1], skills,
    loadout: [1, 2, -1, 5, -1], owned: [0, 1, 2, 5, 6],
    best: [45, 82, 0, 0, 0, 0],
  };
  const migrated = restore(legacy);
  assert.deepEqual(migrated.shortBest, [45, 82, 0, 0, 0, 0]);
  assert.deepEqual(migrated.best, [0, 0, 0, 0, 0, 0]);
  assert.equal(migrated.cleared, 2);
  assert.equal(migrated.coins, 987);
  assert.deepEqual(migrated.levels, [2, 1, 1, 1, 1]);
  assert.deepEqual(migrated.skills, skills);
  assert.deepEqual(migrated.owned, [0, 1, 2, 5, 6]);
  assert.deepEqual(migrated.loadout, [1, 2, -1, 5, -1]);
  const roundtrip = restore(JSON.stringify(migrated));
  assert.deepEqual(roundtrip, migrated);

  assert.equal(settle(roundtrip, 0, 20, skills.map(() => 3)), false);
  assert.equal(roundtrip.coins, 987);
  assert.equal(roundtrip.cleared, 2);
  assert.deepEqual(roundtrip.owned, [0, 1, 2, 5, 6]);
  assert.deepEqual(roundtrip.loadout, [1, 2, -1, 5, -1]);
  assert.deepEqual(roundtrip.skills, skills);
});

test('hard mode is limited to cleared stages', () => {
  const ui = newUI(stageSave());
  assert.equal(ui.index, 2);
  ui.hard = true; ui.start();
  assert.equal(ui.hard, false);
  assert.equal(ui.b.hard, false);
  ui.index = 1; ui.hard = true; ui.start();
  assert.equal(ui.hard, true);
  assert.equal(ui.b.hard, true);
});

test('hard retry preserves difficulty', () => {
  const ui = newUI(stageSave());
  ui.index = 1; ui.hard = true; ui.start();
  const first = ui.b;
  first.result = 'lose';
  ui.next();
  assert.notEqual(ui.b, first);
  assert.equal(ui.hard, true);
  assert.equal(ui.b.hard, true);
});

test('hard win changes only hardBest, not ordinary records or rewards', () => {
  const save = stageSave({ hardBest: [66, 0, 0, 0, 0, 0] });
  const ui = newUI(save);
  ui.index = 1; ui.hard = true; ui.start();
  assert.equal(ui.b.hard, true);
  const before = JSON.parse(JSON.stringify(save));
  ui.b.result = 'win'; ui.b.time = 42;
  ui.update(0.1);
  assert.deepEqual(save, { ...before, hardBest: [66, 42, 0, 0, 0, 0] });
  assert.deepEqual(save.best, [60, 90, 0, 0, 0, 0]);
  assert.equal(save.coins, before.coins);
  assert.equal(save.cleared, before.cleared);
  assert.equal(ui.first, false);
});