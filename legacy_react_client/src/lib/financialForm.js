// The logic of the financial page (D109), without React. A period is a fiscal year, the TTM or a part of a year: YTD, and PRIOR
// for the part before it (D126; the server decides which of two is the later one).
// Blank is unknown, never $0. A figure's source is kept in row.sources; a figure without one was typed by the broker.
export const TTM = 'TTM', YTD = 'YTD', PRIOR = 'PRIOR';
export const RESULTS = [['revenue', 'Revenue'], ['grossProfit', 'Gross profit'], ['sde', 'SDE'], ['ebitda', 'EBITDA'], ['noi', 'NOI'], ['netIncome', 'Net income']];
// The optional detail of a period (D91): the CIM draws a detailed P&L, an EBITDA / SDE reconciliation and a working-capital
// page only from what is entered here.
export const DETAIL = [
  ['What SDE and EBITDA are made of', [['cogs', 'Cost of goods sold'], ['interest', 'Interest'], ['taxes', 'Taxes'], ['da', 'Depreciation & amortization'], ['ownerComp', 'Owner compensation']]],
  ['Operating costs (without interest, taxes and depreciation)', [['payroll', 'Payroll'], ['marketing', 'Marketing'], ['fulfillment', 'Fulfillment & shipping'], ['occupancy', 'Rent & occupancy'], ['otherOpex', 'Other operating costs']]],
  ['Balances at the end of the period', [['receivables', 'Accounts receivable'], ['inventory', 'Inventory'], ['payables', 'Accounts payable']]]];
export const DETAIL_KEYS = DETAIL.flatMap(([, lines]) => lines.map(([key]) => key));
const FIGURES = [...RESULTS.map(([key]) => key), ...DETAIL_KEYS];

const month = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
export const lastMonth = (now = new Date()) => (now.getMonth() ? month(now.getFullYear(), now.getMonth()) : month(now.getFullYear() - 1, 12));
export const recentMonths = (now = new Date(), count = 36) => Array.from({length: count}, (_, i) => {
  const d = new Date(now.getFullYear(), now.getMonth() - 1 - i, 1);
  return month(d.getFullYear(), d.getMonth() + 1);
});
export const monthName = value => {
  const [y, m] = String(value).split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {month: 'short', year: 'numeric'});
};
export const empty = v => v == null || String(v).trim() === '';
export const isTtm = r => String(r.year).toUpperCase() === TTM;
export const isPart = r => [YTD, PRIOR].includes(String(r.year).toUpperCase());
export const isYear = r => !isTtm(r) && !isPart(r);
export const periodLabel = r => (isTtm(r) ? TTM : isPart(r) ? String(r.year).toUpperCase() : String(r.year || ''));  // what names it to the server
// What the broker reads: the label, and the months of the earlier part of a year ("2025 (Jun to Dec)").
export const periodTitle = r => {
  if (periodLabel(r) !== PRIOR) return periodLabel(r);
  if (![r.ytdStart, r.ytdEnd].every(m => /^\d{4}-\d{2}$/.test(m || ''))) return 'Earlier months';
  const [y1, y2] = [r.ytdStart, r.ytdEnd].map(m => m.slice(0, 4)), name = m => monthName(m).split(' ')[0];
  if (y1 !== y2) return `${monthName(r.ytdStart)} to ${monthName(r.ytdEnd)}`;
  return `${y1} (${name(r.ytdStart)}${r.ytdStart === r.ytdEnd ? '' : ` to ${name(r.ytdEnd)}`})`;
};
const order = r => (isTtm(r) ? 1e6 : isPart(r) ? (periodLabel(r) === YTD ? 2e5 : 1e5) : Number(r.year) || 0);
export const sortRows = list => [...list].sort((a, b) => order(a) - order(b));
export const hasFigure = r => FIGURES.some(key => !empty(r[key]));

export function blankRow(year, now = new Date()) {
  const last = lastMonth(now), january = `${last.slice(0, 4)}-01`, before = Number(last.slice(0, 4)) - 1;
  if (year === PRIOR) return {...blankRow(YTD, now), year, ytdStart: `${before}-07`, ytdEnd: `${before}-12`};
  return {year, ttmEnd: year === TTM ? last : null,
    // January to last month; for a whole year that is a fiscal year, so it starts as its last month only
    ytdStart: year === YTD ? (last.endsWith('-12') ? last : january) : null, ytdEnd: year === YTD ? last : null,
    ...Object.fromEntries(FIGURES.map(key => [key, null])), sourceNote: '', sources: {}, brokerVerified: false};
}

