// node --test: what the CIM page says while the AI writer works (backend/collateral/writer.py writer_state).
import test from 'node:test';
import assert from 'node:assert/strict';
import {pagesText, writerStatus} from './cimWriter.js';

const now = Date.parse('2026-12-10T12:00:00Z');
const ago = minutes => new Date(now - minutes * 60000).toISOString();
const running = {state: 'running', step: 'writing', done: 2, total: 7, page: 'Customers & Market', startedAt: ago(3), targetMinutes: 15};

test('while writing it names the page it is on and the time against the 15-minute target', () => {
  assert.deepEqual(writerStatus(running, {}, now), {step: 'Writing page 3 of 7 (Customers & Market)', late: false,
    note: 'Started 3 minutes ago · target: ready within 15 minutes.'});
  assert.equal(writerStatus({...running, step: 'outline', startedAt: ago(0)}, {}, now).step, 'Planning the pages');
  assert.equal(writerStatus({...running, step: 'storyline', startedAt: ago(0)}, {}, now).step, 'Planning the investment story');
  assert.equal(writerStatus({...running, step: 'saving'}, {}, now).step, 'Building the PowerPoint');
  assert.equal(writerStatus({...running, state: 'queued', step: 'queued'}, {}, now).step, 'Waiting to start');
  assert.equal(writerStatus({...running, startedAt: ago(0.5)}, {}, now).note, 'Started less than a minute ago · target: ready within 15 minutes.');
});

test('past the target it says so, with the step it is still on', () => {
  const late = writerStatus({...running, startedAt: ago(16)}, {}, now);
  assert.equal(late.late, true);
  assert.equal(late.note, 'Taking longer than the 15-minute target (started 16 minutes ago).');
  assert.equal(late.step, 'Writing page 3 of 7 (Customers & Market)');
});

test('after the writing, rendering that version is the last step', () => {
  const done = {...running, state: 'done', step: 'done', done: 7, version: 2};
  assert.equal(writerStatus(done, {rendering: true, version: 2}, now).step, 'Rendering the slides');
  assert.equal(writerStatus(done, {rendering: false, version: 2}, now), null);
  assert.equal(writerStatus(done, {rendering: true, version: 3}, now), null);  // a later version (an edit) renders on its own
});

test('correcting the open findings has its own step, and the pages are named', () => {
  assert.equal(writerStatus({...running, step: 'correcting'}, {}, now).step, 'Correcting the pages with findings');
  assert.deepEqual([[4], [4, 7], [2, 4, 7]].map(pagesText), ['page 4', 'pages 4 and 7', 'pages 2, 4 and 7']);
});

test('nothing to show when the writer has not run', () => {
  assert.equal(writerStatus({state: 'off'}, {}, now), null);
  assert.equal(writerStatus(undefined, {}, now), null);
});
