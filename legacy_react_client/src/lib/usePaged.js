import {useLayoutEffect,useRef,useState} from 'react';
import {pageSlice, PAGE_SIZE} from './pagination.js';
import {packPages, freeHeight, fillHeight, measure, headHeight} from './fitRows.js';

// A long list shown a page at a time (no long page to scroll): {rows, page, pages, setPage} for <Pagination>.
export function usePaged(items, size = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  return {...pageSlice(items, page, size), setPage};
}

// The rows of a paged list element: table body rows, or the element's own children (a header row and blank rows
// left out).
function rowsOf(el) {
  const body = el.querySelector('tbody');
  const rows = body ? [...body.children] : [...el.children];
  return rows.filter(r => !r.classList.contains('blank-row') && !r.classList.contains('records-head'));
}

// What a list holds, by its items' keys: a list rebuilt with the same items (new objects each render) is the same list.
const keyOf = (x, i) => (x !== null && typeof x === 'object' ? x.key ?? x._id ?? x.id ?? x.code ?? x.task ?? i : x ?? i);
const signature = list => `${list.length}:${list.map(keyOf).join('\u0001')}`;
const SCROLLBAR = 20;  // a width change this small is a scrollbar coming or going: the rows keep their measured heights
const SAFETY = 4;  // px kept free under the rows: borders and rounding the row measurement does not see
const SLACK_MOST = 300;  // the most the free height is lowered to take off an overflow the measurement missed

// A table's columns keep the widths they had with every row laid out (as shares of the table's width), so each page has the same columns, the same
// heading height and the rows the heights they were measured at (an automatic table sizes its columns by the rows it
// shows). Cleared before measuring again.
function freezeColumns(el, frozen) {
  const cells = [...(el.querySelector('thead tr')?.children || [])];
  if (!frozen) { cells.forEach(c => { c.style.width = ''; c.style.boxSizing = ''; }); return; }
  const widths = cells.map(c => c.getBoundingClientRect().width), total = widths.reduce((n, w) => n + w, 0);
  if (total > 0) cells.forEach((c, i) => { c.style.boxSizing = 'border-box'; c.style.width = `${(widths[i] / total * 100).toFixed(3)}%`; });
}

// How far the scrolling main area (or the window on narrow screens) runs past the screen.
function overflow(el) {
  const main = el.closest('.main-area');
  if (main && /(auto|scroll)/.test(getComputedStyle(main).overflowY)) return main.scrollHeight - main.clientHeight;
  return document.documentElement.scrollHeight - window.innerHeight;
}

// The room each row takes: from its top to the next row's top (so a gap or margin between rows counts), the last row
// its own height.
function spans(rows) {
  const boxes = rows.map(r => r.getBoundingClientRect());
  return boxes.map((b, i) => {
    const step = i + 1 < boxes.length ? boxes[i + 1].top - b.top : 0;
    return step >= b.height ? step : b.height;
  });
}  // every row laid out at the list's width, without making the page longer

