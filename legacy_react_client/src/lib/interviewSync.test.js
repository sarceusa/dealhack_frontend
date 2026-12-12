// node --test: keeping the broker's editor in step with the server after a save (the seller may answer meanwhile).
import test from 'node:test';
import assert from 'node:assert/strict';
import {editorRow, mergeSaved, knownRows, saveBody, withKeys, adoptKeys} from './interviewSync.js';

const server = (id, extra = {}) => ({_id: id, text: 'Q', answer: '', section: 'General', required: true, answerState: 'open',
  prefillSource: '', kind: 'question', columns: [], allowNa: true, naReason: '', rowVersion: 1, ...extra});
const ids = rows => rows.map(q => q._id);

test('editorRow keeps the row version the server sent, and its id as the row key', () => {
  const row = editorRow(server('a', {answer: 'Yes', answerState: 'confirmed', prefillSource: 'Seller', rowVersion: 4}));
  assert.equal(row.rowVersion, 4);
  assert.equal(row.confirmed, true);
  assert.equal(row.source, 'Seller');
  assert.equal(row._key, 'a');
});

test('a picture row keeps its picture, and a save sends the picture with a blank caption', () => {
  const pic = {_id: 'f1', width: 800, height: 600};
  const row = editorRow(server('p', {kind: 'image', text: '', image: pic}));
  assert.deepEqual(row.image, pic);
  assert.equal(row.attachmentId, 'f1');
  assert.equal(editorRow(server('a')).image, null);
  const body = saveBody([row], knownRows([server('p')]));
  assert.deepEqual(body.questions.map(q => q.attachmentId), ['f1']);
});

test('a row the seller added says so', () => {
  assert.equal(editorRow(server('s', {kind: 'table', addedBy: 'seller'})).addedBy, 'seller');
  assert.equal(editorRow(server('a')).addedBy, null);
});

test('a chart row keeps its chart type and a save sends it; other rows have none', () => {
  const row = editorRow(server('c', {kind: 'chart', columns: ['Year', 'Revenue'], chartType: 'line'}));
  assert.equal(row.chartType, 'line');
  assert.equal(editorRow(server('d', {kind: 'chart', columns: ['Year', 'Revenue']})).chartType, 'bar');  // an older server
  assert.equal(editorRow(server('a')).chartType, null);
  assert.deepEqual(saveBody([row], knownRows([server('c')])).questions.map(q => q.chartType), ['line']);
});

test('after a save every row takes the new row version, and edits typed meanwhile stay', () => {
  const srv = [server('a'), server('b')];
  const local = [{...editorRow(srv[0]), answer: 'typed after the save started'}, editorRow(srv[1])];
  const merged = mergeSaved(local, [server('a', {answer: 'sent in the save', rowVersion: 2}), server('b', {rowVersion: 1})],
    {known: knownRows(srv)});
  assert.deepEqual(merged.map(q => q.rowVersion), [2, 1]);
  assert.equal(merged[0].answer, 'typed after the save started');
});

test('a row whose answer the server kept takes the seller answer', () => {
  const local = [{...editorRow(server('a')), answer: 'old broker copy'}];
  const kept = server('a', {answer: 'Seller answer', answerState: 'confirmed', prefillSource: 'Seller', rowVersion: 3});
  const [row] = mergeSaved(local, [kept], {kept: ['a'], known: knownRows([server('a')])});
  assert.deepEqual([row.answer, row.confirmed, row.source, row.rowVersion], ['Seller answer', true, 'Seller', 3]);
});

test('a kept row also takes back its block type, so the next save cannot turn the answer into a note', () => {
  const local = [{...editorRow(server('a')), kind: 'note'}];  // the broker made it a note while the seller answered
  const [row] = mergeSaved(local, [server('a', {answer: 'Seller answer', rowVersion: 2})], {kept: ['a'], known: knownRows([server('a')])});
  assert.deepEqual([row.kind, row.answer], ['question', 'Seller answer']);
});

test('a blank row not saved yet is left as it is', () => {
  const fresh = {_key: 'k1', tmpId: 'k1', text: '', answer: '', section: 'General'};
  const merged = mergeSaved([editorRow(server('a')), fresh], [server('a')], {known: knownRows([server('a')])});
  assert.equal(merged[1], fresh);
});

