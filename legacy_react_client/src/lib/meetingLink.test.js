// node --test: the call link a broker pastes must be on a service Fathom records (Zoom, Google Meet, Teams; D76).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fathomLink, NEW_MEETING} from './meetingLink.js';

test('Zoom, Google Meet and Teams links are accepted', () => {
  for (const l of ['https://meet.google.com/abc-defg-hij', 'https://us02web.zoom.us/j/123', 'https://zoom.us/j/1',
    'https://teams.microsoft.com/l/meetup-join/x', 'https://teams.live.com/meet/1', '  https://meet.google.com/x  ']) assert.equal(fathomLink(l), true, l);
});

test('anything else is refused', () => {
  for (const l of ['', 'meet.google.com/abc', 'http://meet.google.com/abc', 'https://example.com/room',
    'https://meet.google.com.evil.test/x', 'javascript:alert(1)']) assert.equal(fathomLink(l), false, l);
});

test('each service has a page that starts a new meeting', () => {
  assert.deepEqual(NEW_MEETING.map(m => m.name), ['Google Meet', 'Zoom', 'Teams']);
  assert.ok(NEW_MEETING.every(m => m.url.startsWith('https://')));
});
