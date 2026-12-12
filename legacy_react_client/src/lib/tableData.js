// A table or chart block's answer: JSON rows under its columns, as the server keeps it and the Word file prints it
// ("a | b" lines). Rows with nothing in them are not kept.
export const MAX_COLUMNS = 8;

export function parseRows(answer, width) {
  try {
    const rows = JSON.parse(answer || '[]');
    if (Array.isArray(rows)) return rows.map(r => Array.from({length: width}, (_, i) => String((Array.isArray(r) ? r : [])[i] ?? '')));
  } catch { /* an older text answer: shown in the first column */ }
  return answer ? [[answer, ...Array(Math.max(0, width - 1)).fill('')]] : [];
}

export function rowsAnswer(rows) {
  const kept = rows.filter(r => r.some(c => String(c ?? '').trim()));
  return kept.length ? JSON.stringify(kept) : '';
}

// As the Word file prints it (docx_io.answer_text): the heading line, then one "a | b" line per row; '' without rows.
export function tableText(columns, answer) {
  const rows = parseRows(answer, columns.length).filter(r => r.some(c => c.trim()));
  return rows.length ? [columns, ...rows].map(r => r.join(' | ')).join('\n') : '';
}

// A heading left blank is saved as "Column N" (the server drops blank headings, which would shift the rows' cells).
export const columnNames = columns => columns.map((c, i) => String(c ?? '').trim() || `Column ${i + 1}`);

export function addColumn(columns, rows) {
  if (columns.length >= MAX_COLUMNS) return {columns, rows};
  return {columns: [...columns, `Column ${columns.length + 1}`], rows: rows.map(r => [...r, ''])};
}

export function removeColumn(columns, rows, index) {
  return {columns: columns.filter((_, i) => i !== index), rows: rows.map(r => r.filter((_, i) => i !== index))};
}