export const defaultRows = (now = new Date()) => [now.getFullYear() - 2, now.getFullYear() - 1].map(year => blankRow(year, now));

// The server's periods, with the columns that hold no figure yet: those are not stored, so they never disappear on a save.
export function mergeRows(saved, current) {
  const server = (saved || []).map(r => ({...r, sources: {...r.sources}}));
  const pending = (current || []).filter(r => !hasFigure(r) && !server.some(x => periodLabel(x) === periodLabel(r)));
  const all = sortRows([...server, ...pending]);
  return all.length ? all : defaultRows();
}

// A figure the broker types is theirs: where it was read before no longer applies.
export function withFigure(row, key, value) {
  const {[key]: _was, ...sources} = row.sources || {};
  return {...row, [key]: value, sources};
}

const span = r => {
  const [y1, m1] = String(r.ytdStart).split('-').map(Number), [y2, m2] = String(r.ytdEnd).split('-').map(Number);
  return (y2 - y1) * 12 + m2 - m1 + 1;
};
// Why the period headings cannot be saved yet (null when every column is valid).
export function headerProblem(rows) {
  const seen = new Set();
  for (const r of rows) {
    if (isTtm(r)) { if (!/^\d{4}-\d{2}$/.test(r.ttmEnd || '')) return 'Choose the month the TTM ends'; }
    else if (isPart(r)) {
      if (![r.ytdStart, r.ytdEnd].every(m => /^\d{4}-\d{2}$/.test(m || ''))) return 'Choose the first and the last month';
      if (span(r) < 1) return 'The last month is before the first month';
      if (span(r) > 11) return 'Twelve months or more is a fiscal year or the TTM, not a part of a year';
    } else if (!/^\d{4}$/.test(String(r.year || ''))) return 'Choose the fiscal year of each column';
    const key = periodLabel(r);
    if (seen.has(key)) return `${key} is entered twice`;
    seen.add(key);
  }
  const [a, b] = rows.filter(isPart);
  return a && b && a.ytdStart <= b.ytdEnd && b.ytdStart <= a.ytdEnd ? 'The two parts of a year overlap' : null;
}

export const completeAddback = a => !empty(a.description) && !empty(a.amount) && !empty(a.period);
export const mergeAddbacks = (saved, current) => [...(saved || []).map(a => ({...a})), ...(current || []).filter(a => !completeAddback(a) && !a._id)];
const plainAddback = a => ({period: a.period, description: a.description, amount: a.amount, appliesTo: a.appliesTo || 'sde', evidenceFileId: a.evidenceFileId || null, accepted: !!a.accepted});

// What a save sends: the periods with a figure and the finished add-backs. basedOn: the version the page shows, so figures
// read from a file in the meantime are never overwritten by an older page.
export function payload(rows, addbacks, settings, basedOn) {
  const kept = rows.filter(hasFigure), periods = new Set(kept.map(periodLabel));
  return {financials: kept, addbacks: addbacks.filter(a => completeAddback(a) && periods.has(String(a.period))).map(plainAddback), ...settings, basedOn: basedOn || null};
}
export const changed = (rows, addbacks, settings, saved) =>
  JSON.stringify(rows.filter(hasFigure)) !== JSON.stringify(saved.rows || [])
  || JSON.stringify(addbacks.filter(completeAddback).map(plainAddback)) !== JSON.stringify((saved.addbacks || []).map(plainAddback))
  || JSON.stringify(settings) !== JSON.stringify(saved.settings);

export const readingNow = reads => Object.values(reads || {}).filter(r => r?.state === 'reading').length;
// Warnings that are new since the broker last saw the list: those are shown before anything is confirmed.
export const newWarnings = (before, after) => {
  const seen = new Set((before || []).map(w => w.text));
  return (after || []).filter(w => !seen.has(w.text));
};
export const sourcesOf = row => [...new Set(Object.entries(row.sources || {}).filter(([key]) => !empty(row[key])).map(([, s]) => s?.note).filter(Boolean))];

