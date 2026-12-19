// node --test: how many rows of a paged list fit on the screen (no page scroll, no gap above the pager).
import test from 'node:test';
import assert from 'node:assert/strict';
import {rowsThatFit, freeHeight, fillHeight, PAGER_RESERVE} from './fitRows.js';

test('rows that fit: whole rows only, at least the minimum', () => {
  assert.equal(rowsThatFit(500, 48), 10);
  assert.equal(rowsThatFit(519, 48), 10);
  assert.equal(rowsThatFit(100, 48), 3);
  assert.equal(rowsThatFit(100, 48, 2), 2);
});

test('rows that fit: nothing measured yet gives null (keep the current size)', () => {
  assert.equal(rowsThatFit(0, 48), null);
  assert.equal(rowsThatFit(500, 0), null);
  assert.equal(rowsThatFit(NaN, 48), null);
});

test('rows that fit: never more than the cap', () => {
  assert.equal(rowsThatFit(100000, 20), 60);
});

test('free height: the viewport less what sits above and below the list, the pager and the table head', () => {
  assert.equal(freeHeight({viewport: 1000, top: 300, below: 40, head: 36}), 1000 - 300 - 40 - 36 - PAGER_RESERVE);
});

test('free height: never negative', () => {
  assert.equal(freeHeight({viewport: 400, top: 600, below: 40, head: 36}), 0);
});

test('free height: a pager on screen counts its measured height', () => {
  assert.equal(freeHeight({viewport: 1000, top: 300, below: 40, head: 36, pager: 70}), 1000 - 300 - 40 - 36 - 70);
});

test('the pager reserve covers a real pager bar with its margins', () => {
  assert.ok(PAGER_RESERVE >= 60);
});

test('a scrolling list gets the height left on the screen, never less than its minimum', () => {
  assert.equal(fillHeight({viewport: 1000, top: 420, below: 30}), 549);
  assert.equal(fillHeight({viewport: 700, top: 600, below: 30}), 240);
  assert.equal(fillHeight({viewport: 700, top: 600, below: 30}, 120), 120);
  assert.equal(fillHeight(null), undefined);
});
