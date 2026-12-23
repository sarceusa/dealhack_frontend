// CIM pages on the client. Mirrors backend/collateral/blocks.py: a page is {title, body, key?, section?, layout?,
// blocks?, headline?, researchItemIds?}; empty fields are left out so sending an unchanged page back is not a change.
// The headline is the takeaway line the AI writer puts under a text page's title; researchItemIds are the verified
// research findings the page cites (kept so approval can check they are still verified).
export const BLOCK_NAMES = {text: 'Text', bullets: 'Bullet list', kpis: 'Key figures', table: 'Table', chart: 'Chart', image: 'Picture',
  qa: 'Questions & answers', exhibit: 'Exhibit'};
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
  // A composed page (D85): its template, the line under its title and whether its cards are numbered.
  if (page.template) {
    out.template = page.template;
    if (page.lede) out.lede = page.lede;
    if (page.numbered) out.numbered = true;
    if (page.estimates) out.estimates = true;
  }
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

// How an exhibit's stored names read on the screen (the rest are plain words already).
const WORDS = {profitShare: 'share of gross profit', profit: 'gross profit', area: 'square feet', low: 'from', high: 'to', return: 'sales per dollar'};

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
    case 'exhibit':
      for (const row of block.data?.rows || block.data?.items || []) {
        const {name, label, place, state, ...rest} = row;
        lines.push(`${name || label || place || ''}: ${Object.entries(rest).map(([k, v]) => `${WORDS[k] || k} ${typeof v === 'number' ? v.toLocaleString('en-US') : v}`).join(', ')}`);
      }
      if (block.note) lines.push(block.note);
      break;
    default: if (block.caption) lines.push(block.caption);
  }
  return lines;
}

// A page whose figures come from the approved financial review: they are changed there, never on the page.
export const financialPage = page => !!page?.blocks?.some(b => b.source === 'financials');

export function blockSummary(block) {
  const name = BLOCK_NAMES[block.type] || block.type;
  const kind = block.type === 'chart' && block.chartType ? `${name} (${block.chartType})` : name;
  return SOURCE_NAMES[block.source] ? `${kind} · from ${SOURCE_NAMES[block.source]}` : kind;
}

// Pictures (collateral/images.py): placed by page key ('key:<key>'), so a picture follows its page when pages move;
// a page without a key by number ('page:<n>').
export const placementValue = (pages, index) => (pages[index]?.key ? `key:${pages[index].key}` : `page:${index + 1}`);

// Every place a picture can go: the cover, the company's logo, a text page and, where a buyer wants to see more than one (the
// products, the sites), that page's second to fourth picture (mirrors collateral.images: '#2' to '#4').
const SEVERAL = new Set(['products-services', 'operations-team', 'suppliers-inventory']);
// `slides` ({page number: slide number}, slideNumbers) names a page by the slide the viewer shows, as "Slide 11 · Operations & Team".
export function picturePlaces(pages, slides = null) {
  const places = [['cover', 'Cover'], ['logo', 'Company logo (cover and page heads)']];
  pages.forEach((page, i) => {
    if (!takesPicture(page)) return;
    const where = placeName(i + 1, slides), value = placementValue(pages, i);
    const name = `${where[0].toUpperCase()}${where.slice(1)}${page.title ? ` · ${page.title}` : ''}`;
    places.push([value, name]);
    if (SEVERAL.has(page.key)) for (const n of [2, 3, 4]) places.push([`${value}#${n}`, `${name}, picture ${n}`]);
  });
  return places;
}

export function placedPage(pages, placement) {
  const use = String(placement || '').replace(/#[2-4]$/, '');
  if (use.startsWith('key:')) {
    const index = pages.findIndex(p => p.key === use.slice(4));
    return index < 0 ? null : index + 1;
  }
  const match = /^page:(\d+)$/.exec(use);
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

// A request for the whole CIM that only says "make it again" ("remake again", "regenerate the whole CIM"): a revision
// changes the text of pages, so REGENERATE CIM writes the CIM again from the current inputs instead.
const AGAIN = '(?:\\s+(?:it|this|that|all|everything|the|whole|entire|full|new|cim|document|pages?|version|again|from|scratch|now|please))*';
const REMAKE = new RegExp(`^(?:please\\s+)?(?:re-?(?:make|build|generate|create|write|do)${AGAIN}|(?:make|build|generate|create|write|do)${AGAIN}\\s+again)[\\s.!]*$`, 'i');
export const remakeRequest = q => !q?.page && REMAKE.test(String(q?.text || '').trim());

// Every rendered slide of the saved version, in order (D91): the cover, notice and contents, each page and its continuation
// slides, the brokerage's page and the appendix. While pages are edited and unsaved, or for a version rendered before slides
// were kept, one entry a page.
export function slideRail(cim, pages) {
  const slides = samePages(pages, cim?.pages) && cim?.slides?.length ? cim.slides : null;
  if (!slides) return pages.map((p, i) => ({label: p.title || 'Untitled', page: i + 1, fileId: renderedSlide(pages, cim?.pages, i), section: p.section || '', kind: 'page'}));
  let section = 'Opening';
  return slides.map(s => {
    if (s.page) section = pages[s.page - 1]?.section || section;
    else if (s.kind === 'about') section = 'About';
    return {label: s.label, page: s.page || null, fileId: s.fileId, section, kind: s.kind};
  });
}

// {page number: number of its first slide} in the saved version, the numbers the viewer shows ("Slide 8 of 25"); null while
// pages are edited and unsaved, or for a version rendered before slides were kept (then pages go by their own number).
export function slideNumbers(cim, pages) {
  if (!cim?.slides?.length || !samePages(pages, cim.pages)) return null;
  const first = {};
  cim.slides.forEach((s, i) => { if (s.page && !first[s.page]) first[s.page] = i + 1; });
  return first;
}
export const placeName = (page, slides) => (slides?.[page] ? `slide ${slides[page]}` : `page ${page}`);

// Where a slide without a page of its own is changed.
export function slideHint(slide) {
  if (!slide || slide.page) return '';
  if (slide.kind === 'cover') return 'The cover is drawn from the Executive Summary page, the financials and the brand: edit them there.';
  if (slide.kind === 'contents') return 'The contents list the sections and page titles: it follows them.';
  return 'This slide comes from the brand: the owner edits it in Owner → Brands → CIM text.';
}
