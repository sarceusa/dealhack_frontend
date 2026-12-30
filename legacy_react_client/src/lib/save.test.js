// node --test: one save at a time; a second one is ignored or waits for its turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {oneAtATime} from './save.js';

const later = (log, name, fails) => () => new Promise((done, fail) => setTimeout(() => { log.push(name); fails ? fail(new Error(name)) : done(name); }, 5));

test('a second click while a save runs is ignored', async () => {
  const run = oneAtATime(), log = [];
  assert.deepEqual(await Promise.all([run(later(log, 'first')), run(later(log, 'second'))]), ['first', undefined]);
  assert.deepEqual(log, ['first']);
  assert.equal(await run(later(log, 'third')), 'third');
});

test('saves that may wait are all done, one after the other', async () => {
  const run = oneAtATime(), log = [];
  const all = [run(later(log, 'a')), run(later(log, 'b'), {wait: true}), run(later(log, 'c'), {wait: true})];
  assert.deepEqual(await Promise.all(all), ['a', 'b', 'c']);
  assert.deepEqual(log, ['a', 'b', 'c']);
});

test('a failed save does not hold up the ones that wait', async () => {
  const run = oneAtATime(), log = [];
  const failed = assert.rejects(run(later(log, 'a', true)), /a/), waited = run(later(log, 'b'), {wait: true});
  await failed;
  assert.equal(await waited, 'b');
});
