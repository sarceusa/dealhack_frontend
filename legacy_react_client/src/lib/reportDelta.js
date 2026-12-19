// The month-over-month change on a monthly report card (COST-10). better: 'lower' | 'higher' | null (no judgement).
export function delta(value, fmt, better, prev) {
  if (value == null) return {text: `No ${prev} figure`, dir: null, tone: 'neutral'};
  if (value === 0) return {text: `Same as ${prev}`, dir: 'flat', tone: 'neutral'};
  const dir = value > 0 ? 'up' : 'down';
  const tone = !better ? 'neutral' : (dir === 'down') === (better === 'lower') ? 'good' : 'bad';
  return {text: `${fmt(Math.abs(value))} vs ${prev}`, dir, tone};
}
