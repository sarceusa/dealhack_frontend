// node --test: what the CIM page says about the Principal Editor (backend/collateral/editor.py editor_state).
import test from 'node:test';
import assert from 'node:assert/strict';
import {editorStatus, editorSummary, reviewPending} from './cimEditor.js';

const base = {state: 'running', round: 0, maxRounds: 2, version: 3, counts: {critical: 0, major: 0, minor: 0}};

test('while it works it names the real step, and says approval waits for it', () => {
  const note = 'APPROVE CIM unlocks when the review is finished.';
  assert.deepEqual(editorStatus({...base, step: 'checking'}), {step: 'Principal Editor: checking the rendered pages', note});
  assert.equal(editorStatus({...base, step: 'reviewing', done: 1, total: 3}).step,
    'Principal Editor: reviewing the text (part 2 of 3)');
  assert.equal(editorStatus({...base, step: 'reviewing', done: 0, total: 1}).step, 'Principal Editor: reviewing the text');
  assert.equal(editorStatus({...base, step: 'correcting', round: 0}).step,
    'Principal Editor: correcting the pages it flagged (round 1 of 2)');
  assert.equal(editorStatus({...base, state: 'queued', step: 'queued'}).step, 'Principal Editor: waiting to start');
});

test('while the next version is rendered it says what comes next', () => {
  const waiting = {...base, state: 'waiting', step: 'rendering'};
  assert.deepEqual(editorStatus({...waiting, round: 1}), {step: 'Principal Editor: rendering the corrected version (round 1 of 2)',
    note: 'It reviews the corrected version next; APPROVE CIM unlocks when the review is finished.'});
  assert.deepEqual(editorStatus(waiting), {step: 'Rendering the slides',
    note: 'The Principal Editor reviews them next; APPROVE CIM unlocks when the review is finished.'});
});

test('the page keeps asking until the latest version has its review', () => {
  const cim = {number: 9, status: 'ready', editor: {state: 'done', version: 9}};
  assert.equal(reviewPending(cim), false);
  for (const state of ['waiting', 'queued', 'running']) assert.equal(reviewPending({...cim, status: 'qa', editor: {state, version: 9}}), true, state);
  assert.equal(reviewPending({...cim, number: 8, status: 'qa', editor: {state: 'waiting', version: 9}}), true); // seen on DP-0020: stuck at v8
  assert.equal(reviewPending({...cim, number: 8, status: 'superseded'}), true); // a newer version is on its way
  assert.equal(reviewPending({...cim, status: 'qa'}), true); // read just before the review ended
  for (const state of ['blocked', 'failed', 'off']) assert.equal(reviewPending({...cim, status: 'qa', editor: {state, version: 9}}), false, state);
  assert.equal(reviewPending({status: 'not started', number: 0, editor: {state: 'off', version: null}}), false);
  assert.equal(reviewPending(undefined), false);
});

test('nothing to show when it is not working', () => {
  for (const state of ['off', 'done', 'blocked', 'failed']) assert.equal(editorStatus({...base, state}), null);
  assert.equal(editorStatus(undefined), null);
});

test('after the review it sums up what it found and what it corrected', () => {
  const done = {...base, state: 'done', step: 'done'};
  assert.equal(editorSummary(done), 'Principal Editor: no open problems on v3.');
  assert.equal(editorSummary({...done, counts: {critical: 1, major: 2, minor: 1}}),
    'Principal Editor: 1 critical and 2 major problems to fix on v3 (1 minor).');
  assert.equal(editorSummary({...done, round: 1}), 'Principal Editor: no open problems on v3, after 1 automatic correction round.');
  assert.equal(editorSummary({...done, round: 2, counts: {critical: 0, major: 1, minor: 0}}),
    'Principal Editor: 1 major problem to fix on v3, after 2 automatic correction rounds.');
  assert.equal(editorSummary({...base}), null);
  assert.equal(editorSummary(undefined), null);
});

test('the editor says when it looks at the page images and when it could not', () => {
  const running = {state: 'running', round: 0, maxRounds: 2};
  assert.equal(editorStatus({...running, step: 'images', done: 0, total: 2}).step,
    'Principal Editor: looking at the page images (part 1 of 2)');
  assert.equal(editorStatus({...running, step: 'images', done: 0, total: 1}).step, 'Principal Editor: looking at the page images');
  const done = {state: 'done', version: 2, round: 0, counts: {critical: 0, major: 0, minor: 0}};
  const skipped = 'Image review not run: no approved vision model. The page images had the automatic layout checks only.';
  assert.equal(editorSummary({...done, images: {state: 'skipped', note: skipped}}),
    `Principal Editor: no open problems on v2. ${skipped}`);
  assert.equal(editorSummary({...done, images: {state: 'done', note: ''}}), 'Principal Editor: no open problems on v2.');
});
