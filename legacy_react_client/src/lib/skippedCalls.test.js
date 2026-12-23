// node --test: recordings Fathom sent that DealHack did not import, because only the broker was on the calendar
// invitation (D95), are named on the Meetings page with the reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import {skippedNote, skippedLabel} from './skippedCalls.js';

test('nothing skipped says nothing', () => {
  assert.equal(skippedNote([]), '');
  assert.equal(skippedNote(undefined), '');
  assert.equal(skippedLabel(undefined), '');
});

test('one skipped call is named, with the reason and what to do, in a few lines', () => {
  const note = skippedNote([{title: 'Oats Overnight test2', startedAt: '2026-12-22T19:17:42Z'}]);
  assert.equal(note, 'Not imported: "Oats Overnight test2". Only you were on its calendar invitation, so no seller was named. Book seller calls here.');
});

test('several skipped calls are counted', () => {
  assert.equal(skippedNote([{title: 'A'}, {title: 'B'}, {title: 'C'}]),
    '3 recorded calls not imported: only you were on their calendar invitations, so no seller was named. Book seller calls here.');
});

test('the narrow-screen label counts them', () => {
  assert.equal(skippedLabel([{title: 'A'}]), '1 call not imported');
  assert.equal(skippedLabel([{title: 'A'}, {title: 'B'}]), '2 calls not imported');
});
