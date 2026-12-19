import {useLayoutEffect,useRef,useState} from 'react';
import {pageSlice, PAGE_SIZE} from './pagination.js';
import {rowsThatFit, freeHeight, fillHeight, measure, headHeight} from './fitRows.js';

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

// A paged list sized to the screen (D73): as many rows as fit below what is above the list, so there is no page
// scroll and no empty band above the pager. Measured again when the window or the page changes size and when a
// hidden tab is shown. `fixed` turns the measuring off (a set page size); `fallback` is the size used before the first measurement; `min` the fewest rows shown.
// Returns the pager state plus `ref` (on the list element) and `style` (a full page's height while there are
// several pages, so the pager stays put on a short last page).
export function useFitPaged(items, {fallback = PAGE_SIZE, min = 3, fixed = 0} = {}) {
  const ref = useRef(null), rowHeight = useRef(0), [measured, setSize] = useState(fallback), size = fixed || measured;
  const pg = usePaged(items, size);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fixed) return undefined;
    const run = () => {
      const m = measure(el);
      if (!m) return;
      // The tallest row seen: rows are clamped to two lines, so this settles after a page or two. Only a full page is
      // measured: on a shorter last page the list keeps its height and its rows could look taller than they are, which
      // would shrink the pages, add pages and stretch the rows further.
      const shown = rowsOf(el);
      if (shown.length >= size || pg.pages <= 1) for (const r of shown) rowHeight.current = Math.max(rowHeight.current, r.offsetHeight);
      const n = rowsThatFit(freeHeight(m), rowHeight.current, min);
      if (n && n !== size) setSize(n);
    };
    run();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(run), main = el.closest('.main-area');
    ro.observe(el);
    if (main) ro.observe(main);
    window.addEventListener('resize', run);
    return () => { ro.disconnect(); window.removeEventListener('resize', run); };
  }, [size, items, min, fixed, pg.page]);
  const head = ref.current ? headHeight(ref.current) : 0;
  const style = pg.pages > 1 && rowHeight.current ? {minHeight: head + size * rowHeight.current} : undefined;
  return {...pg, ref, style};
}

// A list without pages that scrolls inside itself: its height is what is left of the screen (fitRows.fillHeight),
// kept up to date as the window and the page around it change.
export function useFillHeight(min = 240) {
  const ref = useRef(null), [height, setHeight] = useState(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const run = () => { const h = fillHeight(measure(el), min); if (h && h !== height) setHeight(h); };
    run();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(run), main = el.closest('.main-area');
    if (main) ro.observe(main);
    window.addEventListener('resize', run);
    return () => { ro.disconnect(); window.removeEventListener('resize', run); };
  }, [height, min]);
  return {ref, style: height ? {maxHeight: height} : undefined};
}
