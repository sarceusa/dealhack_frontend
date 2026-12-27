import test from 'node:test';
import assert from 'node:assert/strict';
import {ADD_FINANCIALS, choosePeriod, periodTitle, startProblem, blankRow, changed, chartData, defaultRows, addbackResults, cimFinancials, figuresUsed, nextPeriod, reportedEarnings, shortForm, shortPeriod, typedFinancials, typedProblem, headerProblem, mergeAddbacks, mergeRows, newWarnings, payload, readingNow, sourcesOf, confirmButton, withFigure} from './financialForm.js';

const now = new Date(2026, 9, 5), january = new Date(2027, 0, 5);

test('a part of a year starts as January to last month, and never as a whole year', () => {
  assert.deepEqual([blankRow('YTD', now).ytdStart, blankRow('YTD', now).ytdEnd], ['2026-01', '2026-09']);
  assert.deepEqual([blankRow('YTD', january).ytdStart, blankRow('YTD', january).ytdEnd], ['2026-12', '2026-12']);
  assert.equal(headerProblem([blankRow('YTD', january)]), null);
});
test('headings are checked before anything is saved', () => {
  const ytd = more => [{...blankRow('YTD', now), ...more}];
  assert.match(headerProblem(ytd({ytdEnd: '2025-12'})), /before the first/);
  assert.match(headerProblem(ytd({ytdEnd: '2026-12'})), /fiscal year or the TTM/);
  assert.match(headerProblem([blankRow(2025), blankRow(2025)]), /entered twice/);
  assert.equal(headerProblem([blankRow(2024), blankRow('TTM', now), blankRow('YTD', now)]), null);
});
test('two parts of a year stand side by side, each month in one of them', () => {
  const rows = [{...blankRow('YTD', now), revenue: 24}, {...blankRow('PRIOR', now), revenue: 9}];
  assert.deepEqual([rows[1].ytdStart, rows[1].ytdEnd, periodTitle(rows[1]), periodTitle(rows[0])], ['2025-07', '2025-12', '2025 (Jul to Dec)', 'YTD']);
  assert.equal(headerProblem(rows), null);
  assert.match(headerProblem([rows[0], {...rows[1], ytdEnd: '2026-02'}]), /overlap/);
  assert.equal(periodTitle({year: 'PRIOR', ytdStart: '2025-11', ytdEnd: '2026-02'}), 'Nov 2025 to Feb 2026');
  assert.deepEqual(mergeRows(rows, []).map(r => r.year), ['PRIOR', 'YTD']);
  assert.deepEqual(payload(rows, [{period: 'PRIOR', description: 'Car', amount: 1}], {}, null).addbacks.length, 1);
  assert.deepEqual(chartData(rows, []).data.map(d => d.year), ['2025 (Jul to Dec)', 'YTD']);
});
test('page 1 takes an earlier few months beside the latest ones', () => {
  const earlier = choosePeriod(shortPeriod(2025, now), 'PRIOR', now);
  assert.deepEqual([earlier.period, earlier.start, earlier.end], ['PRIOR', '2025-07', '2025-12']);
  assert.deepEqual([choosePeriod(earlier, 'YTD', now).start, choosePeriod(earlier, 'YTD', now).end], ['2026-01', '2026-09']);
  const form = {rows: [{...shortPeriod('YTD', now), revenue: '240000'}, {...earlier, revenue: '90000', profit: '9', kind: 'netIncome'}], addbacks: [{description: 'Car', amount: '1', period: 'PRIOR'}]};
  assert.equal(typedProblem(form, now), null);
  assert.deepEqual(typedFinancials(form, now).financials.map(r => [r.year, r.ytdStart, r.ytdEnd, r.revenue]), [['PRIOR', '2025-07', '2025-12', '90000'], ['YTD', '2026-01', '2026-09', '240000']]);
  assert.match(addbackResults(form)[0], /^2025 \(Jul to Dec\): Net profit \$9 \+ add-backs \$1 = \$10/);
});
test('empty columns stay on the page and are not sent', () => {
  const rows = mergeRows([{year: 2025, revenue: 10, sources: {}}], defaultRows(now));
  assert.deepEqual(rows.map(r => r.year), [2024, 2025]);
  assert.deepEqual(payload(rows, [], {currency: 'USD'}, 'v').financials.map(r => r.year), [2025]);
  assert.equal(payload(rows, [], {}, undefined).basedOn, null);
});
test('a typed figure is the broker\'s own', () => {
  const row = {year: 2025, revenue: 10, sde: 3, sources: {revenue: {note: 'Extracted from a.csv'}, sde: {note: 'Extracted from b.csv'}}};
  assert.deepEqual(sourcesOf(row), ['Extracted from a.csv', 'Extracted from b.csv']);
  assert.deepEqual(sourcesOf(withFigure(row, 'revenue', 12)), ['Extracted from b.csv']);
});
test('an unfinished add-back is kept on the page and not sent', () => {
  const rows = [{...blankRow(2025), revenue: 5}], half = {period: 2025, description: 'Car', amount: ''}, done = {period: '2025', description: 'Car', amount: 9};
  assert.equal(payload(rows, [half, done], {}, null).addbacks.length, 1);
  assert.equal(mergeAddbacks([{_id: 'a', ...done}], [half, {_id: 'a', ...done}]).length, 2);
  assert.equal(payload(rows, [{...done, period: 2020}], {}, null).addbacks.length, 0);
});
test('a page that shows what is saved has no changes', () => {
  const saved = {rows: [{...blankRow(2025), revenue: 5}], addbacks: [{_id: 'a', period: 2025, description: 'Car', amount: 9, appliesTo: 'sde', evidenceFileId: null, evidenceName: null, accepted: true}], settings: {currency: 'USD'}};
  assert.equal(changed(saved.rows, saved.addbacks, {currency: 'USD'}, saved), false);
  assert.equal(changed([withFigure(saved.rows[0], 'revenue', 6)], saved.addbacks, {currency: 'USD'}, saved), true);
});
test('new warnings are shown before they are confirmed', () => {
  assert.deepEqual(newWarnings([{text: 'a'}], [{text: 'a'}, {text: 'b'}]).map(w => w.text), ['b']);
});
test('files being read are counted', () => assert.equal(readingNow({a: {state: 'reading'}, b: {state: 'read'}}), 1));
test('the button creates the CIM only once the interview is complete', () => {
  assert.equal(confirmButton({interview: {status: 'submitted'}}).label, 'USE THESE FINANCIALS & CREATE CIM');
  assert.match(confirmButton({interview: {status: 'edited'}}).note, /as soon as the Seller Interview is completed/);
});
test('the chart shows the earnings there are', () => {
  const rows = [{...blankRow(2025), revenue: '1,000', netIncome: '(50)'}];
  assert.deepEqual(chartData(rows, []), {name: 'Net income', data: [{year: '2025', revenue: 1000, earned: -50}]});
  assert.equal(chartData(rows, [{year: 2025, adjustedSde: 90}]).name, 'SDE');
});
const line = (more, now_ = now) => ({...shortPeriod(2025, now_), ...more});
test('the short form: nothing typed saves nothing, and several periods are kept in order', () => {
  assert.equal(typedFinancials(shortForm(now), now), null);
  const saved = typedFinancials({rows: [line({revenue: '900000', profit: '80000', kind: 'netIncome'}), line({period: '2024', profit: '1', kind: 'ebitda'}), line({period: '2023'})], addbacks: []}, now);
  assert.deepEqual(saved.financials.map(r => [r.year, r.revenue, r.netIncome, r.ebitda]), [[2024, null, null, '1'], [2025, '900000', '80000', null]]);
});
test('the short form: a few months keep their months', () => {
  const [row] = typedFinancials({rows: [line({period: 'YTD', start: '2026-02', end: '2026-08', revenue: '300000', profit: '40000', kind: 'noi'})], addbacks: []}, now).financials;
  assert.deepEqual([row.year, row.ytdStart, row.ytdEnd, row.revenue, row.noi, row.sde], ['YTD', '2026-02', '2026-08', '300000', '40000', null]);
});
test('add-backs are added to a profit, and only listed beside an SDE', () => {
  const form = kind => ({rows: [line({profit: '80,000', kind})], addbacks: [{description: 'Owner car', amount: '10,000', period: '2025'}]});
  const kept = kind => typedFinancials(form(kind), now).addbacks.map(a => [a.period, a.appliesTo, a.accepted])[0];
  assert.deepEqual(kept('netIncome'), ['2025', 'sde', true]);
  assert.deepEqual(kept('ebitda'), ['2025', 'ebitda', true]);
  assert.deepEqual(kept('sde'), ['2025', 'sde', false]);
  assert.deepEqual(addbackResults(form('netIncome')), ['2025: Net profit $80,000 + add-backs $10,000 = $90,000']);
  assert.match(addbackResults(form('sde'))[0], /only listed/);
});
test('the short form says what is missing in plain words', () => {
  assert.equal(typedProblem(shortForm(now), now), null);
  assert.match(typedProblem({rows: [line({profit: '1'}), line({revenue: '2'})], addbacks: []}, now), /2025 is entered twice/);
  assert.match(typedProblem({rows: [line({profit: '1'})], addbacks: [{description: 'Car', amount: null}]}, now), /amount of the add-back "Car"/);
  assert.match(typedProblem({rows: [line()], addbacks: [{description: 'Car', amount: '5'}]}, now), /belong to/);
});
test('page 1 needs financials to start, and any one thing is enough', () => {
  const start = (rows, files = [], addbacks = []) => startProblem({rows, addbacks}, files, now);
  assert.equal(start([line()]), ADD_FINANCIALS);
  assert.equal(start([line()], [{name: 'return.pdf'}]), null);
  assert.equal(start([line({revenue: '90000'})]), null);
  assert.equal(start([line({profit: '(5,000)', kind: 'netIncome'})]), null);
  assert.equal(start([line({period: 'YTD', start: '2026-08', end: '2026-09', revenue: '9000'})]), null);
  assert.match(start([line({profit: '1'})], [], [{description: 'Car', amount: null}]), /^Financials: Enter the amount of the add-back "Car"/);
});
test('another period is the year before, with the same kind of profit; reported earnings are the latest profit', () => {
  const form = {rows: [line({profit: '80,000', kind: 'noi'}), line({period: '2024', profit: '5', kind: 'noi'})], addbacks: []};
  assert.deepEqual([nextPeriod(form, now).period, nextPeriod(form, now).kind], ['2023', 'noi']);
  assert.equal(reportedEarnings(form), '80000');
  assert.equal(reportedEarnings({rows: [line({profit: '(500)'})]}), '');
});
test('step 3 shows where the financials stand, never that they wait for a confirmation elsewhere', () => {
  const files = [{_id: 'f', name: 'sde.xlsx'}], row = {year: 2025, revenue: 5, sourceFileName: 'sde.xlsx'};
  assert.deepEqual(cimFinancials({files, financialReads: {f: {state: 'reading'}}, financialReview: {status: 'ready'}}), {state: 'reading', reading: ['sde.xlsx']});
  assert.deepEqual(cimFinancials({financialReads: {f: {state: 'nothing', notice: 'No figures'}}, financialReview: {status: 'missing'}}), {state: 'none', unread: ['No figures']});
  assert.equal(cimFinancials({financials: [row], financialReview: {status: 'ready'}}).state, 'ready');
  assert.equal(cimFinancials({financials: [row], financialReview: {status: 'needs_review', reasons: ['x']}}).state, 'blocked');
  assert.equal(cimFinancials({financials: [row], financialReview: {ready: true}}).state, 'used');
  assert.deepEqual(figuresUsed({financials: [row], financialReview: {ready: true, warnings: [{}, {}]}}), {text: '2025 from sde.xlsx', checks: 2});
  assert.equal(figuresUsed({financials: [row], financialReview: {}}), null);
});
