import test from 'node:test';
import assert from 'node:assert/strict';
import {habitText} from './questionHabits.js';

test('each learned habit says what happened and what its button does', () => {
  assert.deepEqual(habitText({kind: 'added', text: 'Who ships it?', deals: 2}), {label: 'Added', text: 'Who ships it?', note: 'You added it in 2 deals', action: 'Stop using'});
  assert.equal(habitText({kind: 'removed', text: 'List all domains.', deals: 3}).action, 'Put back');
  assert.equal(habitText({kind: 'reworded', text: 'New words', was: 'Old words', deals: 2}).note, 'Instead of: Old words');
  assert.deepEqual(habitText({kind: 'required', text: 'Who owns it?', required: false, deals: 2}), {label: 'Optional', text: 'Who owns it?', note: 'You made it optional in your last 2 deals', action: 'Use standard'});
  assert.deepEqual(habitText({kind: 'moved', text: 'Who owns it?', count: 1, was: 'Team', section: 'Team', deals: 2}), {label: 'Moved', text: 'Who owns it?', note: 'To another place in Team, in your last 2 deals', action: 'Move back'});
  const renamed = habitText({kind: 'moved', text: 'Who owns it?', count: 4, was: 'Work Load', section: 'Team', deals: 3});
  assert.deepEqual([renamed.text, renamed.note], ['4 questions', 'From Work Load to Team, in your last 3 deals']);
  assert.equal(habitText({kind: 'ai', text: '', deals: 3}).note, 'You removed AI questions in 3 deals');
});
