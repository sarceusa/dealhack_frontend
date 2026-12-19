import test from 'node:test';
import assert from 'node:assert/strict';
import {summaryBlocks} from './fathomSummary.js';

const md=`## Meeting Purpose
[Review system and payment transfer logistics.](https://fathom.video/share/abc?timestamp=68.0)

## Key Takeaways
- **Payment Transfers:** [Scott will contact all providers.](https://fathom.video/share/abc?timestamp=96)
  - Due \\~Jan 7th; K2 is \\#1 in gloves
* Plain item`;

test('headings, items and text come out as readable blocks',()=>{
 const blocks=summaryBlocks(md);
 assert.deepEqual(blocks.map(b=>[b.type,b.depth||0]),[['heading',0],['text',0],['heading',0],['item',0],['item',1],['item',0]]);
 assert.equal(blocks[0].parts[0].text,'Meeting Purpose');
});

test('a link keeps its words and its Fathom address; markdown marks and escapes are removed',()=>{
 const b=summaryBlocks(md),[purpose,payment,due]=[b[1],b[3],b[4]];
 assert.deepEqual(purpose.parts,[{text:'Review system and payment transfer logistics.',href:'https://fathom.video/share/abc?timestamp=68.0'}]);
 assert.equal(payment.parts.map(p=>p.text).join(''),'Payment Transfers: Scott will contact all providers.');
 assert.equal(due.parts.map(p=>p.text).join(''),'Due ~Jan 7th; K2 is #1 in gloves');
});

test('only web links are kept as links',()=>{
 const [block]=summaryBlocks('[click](javascript:alert(1)) and [ok](https://fathom.video/x)');
 assert.deepEqual(block.parts,[{text:'click'},{text:' and '},{text:'ok',href:'https://fathom.video/x'}]);
});

test('an empty summary has no blocks',()=>{
 assert.deepEqual(summaryBlocks(''),[]);
 assert.deepEqual(summaryBlocks(null),[]);
});
