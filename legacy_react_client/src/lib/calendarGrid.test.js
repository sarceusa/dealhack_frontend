// node --test: the Meetings calendar in the Google Calendar style (D71): day, week and month ranges, the events of
// a day placed on the hour grid side by side when they overlap, and booked meetings joined to their recordings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {weekDays, shiftAnchor, rangeTitle, dayEvents, calendarEvents, rangeDays} from './calendarGrid.js';

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString(); // December 2026, local time

test('a week runs Monday to Sunday around the day shown', () => {
  assert.deepEqual(weekDays('2026-12-17'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  assert.deepEqual(weekDays('2026-12-14')[0], '2026-12-14');
  assert.deepEqual(weekDays('2026-12-20')[6], '2026-12-20');
});

test('previous and next move a day, a week or a month', () => {
  assert.equal(shiftAnchor('day', '2026-12-31', 1), '2027-01-01');
  assert.equal(shiftAnchor('week', '2026-12-17', -1), '2026-12-10');
  assert.equal(shiftAnchor('month', '2026-12-17', 1), '2027-01-01');
});

test('the days a view shows', () => {
  assert.deepEqual(rangeDays('day', '2026-12-17'), ['2026-12-17']);
  assert.equal(rangeDays('week', '2026-12-17').length, 7);
});

test('the range title reads like Google Calendar', () => {
  assert.equal(rangeTitle('month', '2026-12-17'), 'December 2026');
  assert.equal(rangeTitle('week', '2026-12-17'), 'Dec 14 – 20, 2026');
  assert.equal(rangeTitle('week', '2026-12-30'), 'Dec 28, 2026 – Jan 3, 2027');
  assert.equal(rangeTitle('day', '2026-12-17'), 'Thursday, December 17, 2026');
});

test('events of a day: top and height in minutes from midnight; overlapping events share the width', () => {
  const events = [
    {id: 'a', start: at(17, 9), end: at(17, 10)},
    {id: 'b', start: at(17, 9, 30), end: at(17, 10, 30)},
    {id: 'c', start: at(17, 11), end: at(17, 11, 10)},
    {id: 'x', start: at(18, 9), end: at(18, 10)},
  ];
  const placed = dayEvents(events, '2026-12-17');
  assert.deepEqual(placed.map(e => [e.id, e.top, e.height, e.col, e.cols]),
    [['a', 540, 60, 0, 2], ['b', 570, 60, 1, 2], ['c', 660, 20, 0, 1]]); // a short event is drawn at least 20 minutes tall
});

test('a booked meeting joined to its Fathom recording is one event; other recordings are their own', () => {
  const bookings = [{_id: 'b1', title: 'Valuation', startsAt: at(17, 9), endsAt: at(17, 10), recording: 'recorded', call: {_id: 'c1'}},
    {_id: 'b2', title: 'Follow-up', startsAt: at(18, 9), endsAt: at(18, 9, 30), recording: 'waiting', call: null}];
  const meetings = [{_id: 'c1', title: 'Valuation', startedAt: at(17, 9, 2), endedAt: at(17, 9, 50), bookingId: 'b1', deal: null},
    {_id: 'c2', title: 'Intro', startedAt: at(16, 14), endedAt: null, bookingId: null, deal: {_id: 'd'}},
    {_id: 'c3', title: 'Cold', startedAt: at(16, 15), endedAt: at(16, 15, 30), bookingId: null, deal: null}];
  const events = calendarEvents(meetings, bookings);
  assert.deepEqual(events.map(e => [e.id, e.kind, e.state]),
    [['c2', 'call', 'filed'], ['c3', 'call', 'open'], ['b1', 'booking', 'recorded'], ['b2', 'booking', 'waiting']]);
  const intro = events.find(e => e.id === 'c2');
  assert.equal(new Date(intro.end) - new Date(intro.start), 30 * 60000); // no end time: drawn as 30 minutes
});
