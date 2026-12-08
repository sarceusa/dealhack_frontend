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
// the question text only, so pages do not reflow while the seller types.
export function paginate(questions, opts = {}) {
  const perPage = opts.pageUnits || PAGE_UNITS, firstPage = opts.firstPageUnits || FIRST_PAGE_UNITS, unitsOf = opts.units || questionUnits;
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
    const units = unitsOf(q);
    const sectionStarts = !block || block.section !== section;
    if (sectionStarts) {
      if (page.blocks.length && (left < MIN_UNITS_FOR_NEW_SECTION || left < SECTION_UNITS + units)) newPage();
      block = { section, continued: false, indexes: [] };
      page.blocks.push(block);
      left -= SECTION_UNITS;
    } else if (left < units) {
      newPage();
      block = { section, continued: true, indexes: [] };
      page.blocks.push(block);
      left -= SECTION_UNITS;
    }
    block.indexes.push(index);
    left -= units;
  });
  if (pages.length > 1 && !pages[pages.length - 1].blocks.length) pages.pop();
  return pages;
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
