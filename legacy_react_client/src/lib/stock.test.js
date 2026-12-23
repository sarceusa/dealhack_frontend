// node --test: which free stock photos are big enough for the CIM cover or a page (the server's minimums).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fitsSlot} from './stock.js';

test('a photo fits the cover at 900x1000 px or more, a page at 700x800 px or more', () => {
  assert.equal(fitsSlot({width:900,height:1200},'cover'), true);
  assert.equal(fitsSlot({width:899,height:2000},'cover'), false);
  assert.equal(fitsSlot({width:700,height:800},'page'), true);
  assert.equal(fitsSlot({width:690,height:900},'page'), false);
});

test('a photo without a size is not offered as fitting', () => {
  assert.equal(fitsSlot({},'page'), false);
});
