// The interview's block kinds, in one place (mirrors backend/interviews/blocks.py).
// question: a text answer. table: rows under columns (answer = JSON rows). chart: a table drawn as a chart.
// note: guidance for the seller, nothing to answer. image: a picture with a caption, nothing to answer.
export const BLOCK_KINDS = ['question', 'note', 'table', 'chart', 'image'];
export const ANSWERABLE_KINDS = ['question', 'table', 'chart'];
export const TABULAR_KINDS = ['table', 'chart'];
export const CAPTION_OPTIONAL_KINDS = ['chart', 'image'];

export const isAnswerable = kind => ANSWERABLE_KINDS.includes(kind || 'question');
export const isTabular = kind => TABULAR_KINDS.includes(kind);
// The editor saves a row once it has text; a picture or chart is saved without a caption (its content is the point).
export const isSaveable = q => !!q.text?.trim() || CAPTION_OPTIONAL_KINDS.includes(q.kind);
// A row Save would leave out although it holds something: a table (its text tells the seller what to fill in) or an
// answered row with no text. Save asks for the text instead of dropping it.
export const needsText = q => !isSaveable(q) && (q.kind === 'table' || !!q.answer?.trim());
