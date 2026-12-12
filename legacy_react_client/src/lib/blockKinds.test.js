// node --test: the interview's block kinds (mirrors backend/interviews/blocks.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import {isAnswerable, isTabular, isSaveable, needsText} from './blockKinds.js';

test('questions, tables and charts are answered; notes and pictures are not', () => {
  assert.deepEqual(['question', 'table', 'chart', 'note', 'image', undefined].map(isAnswerable), [true, true, true, false, false, true]);
});

test('tables and charts hold rows under columns', () => {
  assert.deepEqual(['table', 'chart', 'question', 'image'].map(isTabular), [true, true, false, false]);
});

test('a blank question waits until typed, but a picture or chart is saved without a caption', () => {
  assert.equal(isSaveable({text: '  ', kind: 'question'}), false);
  assert.equal(isSaveable({text: '', kind: 'note'}), false);
  assert.equal(isSaveable({text: '', kind: 'image'}), true);
  assert.equal(isSaveable({text: '', kind: 'chart'}), true);
  assert.equal(isSaveable({text: 'Why sell?'}), true);
});

test('Save asks for the text of a table, or of a row that already holds an answer, instead of dropping it', () => {
  assert.equal(needsText({text: '', kind: 'table', answer: ''}), true);
  assert.equal(needsText({text: ' ', kind: 'question', answer: 'Yes'}), true);
  assert.equal(needsText({text: '', kind: 'question', answer: ''}), false);
  assert.equal(needsText({text: '', kind: 'note'}), false);
  assert.equal(needsText({text: '', kind: 'chart', answer: '[["2024","3"]]'}), false);
  assert.equal(needsText({text: 'Revenue by year', kind: 'table'}), false);
});
