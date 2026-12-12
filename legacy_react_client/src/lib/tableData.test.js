// node --test: the rows of a table or chart block (JSON rows under its columns, as the server and the Word file keep them).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRows, rowsAnswer, addColumn, removeColumn, columnNames, tableText, MAX_COLUMNS} from './tableData.js';

test('rows are read under their columns, padded or cut to the column count', () => {
  assert.deepEqual(parseRows('[["a","b","c"],["d"]]', 2), [['a', 'b'], ['d', '']]);
  assert.deepEqual(parseRows('', 2), []);
  assert.deepEqual(parseRows('an older text answer', 2), [['an older text answer', '']]);
});

test('the answer keeps the rows with something in them, and is empty without any', () => {
  assert.equal(rowsAnswer([['2024', '1.0M'], ['', ' '], ['2025', '']]), '[["2024","1.0M"],["2025",""]]');
  assert.equal(rowsAnswer([['', '']]), '');
});

test('a column added gets an empty cell in every row, up to 8 columns', () => {
  const {columns, rows} = addColumn(['Year', 'Revenue'], [['2024', '1M']]);
  assert.deepEqual(columns, ['Year', 'Revenue', 'Column 3']);
  assert.deepEqual(rows, [['2024', '1M', '']]);
  const full = Array.from({length: MAX_COLUMNS}, (_, n) => `C${n}`);
  assert.equal(addColumn(full, []).columns.length, MAX_COLUMNS);
});

test('a column removed takes its cells with it', () => {
  assert.deepEqual(removeColumn(['Year', 'Revenue', 'Profit'], [['2024', '1M', '200K']], 1),
    {columns: ['Year', 'Profit'], rows: [['2024', '200K']]});
});

test('a table reads as its heading line and one line per row, as in the Word file', () => {
  assert.equal(tableText(['Year', 'Revenue'], '[["2024","1M"],["",""],["2025","1.2M"]]'), 'Year | Revenue\n2024 | 1M\n2025 | 1.2M');
  assert.equal(tableText(['Year', 'Revenue'], ''), '');
});

test('a heading left blank is saved with a name, so the rows keep their place', () => {
  assert.deepEqual(columnNames(['Year', '  ', 'Profit']), ['Year', 'Column 2', 'Profit']);
});
