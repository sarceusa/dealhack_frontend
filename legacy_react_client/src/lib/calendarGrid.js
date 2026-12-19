// The Meetings calendar in the Google Calendar style (D71): day, week and month views of the broker's booked meetings
// and Fathom recordings, in the browser's local time. Dates are local 'YYYY-MM-DD' strings.
import {localIso} from './meetingCalendar.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = MONTHS.map(m => m.slice(0, 3));
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MIN_HEIGHT = 20; // minutes: a short event stays readable
const DEFAULT_LENGTH = 30; // minutes, for a recording without an end time

const parse = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (iso, days) => { const d = parse(iso); d.setDate(d.getDate() + days); return localIso(d); };

export function weekDays(iso) {
  const monday = add(iso, -((parse(iso).getDay() + 6) % 7));
  return Array.from({length: 7}, (_, i) => add(monday, i));
}

export function rangeDays(view, iso) {
  return view === 'day' ? [iso] : weekDays(iso);
}

export function shiftAnchor(view, iso, dir) {
  if (view === 'day') return add(iso, dir);
  if (view === 'week') return add(iso, 7 * dir);
  const d = parse(iso);
  return localIso(new Date(d.getFullYear(), d.getMonth() + dir, 1));
}

export function rangeTitle(view, iso) {
  const d = parse(iso);
  if (view === 'month') return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (view === 'day') return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const days = weekDays(iso), a = parse(days[0]), b = parse(days[6]);
  if (a.getFullYear() !== b.getFullYear()) return `${SHORT[a.getMonth()]} ${a.getDate()}, ${a.getFullYear()} – ${SHORT[b.getMonth()]} ${b.getDate()}, ${b.getFullYear()}`;
  if (a.getMonth() !== b.getMonth()) return `${SHORT[a.getMonth()]} ${a.getDate()} – ${SHORT[b.getMonth()]} ${b.getDate()}, ${b.getFullYear()}`;
  return `${SHORT[a.getMonth()]} ${a.getDate()} – ${b.getDate()}, ${b.getFullYear()}`;
}

const minutes = date => date.getHours() * 60 + date.getMinutes();

// The events starting on `iso`, each with top and height in minutes from midnight and its column among the events it
// overlaps (col of cols), earliest first.
export function dayEvents(events, iso) {
  const list = events.filter(e => localIso(new Date(e.start)) === iso)
    .map(e => {
      const s = new Date(e.start), top = minutes(s);
      const end = localIso(new Date(e.end)) === iso ? minutes(new Date(e.end)) : 24 * 60;
      return {...e, top, height: Math.max(MIN_HEIGHT, end - top)};
    })
    .sort((a, b) => a.top - b.top || b.height - a.height);
  // Groups of events that overlap one another; in a group each event takes the first free column.
  const out = [];
  let group = [], groupEnd = -1;
  const close = () => { const cols = Math.max(1, ...group.map(e => e.col + 1)); group.forEach(e => out.push({...e, cols})); group = []; };
  for (const e of list) {
    if (group.length && e.top >= groupEnd) close();
    const used = new Set(group.filter(g => g.top + g.height > e.top).map(g => g.col));
    let col = 0;
    while (used.has(col)) col++;
    group.push({...e, col});
    groupEnd = Math.max(groupEnd, e.top + e.height);
  }
  if (group.length) close();
  return out;
}

// One list of calendar events: booked meetings (with their Fathom recording when joined) and the recordings not
// joined to a booking. state: booking: waiting | recorded | missed; call: filed (to a deal) | open (no deal yet).
export function calendarEvents(meetings, bookings) {
  const calls = (meetings || []).filter(c => c.startedAt && !c.bookingId).map(c => ({
    id: c._id, kind: 'call', state: c.deal ? 'filed' : 'open', title: c.title, start: c.startedAt,
    end: c.endedAt || new Date(new Date(c.startedAt).getTime() + DEFAULT_LENGTH * 60000).toISOString(), ref: c}));
  const booked = (bookings || []).map(b => ({id: b._id, kind: 'booking', state: b.recording || 'waiting', title: b.title,
    start: b.startsAt, end: b.endsAt, ref: b}));
  return [...calls, ...booked].sort((a, b) => new Date(a.start) - new Date(b.start));
}
