// node --test: the deal chat shows the broker's question at once, then swaps it for the stored question and answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {withPending, settle, revert, PENDING_ID} from './chatThread.js';

const old = [{_id: 'a', role: 'user', content: 'Hi'}, {_id: 'b', role: 'assistant', content: 'Hello'}];

test('the question shows at once as a pending message from the broker', () => {
  const m = withPending(old, 'What is the revenue?', 'Pat');
  assert.equal(m.length, 3);
  assert.deepEqual(m[2], {_id: PENDING_ID, role: 'user', content: 'What is the revenue?', by: 'Pat', pending: true});
  assert.equal(old.length, 2); // the earlier list is not changed
});

test('the stored question and answer replace the pending message', () => {
  const stored = [{_id: 'c', role: 'user', content: 'What is the revenue?'}, {_id: 'd', role: 'assistant', content: '$1.2M [1]'}];
  assert.deepEqual(settle(withPending(old, 'What is the revenue?'), stored).map(x => x._id), ['a', 'b', 'c', 'd']);
});

test('a failed question is taken off again', () => {
  assert.deepEqual(revert(withPending(old, 'x')), old);
});

test('a stored message already in the list is not shown twice', () => {
  const stored = [{_id: 'b', role: 'assistant', content: 'Hello'}, {_id: 'e', role: 'assistant', content: 'New'}];
  assert.deepEqual(settle(withPending(old, 'x'), stored).map(x => x._id), ['a', 'b', 'e']);
});
