// node --test: the page helpers behind the interview editor and seller portal (same layout as the Word workbook).
import test from 'node:test';
import assert from 'node:assert/strict';
import {paginate, pageOfQuestion, questionNumbers, workbookPages, findQuestion, wordPage, wordRowUnits, rowKey, holdRows, isStandalone, pictureInches, blockRuns} from './interviewPages.js';

const q = (section, text = 'Q', extra = {}) => ({section, text, ...extra});

test('questions are numbered within their section like the Word file, notes are not numbered', () => {
  const list = [q('General'), q('General', 'Read this', {kind: 'note'}), q('General'), q('KPI'), q('General')];
  assert.deepEqual(questionNumbers(list), ['1.1', '', '1.2', '2.1', '1.3']);
});

test('a picture is not numbered; a chart the seller fills in is', () => {
  const list = [q('General'), q('General', 'Shop front', {kind: 'image'}), q('General', 'Sales by year', {kind: 'chart'})];
  assert.deepEqual(questionNumbers(list), ['1.1', '', '1.2']);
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

test('a table, chart, picture or note stands on its own; a question table resuming after one repeats its header', () => {
  assert.deepEqual(['question', undefined, 'table', 'chart', 'image', 'note'].map(isStandalone), [false, false, true, true, true, true]);
  const layout = {pageUnits: 8, firstPageUnits: 8, sectionUnits: 2, continuedUnits: 1, units: () => 1};
  // A: heading 2 + q 1 + note 1 + header again 1 + q 1 = 6; B: 2 + 1 would make 9, so B starts page 2.
  const list = [q('A'), q('A', 'Read', {kind: 'note'}), q('A'), q('B')];
  assert.deepEqual(paginate(list, layout).map(p => p.blocks.map(b => [b.section, b.indexes])), [[['A', [0, 1, 2]]], [['B', [3]]]]);
  // Two blocks in a row, then a question: the header is paid once.
  const twice = [q('A'), q('A', '', {kind: 'image'}), q('A', 'T', {kind: 'table'}), q('A'), q('A')];
  assert.equal(paginate(twice, layout).length, 1);  // 2 + 1 + 1 + 1 + header 1 + 1 + 1 = 8
});

test('a block on a page is shown as question tables broken by each standalone table, chart, picture or note', () => {
  const list = [q('A'), q('A'), q('A', 'T', {kind: 'table'}), q('A', 'N', {kind: 'note'}), q('A'), q('A', 'C', {kind: 'chart'})];
  assert.deepEqual(blockRuns([0, 1, 2, 3, 4, 5], list), [
    {kind: 'questions', indexes: [0, 1]}, {kind: 'block', index: 2}, {kind: 'block', index: 3},
    {kind: 'questions', indexes: [4]}, {kind: 'block', index: 5}]);
  assert.deepEqual(blockRuns([3], list), [{kind: 'block', index: 3}]);
  assert.deepEqual(blockRuns([], list), []);
});

test('question pages are numbered from 1: page 1 holds the title block, there is no cover or contents page', () => {
  const pages = workbookPages(paginate([q('A'), q('B')]));
  assert.deepEqual(pages.map(p => [p.number, p.kind]), [[1, 'questions']]);
  assert.equal(pageOfQuestion(pages, 1), 1);
});

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
test('a question row in inches: its padding plus a line per 48 characters of question or 38 of answer', () => {
  near(wordRowUnits(q('A', 'x')), 0.17 + 0.16);
  near(wordRowUnits(q('A', 'x'.repeat(48 * 2 + 1))), 0.17 + 0.16 * 3);
  near(wordRowUnits(q('A', 'Q', {answer: 'y'.repeat(38 * 5)})), 0.17 + 0.16 * 5);  // the longer answer decides
});

test('a note is a grey paragraph; a picture is its caption and the picture, at most 6.5" wide and 4.5" tall', () => {
  near(wordRowUnits(q('A', 'n'.repeat(91), {kind: 'note'})), 0.25 + 0.18 * 2);
  assert.deepEqual(pictureInches({width: 1300, height: 650}), {width: 6.5, height: 3.25});
  assert.deepEqual(pictureInches({width: 600, height: 1200}), {width: 2.25, height: 4.5});
  near(wordRowUnits(q('A', 'Shop', {kind: 'image', image: {_id: 'f', width: 1300, height: 650}})), 0.36 + 3.25);
  near(wordRowUnits(q('A', 'Shop', {kind: 'image', image: null})), 0.36 + 0.3);  // no picture yet
});

test('a table is its caption and a row per line (at least three); a chart adds its label and its 3.2" picture', () => {
  const rows = n => JSON.stringify(Array.from({length: n}, (_, i) => [String(2020 + i), String(i + 1)]));
  const table = q('A', 'Revenue', {kind: 'table', columns: ['Year', 'Revenue'], answer: rows(2)});
  near(wordRowUnits(table), 0.36 + 0.3 * 4);             // header + 3 rows (the minimum)
  near(wordRowUnits({...table, answer: rows(5)}), 0.36 + 0.3 * 6);
  const chart = {...table, kind: 'chart', chartType: 'bar'};
  near(wordRowUnits(chart), 0.36 + 0.2 + 3.2 + 0.3 * 4);
  near(wordRowUnits({...chart, answer: ''}), 0.36 + 0.2 + 0.3 * 4);  // no numbers yet: no picture
});

test('pages laid out like the Word file: a 9.3" body; page 1 less the title block and the steps', () => {
  const plain = wordPage();
  assert.equal(plain.pageUnits, 9.3);
  near(plain.firstPageUnits, 9.3 - 0.95);
  near(wordPage({}, ['a'.repeat(72), 'b'.repeat(73)]).firstPageUnits, 9.3 - 0.95 - 0.22 * 3);
  const rows = n => Array.from({length: n}, (_, i) => q(i < 20 ? 'General' : 'KPI'));
  const pages = paginate(rows(40), plain);
  assert.ok(pages.length === 2 && pages[0].blocks[0].indexes.length >= 20, JSON.stringify(pages.map(p => p.blocks.map(b => b.indexes.length))));
});

test('a row the broker is typing in keeps the size it had, so it never jumps to the next page mid-sentence', () => {
  // Page 1: 8.35" less the section (0.7") holds 23 one-line rows of 0.33"; the last row grown to four lines does not fit.
  const rows = Array.from({length: 23}, (_, i) => q('A', 'Q', {_id: `id${i}`}));
  const typed = rows.map((r, i) => (i === 22 ? {...r, answer: 'y'.repeat(38 * 4)} : r));
  const pageOf = (list, layout) => paginate(list, layout).findIndex(p => p.blocks.some(b => b.indexes.includes(22))) + 1;
  assert.equal(pageOf(rows, wordPage()), 1);
  assert.equal(pageOf(typed, wordPage()), 2); // four lines no longer fit: Word moves the row
  const held = new Map([[rowKey(rows[22], 22), wordRowUnits(rows[22])]]);
  assert.equal(pageOf(typed, holdRows(wordPage(), held)), 1);
  // A row not saved yet is held by its own key, which it keeps once saved (React keys it the same way).
  const fresh = typed.map((r, i) => (i === 22 ? {...r, _id: undefined, _key: 'k22'} : r));
  assert.equal(rowKey(fresh[22], 22), 'k22');
  assert.equal(rowKey({...fresh[22], _id: 'saved'}, 22), 'k22');
  assert.equal(pageOf(fresh, holdRows(wordPage(), new Map([['k22', wordRowUnits(rows[22])]]))), 1);
  // Nothing held: the layout is unchanged.
  assert.equal(holdRows(wordPage(), new Map()).units, wordRowUnits);
});

test('in the Word layout a section starts where its heading and first row fit, as Word keeps only those together', () => {
  // Page 1: 8.35"; section A takes 0.7" and 17 one-line rows of 0.33", leaving about 2"; B needs 0.7" + 0.33".
  const pageOf = (list, index) => paginate(list, wordPage()).findIndex(p => p.blocks.some(b => b.indexes.includes(index))) + 1;
  const twoInchesLeft = [...Array.from({length: 17}, () => q('A')), q('B')];
  assert.equal(pageOf(twoInchesLeft, 17), 1);
  const lessThanAnInch = [...Array.from({length: 21}, () => q('A')), q('B')];  // 8.35 - 0.7 - 21 * 0.33 = 0.72"
  assert.equal(pageOf(lessThanAnInch, 21), 2);
  // The editor's older estimate in rows (and the seller's view) still keeps a heading off a page's last few rows.
  const rowsLeft = [...Array.from({length: 14}, () => q('A')), q('B')];
  assert.equal(paginate(rowsLeft, {pageUnits: 18, firstPageUnits: 18}).length, 2);
});

test("a section's cost can depend on the section, as a section with an intro takes a line more in Word", () => {
  const list = [q('A'), q('A'), q('A'), q('A'), q('B')];
  const layout = {pageUnits: 10, firstPageUnits: 10, continuedUnits: 1};
  assert.equal(paginate(list, {...layout, sectionUnits: 1}).length, 1);  // A: 1 + 4 = 5, B: 1 + 1 fits
  assert.equal(paginate(list, {...layout, sectionUnits: s => (s === 'B' ? 5 : 1)}).length, 2);  // B: 5 + 1 does not
  const withIntro = wordPage({B: 'Questions about the industry.'});
  near(withIntro.sectionUnits('B') - wordPage().sectionUnits('B'), 0.25);
  assert.equal(withIntro.sectionUnits('A'), wordPage().sectionUnits('A'));
});

test('a question is found by its number in the workbook ("2.1") or its place in the whole list', () => {
  const numbers = ['1.1', '', '1.2', '2.1'];
  assert.equal(findQuestion(numbers, '2.1'), 3);
  assert.equal(findQuestion(numbers, '3'), 2);
  assert.equal(findQuestion(numbers, '9.9'), -1);
  assert.equal(findQuestion(numbers, '0'), -1);
});
