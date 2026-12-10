// Splits the flat interview question list into Word-like pages. Pages hold index ranges into the
// original array, so editing still works on the flat list (and saving is unchanged).
export const PAGE_UNITS = 18;
export const FIRST_PAGE_UNITS = 12; // page 1 also carries the document header
const SECTION_UNITS = 1;
const MIN_UNITS_FOR_NEW_SECTION = 4; // never leave a section heading alone at the bottom of a page

export function questionUnits(q) {
  const longest = Math.max((q.text || '').length, (q.answer || '').length);
  return 1 + Math.floor(longest / 120);
}

// -> [{number, blocks:[{section, continued, indexes:[...]}]}]
// opts (all optional): pageUnits, firstPageUnits, units(q) — the seller view uses taller rows and counts units from
// the question text only, so pages do not reflow while the seller types; sectionUnits (a section's heading and table
// header: a number, or a function of the section's name) and continuedUnits (the table header repeated when a section
// continues on the next page).
export function paginate(questions, opts = {}) {
  const perPage = opts.pageUnits || PAGE_UNITS, firstPage = opts.firstPageUnits || FIRST_PAGE_UNITS, unitsOf = opts.units || questionUnits;
  const fixedCost = typeof opts.sectionUnits === 'number' && opts.sectionUnits ? opts.sectionUnits : SECTION_UNITS;
  const sectionCost = typeof opts.sectionUnits === 'function' ? opts.sectionUnits : () => fixedCost;
  const continuedUnits = opts.continuedUnits || fixedCost;
  const pages = [];
  let page = null, left = 0, block = null;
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
      if (page.blocks.length && (left < MIN_UNITS_FOR_NEW_SECTION || left < cost + units)) newPage();
      block = { section, continued: false, indexes: [] };
      page.blocks.push(block);
      left -= cost;
    } else if (left < units) {
      newPage();
      block = { section, continued: true, indexes: [] };
      page.blocks.push(block);
      left -= continuedUnits;
    }
    block.indexes.push(index);
    left -= units;
  });
  if (pages.length > 1 && !pages[pages.length - 1].blocks.length) pages.pop();
  return pages;
}

// The Word file's question pages (interviews/docx_io.py) in units of its minimum row: 0.55" plus the cell margins,
// 72 px. A Letter page's body holds 12.6; a section's heading and table header take 1.45 with the space above them,
// and its intro line (`intros`: section name -> text, the workbook payload's) 25 px more; a table continued on the next
// page 0.55 (its repeated header). A row grows past the minimum from its third line, at about 48 characters a line in
// the question column and 38 in the response column, so the editor's page breaks and page count follow the Word file's.
export function wordRowUnits(q) {
  const lines = Math.max(1, Math.ceil((q.text || '').length / 48), Math.ceil((q.answer || '').length / 38));
  return lines <= 2 ? 1 : (21 + 18.6 * lines) / 72;
}
export function wordPage(intros = {}) {
  return { pageUnits: 12.6, firstPageUnits: 12.6, continuedUnits: 0.55, units: wordRowUnits,
    sectionUnits: section => 1.45 + (intros[section] ? 25 / 72 : 0) };
}

// While the broker is in the document, the rows they have entered keep the size they had then (`held`: rowKey ->
// units), so typing never moves a row to another page: a moved row is a new text box, and the cursor and the next
// keystrokes would be lost. rowKey is the editor's React key: the saved id, or the place of a row not saved yet.
export const rowKey = (q, index) => q._id || `new-${index}`;
export function holdRows(layout, held) {
  if (!held?.size) return layout;
  return { ...layout, units: (q, index) => held.get(rowKey(q, index)) ?? layout.units(q, index) };
}

// The workbook's pages, as in the Word file: the cover, the contents, then the question pages (numbered from 3).
export function workbookPages(questionPages) {
  return [{ number: 1, kind: 'cover', blocks: [] }, { number: 2, kind: 'contents', blocks: [] },
    ...questionPages.map(p => ({ ...p, number: p.number + 2, kind: 'questions' }))];
}

// "1.1", "1.2", "2.1"…: each question's number within its section, as in the Word file; notes have none ('').
export function questionNumbers(questions) {
  const sections = sectionNumbers(questions), asked = {};
  return questions.map(q => {
    if ((q.kind || 'question') === 'note') return '';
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
