// node --test: the SEND INTERVIEW TO CLIENT button says "Sent" only once the email provider accepted the invitation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emailNote, sendAlert, sendButton} from './invite.js';

const at = '2026-12-11T15:02:00+00:00';

test('before anything is sent', () => {
  assert.deepEqual(sendButton(undefined), {label: 'SEND INTERVIEW TO CLIENT', tone: 'primary', disabled: false});
  assert.deepEqual(sendButton({state: 'draft', sentAt: null, emailed: true}), {label: 'SEND INTERVIEW TO CLIENT', tone: 'primary', disabled: false});
});

test('while the email waits for the provider it is sending, not sent', () => {
  const b = sendButton({state: 'prepared', sentAt: at, acceptedAt: null, emailed: true});
  assert.equal(b.label, 'SENDING…');
  assert.equal(b.disabled, true);
  assert.equal(b.polling, true);
});

test('accepted by the provider: a green SENT with the acceptance time and a resend link', () => {
  const b = sendButton({state: 'accepted', sentAt: '2026-12-11T15:01:00+00:00', acceptedAt: at, emailed: true});
  assert.deepEqual(b, {label: '✓ SENT', tone: 'sent', disabled: false, at, resend: 'RESEND INTERVIEW TO CLIENT'});
  for (const state of ['opened', 'in_progress', 'submitted'])
    assert.equal(sendButton({state, acceptedAt: at, emailed: true}).label, '✓ SENT');
});

test('a failed email is an error with RETRY SENDING, never sent', () => {
  const b = sendButton({state: 'failed', sentAt: at, acceptedAt: null, emailed: true, reason: 'OSError: connection refused'});
  assert.deepEqual(b, {label: 'RETRY SENDING', tone: 'primary', disabled: false, error: 'OSError: connection refused'});
});

test('a changed seller address asks for a resend', () => {
  const b = sendButton({state: 'resend_required', acceptedAt: at, emailed: true, reason: 'The seller email changed'});
  assert.equal(b.label, 'RE-SEND TO NEW ADDRESS');
  assert.equal(b.error, 'The seller email changed');
});

test('the development outbox is never "sent"', () => {
  const b = sendButton({state: 'accepted', sentAt: at, acceptedAt: at, emailed: false});
  assert.deepEqual(b, {label: 'RESEND INTERVIEW TO CLIENT', tone: 'primary', disabled: false, note: 'Saved to the development outbox — not emailed'});
});

test('a link the client opened after a failed email offers a resend', () => {
  assert.equal(sendButton({state: 'in_progress', sentAt: at, acceptedAt: null, emailed: true}).label, 'RESEND INTERVIEW TO CLIENT');
});

test('the admin email line says what the email provider did, never "Sent" before it accepted', () => {
  assert.deepEqual(emailNote(undefined), {text: 'Not sent yet', tone: 'muted'});
  assert.deepEqual(emailNote({status: 'queued', acceptedAt: null}), {text: 'Sending…', tone: 'muted'});
  assert.deepEqual(emailNote({status: 'failed', error: 'SMTP 550'}), {text: 'Not sent: SMTP 550', tone: 'error'});
  assert.deepEqual(emailNote({status: 'accepted', acceptedAt: at}), {text: 'Accepted by the email provider', tone: 'good', at});
});

test('a failed or outdated invitation is one alert for the page, with what to do', () => {
  assert.equal(sendAlert({state: 'failed', reason: 'The email server refused the sender address.'}),
    'The interview email was not sent: The email server refused the sender address. Copy the secure link to the seller, or press Retry sending.');
  assert.equal(sendAlert({state: 'resend_required', reason: 'The seller email changed.'}),
    'The interview needs re-sending: The seller email changed. Press Re-send to new address.');
  assert.equal(sendAlert({state: 'failed'}), 'The interview email was not sent: The email could not be sent. Copy the secure link to the seller, or press Retry sending.');
  for (const invite of [undefined, {state: 'accepted', acceptedAt: at, emailed: true}, {state: 'prepared'}])
    assert.equal(sendAlert(invite), '');
});
