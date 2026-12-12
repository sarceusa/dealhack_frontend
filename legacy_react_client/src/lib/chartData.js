// A chart block's chart: the numbers in its table's cells and what to draw. Mirrors backend/interviews/charts.py, which
// draws the same chart for the Word file; both are checked against backend/interviews/number_cases.json.
// The first column names the categories (years, products); each other column with a number is a series. A pie shows the
// positive values of the first series, its smallest slices folded into "Other" past 8.
export const CHART_TYPES = ['bar', 'line', 'pie'];
export const CHART_LABELS = {bar: 'Bar', line: 'Line', pie: 'Pie'};
// The reference data-visualization palette, in its fixed order (series colours are never cycled or re-ranked).
export const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const MAX_SLICES = 8, MAX_MARKERS = 8;
export const CHART_WIDTH = 6.0, CHART_HEIGHT = 3.2; // inches, as in the Word file (a full-width block)

const NUMBER = /^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)$/;
const SCALES = {'%': 1, k: 1e3, m: 1e6, b: 1e9};
const MINUS = ['-', '−'];
const CURRENCY = ['$', '€', '£'];

// '$1,200' -> 1200, '12%' -> 12, '1.2M' -> 1200000, '(5,000)' -> -5000; null when the cell is not a number.
export function parseNumber(text) {
  let s = String(text ?? '').trim();
  if (!s) return null;
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) { negative = true; s = s.slice(1, -1).trim(); }
  if (MINUS.includes(s[0])) { negative = !negative; s = s.slice(1).trim(); }
  if (CURRENCY.includes(s[0])) {
    s = s.slice(1).trim();
    if (MINUS.includes(s[0])) { negative = !negative; s = s.slice(1).trim(); }
  }
  const scale = Object.hasOwn(SCALES, s.slice(-1).toLowerCase()) ? SCALES[s.slice(-1).toLowerCase()] : 0;
  if (scale) s = s.slice(0, -1).trim();
  if (!NUMBER.test(s)) return null;
  const value = Number(s.replace(/,/g, '')) * (scale || 1);
  return negative ? -value : value;
}

export const chartTypeOf = type => (CHART_TYPES.includes(type) ? type : 'bar');

// {type: 'bar'|'line', categories, series: [{name, values, texts}]} or {type: 'pie', name, slices: [{label, value, text}]};
// null when there is nothing to draw. `texts` are the cells as typed, shown on hover.
export function chartModel(columns, rows, chartType = 'bar') {
  const type = chartTypeOf(chartType), width = (columns || []).length;
  const table = (rows || []).filter(Array.isArray).map(r => Array.from({length: width}, (_, i) => String(r[i] ?? '').trim()));
  if (width < 2 || !table.length) return null;
  const categories = table.map(r => r[0]);
  const series = [];
  for (let index = 1; index < width; index += 1) {
    const values = table.map(r => parseNumber(r[index]));
    if (values.some(v => v !== null)) series.push({name: String(columns[index]), values, texts: table.map(r => r[index])});
  }
  if (!series.length) return null;
  if (type !== 'pie') return {type, categories, series};
  let slices = categories.map((label, i) => ({label, value: series[0].values[i], text: series[0].texts[i]}))
    .filter(s => s.value !== null && s.value > 0);
  if (!slices.length) return null;
  if (slices.length > MAX_SLICES) {
    const kept = new Set(slices.map((s, i) => i).sort((a, b) => slices[b].value - slices[a].value).slice(0, MAX_SLICES - 1));
    const other = slices.filter((_, i) => !kept.has(i)).reduce((sum, s) => sum + s.value, 0);
    slices = [...slices.filter((_, i) => kept.has(i)), {label: 'Other', value: other, text: compact(other)}];
  }
  return {type: 'pie', name: series[0].name, slices};
}

const trim = value => {
  const s = value.toFixed(2);
  return s.replace(/0+$/, '').replace(/\.$/, '');
};

// An axis label: 1200000 -> '1.2M', 350000 -> '350K', 12.5 -> '12.5'.
export function compact(value) {
  const sign = value < 0 ? '-' : '', v = Math.abs(value);
  for (const [limit, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (v >= limit) return `${sign}${trim(v / limit)}${suffix}`;
  return `${sign}${trim(v)}`;
}

// Round axis values covering low..high in about `count` steps.
export function niceTicks(low, high, count = 4) {
  if (high === low) [low, high] = low ? [low - 1, high + 1] : [0, 1];
  const raw = (high - low) / count, magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= raw);
  const start = Math.floor(low / step) * step, end = Math.ceil(high / step) * step;
  return Array.from({length: Math.round((end - start) / step) + 1}, (_, n) => Number((start + n * step).toFixed(9)) || 0);
}
