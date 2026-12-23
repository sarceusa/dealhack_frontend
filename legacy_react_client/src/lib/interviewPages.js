// Splits the flat interview question list into Word-like pages. Pages hold index ranges into the
// original array, so editing still works on the flat list (and saving is unchanged).
import {isAnswerable} from './blockKinds.js';
import {chartModel, CHART_HEIGHT} from './chartData.js';
import {parseRows} from './tableData.js';

export const PAGE_UNITS = 18;
export const FIRST_PAGE_UNITS = 12; // page 1 also carries the document header
const SECTION_UNITS = 1;
const MIN_UNITS_FOR_NEW_SECTION = 4; // estimates in rows: never start a section in a page's last few rows (opts.minSectionUnits)

export function questionUnits(q) {
  const longest = Math.max((q.text || '').length, (q.answer || '').length);
  return 1 + Math.floor(longest / 120);
}

// A table, chart, picture or note is a block of its own, full width between the question tables (as the client's
// sample workbooks place their exhibits); only questions sit in the two-column question table.
export const isStandalone = kind => ['table', 'chart', 'image', 'note'].includes(kind);

// A page block's rows as they are drawn: runs of questions (one question table each, with its header row) broken by
// each standalone block. -> [{kind:'questions', indexes:[...]} | {kind:'block', index}]
export function blockRuns(indexes, questions) {
  const runs = [];
  for (const index of indexes) {
    if (isStandalone(questions[index]?.kind)) runs.push({kind: 'block', index});
    else if (runs.at(-1)?.kind === 'questions') runs.at(-1).indexes.push(index);
    else runs.push({kind: 'questions', indexes: [index]});
  }
  return runs;
}

// -> [{number, blocks:[{section, continued, indexes:[...]}]}]
// opts (all optional): pageUnits, firstPageUnits, units(q) — the seller view uses taller rows and counts units from
// the question text only, so pages do not reflow while the seller types; sectionUnits (a section's heading and table
// header: a number, or a function of the section's name) and continuedUnits (the table header repeated when a section
// continues on the next page, and again when a question follows a standalone block); minSectionUnits (the least room a
// section may start in, besides its heading and first row).
export function paginate(questions, opts = {}) {
  const perPage = opts.pageUnits || PAGE_UNITS, firstPage = opts.firstPageUnits || FIRST_PAGE_UNITS, unitsOf = opts.units || questionUnits;
  const fixedCost = typeof opts.sectionUnits === 'number' && opts.sectionUnits ? opts.sectionUnits : SECTION_UNITS;
  const sectionCost = typeof opts.sectionUnits === 'function' ? opts.sectionUnits : () => fixedCost;
  const continuedUnits = opts.continuedUnits || fixedCost;
  const minSection = opts.minSectionUnits ?? MIN_UNITS_FOR_NEW_SECTION;
  const pages = [];
  let page = null, left = 0, block = null, afterBlock = false;
  const newPage = () => {
    page = { number: pages.length + 1, blocks: [] };
    pages.push(page);
    left = pages.length === 1 ? firstPage : perPage;
    block = null;
  };
  newPage();
  questions.forEach((q, index) => {
    const section = q.section || 'Questions';
    const units = unitsOf(q, index);
    const sectionStarts = !block || block.section !== section;
    if (sectionStarts) {
      const cost = sectionCost(section);
      if (page.blocks.length && (left < minSection || left < cost + units)) newPage();
      block = { section, continued: false, indexes: [] };
      page.blocks.push(block);
      left -= cost;
    } else {
      const again = afterBlock && !isStandalone(q.kind) ? continuedUnits : 0;  // a question table starts again
      if (left < units + again) {
        newPage();
        block = { section, continued: true, indexes: [] };
        page.blocks.push(block);
        left -= continuedUnits;
      } else left -= again;
    }
    block.indexes.push(index);
    left -= units;
    afterBlock = isStandalone(q.kind);
  });
  if (pages.length > 1 && !pages[pages.length - 1].blocks.length) pages.pop();
  return pages;
}

// The Word file's pages (interviews/docx_io.py), in inches: a Letter page's body is 9.3" (0.7" margins, 0.65" at the
// bottom and the footer). Page 1 also holds the title block and the steps. A section's heading and its question
// table's header take 0.7" (0.25" more with an intro line), a question table started again 0.32" (its header). A
// question row is its padding and a line per 48 characters of question or 38 of answer; a note a line per 90
// characters; a table, chart or picture its caption, then its rows (at least three), chart or picture.
export const PICTURE_MAX_WIDTH = 6.5, PICTURE_MAX_HEIGHT = 4.5, TEXT_WIDTH = 7.1; // the page's text width: 8.5" less 0.7" margins
export function pictureInches({width, height}) {
  const w = Math.min(PICTURE_MAX_WIDTH, PICTURE_MAX_HEIGHT * width / height);
  return {width: w, height: w * height / width};
}
const CAPTION = 0.36, TABLE_ROW = 0.3, CHART_LABEL = 0.2, STEP_CHARS = 72;
const tableInches = q => {
  const columns = q.columns || [];
  const rows = parseRows(q.answer, columns.length).filter(r => r.some(c => c.trim())).length;
  return TABLE_ROW * (1 + Math.max(3, rows));
};
export function wordRowUnits(q) {
  const lines = (text, chars) => Math.ceil((text || '').length / chars);
  if (q.kind === 'note') return 0.25 + 0.18 * Math.max(1, lines(q.text, 90));
  if (q.kind === 'image') {
    const image = q.image?.width && q.image?.height ? q.image : null;
    return CAPTION + (image ? pictureInches(image).height : TABLE_ROW);
  }
  if (q.kind === 'table') return CAPTION + tableInches(q);
  if (q.kind === 'chart') {
    const columns = q.columns || [];
    const drawn = chartModel(columns, parseRows(q.answer, columns.length), q.chartType) ? CHART_HEIGHT : 0;
    return CAPTION + CHART_LABEL + drawn + tableInches(q);
  }
  return 0.17 + 0.16 * Math.max(1, lines(q.text, 48), lines(q.answer, 38));
}
// steps: the "how to complete" lines printed under the title block on page 1.
export function wordPage(intros = {}, steps = []) {
  const stepLines = steps.reduce((n, step) => n + Math.max(1, Math.ceil(String(step).length / STEP_CHARS)), 0);
  // Word keeps a section's heading with its first row only (keep with next), so a section starts wherever those fit (D99).
  return { pageUnits: 9.3, firstPageUnits: 9.3 - 0.95 - 0.22 * stepLines, continuedUnits: 0.32, units: wordRowUnits, minSectionUnits: 0,
    sectionUnits: section => 0.7 + (intros[section] ? 0.25 : 0) };
}

