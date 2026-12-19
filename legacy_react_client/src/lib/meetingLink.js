// The call link of a booked meeting (D76): the broker makes the call on Zoom, Google Meet or Teams (the services Fathom
// records; Fathom cannot make a call room) and pastes its link. The same rule is checked by the server
// (backend/deals/bookings.py fathom_link).
const HOSTS = ['zoom.us', 'meet.google.com', 'teams.microsoft.com', 'teams.live.com'];

export function fathomLink(link) {
  try {
    const u = new URL(String(link || '').trim());
    return u.protocol === 'https:' && HOSTS.some(h => u.hostname === h || u.hostname.endsWith('.' + h));
  } catch { return false; }
}

// Pages that start a new meeting in the broker's own account (opened in a new tab; nothing is connected to DealHack).
export const NEW_MEETING = [
  {name: 'Google Meet', url: 'https://meet.google.com/new'},
  {name: 'Zoom', url: 'https://zoom.us/meeting/schedule'},
  {name: 'Teams', url: 'https://teams.microsoft.com/'},
];
