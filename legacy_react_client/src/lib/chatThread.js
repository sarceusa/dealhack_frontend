// The deal chat thread (D63): the broker's question shows at once, marked pending, while the answer is written; the
// stored question and answer then take its place, or it is taken off again when the question fails.
export const PENDING_ID = 'pending';

export function withPending(messages, text, by) {
  return [...messages.filter(m => m._id !== PENDING_ID), {_id: PENDING_ID, role: 'user', content: text, by, pending: true}];
}

export function revert(messages) {
  return messages.filter(m => m._id !== PENDING_ID);
}

export function settle(messages, stored) {
  const kept = revert(messages), seen = new Set(kept.map(m => m._id));
  return [...kept, ...stored.filter(m => !seen.has(m._id))];
}
