// The SEND INTERVIEW TO CLIENT button (Step 2), from the invitation state the backend reports (interviews/invites.py).
// It turns green with a check and the time only when the email provider accepted the invitation (acceptedAt); pressing
// send, a queued email, a failed email or the development outbox never say "Sent".
const button = (label, extra = {}) => ({label, tone: 'primary', disabled: false, ...extra});

export function sendButton(invite) {
  const state = invite?.state || 'draft';
  if (state === 'failed') return button('RETRY SENDING', {error: invite.reason || 'The email could not be sent.'});
  if (state === 'resend_required') return button('RE-SEND TO NEW ADDRESS', {error: invite.reason || 'The seller email changed.'});
  if (state === 'prepared') return button('SENDING…', {disabled: true, polling: true});
  if (invite?.emailed && invite?.acceptedAt) return {label: '✓ SENT', tone: 'sent', disabled: false, at: invite.acceptedAt, resend: 'RESEND INTERVIEW TO CLIENT'};
  if (invite?.acceptedAt && !invite.emailed) return button('RESEND INTERVIEW TO CLIENT', {note: 'Saved to the development outbox — not emailed'});
  if (invite?.sentAt || ['opened', 'in_progress', 'submitted'].includes(state)) return button('RESEND INTERVIEW TO CLIENT');
  return button('SEND INTERVIEW TO CLIENT');
}

// Any other email the broker sees (e.g. the admin listing email on the launch step): what the email provider did.
export function emailNote(email) {
  if (!email) return {text: 'Not sent yet', tone: 'muted'};
  if (email.status === 'failed') return {text: `Not sent: ${email.error || 'the email provider refused it'}`, tone: 'error'};
  if (email.acceptedAt) return {text: 'Accepted by the email provider', tone: 'good', at: email.acceptedAt};
  return {text: 'Sending…', tone: 'muted'};
}

// A failed or outdated invitation, said once for the whole page (the editor's alert); the seller panel shows only the
// short state. '' when there is nothing to report.
export function sendAlert(invite) {
  const state = invite?.state;
  const reason = (invite?.reason || '').trim();
  if (state === 'failed')
    return `The interview email was not sent: ${reason || 'The email could not be sent.'} Copy the secure link to the seller, or press Retry sending.`;
  if (state === 'resend_required')
    return `The interview needs re-sending: ${reason || 'The seller email changed.'} Press Re-send to new address.`;
  return '';
}
