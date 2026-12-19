// CIM pages on the client. Mirrors backend/collateral/blocks.py: a page is {title, body, key?, section?, layout?,
// blocks?, headline?, researchItemIds?}; empty fields are left out so sending an unchanged page back is not a change.
// The headline is the takeaway line the AI writer puts under a text page's title; researchItemIds are the verified
// research findings the page cites (kept so approval can check they are still verified).
export const BLOCK_NAMES = {text: 'Text', bullets: 'Bullet list', kpis: 'Key figures', table: 'Table', chart: 'Chart', image: 'Picture',
  qa: 'Questions & answers'};
const SOURCE_NAMES = {financials: 'the approved financials', interview: 'the Seller Interview'};
const SYMBOLS = {USD: '$', CAD: '$', AUD: '$', MXN: '$', EUR: '€', GBP: '£'};

export function pageFields(page) {
  const out = {title: page.title || '', body: page.body || ''};
  if (page.key) out.key = page.key;
  if (page.section) out.section = page.section;
  if (page.layout) out.layout = page.layout;
  if (page.blocks?.length) out.blocks = page.blocks;
  if (page.headline) out.headline = page.headline;
  if (page.researchItemIds?.length) out.researchItemIds = page.researchItemIds;
  if (page.points?.length) out.points = page.points;
  if (page.snapshot?.length) out.snapshot = page.snapshot;
  if (page.sourcesNote) out.sourcesNote = page.sourcesNote;
  return out;
}

// Numbered points (Key Investment Highlights, Growth Opportunities) and the Executive Summary's company snapshot are
// edited as lines: "Title: text" and "Label: value" (D79). The slide numbers the points itself.
const MARK = /^\s*(?:[-*•▪●–]|\d+[.)])\s+/;
export const pointsText = points => (points || []).map(p => p.text ? `${p.title}: ${p.text}` : p.title).join('\n');
export function pointsFromText(text) {
  return String(text || '').split('\n').map(l => l.replace(MARK, '').trim()).filter(Boolean).slice(0, 6).map(line => {
    const at = line.indexOf(': ');
    return at < 0 ? {title: line, text: ''} : {title: line.slice(0, at).trim(), text: line.slice(at + 2).trim()};
  });
}
export const snapshotText = rows => (rows || []).map(([label, value]) => `${label}: ${value}`).join('\n');
export function snapshotFromText(text) {
  return String(text || '').split('\n').map(l => l.trim()).filter(l => l.includes(': ')).slice(0, 9)
    .map(l => { const at = l.indexOf(': '); return [l.slice(0, at).trim(), l.slice(at + 2).trim()]; })
    .filter(([label, value]) => label && value);
}

export const samePages = (a, b) => JSON.stringify((a || []).map(pageFields)) === JSON.stringify((b || []).map(pageFields));

// The rendered slide of page `index`, from the saved version (`saved`, the server's pages): the local copy may have been
// taken before the render finished. None while the local pages have unsaved edits, as the picture would show old text.
export const renderedSlide = (pages, saved, index) => (samePages(pages, saved) && saved?.[index]?.renderFileId) || null;

function plain(value, format, currency) {
  if (value === null || value === undefined) return 'n/a';
  if (format === 'money') return (SYMBOLS[currency || 'USD'] ?? '') + Math.round(value).toLocaleString('en-US');
  if (format === 'percent') return `${value}%`;
  return value.toLocaleString('en-US');
}

export function blockLines(block) {
  const lines = block.title ? [block.title] : [];
  switch (block.type) {
    case 'text': lines.push(block.text); break;
    case 'bullets': lines.push(...block.items.map(i => `• ${i}`)); break;
    case 'kpis': lines.push(block.items.map(i => `${i.label}: ${i.value}`).join('   ')); break;
    case 'table': lines.push(block.columns.join(' | '), ...block.rows.map(r => r.join(' | '))); break;
    case 'chart':
      for (const s of block.series) lines.push(`${s.name}: ${block.categories.map((c, i) => `${c} ${plain(s.values[i], block.format, block.currency)}`).join(', ')}`);
      break;
    case 'qa': for (const item of block.items) lines.push(`Q: ${item.question}`, `A: ${item.answer}`); break;
    default: if (block.caption) lines.push(block.caption);
  }
  return lines;
}

export function blockSummary(block) {
  const name = BLOCK_NAMES[block.type] || block.type;
  const kind = block.type === 'chart' && block.chartType ? `${name} (${block.chartType})` : name;
  return SOURCE_NAMES[block.source] ? `${kind} · from ${SOURCE_NAMES[block.source]}` : kind;
}

// Pictures (collateral/images.py): placed by page key ('key:<key>'), so a picture follows its page when pages move;
// a page without a key by number ('page:<n>').
export const placementValue = (pages, index) => (pages[index]?.key ? `key:${pages[index].key}` : `page:${index + 1}`);

export function placedPage(pages, use) {
  if (use?.startsWith('key:')) {
    const index = pages.findIndex(p => p.key === use.slice(4));
    return index < 0 ? null : index + 1;
  }
  const match = /^page:(\d+)$/.exec(use || '');
  return match && +match[1] >= 1 && +match[1] <= pages.length ? +match[1] : null;
}

// How the deck draws a page (collateral/pptx_builder.py _layout): its own layout when its blocks allow it, else
// inferred from the blocks. Only a page drawn as text has room for a picture.
export function drawnAs(page) {
  const layout = page.layout || '', types = (page.blocks || []).map(b => b.type);
  if (layout === 'divider') return 'divider';
  if (layout === 'qa' || types.includes('qa')) return 'qa';
  for (const kind of ['kpis', 'table', 'chart']) if (layout === kind && types.includes(kind)) return kind;
  if (!layout) for (const kind of ['kpis', 'table', 'chart']) if (types.includes(kind)) return kind;
  return 'text';
}

export const takesPicture = page => drawnAs(page) === 'text';

export const revisionBody = q => ({instruction: q.text, page: q.page ?? null, ...(q.scope ? {scope: q.scope} : {})});

// A revision request about the pictures: revisions only rewrite text, so these go to the Images panel instead
// (mirrors collateral.cim.PICTURE_REQUEST).
const PICTURE = /\b(?:image|images|picture|pictures|photo|photos|photograph|img)\b/i;
export const pictureRequest = text => PICTURE.test(String(text || ''));