// A paged list sized to the screen (D73, D92). Every row is measured once (the whole list is laid out before the screen
// is painted) and the pages are packed by the rows' real heights (fitRows.packPages): each page fills the space above
// the pager, a tall row ends its own page early instead of shrinking every page, and turning the page never changes
// the page sizes. Measured again when the list's items or its width change; packed again when the screen's height
// changes. A list on a hidden tab is measured when it is shown.
// `fixed` sets the page size instead (no measuring); `min` is the fewest rows on a page. Returns the pager state plus
// `ref` (on the list element) and `style` (the fullest page's height while there are several pages, so the pager stays
// put on a shorter last page).
export function useFitPaged(items, {fallback = PAGE_SIZE, min = 3, fixed = 0} = {}) {
  const list = items || [], sig = signature(list);
  const ref = useRef(null), heights = useRef([]), slack = useRef(0), fresh = useRef(0), shownHeight = useRef(0), resized = useRef(false), checked = useRef(0), regrown = useRef(0);
  const [packed, setPacked] = useState(null), [width, setWidth] = useState(0), [, setTick] = useState(0), [page, setPage] = useState(1);
  const sized = usePaged(list, fixed || fallback);
  const all = !fixed && (!packed || packed.sig !== sig || Math.abs(packed.width - width) > SCROLLBAR);
  const pages = !fixed && !all ? packed.pages : null, count = pages ? pages.length : 1;
  const shown = Math.min(Math.max(1, page), count);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fixed) return;
    const m = measure(el);
    if (!m) return;  // hidden (an inactive tab): measured when it is shown
    const free = Math.max(0, freeHeight(m) - SAFETY - slack.current), head = headHeight(el), now = el.clientWidth;
    const pack = (hs, room = free) => {
      const p = packPages(hs, room, min) || [[0, hs.length]];
      const tallest = Math.max(0, ...p.map(([a, b]) => hs.slice(a, b).reduce((n, h) => n + h, 0)));
      setPacked({sig, width: now, free: room, head, pages: p, tallest});
    };
    if (all) {
      freezeColumns(el, false);
      const measured = spans(rowsOf(el).slice(0, list.length));
      freezeColumns(el, true);
      const usual = measured.length ? [...measured].sort((a, b) => a - b)[measured.length >> 1] : 0;
      heights.current = list.map((_, i) => measured[i] ?? usual);
      if (now !== width) setWidth(now);
      fresh.current = 3;  // up to three corrections of an overflow the measurement missed
      checked.current = 0;
      pack(heights.current);
      return;
    }
    // A page on screen: packed again only when the window was resized and the free space changed; what a page shows
    // does not repack the pages (a row that grows on screen keeps its page). The first time a page is shown after
    // packing, an overflow the measurement missed (a gap, a margin) lowers the free height and the pages are packed again
    // before the screen is painted (three times at most each time, and the free height only ever goes down).
    shownHeight.current = el.offsetHeight;
    if (resized.current) {
      resized.current = false;
      if (Math.abs(free - packed.free) > 1) { pack(heights.current); return; }
    }
    // Rows taller than when they were measured (what they show arrived after the first drawing, such as the brand
    // choices of the users list): when the page now runs past the screen, every row is measured again (three times in a
    // row at most).
    const over = overflow(el);
    if (over <= 2) regrown.current = 0;
    else if (regrown.current < 3) {
      const [start] = packed.pages[shown - 1];
      if (spans(rowsOf(el)).some((h, i) => h > (heights.current[start + i] ?? h) + 2)) {
        regrown.current += 1;
        setPacked(p => p && {...p, sig: null});
        return;
      }
    }
    if (checked.current !== shown) { checked.current = shown; fresh.current = Math.max(fresh.current, 1); }
    if (fresh.current > 0) {
      const over = count > 1 ? overflow(el) : 0;
      fresh.current = over > 0 ? fresh.current - 1 : 0;
      if (over > 0 && slack.current + over <= SLACK_MOST) { slack.current += over; pack(heights.current, Math.max(0, free - over)); }
    }
  });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fixed || typeof ResizeObserver === 'undefined') return undefined;
    // The list's own size: a new width is measured again (a hidden tab being shown counts). The window's or the main
    // area's size: the free space is checked again.
    const own = () => { setTick(t => t + 1); if (el.getClientRects().length && el.clientWidth !== width) setWidth(el.clientWidth); };
    const screen = () => { resized.current = true; own(); };
    const ro = new ResizeObserver(own), mo = new ResizeObserver(screen), main = el.closest('.main-area');
    ro.observe(el);
    if (main) mo.observe(main);
    window.addEventListener('resize', screen);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', screen); };
  }, [fixed, width, ref.current]);
  if (fixed) return {...sized, ref, style: undefined};
  // While measuring, every row is laid out at the list's width inside the list's current height (so the page, and
  // whether it shows a scrollbar, do not change).
  const measuring = {height: shownHeight.current || 0, overflow: 'hidden'};
  if (all) return {rows: list, page: 1, pages: 1, from: list.length ? 1 : 0, to: list.length, total: list.length, setPage, ref, style: measuring};
  const [a, b] = pages[shown - 1];
  const style = count > 1 ? {minHeight: packed.head + packed.tallest, alignContent: 'start'} : undefined;
  return {rows: list.slice(a, b), page: shown, pages: count, from: list.length ? a + 1 : 0, to: b, total: list.length, setPage, ref, style};
}

// A list without pages that scrolls inside itself: its height is what is left of the screen (fitRows.fillHeight),
// kept up to date as the window and the page around it change. With `exact` the list always takes that height, however
// few rows it shows (the Deal folders list keeps one size while a search narrows it, D100). With `parent` the room is
// measured from the list's parent (a list in a grid column: the column beside it is not below it).
export function useFillHeight(min = 240, {exact = false, parent = false} = {}) {
  const ref = useRef(null), [height, setHeight] = useState(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const run = () => { const h = fillHeight(measure(parent ? el.parentElement : el), min); if (h && h !== height) setHeight(h); };
    run();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(run), main = el.closest('.main-area');
    if (main) ro.observe(main);
    window.addEventListener('resize', run);
    return () => { ro.disconnect(); window.removeEventListener('resize', run); };
  }, [height, min, parent]);
  return {ref, height, style: height ? (exact ? {height, maxHeight: 'none'} : {maxHeight: height}) : undefined};
}