// While the broker is in the document, the rows they have entered keep the size they had then (`held`: rowKey ->
// units), so typing never moves a row to another page: a moved row is a new text box, and the cursor and the next
// keystrokes would be lost. rowKey is the editor's React key: the row's _key (interviewSync.withKeys: its id, or the
// temporary id of a row added on the page, kept once saved), else its id, else its place.
export const rowKey = (q, index) => q._key || q._id || `new-${index}`;
export function holdRows(layout, held) {
  if (!held?.size) return layout;
  return { ...layout, units: (q, index) => held.get(rowKey(q, index)) ?? layout.units(q, index) };
}

// The workbook's pages, as in the Word file: no cover or contents page; page 1 starts with the title block.
export function workbookPages(questionPages) {
  return questionPages.map(p => ({ ...p, kind: 'questions' }));
}

// "1.1", "1.2", "2.1"…: each question's number within its section, as in the Word file; notes and pictures have
// none ('').
export function questionNumbers(questions) {
  const sections = sectionNumbers(questions), asked = {};
  return questions.map(q => {
    if (!isAnswerable(q.kind)) return '';
    const name = q.section || 'Questions';
    asked[name] = (asked[name] || 0) + 1;
    return `${sections[name]}.${asked[name]}`;
  });
}

// The index of the question a reader typed: its workbook number ("2.1") or its place in the whole list ("7"); -1 if none.
export function findQuestion(numbers, text) {
  const value = String(text || '').trim();
  if (/^\d+\.\d+$/.test(value)) return numbers.indexOf(value);
  const place = /^\d+$/.test(value) ? Number(value) : 0;
  return place >= 1 && place <= numbers.length ? place - 1 : -1;
}

export function pageOfQuestion(pages, index) {
  const found = pages.find(p => p.blocks.some(b => b.indexes.includes(index)));
  return found ? found.number : 1;
}

export function sectionsOnPage(page) {
  return page.blocks.map(b => b.section + (b.continued ? ' (cont.)' : ''));
}

// Section numbers in order of first appearance: {"General Information": 1, ...}
export function sectionNumbers(questions) {
  const numbers = {};
  questions.forEach(q => {
    const s = q.section || 'Questions';
    if (!(s in numbers)) numbers[s] = Object.keys(numbers).length + 1;
  });
  return numbers;
}

// ---- section management (pure; the editor applies the result through setEdit) ----------------
const nameOf = q => q.section || 'Questions';

// [{name, number, count, firstIndex}] in document order.
export function sectionList(questions) {
  const list = [];
  questions.forEach((q, index) => {
    const name = nameOf(q);
    let entry = list.find(s => s.name === name);
    if (!entry) { entry = { name, number: list.length + 1, count: 0, firstIndex: index }; list.push(entry); }
    entry.count += 1;
  });
  return list;
}

// Groups by section in order of first appearance, so every section is one contiguous block.
function groups(questions) {
  const order = [], map = {};
  questions.forEach(q => { const n = nameOf(q); if (!map[n]) { map[n] = []; order.push(n); } map[n].push(q); });
  return order.map(name => ({ name, items: map[name] }));
}
const flatten = gs => gs.flatMap(g => g.items);

export function moveSection(questions, name, dir) {
  const gs = groups(questions), i = gs.findIndex(g => g.name === name), j = i + dir;
  if (i < 0 || j < 0 || j >= gs.length) return questions;
  [gs[i], gs[j]] = [gs[j], gs[i]];
  return flatten(gs);
}

export function uniqueSectionName(questions, base = 'New section') {
  const names = new Set(questions.map(nameOf));
  if (!names.has(base)) return base;
  let n = 2; while (names.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

// Inserts a new section (one empty question) after `afterName`, or at the end. Returns [questions, newIndex].
export function insertSection(questions, afterName, newName) {
  const gs = groups(questions);
  const at = afterName ? gs.findIndex(g => g.name === afterName) + 1 : gs.length;
  gs.splice(at < 1 && afterName ? gs.length : at, 0, { name: newName, items: [{ text: '', answer: '', section: newName, required: true }] });
  const flat = flatten(gs);
  return [flat, flat.findIndex(q => q.section === newName)];
}

export function removeSection(questions, name) {
  return questions.filter(q => nameOf(q) !== name);
}

// Appends an empty question at the end of a section. Returns [questions, newIndex].
export function addToSection(questions, name) {
  const last = questions.map(nameOf).lastIndexOf(name);
  const at = last < 0 ? questions.length : last + 1;
  const flat = [...questions];
  flat.splice(at, 0, { text: '', answer: '', section: name, required: true });
  return [flat, at];
}
