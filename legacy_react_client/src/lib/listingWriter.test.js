// node --test: Step 4's AI writer and "Ask AI to change" box (backend/collateral/listing_writer.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SECTIONS, listingSections, writerNotice, generateLabel, editTargets, editSource, applyPreview} from './listingWriter.js';

const sections = [{key: 'intro', label: 'Intro', required: false}, {key: 'digitalMarketing', label: 'Marketing & Customers', required: false},
  {key: 'summary', label: 'Summary', required: true}];

test('the Overview sections come from the deal (they differ for traditional businesses), with a default', () => {
  assert.deepEqual(listingSections({sections}), sections);
  assert.deepEqual(listingSections({}), DEFAULT_SECTIONS);
  assert.equal(DEFAULT_SECTIONS[0].key, 'intro');
  assert.equal(DEFAULT_SECTIONS.find(s => s.key === 'businessModel').required, false);
});

test('while the writer works the page names the step and keeps the editor closed', () => {
  assert.deepEqual(writerNotice({state: 'queued'}, {}), {tone: 'info', busy: true, title: 'Waiting to start',
    text: 'The AI writes the Marketplace description, the titles and the Company Overview from the approved CIM. This page updates by itself.'});
  assert.equal(writerNotice({state: 'running', step: 'marketplace'}, {}).title, 'Writing the Marketplace description and titles');
  assert.equal(writerNotice({state: 'running', step: 'overview'}, {}).title, 'Writing the Company Overview');
  assert.equal(writerNotice({state: 'running', step: 'reading'}, {}).title, 'Reading the approved CIM');
});

test('a failure shows the reason; a finished draft is announced only while it is the untouched AI text', () => {
  assert.deepEqual(writerNotice({state: 'failed', message: 'The listing draft could not be written: x'}, {}),
    {tone: 'error', busy: false, title: 'The listing draft could not be written.', text: 'The listing draft could not be written: x'});
  assert.equal(writerNotice({state: 'blocked', message: 'Rate limit'}, {}).tone, 'error');
  assert.deepEqual(writerNotice({state: 'done', message: 'Review and edit it.'}, {aiDraft: true}),
    {tone: 'info', busy: false, title: 'AI draft', text: 'Review and edit it.'});
  assert.equal(writerNotice({state: 'done', message: 'Review and edit it.'}, {aiDraft: false}), null);
  assert.equal(writerNotice({state: 'off'}, {}), null);
  assert.equal(writerNotice(undefined, {}), null);
});

test('the button says GENERATE LISTING CONTENT until there is text, then Regenerate draft', () => {
  assert.equal(generateLabel({marketplace: '', overview: {}, websiteTitle: ''}), 'GENERATE LISTING CONTENT');
  assert.equal(generateLabel({marketplace: ' ', overview: {summary: ''}}), 'GENERATE LISTING CONTENT');
  assert.equal(generateLabel({marketplace: 'Text', overview: {}}), 'Regenerate draft');
  assert.equal(generateLabel({marketplace: '', overview: {summary: 'A summary'}}), 'Regenerate draft');
});

test('the AI box can change the Marketplace, the titles or one Overview section', () => {
  assert.deepEqual(editTargets(sections), [{value: 'marketplace', label: 'Marketplace description'},
    {value: 'titles', label: 'Titles'}, {value: 'intro', label: 'Overview: Intro'},
    {value: 'digitalMarketing', label: 'Overview: Marketing & Customers'}, {value: 'summary', label: 'Overview: Summary'}]);
});

test('it sends the current text of the target and applies the preview to the editor only', () => {
  const l = {marketplace: 'M', overview: {summary: 'S', intro: 'I'}, websiteTitle: 'W', bbsTitle: 'B', bbsSubtitle: 'U'};
  assert.equal(editSource(l, 'marketplace'), 'M');
  assert.equal(editSource(l, 'summary'), 'S');
  assert.equal(editSource({...l, overview: {}}, 'operations'), '');
  assert.deepEqual(editSource(l, 'titles'), {websiteTitle: 'W', bbsTitle: 'B', bbsSubtitle: 'U'});
  assert.deepEqual(applyPreview(l, 'marketplace', {marketplace: 'M2'}), {...l, marketplace: 'M2'});
  assert.deepEqual(applyPreview(l, 'summary', {summary: 'S2'}), {...l, overview: {summary: 'S2', intro: 'I'}});
  assert.deepEqual(applyPreview(l, 'titles', {websiteTitle: 'W2', bbsTitle: 'B2', bbsSubtitle: 'U2'}),
    {...l, websiteTitle: 'W2', bbsTitle: 'B2', bbsSubtitle: 'U2'});
  assert.deepEqual(l.overview, {summary: 'S', intro: 'I'});  // the original is not changed
});