// The one button: confirm the figures, and create the CIM when the interview is complete too.
export function confirmButton(deal) {
  const ready = deal?.interview?.status === 'submitted';
  return {label: ready ? 'USE THESE FINANCIALS & CREATE CIM' : 'USE THESE FINANCIALS', createsCim: ready,
    note: ready ? '' : 'Saved by itself. The CIM is created from these figures as soon as the Seller Interview is completed.'};
}

// One earnings measure for the chart: the first of SDE, EBITDA, NOI and net income that any period has.
export function chartData(rows, periods) {
  const num = v => (empty(v) ? null : Number(String(v).replace(/[,$]/g, '').replace(/^\((.*)\)$/, '-$1')));
  const computed = r => (periods || []).find(p => String(p.year) === String(r.year)) || {};
  const measures = [['SDE', r => computed(r).adjustedSde ?? num(r.sde)], ['EBITDA', r => computed(r).adjustedEbitda ?? num(r.ebitda)],
    ['NOI', r => num(r.noi)], ['Net income', r => num(r.netIncome)]];
  const list = sortRows(rows.filter(r => r.year));
  const [name, value] = measures.find(([, get]) => list.some(r => get(r) != null)) || measures[0];
  return {name, data: list.map(r => ({year: periodTitle(r), revenue: num(r.revenue), earned: value(r)}))
    .filter(d => (d.revenue != null || d.earned != null) && Number.isFinite(d.revenue ?? 0) && Number.isFinite(d.earned ?? 0))};
}