// ---- structure: removals, new rows, rows added elsewhere ----------------------------------------------------

test('a save sends the rows removed since the server copy, with their row version', () => {
  const srv = [server('a'), server('b', {rowVersion: 3}), server('c')];
  const local = [editorRow(srv[0]), editorRow(srv[2])];
  assert.deepEqual(saveBody(local, knownRows(srv)).removed, [{_id: 'b', rowVersion: 3}]);
});

test('a save leaves out blank questions but keeps a picture without a caption', () => {
  const local = [{_key: 'k1', tmpId: 'k1', text: '', section: 'S'}, {_key: 'k2', tmpId: 'k2', text: '', kind: 'image', section: 'S'}];
  assert.deepEqual(saveBody(local, new Map()).questions.map(q => q.tmpId), ['k2']);
});

test('a blanked saved question is neither saved nor removed: the server keeps its old text', () => {
  const srv = [server('a'), server('b')];
  const body = saveBody([editorRow(srv[0]), {...editorRow(srv[1]), text: ''}], knownRows(srv));
  assert.deepEqual([ids(body.questions), body.removed], [['a'], []]);
});

test('a new row takes its saved id and keeps its key, so the text box is not replaced', () => {
  const local = [editorRow(server('a')), {_key: 'k1', tmpId: 'k1', text: 'New', answer: '', section: 'General'}];
  const merged = mergeSaved(local, [server('a'), server('n1', {text: 'New'})], {created: {k1: 'n1'}, known: knownRows([server('a')])});
  assert.deepEqual([merged[1]._id, merged[1]._key, merged[1].tmpId, merged[1].rowVersion], ['n1', 'k1', undefined, 1]);
  assert.equal(merged.length, 2);
});

test('a row deleted while the save was on its way is not added back', () => {
  const srv = [server('a'), server('b')];
  const merged = mergeSaved([editorRow(srv[0])], srv, {known: knownRows(srv)});
  assert.deepEqual(ids(merged), ['a']);
});

test('a new row deleted while its save was on its way is not added back', () => {
  const merged = mergeSaved([editorRow(server('a'))], [server('a'), server('n1')], {created: {k1: 'n1'}, known: knownRows([server('a')])});
  assert.deepEqual(ids(merged), ['a']);
});

test('a removed row the server kept (the seller answered it) comes back in its place', () => {
  const srv = [server('a'), server('b'), server('c')];
  const merged = mergeSaved([editorRow(srv[0]), editorRow(srv[2])], [server('a'), server('b', {answer: 'Seller', rowVersion: 2}), server('c')],
    {keptRows: ['b'], known: knownRows(srv)});
  assert.deepEqual(ids(merged), ['a', 'b', 'c']);
  assert.equal(merged[1].answer, 'Seller');
});

test('a row added elsewhere (a seller block) appears after the row it follows', () => {
  const srv = [server('a'), server('b')];
  const merged = mergeSaved(srv.map(editorRow), [server('a'), server('x', {kind: 'image'}), server('b')], {known: knownRows(srv)});
  assert.deepEqual(ids(merged), ['a', 'x', 'b']);
  assert.equal(merged[1]._key, 'x');
});

test('a row the server had to create again takes its new id', () => {
  // deleted elsewhere (another tab) while still on this page: the server saves it as a new row
  const merged = mergeSaved([editorRow(server('gone'))], [server('fresh')], {created: {gone: 'fresh'}, known: knownRows([server('gone')])});
  assert.deepEqual([ids(merged), merged[0]._key], [['fresh'], 'gone']);
});

test('every row gets a key once; saved rows keep theirs', () => {
  const [saved, fresh] = withKeys([editorRow(server('a')), {text: '', section: 'S'}]);
  assert.equal(saved._key, 'a');
  assert.ok(fresh._key && fresh.tmpId === fresh._key);
  const again = withKeys([saved, fresh]);
  assert.equal(again[1], fresh);
});

test('a reload keeps the keys the page already has, by id', () => {
  const before = [{...editorRow(server('n1')), _key: 'k1'}];
  assert.equal(adoptKeys(before, [editorRow(server('n1'))])[0]._key, 'k1');
});
