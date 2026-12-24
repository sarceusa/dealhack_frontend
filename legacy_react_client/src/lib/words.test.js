// node --test: a stored key shown as words (D104).
import test from 'node:test';
import assert from 'node:assert/strict';
import {words} from './words.js';

test('a snake_case key reads as words with a capital first letter', () => {
  assert.equal(words('needs_confirmation'), 'Needs confirmation');
  assert.equal(words('interview_invite'), 'Interview invite');
  assert.equal(words('showcase'), 'Showcase');
});

test('nothing stays nothing, and text that is already words is kept', () => {
  assert.equal(words(''), '');
  assert.equal(words(null), '');
  assert.equal(words(undefined), '');
  assert.equal(words('Diamond'), 'Diamond');
});
