// A stored key shown as words (D104): "needs_confirmation" reads "Needs confirmation"; text that is already words keeps
// its own capitals; nothing stays nothing.
export function words(key) {
  const text = String(key ?? '').replace(/_/g, ' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}
