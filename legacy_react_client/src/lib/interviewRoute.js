// How the Seller Interview gets completed (step 2): the seller fills it in from the emailed link, or the broker uploads
// the completed Word or PDF. Either way the CIM can start once half of the required questions have a real response.
// The numbers come from the server (interviews/services.response_progress); a suggestion counts only once confirmed.
import {cimFinancials, hasFigure} from './financialForm.js';

const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function interviewRoute(interview) {
  const r = interview?.responses || {count: 0, total: 0, suggested: 0, percent: 0, needed: 0, canContinue: false};
  const status = interview?.status;
  const done = status === 'submitted';
  const left = Math.max(0, r.needed - r.count);
  return {
    ...r, done, left,
    withSeller: ['sent', 'in_progress'].includes(status),
    sent: !!interview?.sentAt,
    summary: `${r.count} of ${r.total} answered`,
    // Confirming every suggestion would be enough to go on.
    canConfirmAll: !done && r.suggested > 0,
    enoughWithSuggestions: r.count + r.suggested >= r.needed,
    hint: done || r.canContinue ? '' : `${left} more for the CIM`,
  };
}

// The page's one black button: REVIEW CIM once enough is answered; before that SEND INTERVIEW TO CLIENT, until it is sent
// (a failed email makes it black again). '' while the seller has the interview: nothing to press, only to wait.
export function mainButton(route, send) {
  if (route.done || route.canContinue) return 'review';
  return !route.sent || send?.error ? 'send' : '';
}

// Step 2's bottom bar (D113, D116): only the main buttons, from left to right, and which one is black. After sending, the
// green SENT stands in Send's place (a new link is sent from the Seller card), and a completed interview has only
// REVIEW CIM, with Reopen when the broker completed it. The upload is in the toolbar.
export function completionBar(route, send, reopenable) {
  const main = mainButton(route, send);
  if (route.done) return {main, buttons: [...(reopenable ? ['reopen'] : []), 'review']};
  return {main, buttons: [send?.tone === 'sent' ? 'sent' : 'send', 'review']};
}

// One line on the financials, which the CIM needs too: {text, action, state}; action opens the Financial dashboard.
export function financialsLine(deal) {
  const f = cimFinancials(deal), periods = (deal?.financials || []).filter(hasFigure).length;
  if (f.state === 'reading') return {state: f.state, text: `Reading ${f.reading[0]}${f.reading.length > 1 ? ` and ${f.reading.length - 1} more` : ''}…`, action: ''};
  if (f.state === 'none') return {state: f.state, text: 'Required for the CIM', action: 'Add'};
  if (f.state === 'blocked') return {state: f.state, text: 'One thing to fix', action: 'Open'};
  return {state: f.state, text: `${many(periods, 'period')} ready`, action: 'View'};
}

// What the broker is asked before the interview closes, or '' when nothing needs asking.
export function continueQuestion(route, confirmAll) {
  const parts = [];
  if (confirmAll) parts.push(`Mark ${route.suggested} suggested answer${route.suggested === 1 ? '' : 's'} as correct? They will be used in the CIM.`);
  if (route.withSeller) parts.push('The seller can no longer change the interview from their link after this.');
  return parts.length ? `${parts.join(' ')} Continue?` : '';
}
