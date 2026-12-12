// node --test: which QA findings the CIM page lists, in which order, and how many before "Show all".
import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRST, isLong, qaList} from './qaList.js';

const f = (id, severity, status = 'open', page = null, message = 'Short.') => ({_id: id, severity, status, page, message});

test('open findings first, the most severe first, then in page order; waived and fixed ones last', () => {
  const findings = [f('a', 'minor', 'open', 2), f('b', 'major', 'waived', 1), f('c', 'major', 'open', 9), f('d', 'critical', 'open', 4),
    f('e', 'major', 'open', 3), f('g', 'major', 'fixed', 1)];
  assert.deepEqual(qaList(findings, {all: true}).shown.map(x => x._id), ['d', 'e', 'c', 'a', 'b', 'g']);
});

test('the first five are shown until the broker asks for all', () => {
  const findings = Array.from({length: 12}, (_, i) => f(`x${i}`, 'major', 'open', i + 1));
  const list = qaList(findings);
  assert.equal(FIRST, 5);
  assert.equal(list.shown.length, 5);
  assert.equal(list.hidden, 7);
  assert.equal(list.total, 12);
  assert.equal(qaList(findings, {all: true}).hidden, 0);
  assert.deepEqual(qaList([]), {shown: [], hidden: 0, total: 0});
  assert.deepEqual(qaList(undefined), {shown: [], hidden: 0, total: 0});
});

test('a long message folds to two lines with "More"', () => {
  assert.equal(isLong('x'.repeat(160)), false);
  assert.equal(isLong('x'.repeat(161)), true);
  assert.equal(isLong(undefined), false);
});
