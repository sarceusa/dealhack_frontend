// node --test: long server messages shown as one short line (the whole text stays in the tooltip).
import test from 'node:test';
import assert from 'node:assert/strict';
import {shortNote, editorialStatus} from './notes.js';

test('a long message is cut to its first sentence', () => {
  assert.equal(shortNote('The website could not be read. It returned a server error, so it was skipped.'), 'The website could not be read.');
  assert.equal(shortNote('Saved'), 'Saved');
  assert.equal(shortNote(''), '');
  assert.equal(shortNote('Asking price: $1,450,000. Next sentence.'), 'Asking price: $1,450,000.');
});

test('the editorial review status says when the AI review did not run', () => {
  assert.deepEqual(editorialStatus("The editorial review found nothing to fix. The AI review did not run: The free AI plan's rate limit was reached. Only the automatic checks ran."),
    {text: 'Automatic checks found nothing to fix; the AI review is unavailable right now.', tone: 'muted'});
  assert.deepEqual(editorialStatus('The editorial review found nothing to fix.'), {text: 'No issues found.', tone: 'good'});
  assert.deepEqual(editorialStatus('The editorial review found 3 points to check: 1 major and 2 minor.'),
    {text: 'The editorial review found 3 points to check: 1 major and 2 minor.', tone: 'muted'});
});
