// The broker's interview editor and the server: one row mapping, the save request, and the merge after a save.
//
// Others write to the interview while the editor is open: the seller answers (and adds blocks), the broker approves a
// seller suggestion, the AI adds questions. So a save never sends "the whole interview":
// - every row carries the server's rowVersion; the server keeps an answer that changed since (keptAnswers);
// - removed rows are listed explicitly (`removed`: every row the editor has seen on the server and no longer lists),
//   and a row the editor never saw is kept by the server, after the row it follows;
// - a new row carries a temporary id (tmpId), which the server maps to the saved id (createdIds).
// After each save the editor takes the new row versions and ids, the answers the server kept, and the rows it does not
// have yet; anything typed while the save was in flight stays, and a row removed meanwhile is not added back.
import {isSaveable} from './blockKinds.js';
import {chartTypeOf} from './chartData.js';

export const tempId = () => globalThis.crypto?.randomUUID?.() || `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;

// `na` (shown as "N/A - reason", as in the Word file) is display-only: the server ignores it, and a typed answer
// replaces the N/A. Never send it as `notApplicable`, which makes the server set N/A and drop the answer.
// `_key` is the row's React key: its id, or for a row added on this page its temporary id, kept once it is saved (a new
// key would replace the text box being typed in).
// `image` ({_id, width, height}) is a picture block's picture; the save sends it as `attachmentId` (null: no picture).
// `chartType` (bar, line or pie) is a chart block's; null for other blocks.
export function editorRow(q) {
  const kind = q.kind || 'question';
  return {_id: q._id, _key: q._id, text: q.text || '', answer: q.answer || '', section: q.section || 'Company questionnaire',
    required: q.required !== false, kind, columns: q.columns || [], allowNa: q.allowNa !== false,
    confirmed: q.answerState === 'confirmed', source: q.prefillSource || '', na: q.answerState === 'not_applicable',
    naReason: q.naReason || '', rowVersion: q.rowVersion, image: q.image || null, attachmentId: q.image?._id || null,
    chartType: kind === 'chart' ? chartTypeOf(q.chartType) : null, addedBy: q.addedBy || null, learned: !!q.learned};
}

// Rows added on the page get a key and a temporary id once; the same object is returned when nothing changes.
export function withKeys(rows) {
  let changed = false;
  const keyed = rows.map(row => {
    if (row._key || row._id) return row._key ? row : (changed = true, {...row, _key: row._id});
    changed = true;
    const id = tempId();
    return {...row, _key: id, tmpId: id};
  });
  return changed ? keyed : rows;
}

// On a reload, a row keeps the key it has on the page (by id), so its text box stays.
export function adoptKeys(previous, next) {
  const keys = new Map(previous.filter(q => q._id && q._key).map(q => [q._id, q._key]));
  return next.map(row => (keys.has(row._id) && keys.get(row._id) !== row._key ? {...row, _key: keys.get(row._id)} : row));
}

// The rows the editor has seen on the server: id -> rowVersion.
export const knownRows = serverQuestions => new Map((serverQuestions || []).map(q => [q._id, q.rowVersion]));

// The save request: the rows to save (a blank question waits until typed; a saved question emptied is neither saved nor
// removed, so the server keeps its last text) and the rows removed since the server copy.
export function saveBody(local, known) {
  const listed = new Set(local.map(q => q._id).filter(Boolean));
  const removed = [...known].filter(([id]) => !listed.has(id)).map(([id, rowVersion]) => ({_id: id, rowVersion}));
  return {questions: local.filter(isSaveable), removed};
}

// kept: ids whose answer the server kept; keptRows: removed ids the server kept (answered meanwhile); created:
// {tmpId or stale id: saved id}; known: knownRows() as it was when the save was sent.
export function mergeSaved(local, serverQuestions, {kept = [], keptRows = [], created = {}, known = new Map()} = {}) {
  const server = serverQuestions || [];
  const byId = new Map(server.map(q => [q._id, q]));
  const keptAnswers = new Set(kept), keptRemoved = new Set(keptRows), createdIds = new Set(Object.values(created));
  const merged = local.map(row => {
    const savedId = created[row.tmpId] || (row._id && created[row._id]);
    if (savedId) {
      const {tmpId, ...rest} = row;
      row = {...rest, _id: savedId};
    }
    const saved = row._id && byId.get(row._id);
    if (!saved) return row;
    if (!keptAnswers.has(row._id)) return row.rowVersion === saved.rowVersion ? row : {...row, rowVersion: saved.rowVersion};
    // The server kept the block type too (a note has no answer), so take it back with the answer.
    const fresh = editorRow(saved);
    return {...row, rowVersion: fresh.rowVersion, answer: fresh.answer, confirmed: fresh.confirmed, source: fresh.source,
      na: fresh.na, naReason: fresh.naReason, kind: fresh.kind, columns: fresh.columns, chartType: fresh.chartType};
  });
  // Server rows the page does not list: back in if the server kept them, or if the page never saw them (added
  // elsewhere); left out if removed on the page since the save was sent (they go in the next save's `removed`).
  const onPage = new Set(merged.map(q => q._id).filter(Boolean));
  const missing = server.filter(q => !onPage.has(q._id) && (keptRemoved.has(q._id) || (!known.has(q._id) && !createdIds.has(q._id))));
  if (!missing.length) return merged;
  const result = [...merged];
  for (const row of missing) {
    const at = server.indexOf(row);
    const before = server.slice(0, at).reverse().find(q => result.some(r => r._id === q._id));
    const index = before ? result.findIndex(r => r._id === before._id) + 1 : 0;
    result.splice(index, 0, editorRow(row));
  }
  return result;
}
