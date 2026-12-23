// The deals Home lists under "Continue an active deal" (D100): the most recently updated ones, newest first, so the
// table is short enough to show whole (no scrollbar of its own inside the page's). My deals lists them all.
export const HOME_DEALS = 8;

const time = d => { const t = Date.parse(d?.updatedAt || ''); return Number.isNaN(t) ? -Infinity : t; };

export function recentDeals(deals, n = HOME_DEALS) {
  return [...(deals || [])].sort((a, b) => time(b) - time(a)).slice(0, n);
}
