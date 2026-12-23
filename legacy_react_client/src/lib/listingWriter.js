// Step 4's AI writer and "Ask AI to change" box (backend/collateral/listing_writer.py): what the page says while the
// writer works, the button's label, and the text the AI box sends and applies.

// The Company Overview sections when the deal payload has none (it always sends them for the deal's business type).
export const DEFAULT_SECTIONS = [
  {key: 'intro', label: 'Intro', required: false},
  {key: 'businessModel', label: 'Business Model', required: false},
  {key: 'sbaFinancing', label: 'SBA Financing', required: false},
  {key: 'digitalMarketing', label: 'Digital Marketing & Traffic', required: true},
  {key: 'operations', label: 'Operations', required: true},
  {key: 'growthOpportunities', label: 'Growth Opportunities', required: true},
  {key: 'brokerTakeaways', label: 'Broker Takeaways', required: true},
  {key: 'summary', label: 'Summary', required: true},
];

export function listingSections(listings) {
  return listings?.sections?.length ? listings.sections : DEFAULT_SECTIONS;
}

const STEPS = {
  queued: 'Waiting to start',
  reading: 'Reading the approved CIM',
  marketplace: 'Writing the Marketplace description and titles',
  overview: 'Writing the Company Overview',
  saving: 'Saving the draft',
};

// {tone, busy, title, text} for the notice above the editor, or null when there is nothing to say.
export function writerNotice(writer, {aiDraft} = {}) {
  const state = writer?.state;
  if (state === 'queued' || state === 'running') {
    return {tone: 'info', busy: true, title: STEPS[state === 'queued' ? 'queued' : writer.step] || 'Writing the draft',
      text: 'The AI writes the Marketplace description, the titles and the Company Overview from the approved CIM. This page updates by itself.'};
  }
  if (state === 'failed' || state === 'blocked') {
    // The server's message may start with the same words as the title: say them once.
    const text = String(writer.message || '').replace(/^The listing draft could not be written[.:]\s*/i, '');
    return {tone: 'error', busy: false, title: 'The listing draft could not be written.', text};
  }
  if (state === 'done' && aiDraft) return {tone: 'info', busy: false, title: 'AI draft', text: writer.message || ''};
  return null;
}

const filled = value => String(value || '').trim() !== '';

// The end of a writer run that this page saw happen, as a notification (once): the previous state was queued or running.
export function writerToast(previous, writer) {
  if (!['queued', 'running'].includes(previous)) return null;
  if (writer?.state === 'done') return {tone: 'success', text: 'The listing draft is written. Review it before approval.'};
  if (['failed', 'blocked'].includes(writer?.state)) {
    return {tone: 'error', text: `The listing draft could not be written. ${writer.message || ''}`.trim()};
  }
  return null;
}

// After a failed or blocked run the dock's generate button is the retry (the alert above the document has no button).
export function generateLabel(listings, writer) {
  if (['failed', 'blocked'].includes(writer?.state)) return 'Try again';
  const text = filled(listings?.marketplace) || filled(listings?.websiteTitle)
    || Object.values(listings?.overview || {}).some(filled);
  return text ? 'Regenerate draft' : 'GENERATE LISTING CONTENT';
}

export function editTargets(sections) {
  return [{value: 'marketplace', label: 'Marketplace description'}, {value: 'titles', label: 'Titles'},
    ...sections.map(s => ({value: s.key, label: `Overview: ${s.label}`}))];
}

const TITLES = ['websiteTitle', 'bbsTitle', 'bbsSubtitle'];

export function editSource(l, target) {
  if (target === 'marketplace') return l.marketplace || '';
  if (target === 'titles') return Object.fromEntries(TITLES.map(k => [k, l[k] || '']));
  return l.overview?.[target] || '';
}

// The editor's values with the AI's preview applied (the editor then autosaves them).
export function applyPreview(l, target, preview) {
  if (target === 'marketplace') return {...l, marketplace: preview.marketplace};
  if (target === 'titles') return {...l, ...Object.fromEntries(TITLES.map(k => [k, preview[k] ?? l[k]]))};
  return {...l, overview: {...l.overview, [target]: preview[target]}};
}
