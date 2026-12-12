// node --test: the last save of the interview editor as the tab closes (A6).
import test from 'node:test';
import assert from 'node:assert/strict';
import {EXIT_LIMIT, exitBody} from './exitSave.js';

test('a small save is sent as the tab closes', () => {
  const body = {questions: [{tmpId: 't1', text: 'Who are your customers?', answer: 'Campers'}], removed: []};
  assert.equal(exitBody(body), JSON.stringify(body));
});

test('a save over the browser limit for a closing tab is not sent (the leave prompt covers it)', () => {
  const big = {questions: [{text: 'Q', answer: 'x'.repeat(EXIT_LIMIT)}], removed: []};
  assert.equal(exitBody(big), null);
  // the limit counts bytes, not characters: accented text takes two bytes a character
  const accented = {questions: [{text: 'Q', answer: 'é'.repeat(Math.ceil(EXIT_LIMIT / 2))}], removed: []};
  assert.equal(exitBody(accented), null);
  assert.ok(EXIT_LIMIT < 64 * 1024);
});

test('nothing to send without questions', () => {
  assert.equal(exitBody({questions: [], removed: []}), null);
  assert.equal(exitBody(null), null);
});
