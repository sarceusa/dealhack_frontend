// The AI editing box of the interview editor (Track A5). The server returns the AI's proposed changes to the outline
// (POST /deals/:id/interview/ai-edit), with real row ids:
//   add {after, section, kind, text, columns?}   update {id, text, answered}   remove {id, answered}
//   move {id, after, section, answered}           rename_section {from, to}
// The broker previews them, unticks any, and applies the rest here; the editor's autosave then saves the result like
// any edit (rows removed are listed explicitly, new rows carry temporary ids). Removing a row that has an answer is
// left unticked, so it happens only when the broker ticks it.
import {isAnswerable} from './blockKinds.js';
import {tempId} from './interviewSync.js';

const sectionStart = (rows, name) => {
  const at = rows.findIndex(r => r.section === name);
  return at < 0 ? rows.length : at;
};
const sectionEnd = (rows, name) => {
  let at = -1;
  rows.forEach((r, i) => { if (r.section === name) at = i; });
  return at < 0 ? rows.length : at + 1;
};

function newRow(op) {
  const id = tempId();
  return {_key: id, tmpId: id, text: op.text, answer: '', section: op.section, required: isAnswerable(op.kind), kind: op.kind,
    columns: op.kind === 'table' ? [...(op.columns || ['Item', 'Details'])] : [], allowNa: true, confirmed: false, image: null,
    attachmentId: null, chartType: null};
}

// The rows with the chosen changes applied, in order. A change to a row no longer on the page is skipped.
export function applyOperations(rows, operations) {
  let list = [...rows];
  const lastAdded = new Map(); // where several rows go after the same row: the key of the one added last
  const at = id => list.findIndex(r => r._id === id);
  const place = (after, section) => {
    if (after) {
      const i = at(after);
      return i < 0 ? sectionEnd(list, section) : i + 1;
    }
    return sectionStart(list, section);
  };
  for (const op of operations) {
    if (op.op === 'add') {
      const slot = op.after || `start:${op.section}`;
      const previous = lastAdded.has(slot) ? list.findIndex(r => r._key === lastAdded.get(slot)) : -1;
      const row = newRow(op);
      list.splice(previous >= 0 ? previous + 1 : place(op.after, op.section), 0, row);
      lastAdded.set(slot, row._key);
    } else if (op.op === 'update') {
      list = list.map(r => (r._id === op.id ? {...r, text: op.text} : r));
    } else if (op.op === 'remove') {
      list = list.filter(r => r._id !== op.id);
    } else if (op.op === 'move') {
      const i = at(op.id);
      if (i < 0) continue;
      const [moved] = list.splice(i, 1);
      list.splice(place(op.after, op.section), 0, {...moved, section: op.section});
    } else if (op.op === 'rename_section') {
      list = list.map(r => (r.section === op.from ? {...r, section: op.to} : r));
    }
  }
  return list;
}

// The changes ticked at first (by index): all but removing a row that has an answer.
export const defaultChosen = operations => new Set(operations.flatMap((op, i) => (op.op === 'remove' && op.answered ? [] : [i])));

const KIND_NAMES = {question: 'a question', note: 'a note', table: 'a table'};

// One change as a sentence for the preview.
export function describeOperation(op, rows) {
  const text = id => rows.find(r => r._id === id)?.text;
  const quoted = id => `“${text(id)}”`;
  if (op.op === 'add') return `Add ${KIND_NAMES[op.kind] || 'a row'} to “${op.section}”: ${op.text}`;
  if (op.op === 'rename_section') return `Rename the section “${op.from}” to “${op.to}”`;
  const verb = {update: 'Reword', remove: 'Remove', move: 'Move'}[op.op];
  if (text(op.id) === undefined) return `${verb} a row that is no longer in the interview`;
  if (op.op === 'update') return `Reword ${quoted(op.id)} as: ${op.text}${op.answered ? ' (it has an answer)' : ''}`;
  if (op.op === 'remove') return `Remove ${quoted(op.id)}${op.answered ? ' (it has an answer)' : ''}`;
  if (op.after && text(op.after) !== undefined) return `Move ${quoted(op.id)} to “${op.section}”, after ${quoted(op.after)}`;
  return `Move ${quoted(op.id)} to the start of “${op.section}”`;
}
