// The Meetings month calendar: whole Monday-first weeks, and the broker's calls grouped by their local day.
const pad = n => String(n).padStart(2, '0');

export const localIso = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number), d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// [{iso, day, inMonth}] from the Monday on or before the 1st to the Sunday on or after the last day.
export function monthCells(month) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
  const start = new Date(y, m - 1, 1 - ((first.getDay() + 6) % 7));
  const end = new Date(y, m - 1, last.getDate() + ((7 - last.getDay()) % 7));
  const cells = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    cells.push({iso: localIso(d), day: d.getDate(), inMonth: d.getMonth() === m - 1});
  }
  return cells;
}

// Map of local 'YYYY-MM-DD' -> calls that day, earliest first. Calls without a start time are left out.
export function callsByDay(meetings) {
  const days = new Map();
  for (const call of meetings || []) {
    if (!call.startedAt) continue;
    const iso = localIso(new Date(call.startedAt));
    if (!days.has(iso)) days.set(iso, []);
    days.get(iso).push(call);
  }
  for (const list of days.values()) list.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  return days;
}
