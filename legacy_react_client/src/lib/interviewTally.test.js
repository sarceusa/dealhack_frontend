// node --test: the interview editor's section counts use the server's rule (interviews/services.question_issue):
// a suggestion counts once confirmed, Not applicable counts with a reason, an empty answer is open.
import test from 'node:test';
import assert from 'node:assert/strict';
import {answerState, tally} from './interviewTally.js';

test('an AI-prefilled answer is not complete until it is confirmed', () => {
  assert.equal(answerState({kind: 'question', answer: 'Founded in 2016.', confirmed: false}), 'suggested');
  assert.equal(answerState({kind: 'question', answer: 'Founded in 2016.', confirmed: true}), 'confirmed');
});

test("the seller's own answer counts without a confirmation (D126)", () => {
  assert.equal(answerState({kind: 'question', answer: 'We ship daily.', confirmed: false, source: 'Seller Word (uploaded by the broker)'}), 'confirmed');
  assert.equal(answerState({kind: 'question', answer: 'We ship daily.', confirmed: false, source: 'AI draft from: first call'}), 'suggested');
});

test('an empty answer is open, also when it is marked confirmed', () => {
  assert.equal(answerState({kind: 'question', answer: '', confirmed: false}), 'open');
  assert.equal(answerState({kind: 'question', answer: '   ', confirmed: true}), 'open');
  assert.equal(answerState({answer: undefined}), 'open');
});

test('Not applicable counts only with a reason of three characters or more', () => {
  assert.equal(answerState({kind: 'question', answer: '', na: true, naReason: 'No staff'}), 'confirmed');
  assert.equal(answerState({kind: 'question', answer: '', na: true, naReason: ' -'}), 'open');
  // A typed answer replaces the N/A (as the editor shows it).
  assert.equal(answerState({kind: 'question', answer: 'Two staff', na: true, confirmed: false}), 'suggested');
});

test('tables and charts are answerable; notes and pictures are not counted', () => {
  assert.equal(answerState({kind: 'table', answer: '[["Shopify","61%"]]', confirmed: true}), 'confirmed');
  assert.equal(answerState({kind: 'chart', answer: '', confirmed: false}), 'open');
  assert.equal(answerState({kind: 'note', answer: ''}), null);
  assert.equal(answerState({kind: 'image', answer: ''}), null);
});

test('tally counts the whole interview and each section', () => {
  const rows = [
    {section: 'General', kind: 'question', answer: 'A', confirmed: true},
    {section: 'General', kind: 'question', answer: 'B', confirmed: false},
    {section: 'General', kind: 'note', text: 'Guidance'},
    {section: 'Financials', kind: 'question', answer: ''},
    {kind: 'question', answer: '', na: true, naReason: 'None'},
  ];
  const {total, bySection} = tally(rows);
  assert.deepEqual(total, {confirmed: 2, suggested: 1, open: 1, count: 4});
  assert.deepEqual(bySection.get('General'), {confirmed: 1, suggested: 1, open: 0, count: 2});
  assert.deepEqual(bySection.get('Financials'), {confirmed: 0, suggested: 0, open: 1, count: 1});
  assert.deepEqual(bySection.get('Questions'), {confirmed: 1, suggested: 0, open: 0, count: 1});
});
