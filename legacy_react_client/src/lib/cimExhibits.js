// Exhibits on a CIM page (backend/collateral/datasets.py): the figures behind a chart, map or flow, found in the seller's
// answers. A broker can correct their names and figures here. What is worked out from them (a channel's gross profit, a ratio)
// is worked out again by the server on every save, so it is shown but never typed.
const EDITABLE = {
  channels: {list: 'rows', fields: [['name', 'Channel'], ['share', '% of revenue', true], ['margin', 'Gross margin, %', true]]},
  worth: {list: 'items', fields: [['label', 'Figure'], ['value', 'US dollars', true]]},
  mix: {list: 'items', fields: [['label', 'Product'], ['value', '% of sales', true]]},
  sites: {list: 'items', fields: [['place', 'Place'], ['area', 'Square feet', true]]},
  cycle: {list: 'items', fields: [['label', 'Step'], ['low', 'From, days', true], ['high', 'To, days', true]]},
  media: {list: 'rows', fields: [['name', 'Channel'], ['spend', '% of spend', true], ['return', 'Sales per dollar', true]]},
  market: {list: 'rows', fields: [['name', 'Name'], ['sales', 'Sales, US dollars', true], ['share', '% of category', true], ['change', 'Change, %', true]]},
  demand: {list: 'items', fields: [['label', 'What was asked'], ['value', '%', true]]},
  awareness: {list: 'items', fields: [['label', 'What was asked'], ['value', '%', true]]},
  capacity: {single: [['used', 'Capacity in use, %', true]]},
  supplier: {single: [['share', "Largest supplier's share, %", true]]},
  recurring: {single: [['share', 'Share that recurs, %', true]]},
};

/** What can be edited on an exhibit: {list, rows: [[{path, label, value, number}]]}, or null when nothing can be. */
export function exhibitForm(block) {
  const how = block?.type === 'exhibit' ? EDITABLE[block.role] : null;
  if (!how) return null;
  const cell = (row, prefix) => ([key, label, number]) => ({path: [...prefix, key], label, value: row?.[key] ?? '', number: !!number});
  const has = (rows, [key]) => rows.some(r => r?.[key] !== undefined && r?.[key] !== null);
  if (how.single) return {rows: [how.single.map(cell(block.data, []))]};
  const rows = block.data?.[how.list] || [], fields = how.fields.filter(f => has(rows, f));
  return {rows: rows.map((row, i) => fields.map(cell(row, [how.list, i])))};
}

/** The block with one value changed. A number that is not one yet stays as typed, so "4." can become "4.5"; see exhibitProblem. */
export function setExhibitValue(block, path, value, number) {
  const typed = String(value).trim(), next = number && typed !== '' && /^-?\d*\.?\d+$/.test(typed) ? Number(typed) : value;
  const put = (node, [key, ...rest]) => {
    const copy = Array.isArray(node) ? [...node] : {...node};
    copy[key] = rest.length ? put(copy[key], rest) : next;
    return copy;
  };
  return {...block, data: put(block.data, path)};
}

/** Why the pages' exhibits cannot be saved yet, or ''. */
export function exhibitProblem(pages) {
  for (const [i, page] of (pages || []).entries()) for (const block of page.blocks || []) {
    const bad = (exhibitForm(block)?.rows || []).flat().find(c => (c.number ? typeof c.value !== 'number' : !String(c.value).trim()));
    if (bad) return `Page ${i + 1}, ${block.title || 'exhibit'}: ${bad.label} needs ${bad.number ? 'a number' : 'a name'}.`;
  }
  return '';
}
