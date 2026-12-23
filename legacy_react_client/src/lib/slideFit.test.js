// node --test: the slide shown in the CIM viewer takes the height left over by the notices, the pager and the rows under
// it, so nothing is pushed out of the viewer (the cut-off "Rendering the CIM" notice, D96).
import test from 'node:test';
import assert from 'node:assert/strict';
import {slideHeight} from './slideFit.js';

test('the slide gets the viewer height less everything else in it', () => {
  assert.equal(slideHeight(800, [44, 64, 40]), 652);
});

test('with only the pager it gets nearly all of it', () => {
  assert.equal(slideHeight(700, [44]), 656);
});

test('a short viewer still shows a readable slide (the viewer scrolls then)', () => {
  assert.equal(slideHeight(300, [44, 120, 90]), 180);
});

test('a viewer not measured yet gives nothing', () => {
  assert.equal(slideHeight(0, [44]), null);
  assert.equal(slideHeight(NaN, []), null);
});
