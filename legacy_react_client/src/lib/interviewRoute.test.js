import test from 'node:test';
import assert from 'node:assert/strict';
import {completionBar, continueQuestion, financialsLine, interviewRoute, mainButton} from './interviewRoute.js';

const interview = (responses, more = {}) => ({status: 'edited', responses: {count: 0, total: 10, suggested: 0, percent: 0, needed: 5, canContinue: false, ...responses}, ...more});

test('below half it says how many more answers are needed', () => {
  const r = interviewRoute(interview({count: 3, percent: 30}));
  assert.equal(r.canContinue, false);
  assert.equal(r.hint, '2 more for the CIM');
  assert.equal(r.summary, '3 of 10 answered');
});
test('at half the CIM can be created', () => {
  const r = interviewRoute(interview({count: 5, percent: 50, canContinue: true}));
  assert.equal(r.hint, '');
  assert.equal(continueQuestion(r, false), '');
});
test('suggestions are offered for confirming in one go', () => {
  const r = interviewRoute(interview({count: 1, suggested: 4}));
  assert.equal(r.canConfirmAll, true);
  assert.equal(r.enoughWithSuggestions, true);
  assert.match(continueQuestion(r, true), /Mark 4 suggested answers as correct/);
  assert.equal(interviewRoute(interview({count: 0, suggested: 4})).enoughWithSuggestions, false);
});
test('the broker is told when the seller still has the link', () => {
  const r = interviewRoute(interview({count: 6, canContinue: true}, {status: 'in_progress', sentAt: 'x'}));
  assert.match(continueQuestion(r, false), /seller can no longer change/);
});
test('a completed interview asks for nothing', () => {
  const r = interviewRoute(interview({count: 6, suggested: 2, canContinue: true}, {status: 'submitted'}));
  assert.equal(r.done, true);
  assert.equal(r.canConfirmAll, false);
  assert.equal(r.hint, '');
});
test('a deal without an interview does not break the page', () => assert.equal(interviewRoute(null).canContinue, false));
test('one black button: send until half is answered, then REVIEW CIM', () => {
  const at = (responses, more, send) => mainButton(interviewRoute(interview(responses, more)), send);
  assert.equal(at({count: 0}), 'send');
  assert.equal(at({count: 49, total: 100, needed: 50, percent: 49}), 'send');
  assert.equal(at({count: 50, total: 100, needed: 50, percent: 50, canContinue: true}), 'review');
  assert.equal(at({count: 6, canContinue: true}, {status: 'submitted'}), 'review');
  assert.equal(at({count: 1}, {status: 'sent', sentAt: 'x'}, {tone: 'sent'}), '');
  assert.equal(at({count: 1}, {status: 'approved', sentAt: 'x'}, {error: 'refused'}), 'send');
});
test('the financials are one line', () => {
  const row = {year: 2025, revenue: 10};
  assert.deepEqual(financialsLine({financialReview: {status: 'missing'}}), {state: 'none', text: 'Required for the CIM', action: 'Add'});
  assert.equal(financialsLine({files: [{_id: 'f', name: 'sde.xlsx'}], financialReads: {f: {state: 'reading'}}}).text, 'Reading sde.xlsx…');
  assert.equal(financialsLine({financials: [row], financialReview: {status: 'ready'}}).text, '1 period ready');
  assert.equal(financialsLine({financials: [row], financialReview: {status: 'needs_review'}}).action, 'Open');
});
test("step 2's bottom bar has only the main buttons", () => {
  const bar = (responses, more, send, reopenable) => completionBar(interviewRoute(interview(responses, more)), send, reopenable);
  assert.deepEqual(bar({count: 0}), {main: 'send', buttons: ['send', 'review']});
  assert.deepEqual(bar({count: 5, percent: 50, canContinue: true}), {main: 'review', buttons: ['send', 'review']});
  assert.deepEqual(bar({count: 1}, {status: 'sent', sentAt: 'x'}, {tone: 'sent'}), {main: '', buttons: ['sent', 'review']});
  assert.deepEqual(bar({count: 6, canContinue: true}, {status: 'in_progress', sentAt: 'x'}, {tone: 'sent'}), {main: 'review', buttons: ['sent', 'review']});
  assert.deepEqual(bar({count: 1}, {status: 'approved', sentAt: 'x'}, {error: 'refused'}), {main: 'send', buttons: ['send', 'review']});
  assert.deepEqual(bar({count: 9}, {status: 'submitted'}, null, false), {main: 'review', buttons: ['review']});
  assert.deepEqual(bar({count: 9}, {status: 'submitted'}, null, true), {main: 'review', buttons: ['reopen', 'review']});
});
