import {isAnswerable} from './blockKinds.js';

// The seller page's rows after the seller adds or removes a table, chart or picture (Track A4).

// Fields the seller types into a question; everything else (wording, order, headings, pictures) is the server's.
const TYPED = ['answer', 'own', 'confirmed', 'notApplicable', 'naReason'];

// The server's rows, in its order, with what the seller typed on the page for each row it already had (an answer
// typed a moment ago may not be saved yet). A row the server no longer has is gone; a new one is added as it came.
export function withServerRows(local, server) {
  const mine = new Map(local.map(q => [q.id, q]));
  return server.map(q => {
    const before = mine.get(q.id);
    return before ? {...q, ...Object.fromEntries(TYPED.map(k => [k, before[k]]))} : {...q};
  });
}

export const isSellerBlock = q => q.addedBy === 'seller';

// A table, chart or picture goes after a question the seller answers (the broker's notes and pictures, and the
// seller's own blocks, have none of their own: more blocks for the same question follow the earlier ones).
export const canAddAfter = q => isAnswerable(q.kind) && !isSellerBlock(q);
