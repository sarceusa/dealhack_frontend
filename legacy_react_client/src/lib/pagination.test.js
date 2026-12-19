// node --test: which page numbers the pager shows (the first, the last, the current one and its neighbours).
import test from 'node:test';
import assert from 'node:assert/strict';
import {pageWindow} from './pagination.js';

test('a short list shows every page', () => {
  assert.deepEqual(pageWindow(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageWindow(1, 1), [1]);
});

test('a long list shows the first, the last and the pages around the current one', () => {
  assert.deepEqual(pageWindow(1, 20), [1, 2, '…', 20]);
  assert.deepEqual(pageWindow(10, 20), [1, '…', 9, 10, 11, '…', 20]);
  assert.deepEqual(pageWindow(3, 20), [1, 2, 3, 4, '…', 20]);
  assert.deepEqual(pageWindow(20, 20), [1, '…', 19, 20]);
});

test('a gap of one page shows that page instead of "…"', () => {
  assert.deepEqual(pageWindow(4, 20), [1, 2, 3, 4, 5, '…', 20]);
});

test('a page of rows: the rows of that page, and a page past the end shows the last one', async () => {
  const {pageSlice: slice} = await import('./pagination.js');
  const pageSlice = (...a) => { const {rows, page, pages} = slice(...a); return {rows, page, pages}; };
  const rows = Array.from({length: 23}, (_, i) => i + 1);
  assert.deepEqual(pageSlice(rows, 1, 10), {rows: rows.slice(0, 10), page: 1, pages: 3});
  assert.deepEqual(pageSlice(rows, 3, 10), {rows: [21, 22, 23], page: 3, pages: 3});
  assert.deepEqual(pageSlice(rows, 9, 10), {rows: [21, 22, 23], page: 3, pages: 3});
  assert.deepEqual(pageSlice([], 1, 10), {rows: [], page: 1, pages: 1});
});

test('a page says which rows it shows, and how many rows it lacks to keep the pager in place', async () => {
  const {pageSlice} = await import('./pagination.js');
  const rows = Array.from({length: 16}, (_, i) => i + 1);
  const second = pageSlice(rows, 2, 10);
  assert.deepEqual([second.from, second.to, second.total, second.missing], [11, 16, 16, 4]);
  const only = pageSlice(rows.slice(0, 3), 1, 10);
  assert.equal(only.missing, 0);  // a single page needs no blank rows
});
