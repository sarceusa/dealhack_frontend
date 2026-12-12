// The QA card on the CIM page (Step 3): which findings it lists, in which order, and how many before "Show all".
// Open findings come first, the most severe first, then in page order; waived and fixed ones follow.
export const FIRST = 5;
const CLAMP = 160; // about two lines of the side card
const RANK = {critical: 0, major: 1, minor: 2, info: 3};
const rank = f => RANK[f.severity] ?? 4;
const pageOf = f => (Number.isFinite(f.page) ? f.page : 1e9);

export function qaList(findings, {all = false} = {}) {
  const sorted = [...(findings || [])].sort((a, b) =>
    (a.status !== 'open') - (b.status !== 'open') || rank(a) - rank(b) || pageOf(a) - pageOf(b));
  const shown = all ? sorted : sorted.slice(0, FIRST);
  return {shown, hidden: sorted.length - shown.length, total: sorted.length};
}

// A message longer than two lines folds, with a "More" toggle.
export const isLong = text => (text || '').length > CLAMP;
