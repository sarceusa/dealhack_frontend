// The pager's page numbers: the first page, the last page, the current one and its neighbours; a longer gap is "…"
// (a gap of one page shows that page, as "…" would hide no more than the number itself).
export function pageWindow(page, pages) {
  if (pages <= 7) return Array.from({length: pages}, (_, i) => i + 1);  // a short list: every page
  const keep = new Set([1, pages, page - 1, page, page + 1].filter(n => n >= 1 && n <= pages));
  const sorted = [...keep].sort((a, b) => a - b), out = [];
  sorted.forEach((n, i) => {
    const gap = i ? n - sorted[i - 1] : 0;
    if (gap === 2) out.push(n - 1);
    else if (gap > 2) out.push('…');
    out.push(n);
  });
  return out;
}

// One page of a list: its rows, the page shown (a page past the end, e.g. after a filter, shows the last one) and
// the number of pages.
export const PAGE_SIZE = 10;
export function pageSlice(items, page, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil((items || []).length / size)), shown = Math.min(Math.max(1, page), pages);
  const list = items || [], rows = list.slice((shown - 1) * size, shown * size);
  // from/to/total for "Showing 11–16 of 16"; missing: blank rows a short last page adds so the pager stays in place.
  return {rows, page: shown, pages, from: list.length ? (shown - 1) * size + 1 : 0, to: (shown - 1) * size + rows.length,
    total: list.length, missing: pages > 1 ? size - rows.length : 0};
}
