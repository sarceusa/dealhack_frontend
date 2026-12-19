// Long server messages shown as one short line; the page keeps the whole text in the tooltip (the user: "remove
// unnecessary description and alert in all pages").

// The first sentence (a full stop followed by a space and a capital letter ends it; "$1,450,000." does not split).
export function shortNote(text) {
  const s = String(text || '').trim();
  const m = s.match(/^.*?[.!?](?=\s+[A-Z(])/);
  return m ? m[0] : s;
}

// The editorial review's message as one status line and its tone.
export function editorialStatus(message) {
  const s = String(message || '');
  const nothing = /found nothing to fix/.test(s);
  if (/AI review did not run/.test(s)) {
    return {text: `${nothing ? 'Automatic checks found nothing to fix' : shortNote(s).replace(/\.$/, '')}; the AI review is unavailable right now.`, tone: 'muted'};
  }
  if (nothing) return {text: 'No issues found.', tone: 'good'};
  return {text: shortNote(s), tone: 'muted'};
}
