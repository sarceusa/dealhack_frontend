// node --test: CIM pages on the client (typed pages kept when saving; revision requests name their page).
import test from 'node:test';
import assert from 'node:assert/strict';
import {pageFields, samePages, blockLines, revisionBody, blockSummary, placementValue, placedPage, takesPicture, renderedSlide, financialPage, slideRail, slideHint, pointsText, pointsFromText, snapshotText, snapshotFromText, pictureRequest, remakeRequest, picturePlaces, slideNumbers, placeName} from './cimPages.js';

const typed = {title: 'Financial Snapshot', body: 'Two years.', key: 'snapshot', layout: 'kpis', renderFileId: 'f1',
  blocks: [{type: 'kpis', source: 'financials', items: [{label: 'Revenue', value: '$1.2M'}]}]};

test('saving keeps a page\'s key, layout and blocks, and leaves out render data and empty fields', () => {
  assert.deepEqual(pageFields(typed), {title: 'Financial Snapshot', body: 'Two years.', key: 'snapshot', layout: 'kpis', blocks: typed.blocks});
  assert.deepEqual(pageFields({title: 'Intro', body: '', key: '', layout: '', blocks: [], renderFileId: null}), {title: 'Intro', body: ''});
});

test('pages compare by their content, not by render data', () => {
  assert.equal(samePages([typed], [{...typed, renderFileId: 'other'}]), true);
  assert.equal(samePages([typed], [{...typed, body: 'Changed.'}]), false);
  assert.equal(samePages([typed], [{...typed, blocks: []}]), false);
});

test('blocks read as plain lines in the preview', () => {
  assert.deepEqual(blockLines({type: 'kpis', items: [{label: 'Revenue', value: '$1.2M'}, {label: 'SDE', value: '$400K'}]}),
    ['Revenue: $1.2M   SDE: $400K']);
  assert.deepEqual(blockLines({type: 'table', title: 'P&L', columns: ['Year', 'Revenue'], rows: [['2025', '$1.2M']]}),
    ['P&L', 'Year | Revenue', '2025 | $1.2M']);
  assert.deepEqual(blockLines({type: 'chart', format: 'money', categories: ['2024', '2025'], series: [{name: 'Revenue', values: [1000000, null]}]}),
    ['Revenue: 2024 $1,000,000, 2025 n/a']);
  assert.deepEqual(blockLines({type: 'bullets', items: ['One', 'Two']}), ['• One', '• Two']);
});

test('a block summary names the block and says when it comes from the financials', () => {
  assert.equal(blockSummary(typed.blocks[0]), 'Key figures · from the approved financials');
  assert.equal(blockSummary({type: 'chart', chartType: 'bar'}), 'Chart (bar)');
});

test('a page keeps its section, and pages compare by it', () => {
  const page = {title: 'Products', body: 'Gear.', key: 'products', section: 'Company Overview', slide: 4};
  assert.deepEqual(pageFields(page), {title: 'Products', body: 'Gear.', key: 'products', section: 'Company Overview'});
  assert.equal(samePages([page], [{...page, section: 'Appendix'}]), false);
});

test('the seller\'s answers read as Q and A lines, and money uses the chart\'s currency', () => {
  const qa = {type: 'qa', source: 'interview', items: [{question: 'Why sell?', answer: 'Retirement.'}]};
  assert.deepEqual(blockLines(qa), ['Q: Why sell?', 'A: Retirement.']);
  assert.equal(blockSummary(qa), 'Questions & answers · from the Seller Interview');
  assert.deepEqual(blockLines({type: 'chart', format: 'money', currency: 'GBP', categories: ['2025'], series: [{name: 'Revenue', values: [1200]}]}),
    ['Revenue: 2025 £1,200']);
});

test('a picture is placed by page key, so it follows its page; pages without a key by number', () => {
  const pages = [{title: 'Intro', key: 'executive-summary'}, {title: 'Notes'}, {title: 'Products', key: 'products-services'}];
  assert.equal(placementValue(pages, 0), 'key:executive-summary');
  assert.equal(placementValue(pages, 1), 'page:2');
  assert.equal(placedPage(pages, 'key:products-services'), 3);
  assert.equal(placedPage(pages, 'page:3'), 3);
  assert.equal(placedPage(pages, 'key:gone'), null);
  assert.equal(placedPage(pages, 'cover'), null);
});

test('a logo has its own place, and product and site pages take several pictures', () => {
  const pages = [{title: 'Intro', key: 'executive-summary'}, {title: 'Products', key: 'products-services'}, {title: 'P&L', layout: 'table', blocks: [{type: 'table', columns: ['A'], rows: []}]}];
  assert.deepEqual(picturePlaces(pages).map(([value]) => value), ['cover', 'logo', 'key:executive-summary', 'key:products-services', 'key:products-services#2', 'key:products-services#3', 'key:products-services#4']);
  assert.equal(placedPage(pages, 'key:products-services#3'), 2);
});

