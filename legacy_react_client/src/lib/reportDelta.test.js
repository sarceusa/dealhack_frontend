// node --test: the month-over-month chip on a monthly report card (COST-10): an arrow, the change, and green or red
// only where lower (costs, defects, days) or higher is better.
import test from 'node:test';
import assert from 'node:assert/strict';
import {delta} from './reportDelta.js';

const usd = v => '$' + v.toFixed(2);

test('a cost that went down is good, up is bad', () => {
  assert.deepEqual(delta(-1.5, usd, 'lower', 'November'), {text: '$1.50 vs November', dir: 'down', tone: 'good'});
  assert.deepEqual(delta(2, usd, 'lower', 'November'), {text: '$2.00 vs November', dir: 'up', tone: 'bad'});
});

test('no judgement where neither direction is better', () => {
  assert.equal(delta(3, String, null, 'November').tone, 'neutral');
});

test('no figure last month, or no change', () => {
  assert.deepEqual(delta(null, usd, 'lower', 'November'), {text: 'No November figure', dir: null, tone: 'neutral'});
  assert.deepEqual(delta(0, usd, 'lower', 'November'), {text: 'Same as November', dir: 'flat', tone: 'neutral'});
});
