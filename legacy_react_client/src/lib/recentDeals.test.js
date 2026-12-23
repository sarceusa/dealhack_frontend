// node --test: the deals Home shows (D100): the most recently updated ones, newest first.
import test from 'node:test';
import assert from 'node:assert/strict';
import {recentDeals, HOME_DEALS} from './recentDeals.js';

const deal = (id, updatedAt) => ({_id: id, updatedAt});

test('Home shows the most recently updated deals first, at most eight', () => {
  const deals = Array.from({length: 10}, (_, i) => deal(`d${i}`, `2026-12-${String(10 + i).padStart(2, '0')}T10:00:00Z`));
  const shown = recentDeals(deals);
  assert.equal(HOME_DEALS, 8);
  assert.deepEqual(shown.map(d => d._id), ['d9', 'd8', 'd7', 'd6', 'd5', 'd4', 'd3', 'd2']);
  assert.equal(deals[0]._id, 'd0', 'the list it was given is not reordered');
});

test('every deal is kept when there are fewer than the limit', () => {
  const deals = [deal('a', '2026-12-01T00:00:00Z'), deal('b', '2026-12-03T00:00:00Z')];
  assert.deepEqual(recentDeals(deals, 8).map(d => d._id), ['b', 'a']);
  assert.deepEqual(recentDeals(null), []);
});

test('a deal without an update time goes last', () => {
  const deals = [deal('none', null), deal('old', '2026-11-01T00:00:00Z'), deal('new', '2026-12-01T00:00:00Z')];
  assert.deepEqual(recentDeals(deals).map(d => d._id), ['new', 'old', 'none']);
});
