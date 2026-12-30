// node --test: which findings the CIM page lists, in which order, and which of them need a decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isLong, qaList} from './qaList.js';

const f = (id, severity, status = 'open', page = null, message = 'Short.') => ({_id: id, severity, status, page, message});

test('open findings first, the most severe first, then in page order; waived and fixed ones last', () => {
  const findings = [f('a', 'minor', 'open', 2), f('b', 'major', 'waived', 1), f('c', 'major', 'open', 9), f('d', 'critical', 'open', 4),
    f('e', 'major', 'open', 3), f('g', 'major', 'fixed', 1)];
  assert.deepEqual(qaList(findings, {all: true}).shown.map(x => x._id), ['d', 'e', 'c', 'a', 'b', 'g']);
});

test('only the findings that need a decision are shown until the broker asks for the others', () => {
  const findings = [f('a', 'minor', 'open', 2), f('b', 'major', 'waived', 1), f('c', 'major', 'open', 9), f('d', 'critical', 'open', 4), f('e', 'major', 'fixed', 3)];
  const list = qaList(findings);
  assert.deepEqual(list.shown.map(x => x._id), ['d', 'c']);
  assert.deepEqual([list.decide, list.rest], [2, 3]);
  assert.equal(qaList(findings, {all: true}).shown.length, 5);
  assert.deepEqual(qaList([f('a', 'minor')]), {shown: [], decide: 0, rest: 1});
  assert.deepEqual(qaList([]), {shown: [], decide: 0, rest: 0});
  assert.deepEqual(qaList(undefined), {shown: [], decide: 0, rest: 0});
});

test('a long message folds to two lines with "More"', () => {
  assert.equal(isLong('x'.repeat(160)), false);
  assert.equal(isLong('x'.repeat(161)), true);
  assert.equal(isLong(undefined), false);
});
