// The call service a booking makes its meeting with (D81, D83): Zoom (the company account), Google Meet or Microsoft
// Teams (the broker's own account, connected from the booking form or Preferences). No pasted link unless the server
// allows it (status.pasteAllowed). `status` is GET /connections/calls.
export const CALL_NAMES = {zoom: 'Zoom', google: 'Google Meet', microsoft: 'Teams', link: 'Paste a link'};

export function callOptions(status) {
  const out = [];
  for (const key of ['zoom', 'google', 'microsoft']) {
    const service = status?.[key];
    if (!service?.available) continue;  // not set up for the company: not offered
    out.push({key, label: CALL_NAMES[key], ready: !!service.ready, connect: !service.ready && key !== 'zoom'});
  }
  if (status?.pasteAllowed) out.push({key: 'link', label: CALL_NAMES.link, ready: true, connect: false});
  return out;
}

export function defaultCall(status, last) {
  const ready = status?.choices || [];
  return ready.includes(last) ? last : ready[0] || '';
}

// When no call service is set up for the company, the form says who sets it up (instead of asking for a link).
export function setupMessage(status) {
  if (!status || callOptions(status).length) return '';
  return 'Automatic meetings are not set up yet. The owner sets up Zoom, Google Meet or Teams in Owner > Call services.';
}

export const needsLink = provider => provider === 'link';

// `by`: the calendar that invited the seller (the server's booking.invite.by), set for a Zoom meeting put on the broker's
// connected Google or Outlook calendar (D108).
export function bookedNote(provider, by = '') {
  if (provider === 'zoom' && by) return `Meeting booked. The Zoom meeting is made and ${by} invited the seller and put it on your calendar for Fathom to record.`;
  if (provider === 'google') return 'Meeting booked. Google Calendar invited the seller and put it on your calendar for Fathom to record.';
  if (provider === 'microsoft') return 'Meeting booked. Outlook invited the seller and put it on your calendar for Fathom to record.';
  if (provider === 'zoom') return 'Meeting booked. The Zoom meeting is made and the seller is emailed the invitation with its link; Fathom records it.';
  return 'Meeting booked. The seller is emailed the invitation, and your copy puts it on your calendar for Fathom to record.';
}
