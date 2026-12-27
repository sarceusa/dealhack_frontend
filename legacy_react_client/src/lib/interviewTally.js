// The interview editor's answer states, for the section list's counts (Confirmed / Suggested · needs confirming / Open).
// Same rule as the server (backend interviews/services.question_issue, MIN_NA_REASON) and the seller page's tally: the
// seller's own answer counts as it is, any other once it is confirmed; Not applicable counts with a reason of three characters or more; an empty answer
// is open. A typed answer replaces the N/A, as the editor shows it. Notes and pictures have nothing to answer.
import {isAnswerable} from './blockKinds.js';

export const MIN_NA_REASON = 3;

export function answerState(q) {
  if (!isAnswerable(q.kind)) return null;
  const answered = !!(q.answer || '').trim();
  if (q.na && !answered) return (q.naReason || '').trim().length >= MIN_NA_REASON ? 'confirmed' : 'open';
  if (!answered) return 'open';
  return q.confirmed || (q.source || '').startsWith('Seller') ? 'confirmed' : 'suggested';
}

const empty = () => ({confirmed: 0, suggested: 0, open: 0, count: 0});

// {total, bySection: Map(section name -> counts)}; rows without a section belong to "Questions", as on the pages.
export function tally(rows) {
  const total = empty(), bySection = new Map();
  for (const q of rows) {
    const state = answerState(q);
    if (!state) continue;
    const name = q.section || 'Questions';
    if (!bySection.has(name)) bySection.set(name, empty());
    for (const counts of [total, bySection.get(name)]) { counts[state]++; counts.count++; }
  }
  return {total, bySection};
}
