// node --test: the page helpers behind the interview editor and seller portal (same layout as the Word workbook).
import test from 'node:test';
import assert from 'node:assert/strict';
import {paginate, pageOfQuestion, questionNumbers, workbookPages, findQuestion, wordPage, wordRowUnits, rowKey, holdRows} from './interviewPages.js';

const q = (section, text = 'Q', extra = {}) => ({section, text, ...extra});

test('questions are numbered within their section like the Word file, notes are not numbered', () => {
  const list = [q('General'), q('General', 'Read this', {kind: 'note'}), q('General'), q('KPI'), q('General')];
  assert.deepEqual(questionNumbers(list), ['1.1', '', '1.2', '2.1', '1.3']);
});

test('a new section costs its heading and table header; a continued table only its header', () => {
  const list = [q('A'), q('A'), q('A'), q('B'), q('B')];
  const pages = paginate(list, {pageUnits: 6, firstPageUnits: 6, sectionUnits: 3, continuedUnits: 1});
  // A: 3 + rows 1,1,1 = 6 (full); B starts page 2: 3 + 1 + 1
  assert.deepEqual(pages.map(p => p.blocks.map(b => [b.section, b.continued, b.indexes])),
    [[['A', false, [0, 1, 2]]], [['B', false, [3, 4]]]]);
  const longer = paginate([q('A'), q('A'), q('A'), q('A')], {pageUnits: 5, firstPageUnits: 5, sectionUnits: 3, continuedUnits: 1});
  assert.deepEqual(longer.map(p => p.blocks.map(b => [b.continued, b.indexes])), [[[false, [0, 1]]], [[true, [2, 3]]]]);
});

test('the cover and the contents come before the question pages', () => {
  const pages = workbookPages(paginate([q('A'), q('B')]));
  assert.deepEqual(pages.map(p => [p.number, p.kind]), [[1, 'cover'], [2, 'contents'], [3, 'questions']]);
  assert.equal(pageOfQuestion(pages, 1), 3);
});

test('a row is the Word minimum (0.75") for up to two lines of text, then grows a line at a time', () => {
  const lines = n => (21 + 18.6 * n) / 72;  // cell margins and border, then 13.3 px lines, in units of 72 px
  assert.equal(wordRowUnits(q('A', 'x')), 1);
  assert.equal(wordRowUnits(q('A', 'x'.repeat(48 * 2))), 1);
  assert.ok(Math.abs(wordRowUnits(q('A', 'x'.repeat(48 * 2 + 1))) - lines(3)) < 1e-9);
  assert.ok(Math.abs(wordRowUnits(q('A', 'Q', {answer: 'y'.repeat(38 * 5)})) - lines(5)) < 1e-9);  // the longer answer decides
});

test('pages laid out like the Word file: about 12 short rows a page, fewer where a section starts', () => {
  const rows = n => Array.from({length: n}, (_, i) => q(i < 11 ? 'General' : 'KPI'));
  const pages = paginate(rows(24), wordPage());
  assert.deepEqual(pages.map(p => p.blocks.map(b => [b.section, b.continued, b.indexes.length])),
    [[['General', false, 11]], [['KPI', false, 11]], [['KPI', true, 2]]]);
});

test('a row the broker is typing in keeps the size it had, so it never jumps to the next page mid-sentence', () => {
  const rows = Array.from({length: 11}, (_, i) => q('A', 'Q', {_id: `id${i}`}));
  const typed = rows.map((r, i) => (i === 10 ? {...r, answer: 'y'.repeat(38 * 4)} : r));
  const pageOf = (list, layout) => paginate(list, layout).findIndex(p => p.blocks.some(b => b.indexes.includes(10))) + 1;
  assert.equal(pageOf(rows, wordPage()), 1);
  assert.equal(pageOf(typed, wordPage()), 2); // four lines no longer fit: Word moves the row
  const held = new Map([[rowKey(rows[10], 10), wordRowUnits(rows[10])]]);
  assert.equal(pageOf(typed, holdRows(wordPage(), held)), 1);
  // A row not saved yet has no id: it is held by its place, as React keys it.
  const fresh = typed.map((r, i) => (i === 10 ? {...r, _id: undefined} : r));
  assert.equal(rowKey(fresh[10], 10), 'new-10');
  assert.equal(pageOf(fresh, holdRows(wordPage(), new Map([['new-10', 1]]))), 1);
  // Nothing held: the layout is unchanged.
  assert.equal(holdRows(wordPage(), new Map()).units, wordRowUnits);
});

test("a section's cost can depend on the section, as a section with an intro takes a line more in Word", () => {
  const list = [q('A'), q('A'), q('A'), q('A'), q('B')];
  const layout = {pageUnits: 10, firstPageUnits: 10, continuedUnits: 1};
  assert.equal(paginate(list, {...layout, sectionUnits: 1}).length, 1);  // A: 1 + 4 = 5, B: 1 + 1 fits
  assert.equal(paginate(list, {...layout, sectionUnits: s => (s === 'B' ? 5 : 1)}).length, 2);  // B: 5 + 1 does not
  const withIntro = wordPage({B: 'Questions about the industry.'});
  assert.ok(Math.abs(withIntro.sectionUnits('B') - wordPage().sectionUnits('B') - 25 / 72) < 1e-9);
  assert.equal(withIntro.sectionUnits('A'), wordPage().sectionUnits('A'));
});

test('a question is found by its number in the workbook ("2.1") or its place in the whole list', () => {
  const numbers = ['1.1', '', '1.2', '2.1'];
  assert.equal(findQuestion(numbers, '2.1'), 3);
  assert.equal(findQuestion(numbers, '3'), 2);
  assert.equal(findQuestion(numbers, '9.9'), -1);
  assert.equal(findQuestion(numbers, '0'), -1);
});
