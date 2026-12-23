import test from 'node:test';
import assert from 'node:assert/strict';
import {exhibitForm, setExhibitValue, exhibitProblem} from './cimExhibits.js';

const channels = {type: 'exhibit', role: 'channels', title: 'Where revenue comes from', data: {period: '2025', rows: [
  {name: 'Own website', share: 60, margin: 55, revenue: 600000, profit: 330000, profitShare: 70}, {name: 'Shops', share: 40, margin: 35, revenue: 400000, profit: 140000, profitShare: 30}]}};

test('an exhibit offers its names and stated figures, not what is worked out from them', () => {
  const form = exhibitForm(channels);
  assert.deepEqual(form.rows[0].map(c => c.label), ['Channel', '% of revenue', 'Gross margin, %']);
  assert.deepEqual(form.rows[1].map(c => c.value), ['Shops', 40, 35]);
  assert.equal(exhibitForm({type: 'chart', source: 'financials'}), null);
});

test('a figure the exhibit does not have is not offered', () => {
  const plain = {...channels, data: {rows: channels.data.rows.map(({name, share}) => ({name, share}))}};
  assert.deepEqual(exhibitForm(plain).rows[0].map(c => c.label), ['Channel', '% of revenue']);
});

test('one value changes and the block it came from does not', () => {
  const next = setExhibitValue(channels, ['rows', 0, 'share'], '62.5', true);
  assert.equal(next.data.rows[0].share, 62.5);
  assert.equal(channels.data.rows[0].share, 60);
  assert.equal(setExhibitValue(channels, ['rows', 1, 'name'], 'Stores').data.rows[1].name, 'Stores');
});

test('a number that is not finished or a missing name stops the save', () => {
  assert.equal(exhibitProblem([{blocks: [channels]}]), '');
  assert.match(exhibitProblem([{}, {blocks: [setExhibitValue(channels, ['rows', 0, 'share'], '6.', true)]}]), /Page 2, .*% of revenue needs a number/);
  assert.match(exhibitProblem([{blocks: [setExhibitValue(channels, ['rows', 0, 'name'], ' ')]}]), /needs a name/);
  assert.equal(exhibitForm({type: 'exhibit', role: 'capacity', data: {used: 70}}).rows[0][0].value, 70);
});
