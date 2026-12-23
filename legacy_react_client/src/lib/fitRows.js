// A paged list shows as many rows as fit the screen (D73): no page scroll and no empty band above the pager.
export const PAGER_RESERVE = 64; // the pager bar under the list (with its margins), kept free even when the list fits on one page
const CAP = 60;

// Whole rows that fit in `available` pixels; null when nothing has been measured yet (keep the current size).
export function rowsThatFit(available, rowHeight, min = 3) {
  if (!(available > 0) || !(rowHeight > 0)) return null;
  return Math.min(CAP, Math.max(min, Math.floor(available / rowHeight)));
}

// D92: the pages of a list whose rows were measured: [start, end) for each page, in order. Each page takes whole rows
// until the next one would not fit in `free` pixels, so one tall row ends its own page early instead of shrinking every
// page. A page holds at least `min` rows (and at least one, however tall) and at most CAP. Null while nothing is
// measured.
export function packPages(heights, free, min = 3) {
  if (!(free > 0)) return null;
  if (!heights.length) return [[0, 0]];
  const pages = [];
  for (let start = 0; start < heights.length;) {
    let end = start, used = 0;
    while (end < heights.length && end - start < CAP && (end - start < Math.max(1, min) || used + heights[end] <= free)) used += heights[end++];
    pages.push([start, end]);
    start = end;
  }
  return pages;
}

// The height left for the rows: the visible height less what sits above the list, what sits below it (the panel's
// padding, a footnote), the pager and the table head.
export function freeHeight({viewport, top, below, head = 0, pager}) {
  return Math.max(0, viewport - top - below - head - Math.max(pager || 0, PAGER_RESERVE));
}

// Browser only: the height of a list's header row (a table head, or a records list's header row).
export function headHeight(el) {
  return (el.querySelector('thead') || el.querySelector(':scope > .records-head'))?.offsetHeight || 0;
}

// Browser only: the measurements freeHeight needs for list element `el`, inside the scrolling main area (or the
// window on narrow screens). Null while the list is hidden (an inactive tab).
export function measure(el) {
  if (!el || !el.getClientRects().length) return null;
  const main = el.closest('.main-area'), scrolls = main && /(auto|scroll)/.test(getComputedStyle(main).overflowY);
  const viewTop = scrolls ? main.getBoundingClientRect().top : 0, viewport = scrolls ? main.clientHeight : window.innerHeight;
  const scrolled = scrolls ? main.scrollTop : window.scrollY;
  const top = el.getBoundingClientRect().top - viewTop + scrolled;
  // Below the list: the following siblings at each level up to the main area, and each parent's bottom padding and
  // border. The pager right after the list is left out (PAGER_RESERVE stands for it).
  let below = 0, pager = 0;
  for (let node = el; node && node !== main && node !== document.body; node = node.parentElement) {
    for (let s = node.nextElementSibling; s; s = s.nextElementSibling) {
      const cs = getComputedStyle(s);
      if (node === el && s.classList.contains('pagination')) { pager = s.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom); continue; }
      if (cs.position === 'absolute' || cs.position === 'fixed' || s.tagName === 'DIALOG') continue;
      below += s.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
    }
    if (node !== el) below += parseFloat(getComputedStyle(node).marginBottom) || 0;  // a container's own bottom margin
    const parent = node.parentElement;
    if (parent && parent !== main) {
      const ps = getComputedStyle(parent);
      below += parseFloat(ps.paddingBottom) + parseFloat(ps.borderBottomWidth);
    }
  }
  if (main) below += parseFloat(getComputedStyle(main).paddingBottom) || 0;
  return {viewport, top, below, head: headHeight(el), pager};
}

// The height a list that scrolls inside itself gets (no pages): what is left of the screen below its top, at least
// `min` px. `m` is measure(el); undefined while it cannot be measured.
export function fillHeight(m, min = 240) {
  if (!m) return undefined;
  return Math.max(min, Math.floor(m.viewport - m.top - m.below - 1));
}
