// node --test: the deal folder written to the user's own computer (D75): Windows-safe names, one subfolder per kind of
// content, calls and notes as text files, and only new or changed files written again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {safeName, SUBFOLDERS, dealFolderName, folderPlan, needsWrite} from './localFolder.js';
import {syncDeal} from './folderSync.js';

test('names are safe on Windows', () => {
  assert.equal(safeName('Acme: "Best" <Co>/Shop?*|'), 'Acme Best Co Shop');
  assert.equal(safeName('Trailing dots... '), 'Trailing dots');
  assert.equal(safeName('CON'), 'CON_');
  assert.equal(safeName('a'.repeat(120)).length, 80);
  assert.equal(safeName('   '), 'Untitled');
});

test('the subfolders are numbered in the order a deal is worked', () => {
  assert.deepEqual(SUBFOLDERS.map(s => s.name), ['01 Calls (Fathom)', '02 Seller interview', '03 CIM', '04 Listing',
    '05 Financials', '06 Documents', '07 Pictures', '08 Buyer Q&A', '09 Voice notes']);
});

const folder = {
  deal: {_id: 'd1', code: 'WC-0001', company: 'Maple Hollow Candle Co.', brand: 'Website Closers'},
  calls: [{_id: 'c1', title: 'Intro call', startedAt: '2026-12-16T15:00:00Z', externals: [{name: 'Lee', email: 'lee@x.test'}],
    summary: 'Revenue grew.', shareUrl: 'https://fathom.video/share/1'}],
  notes: [{_id: 'n1', name: 'First-call transcript', text: 'We talked.', link: ''}],
  interview: {status: 'sent', version: 3, download: '/deals/d1/interview.docx'},
  sections: [
    {key: 'first_call', files: []}, {key: 'interview', files: []},
    {key: 'financial', files: [{_id: 'f1', name: 'P&L 2025.xlsx', size: 1200}]},
    {key: 'supporting', files: [{_id: 'f2', name: 'lease.pdf', size: 50}, {_id: 'f3', name: 'lease.pdf', size: 60}]},
    {key: 'cim', files: [{_id: 'f4', name: 'WC-0001_CIM_v1.pptx', size: 900}]},
    {key: 'listing', files: []}, {key: 'qa', files: []}, {key: 'image', files: []},
    {key: 'voice', files: [{_id: 'f5', name: 'note.webm', size: 10}]},
  ],
};

test('the deal folder sits under its brand and is named by code and company', () => {
  assert.deepEqual(dealFolderName(folder.deal), ['Website Closers', 'WC-0001 Maple Hollow Candle Co']);
});

test('every file, call, note and the interview has its place', () => {
  const plan = folderPlan(folder), at = p => plan.find(e => `${e.dir}/${e.name}` === p);
  assert.ok(at('01 Calls (Fathom)/2026-12-16 Intro call.md').source.text.includes('Revenue grew.'));
  assert.ok(at('01 Calls (Fathom)/2026-12-16 Intro call.md').source.text.includes('https://fathom.video/share/1'));
  assert.equal(at('01 Calls (Fathom)/First-call transcript.md').source.text.includes('We talked.'), true);
  assert.deepEqual(at('02 Seller interview/Seller Interview v3.docx').source, {kind: 'url', url: '/deals/d1/interview.docx'});
  assert.deepEqual(at('05 Financials/P&L 2025.xlsx').source, {kind: 'file', fileId: 'f1', size: 1200});
  assert.ok(at('03 CIM/WC-0001_CIM_v1.pptx'));
  assert.ok(at('09 Voice notes/note.webm'));
});

test('the same name twice in a folder gets a number', () => {
  const names = folderPlan(folder).filter(e => e.dir === '06 Documents').map(e => e.name);
  assert.deepEqual(names, ['lease.pdf', 'lease (2).pdf']);
});

test('only new or changed files are written', () => {
  const file = {source: {kind: 'file', fileId: 'f1', size: 1200}}, text = {source: {kind: 'text', text: 'abc'}}, url = {source: {kind: 'url', url: '/x'}};
  assert.equal(needsWrite(null, file), true);
  assert.equal(needsWrite({size: 1200}, file), false);
  assert.equal(needsWrite({size: 10}, file), true);
  assert.equal(needsWrite({size: 3}, text), false);
  assert.equal(needsWrite({size: 9}, text), true);
  assert.equal(needsWrite({size: 9}, url), false); // the interview Word file of a version is written once
});

// An in-memory folder with the browser's File System Access methods.
function memoryDir(name = 'DealHack') {
  const dirs = new Map(), files = new Map();
  return {kind: 'directory', name, dirs, files,
    async getDirectoryHandle(n, {create} = {}) { if (!dirs.has(n)) { if (!create) throw new Error('NotFound'); dirs.set(n, memoryDir(n)); } return dirs.get(n); },
    async getFileHandle(n, {create} = {}) {
      if (!files.has(n)) { if (!create) throw new Error('NotFound'); files.set(n, {data: null}); }
      const f = files.get(n);
      return {async getFile() { if (f.data === null) throw new Error('NotFound'); return {size: f.data.size}; },
        async createWritable() { return {async write(b) { f.data = b; }, async close() {}}; }};
    }};
}

test('syncing writes the tree and skips what is already there', async () => {
  const root = memoryDir(), fetched = [];
  const fetchBlob = async url => { fetched.push(url); const size = url.endsWith('f1') ? 1200 : url.endsWith('f2') ? 50 : url.endsWith('f3') ? 60 : url.endsWith('f4') ? 900 : 10; return new Blob([new Uint8Array(size)]); };
  const first = await syncDeal(root, folder, fetchBlob);
  const deal = root.dirs.get('Website Closers').dirs.get('WC-0001 Maple Hollow Candle Co');
  assert.ok(deal.dirs.get('03 CIM').files.has('WC-0001_CIM_v1.pptx'));
  assert.ok(deal.dirs.get('01 Calls (Fathom)').files.has('2026-12-16 Intro call.md'));
  assert.ok(deal.dirs.get('04 Listing'));  // every subfolder exists, even an empty one
  assert.equal(first.written, 8);
  const again = await syncDeal(root, folder, fetchBlob);
  assert.equal(again.written, 0);
  assert.equal(fetched.filter(u => u.endsWith('f1')).length, 1);
});
