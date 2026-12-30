// The findings window of the CIM page (Step 3): the findings a person must decide on, i.e. what the approval waits for (D132). The
// minor, waived and corrected ones show only when asked for. The most severe come first, then in page order.
const CLAMP = 160; // about two lines of the side card
const RANK = {critical: 0, major: 1, minor: 2, info: 3};
const rank = f => RANK[f.severity] ?? 4;
const pageOf = f => (Number.isFinite(f.page) ? f.page : 1e9);

export const toDecide = f => f.status === 'open' && (f.severity === 'critical' || f.severity === 'major');

export function qaList(findings, {all = false} = {}) {
  const sorted = [...(findings || [])].sort((a, b) =>
    (a.status !== 'open') - (b.status !== 'open') || rank(a) - rank(b) || pageOf(a) - pageOf(b));
  const decide = sorted.filter(toDecide), rest = sorted.length - decide.length;
  return {shown: all ? sorted : decide, decide: decide.length, rest};
}

// A message longer than two lines folds, with a "More" toggle.
export const isLong = text => (text || '').length > CLAMP;
