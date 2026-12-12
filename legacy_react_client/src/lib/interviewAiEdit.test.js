// The AI editing box: the AI's proposed changes, applied to the editor's rows (then autosaved like any edit).
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOperations, defaultChosen, describeOperation} from './interviewAiEdit.js';

const row = (id, section, text, extra = {}) => ({_id: id, _key: id, text, answer: '', section, required: true, kind: 'question',
  columns: [], allowNa: true, confirmed: false, image: null, attachmentId: null, chartType: null, ...extra});
const doc = () => [row('a', 'Company', 'When was the company founded?'), row('b', 'Company', 'Where is it based?'),
  row('c', 'Finance', 'What was revenue last year?', {answer: '$1.2M'}), row('d', 'Finance', 'What are the margins?')];
const texts = rows => rows.map(r => `${r.section}: ${r.text}`);

test('rows added after the same row keep the order the AI listed them in, as new rows with temporary ids', () => {
  const out = applyOperations(doc(), [
    {op: 'add', after: 'a', section: 'Company', kind: 'question', text: 'How many staff?'},
    {op: 'add', after: 'a', section: 'Company', kind: 'note', text: 'Count part-time staff too.'},
  ]);
  assert.deepEqual(texts(out).slice(0, 4), ['Company: When was the company founded?', 'Company: How many staff?',
    'Company: Count part-time staff too.', 'Company: Where is it based?']);
  const added = out[1];
  assert.equal(added._id, undefined);
  assert.ok(added._key && added.tmpId === added._key);
  assert.deepEqual([added.kind, added.required, added.answer, out[2].kind, out[2].required], ['question', true, '', 'note', false]);
});

test('a row added at the start of a section, in a new section at the end, and a new section after a row', () => {
  const out = applyOperations(doc(), [
    {op: 'add', after: null, section: 'Finance', kind: 'question', text: 'Who prepares the accounts?'},
    {op: 'add', after: null, section: 'Growth', kind: 'question', text: 'What would you do next?'},
    {op: 'add', after: 'b', section: 'Team', kind: 'table', text: 'List your staff.', columns: ['Role', 'Hours']},
  ]);
  assert.deepEqual(texts(out), ['Company: When was the company founded?', 'Company: Where is it based?', 'Team: List your staff.',
    'Finance: Who prepares the accounts?', 'Finance: What was revenue last year?', 'Finance: What are the margins?',
    'Growth: What would you do next?']);
  assert.deepEqual(out[2].columns, ['Role', 'Hours']);
});

test('rewording changes only the question; the answer stays', () => {
  const out = applyOperations(doc(), [{op: 'update', id: 'c', text: 'What was revenue in 2025?', answered: true}]);
  assert.deepEqual([out[2].text, out[2].answer, out[2]._id], ['What was revenue in 2025?', '$1.2M', 'c']);
});

test('removing and moving rows, into another section or to the start of one', () => {
  const out = applyOperations(doc(), [
    {op: 'remove', id: 'b', answered: false},
    {op: 'move', id: 'a', after: 'c', section: 'Finance', answered: false},
    {op: 'move', id: 'd', after: null, section: 'Finance', answered: false},
  ]);
  assert.deepEqual(texts(out), ['Finance: What are the margins?', 'Finance: What was revenue last year?',
    'Finance: When was the company founded?']);
});

test('a renamed section keeps its rows, and later rows added after the same row still keep their order', () => {
  const out = applyOperations(doc(), [
    {op: 'add', after: 'a', section: 'Company', kind: 'question', text: 'First new?'},
    {op: 'rename_section', from: 'Company', to: 'About the company'},
    {op: 'add', after: 'a', section: 'About the company', kind: 'question', text: 'Second new?'},
  ]);
  assert.deepEqual(texts(out).slice(0, 4), ['About the company: When was the company founded?', 'About the company: First new?',
    'About the company: Second new?', 'About the company: Where is it based?']);
});

test('changes to rows no longer on the page are skipped, and an add after one goes to the end of its section', () => {
  const rows = doc().filter(r => r._id !== 'b');
  const out = applyOperations(rows, [
    {op: 'update', id: 'b', text: 'Gone?'}, {op: 'remove', id: 'zz'}, {op: 'move', id: 'b', after: 'd', section: 'Finance'},
    {op: 'add', after: 'b', section: 'Company', kind: 'question', text: 'Where do you ship from?'},
  ]);
  assert.deepEqual(texts(out), ['Company: When was the company founded?', 'Company: Where do you ship from?',
    'Finance: What was revenue last year?', 'Finance: What are the margins?']);
});

test('every change is ticked except removing a row that has an answer', () => {
  const ops = [{op: 'add', after: null, section: 'X', kind: 'question', text: 'Q?'}, {op: 'remove', id: 'c', answered: true},
    {op: 'remove', id: 'd', answered: false}, {op: 'update', id: 'c', text: 'New?', answered: true}];
  assert.deepEqual([...defaultChosen(ops)], [0, 2, 3]);
});

test('each change reads as a sentence for the preview', () => {
  const rows = doc();
  assert.equal(describeOperation({op: 'add', after: 'a', section: 'Company', kind: 'question', text: 'How many staff?'}, rows),
    'Add a question to “Company”: How many staff?');
  assert.equal(describeOperation({op: 'update', id: 'a', text: 'What year was it founded?'}, rows),
    'Reword “When was the company founded?” as: What year was it founded?');
  // A reworded question keeps its answer, which may no longer fit: the preview says so.
  assert.equal(describeOperation({op: 'update', id: 'c', text: 'What was revenue in 2025?', answered: true}, rows),
    'Reword “What was revenue last year?” as: What was revenue in 2025? (it has an answer)');
  assert.equal(describeOperation({op: 'remove', id: 'c', answered: true}, rows), 'Remove “What was revenue last year?” (it has an answer)');
  assert.equal(describeOperation({op: 'move', id: 'a', after: 'c', section: 'Finance'}, rows),
    'Move “When was the company founded?” to “Finance”, after “What was revenue last year?”');
  assert.equal(describeOperation({op: 'move', id: 'a', after: null, section: 'Finance'}, rows),
    'Move “When was the company founded?” to the start of “Finance”');
  assert.equal(describeOperation({op: 'rename_section', from: 'Company', to: 'About us'}, rows), 'Rename the section “Company” to “About us”');
  assert.equal(describeOperation({op: 'remove', id: 'zz'}, rows), 'Remove a row that is no longer in the interview');
});