// The short form of page 1 and the CIM page (D112): one line a period, with the kind of profit the broker knows.
export const PROFITS = [['sde', 'SDE'], ['ebitda', 'EBITDA / Adjusted EBITDA'], ['noi', 'Net operating income'], ['netIncome', 'Net profit']];
export const shortPeriod = (period, now = new Date()) => ({period: String(period), start: `${lastMonth(now).slice(0, 4)}-01`, end: lastMonth(now), revenue: null, profit: null, kind: 'sde'});
export const shortForm = (now = new Date()) => ({rows: [shortPeriod(now.getFullYear() - 1, now)], addbacks: []});
// Another period chosen on a line; an earlier few months start as the second half of last year.
export function choosePeriod(row, period, now = new Date()) {
  const months = period === PRIOR ? blankRow(PRIOR, now) : row.period === PRIOR ? {ytdStart: shortPeriod(period, now).start, ytdEnd: lastMonth(now)} : null;
  return {...row, period, ...(months ? {start: months.ytdStart, end: months.ytdEnd} : {})};
}
// The next line: the year before the earliest one, with the same kind of profit.
export function nextPeriod(form, now = new Date()) {
  const years = form.rows.map(r => Number(r.period)).filter(Boolean);
  return {...shortPeriod(years.length ? Math.min(...years) - 1 : now.getFullYear() - 1, now), kind: form.rows.at(-1)?.kind || 'sde'};
}
const typed = r => !empty(r.revenue) || !empty(r.profit);
const amountOf = v => { const text = String(v ?? '').replace(/[,$\s]/g, ''); return Number(text.replace(/^\((.*)\)$/, '-$1')) || 0; };
const addbackRow = (form, a) => form.rows.find(r => r.period === String(a.period) && typed(r)) || form.rows.find(typed);
// What is saved: null when nothing is typed. SDE is stated with its add-backs in it, so those are listed and not added again.
export function typedFinancials(form, now = new Date()) {
  const financials = form.rows.filter(typed).map(r => {
    const partial = [TTM, YTD, PRIOR].includes(r.period), row = blankRow(partial ? r.period : Number(r.period), now);
    if (r.period === TTM) row.ttmEnd = r.end || row.ttmEnd;
    if (isPart(row)) { row.ytdStart = r.start || row.ytdStart; row.ytdEnd = r.end || row.ytdEnd; }
    if (!empty(r.revenue)) row.revenue = r.revenue;
    if (!empty(r.profit)) row[r.kind] = r.profit;
    return row;
  });
  if (!financials.length) return null;
  const addbacks = form.addbacks.filter(a => !empty(a.description) && !empty(a.amount)).map(a => {
    const row = addbackRow(form, a), added = !empty(row.profit) && row.kind !== 'sde';
    return {period: row.period, description: a.description, amount: a.amount, appliesTo: row.kind === 'ebitda' ? 'ebitda' : 'sde', evidenceFileId: null, accepted: added};
  });
  return {financials: sortRows(financials), addbacks};
}
// Why it cannot be saved yet, in the broker's words; null when it can (or when nothing is typed).
export function typedProblem(form, now = new Date()) {
  const saved = typedFinancials(form, now);
  const half = form.addbacks.find(a => empty(a.description) !== empty(a.amount));
  if (half) return empty(half.amount) ? `Enter the amount of the add-back "${half.description}"` : 'Say what the add-back is for';
  if (!saved && form.addbacks.some(a => !empty(a.amount))) return 'Enter the revenue or the profit the add-backs belong to';
  return saved && headerProblem(saved.financials);
}
// Page 1 (D114): the deal needs financials to start. Any one thing is enough: a financial file, or one typed figure.
export const ADD_FINANCIALS = 'Add the financials: one file, or the revenue or profit of one period.';
export function startProblem(form, files = [], now = new Date()) {
  const wrong = typedProblem(form, now);
  if (wrong) return `Financials: ${wrong}`;
  return typedFinancials(form, now) || files.length ? null : ADD_FINANCIALS;
}
// What the add-backs do, one line a period that has some.
export function addbackResults(form) {
  const usd = n => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US');
  return form.rows.filter(typed).map(r => {
    const mine = form.addbacks.filter(a => !empty(a.description) && !empty(a.amount) && addbackRow(form, a) === r);
    if (!mine.length) return '';
    const sum = mine.reduce((all, a) => all + amountOf(a.amount), 0), when = periodTitle({year: r.period, ytdStart: r.start, ytdEnd: r.end});
    if (empty(r.profit)) return `${when}: enter the profit to add ${usd(sum)} to it.`;
    if (r.kind === 'sde') return `${when}: SDE stays ${usd(amountOf(r.profit))}. SDE normally includes its add-backs, so they are only listed.`;
    const name = {ebitda: 'EBITDA', noi: 'Net operating income', netIncome: 'Net profit'}[r.kind];
    return `${when}: ${name} ${usd(amountOf(r.profit))} + add-backs ${usd(sum)} = ${usd(amountOf(r.profit) + sum)}`;
  }).filter(Boolean);
}
// The deal's own "reported earnings": the profit of the latest line, when it is one.
export const reportedEarnings = form => { const last = sortRows(form.rows.filter(r => !empty(r.profit)).map(r => ({...r, year: r.period}))).at(-1); const n = last ? amountOf(last.profit) : 0; return n > 0 ? String(n) : ''; };

// Step 3 before the first CIM: where the financials stand.
export function cimFinancials(deal) {
  const review = deal?.financialReview || {}, reads = deal?.financialReads || {}, name = id => (deal?.files || []).find(f => f._id === id)?.name || 'your file';
  const ids = state => Object.keys(reads).filter(id => state.includes(reads[id]?.state));
  const unread = ids(['nothing', 'failed']).map(id => reads[id].notice).filter(Boolean);
  if (review.ready) return {state: 'used'};
  const reading = ids(['reading']).map(name);
  if (reading.length) return {state: 'reading', reading};
  if (review.status === 'ready') return {state: 'ready'};
  if ((deal?.financials || []).some(hasFigure)) return {state: 'blocked', reasons: review.reasons || []};
  return {state: 'none', unread};
}
// Beside a CIM: "2024, 2025 from sde.xlsx".
export function figuresUsed(deal) {
  const rows = (deal?.financials || []).filter(hasFigure), files = [...new Set(rows.flatMap(r => [r.sourceFileName]).filter(Boolean))];
  if (!deal?.financialReview?.ready || !rows.length) return null;
  const from = !files.length ? 'as entered' : `from ${files[0]}${files.length > 1 ? ` and ${files.length - 1} more` : ''}`;
  return {text: `${rows.map(periodTitle).join(', ')} ${from}`, checks: (deal.financialReview.warnings || []).length};
}
