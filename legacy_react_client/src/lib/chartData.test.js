// node --test: the numbers a chart reads from its table, the same as the Word file's chart (backend/interviews/charts.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseNumber, chartModel, niceTicks, compact, PALETTE} from './chartData.js';

const {cases} = JSON.parse(readFileSync(new URL('../../../backend/interviews/number_cases.json', import.meta.url), 'utf8'));

test('cells become the same numbers as in the Word file (shared cases)', () => {
  for (const [text, expected] of cases) {
    const value = parseNumber(text);
    if (expected === null) assert.equal(value, null, `"${text}"`);
    else assert.ok(Math.abs(value - expected) < 1e-6, `"${text}" -> ${value}, expected ${expected}`);
  }
});

test('the first column names the categories; columns without numbers are left out', () => {
  const model = chartModel(['Year', 'Revenue', 'Comment'], [['2024', '$1.0M', 'good year'], ['2025', '1.2M', '']], 'bar');
  assert.equal(model.type, 'bar');
  assert.deepEqual(model.categories, ['2024', '2025']);
  assert.deepEqual(model.series.map(s => [s.name, s.values]), [['Revenue', [1000000, 1200000]]]);
  assert.deepEqual(model.series[0].texts, ['$1.0M', '1.2M']);  // shown on hover as typed
});

test('a missing cell is a gap, not a zero', () => {
  assert.deepEqual(chartModel(['Year', 'Revenue'], [['2024', '100'], ['2025', ''], ['2026', '140']], 'line').series[0].values, [100, null, 140]);
});

test('a pie shows the positive shares of the first series, at most 8 slices with the smallest folded into Other', () => {
  const pie = chartModel(['Channel', 'Share'], [['Web', '60%'], ['Retail', '40%'], ['Refunds', '-5%']], 'pie');
  assert.deepEqual(pie.slices.map(s => [s.label, s.value]), [['Web', 60], ['Retail', 40]]);
  const many = chartModel(['Product', 'Sales'], Array.from({length: 10}, (_, n) => [`P${n}`, String(100 - n)]), 'pie');
  assert.equal(many.slices.length, 8);
  assert.deepEqual([many.slices[7].label, many.slices[7].value], ['Other', 93 + 92 + 91]);
});

test('nothing to draw without numbers; an unknown chart type is a bar chart', () => {
  assert.equal(chartModel(['Year', 'Note'], [['2024', 'busy']], 'bar'), null);
  assert.equal(chartModel(['Year', 'Revenue'], [], 'bar'), null);
  assert.equal(chartModel(['Year'], [['2024']], 'bar'), null);
  assert.equal(chartModel(['Year', 'Revenue'], [['2024', '5']], 'radar').type, 'bar');
});

test('axis values are round and cover the data; labels are short', () => {
  assert.deepEqual(niceTicks(0, 1500000), [0, 500000, 1000000, 1500000]);
  assert.deepEqual(niceTicks(-40000, 1500000), [-500000, 0, 500000, 1000000, 1500000]);
  assert.deepEqual(niceTicks(5, 5), [4, 4.5, 5, 5.5, 6]);
  assert.deepEqual([1200000, 350000, 12.5, -2000, 0].map(compact), ['1.2M', '350K', '12.5', '-2K', '0']);
});

test('series colours come in the fixed palette order', () => {
  assert.deepEqual(PALETTE.slice(0, 3), ['#257de0', '#f47230', '#00b894']);
  assert.equal(PALETTE.length, 8);
});
