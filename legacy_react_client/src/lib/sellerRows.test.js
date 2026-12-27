// node --test: the seller page takes the server's rows after adding or removing a block, without losing what the
// seller typed and has not saved yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import {withServerRows, canAddAfter, isSellerBlock} from './sellerRows.js';

const row = (id, extra = {}) => ({id, text: 'Q', section: 'General', answer: '', confirmed: false, notApplicable: false,
  naReason: '', kind: 'question', columns: [], required: true, addedBy: null, ...extra});

test('rows come in the server order: a new block appears, a removed one goes', () => {
  const local = [row('a'), row('gone'), row('b')];
  const merged = withServerRows(local, [row('a'), row('new', {kind: 'table', addedBy: 'seller', required: false}), row('b')]);
  assert.deepEqual(merged.map(q => q.id), ['a', 'new', 'b']);
  assert.equal(merged[1].addedBy, 'seller');
});

test('unsaved answers on the page are kept; the rest comes from the server', () => {
  const local = [row('a', {answer: 'typed, not saved yet', confirmed: true, own: true}), row('t', {kind: 'table', addedBy: 'seller', text: 'Old caption'})];
  const server = [row('a', {answer: 'saved earlier', own: false, text: 'Reworded by the broker'}), row('t', {kind: 'table', addedBy: 'seller', text: 'New caption', columns: ['A', 'B']})];
  const [a, t] = withServerRows(local, server);
  assert.equal(a.answer, 'typed, not saved yet');
  assert.equal(a.confirmed, true);
  assert.equal(a.own, true);  // what the seller typed needs no Confirm
  assert.equal(a.text, 'Reworded by the broker');
  assert.equal(t.text, 'New caption');
  assert.deepEqual(t.columns, ['A', 'B']);
});

test('the seller adds blocks after the questions they answer, not after notes, pictures or their own blocks', () => {
  assert.equal(canAddAfter(row('a')), true);
  assert.equal(canAddAfter(row('t', {kind: 'table'})), true);
  assert.equal(canAddAfter(row('n', {kind: 'note'})), false);
  assert.equal(canAddAfter(row('p', {kind: 'image'})), false);
  assert.equal(canAddAfter(row('s', {kind: 'chart', addedBy: 'seller'})), false);
  assert.equal(isSellerBlock(row('s', {kind: 'chart', addedBy: 'seller'})), true);
  assert.equal(isSellerBlock(row('a')), false);
});