test('picture places are named by the slide the viewer shows when the saved version has its slides, else by page', () => {
  const pages = [{title: 'Intro', key: 'executive-summary'}, {title: 'Products', key: 'products-services'}];
  const cim = {pages, slides: [{label: 'Cover', kind: 'cover'}, {label: 'Important Notice', kind: 'notice'}, {label: 'Intro', page: 1, kind: 'content'},
    {label: 'Products', page: 2, kind: 'content'}, {label: 'Products (continued)', page: 2, kind: 'content'}]};
  const slides = slideNumbers(cim, pages);
  assert.deepEqual(slides, {1: 3, 2: 4});
  assert.equal(picturePlaces(pages, slides).find(([value]) => value === 'key:products-services')[1], 'Slide 4 · Products');
  assert.equal(picturePlaces(pages).find(([value]) => value === 'key:products-services')[1], 'Page 2 · Products');
  assert.equal(placeName(2, slides), 'slide 4');
  assert.equal(placeName(2, null), 'page 2');
  assert.equal(slideNumbers({pages, slides: []}, pages), null);  // a version rendered before slides were kept
  assert.equal(slideNumbers(cim, [{title: 'Intro edited', key: 'executive-summary'}, pages[1]]), null);  // unsaved edits
});

test('only a page drawn as text takes a picture (as the deck draws it)', () => {
  const table = {type: 'table', columns: ['A'], rows: []};
  assert.equal(takesPicture({title: 'Intro', body: 'x'}), true);
  assert.equal(takesPicture({title: 'P&L', layout: 'table', blocks: [table]}), false);
  assert.equal(takesPicture({title: 'Summary', layout: 'kpis'}), true);  // no figures yet: drawn as text
  assert.equal(takesPicture({title: 'Data', blocks: [table]}), false);  // inferred from its blocks
  assert.equal(takesPicture({title: 'Q&A', blocks: [{type: 'qa', items: []}]}), false);
  assert.equal(takesPicture({title: 'Notes', layout: 'text', blocks: [table]}), true);  // the table goes on its own slide
});

test('a page keeps the AI writer\'s headline and the research it cites, and pages compare by them', () => {
  const page = {title: 'Customers', body: 'Campers.', key: 'customers-market', headline: 'Loyal campers', researchItemIds: ['r-1'], slide: 5};
  assert.deepEqual(pageFields(page), {title: 'Customers', body: 'Campers.', key: 'customers-market', headline: 'Loyal campers',
    researchItemIds: ['r-1']});
  assert.deepEqual(pageFields({title: 'Intro', body: 'x', headline: '', researchItemIds: []}), {title: 'Intro', body: 'x'});
  assert.equal(samePages([page], [{...page, headline: 'Changed'}]), false);
});

test('the slide picture comes from the saved version, so a render that finishes after the pages arrived shows', () => {
  // The pages were taken while version 1 was still rendering; the render then filled in the server's pages.
  const local = [{title: 'Overview', body: 'Text'}, {title: 'Team', body: 'More'}];
  const server = [{title: 'Overview', body: 'Text', renderFileId: 'f1'}, {title: 'Team', body: 'More', renderFileId: 'f2'}];
  assert.equal(renderedSlide(local, server, 1), 'f2');
  // Unsaved edits: the picture would show the old text, so none.
  assert.equal(renderedSlide([{title: 'Overview', body: 'Edited'}, local[1]], server, 1), null);
  // Not rendered yet, or no such page.
  assert.equal(renderedSlide(local, [local[0], local[1]], 0), null);
  assert.equal(renderedSlide(local, server, 5), null);
});

test('a revision request names its page, or null for the whole CIM', () => {
  assert.deepEqual(revisionBody({page: 3, text: 'Shorter'}), {instruction: 'Shorter', page: 3});
  assert.deepEqual(revisionBody({page: null, text: 'Formal tone'}), {instruction: 'Formal tone', page: null});
  assert.deepEqual(revisionBody({text: 'Formal tone'}), {instruction: 'Formal tone', page: null});
});

test('a revision request sends the scope the broker chose, and none when left to the suggestion', () => {
  assert.deepEqual(revisionBody({page: 2, text: 'Use our brand colours', scope: 'brand'}),
    {instruction: 'Use our brand colours', page: 2, scope: 'brand'});
  assert.deepEqual(revisionBody({page: 2, text: 'Shorter', scope: ''}), {instruction: 'Shorter', page: 2});
});

test('numbered points, the company snapshot and the sources line are kept when saving (D79)', () => {
  const page = {title: 'Key Investment Highlights', body: '• Loyal buyers: 40% repeat', key: 'investment-highlights',
    points: [{title: 'Loyal buyers', text: '40% repeat'}], snapshot: [], sourcesNote: 'Sources: census.gov'};
  assert.deepEqual(pageFields(page), {title: 'Key Investment Highlights', body: '• Loyal buyers: 40% repeat',
    key: 'investment-highlights', points: page.points, sourcesNote: 'Sources: census.gov'});
  assert.deepEqual(pageFields({title: 'A', body: '', snapshot: [['Founded', '2016']]}), {title: 'A', body: '', snapshot: [['Founded', '2016']]});
});

