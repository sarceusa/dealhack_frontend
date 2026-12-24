// node --test: the call service a booking makes its meeting with (D81, D83: no pasted link unless the server allows it).
import test from 'node:test';
import assert from 'node:assert/strict';
import {callOptions, defaultCall, needsLink, bookedNote, setupMessage} from './callChoice.js';

const status = {zoom: {available: true, ready: true}, google: {available: true, ready: false, account: ''},
  microsoft: {available: false, ready: false}, choices: ['zoom'], pasteAllowed: false};

test('the services a broker sees: ready ones, a connectable one, never an unset one, and no pasted link', () => {
  assert.deepEqual(callOptions(status).map(o => [o.key, o.ready, o.connect]), [['zoom', true, false], ['google', false, true]]);
  assert.deepEqual(callOptions({...status, pasteAllowed: true, choices: ['zoom', 'link']}).map(o => o.key), ['zoom', 'google', 'link']);
  assert.deepEqual(callOptions(undefined), []);
});

test('the default is the last service used when it is still ready, else the first ready service, else none', () => {
  assert.equal(defaultCall(status, 'zoom'), 'zoom');
  assert.equal(defaultCall(status, 'google'), 'zoom');
  assert.equal(defaultCall({choices: []}, 'zoom'), '');
});

test('nothing set up: the form says who sets it up', () => {
  assert.match(setupMessage({zoom: {available: false}, google: {available: false}, microsoft: {available: false}, choices: []}),
    /Owner > Call services/);
  assert.equal(setupMessage(status), '');
  assert.equal(setupMessage(undefined), '');
});

test('only a pasted link needs a link', () => {
  assert.equal(needsLink('link'), true);
  assert.equal(needsLink('zoom'), false);
  assert.equal(needsLink(''), false);
});

test('what the broker is told after booking', () => {
  assert.match(bookedNote('google'), /Google Calendar invited the seller/);
  assert.match(bookedNote('zoom'), /Zoom meeting is made/);
});

test('a Zoom meeting put on the broker\'s calendar names the calendar that invited the seller (D108)', () => {
  assert.match(bookedNote('zoom', 'Google Calendar'), /Zoom meeting is made and Google Calendar invited the seller/);
  assert.match(bookedNote('zoom', 'Outlook'), /Outlook invited the seller/);
  assert.doesNotMatch(bookedNote('zoom', 'Outlook'), /emailed/);
  assert.match(bookedNote('zoom'), /emailed the invitation/);
});
