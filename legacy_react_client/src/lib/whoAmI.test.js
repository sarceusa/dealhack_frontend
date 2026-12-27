import test from 'node:test';
import assert from 'node:assert/strict';
import {whoAmI} from './whoAmI.js';

const answers=list=>{const asked=[];return {asked,get:async p=>{asked.push(p);const next=list[Math.min(asked.length,list.length)-1];if(next instanceof Error)throw next;return next}}};
const failed=status=>Object.assign(new Error('x'),status?{status}:{});
const now=async()=>{};

test('a server error or a lost connection is asked again, so a signed-in broker stays signed in',async()=>{
 const a=answers([failed(500),failed(),{user:{role:'broker'}}]);
 assert.deepEqual(await whoAmI(a.get,now),{role:'broker'});
 assert.equal(a.asked.length,3);
});
test('nobody signed in is a clear answer: asked once',async()=>{
 for(const said of [{user:null},failed(401),failed(403)]){const a=answers([said]);assert.equal(await whoAmI(a.get,now),null);assert.equal(a.asked.length,1)}
});
test('a server that stays down ends at the sign-in page after four tries',async()=>{
 const a=answers([failed(503)]);assert.equal(await whoAmI(a.get,now),null);assert.equal(a.asked.length,4);
});