test('points and snapshot rows are edited as lines of text', () => {
  assert.equal(pointsText([{title: 'Loyal buyers', text: '40% repeat'}, {title: 'Room to grow', text: ''}]),
    'Loyal buyers: 40% repeat\nRoom to grow');
  assert.deepEqual(pointsFromText('• Loyal buyers: 40% repeat\n\n2. Room to grow\n'),
    [{title: 'Loyal buyers', text: '40% repeat'}, {title: 'Room to grow', text: ''}]);
  assert.equal(snapshotText([['Founded', '2016'], ['Headquarters', 'Portland, OR']]), 'Founded: 2016\nHeadquarters: Portland, OR');
  assert.deepEqual(snapshotFromText('Founded: 2016\nno value\nHeadquarters: Portland, OR'),
    [['Founded', '2016'], ['Headquarters', 'Portland, OR']]);
  assert.equal(pointsFromText('a\nb\nc\nd\ne\nf\ng').length, 6);
});

test('a request about a picture is recognised (pictures are changed under Images, not by a revision)', () => {
  for (const text of ['Page 1 this image dont fit at this CIM', 'Use a photo of a hospital', 'Remove the pictures'])
    assert.equal(pictureRequest(text), true, text);
  for (const text of ['Emphasize recurring revenue', 'Imagine a buyer reading this: shorten it', 'Mention the photography studio clients'])
    assert.equal(pictureRequest(text), false, text);
});

test('a request to make the whole CIM again is recognised, and only when it says nothing else (D89)', () => {
  for (const text of ['remake again', 'Remake it', 'Please regenerate the whole CIM.', 'rebuild', 're-make all pages', 'Redo everything again!', 'make the CIM again'])
    assert.equal(remakeRequest({page: null, text}), true, text);
  for (const text of ['Rebuild the pricing section', 'Remake the summary with more figures', 'Emphasize recurring revenue', 'make it shorter', ''])
    assert.equal(remakeRequest({page: null, text}), false, text);
  assert.equal(remakeRequest({page: 3, text: 'remake again'}), false);
});

test('a composed page (D85) keeps its template, lede and numbering when it is saved back', () => {
  const page = {title: 'Investment Highlights', body: '## Cards\n• Loyal buyers: 46% repeat.', key: 'investment-highlights',
    section: 'Executive Summary', layout: 'text', blocks: [], template: 'grid', lede: 'Why buyers look closely', numbered: true};
  assert.deepEqual(pageFields(page), {title: 'Investment Highlights', body: '## Cards\n• Loyal buyers: 46% repeat.',
    key: 'investment-highlights', section: 'Executive Summary', layout: 'text', template: 'grid', lede: 'Why buyers look closely',
    numbered: true});
  assert.equal(pageFields({...page, template: '', lede: '', numbered: false}).template, undefined);
});

test('a page with figures of the financial review leads to that review; other pages are edited here', () => {
  assert.equal(financialPage({blocks: [{type: 'table', source: 'financials'}]}), true);
  assert.equal(financialPage({blocks: [{type: 'exhibit', role: 'channels', source: 'interview'}]}), false);
  assert.equal(financialPage({body: 'Text'}), false);
});

test('the rail shows every rendered slide with its page and section, or one entry a page for an older version', () => {
  const pages = [{title: 'Executive Summary', section: 'Executive Summary', body: 'a'}, {title: 'Business', section: 'Company Overview', body: 'b'}, {title: 'Seller Interview — General', section: 'Appendix', body: ''}];
  const cim = {pages, slides: [
    {fileId: 'c', page: null, kind: 'cover', label: 'Cover'}, {fileId: 'n', page: null, kind: 'notice', label: 'Important Notice'},
    {fileId: 'e', page: 1, kind: 'content', label: 'Executive Summary'}, {fileId: 'b1', page: 2, kind: 'content', label: 'Business'},
    {fileId: 'b2', page: 2, kind: 'content', label: 'Business (continued)'}, {fileId: 'a', page: null, kind: 'about', label: 'About North Brokers'},
    {fileId: 'q', page: 3, kind: 'appendix', label: 'Appendix 1 of 1'}]};
  const rail = slideRail(cim, pages);
  assert.deepEqual(rail.map(s => [s.label, s.page, s.section]), [['Cover', null, 'Opening'], ['Important Notice', null, 'Opening'], ['Executive Summary', 1, 'Executive Summary'],
    ['Business', 2, 'Company Overview'], ['Business (continued)', 2, 'Company Overview'], ['About North Brokers', null, 'About'], ['Appendix 1 of 1', 3, 'Appendix']]);
  assert.match(slideHint(rail[0]), /Executive Summary/);
  assert.match(slideHint(rail[1]), /Brands/);
  assert.equal(slideHint(rail[2]), '');
  assert.deepEqual(slideRail({pages, slides: []}, pages).map(s => [s.label, s.page]), [['Executive Summary', 1], ['Business', 2], ['Seller Interview — General', 3]]);
  assert.deepEqual(slideRail(cim, [{...pages[0], body: 'edited'}, pages[1], pages[2]]).map(s => s.page), [1, 2, 3]);  // unsaved edits: the pages
});
