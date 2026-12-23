// node --test: how many rows of a paged list fit on the screen (no page scroll, no gap above the pager).
import test from 'node:test';
import assert from 'node:assert/strict';
import {rowsThatFit, freeHeight, fillHeight, packPages, PAGER_RESERVE} from './fitRows.js';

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

// D92: pages packed by the rows' real heights, so one tall row does not shrink every page or leave a band above the pager.
const sizes = pages => pages.map(([a, b]) => b - a);

test('pages: rows of equal height fill each page', () => {
  assert.deepEqual(sizes(packPages(Array(25).fill(40), 400)), [10, 10, 5]);
});

test('pages: a tall row ends its own page early and leaves the other pages full', () => {
  const heights = Array(30).fill(40);
  heights[14] = 120;
  assert.deepEqual(sizes(packPages(heights, 400)), [10, 8, 10, 2]);
});

test('pages: at least the minimum rows on a page, even when they overflow', () => {
  assert.deepEqual(sizes(packPages([200, 200, 200, 200], 300)), [3, 1]);
  assert.deepEqual(sizes(packPages([200, 200, 200, 200], 300, 1)), [1, 1, 1, 1]);
});

test('pages: a row taller than the screen gets a page of its own', () => {
  assert.deepEqual(sizes(packPages([40, 40, 40, 900, 40, 40, 40], 400, 1)), [3, 1, 3]);
});

test('pages: an empty list is one empty page; nothing measured yet gives null', () => {
  assert.deepEqual(packPages([], 400), [[0, 0]]);
  assert.equal(packPages([40, 40], 0), null);
  assert.equal(packPages([40, 40], NaN), null);
});

test('pages: every row is on exactly one page, in order', () => {
  const heights = Array.from({length: 129}, (_, i) => 36 + (i * 37) % 40);
  const pages = packPages(heights, 520);
  assert.equal(pages[0][0], 0);
  assert.equal(pages.at(-1)[1], 129);
  pages.slice(1).forEach(([a], i) => assert.equal(a, pages[i][1]));
  pages.forEach(([a, b]) => assert.ok(b > a));
});

test('pages: never more rows on a page than the cap', () => {
  assert.deepEqual(sizes(packPages(Array(100).fill(10), 100000)), [60, 40]);
});
