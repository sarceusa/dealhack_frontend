import test from 'node:test';
import assert from 'node:assert/strict';
import {liveReasons,pictureLabel} from './pictureStatus.js';

const small='too small. It is 400x339 px';
const table='the page is written as a table, which fills the slide';

test('reasons are kept while the pages are saved, also after a picture elsewhere changed',()=>{
 assert.deepEqual(liveReasons({a:small,b:table},false),{a:small,b:table});
 assert.deepEqual(liveReasons(undefined,false),{});
});

test('with unsaved page edits only a size reason still holds',()=>{
 assert.deepEqual(liveReasons({a:small,b:table},true),{a:small});
});

test('a picture the version leaves out says so, even when its page changed',()=>{
 assert.equal(pictureLabel({use:'key:team',place:'Slide 11 · Operations',hidden:small}),'Not shown on Slide 11 · Operations');
 assert.equal(pictureLabel({use:'key:team',place:'Slide 11 · Operations',hidden:small,pending:true}),'Not shown on Slide 11 · Operations');
});

test('a placement not applied yet is not called shown',()=>{
 assert.equal(pictureLabel({use:'key:tech',place:'Slide 13 · Technology'}),'On Slide 13 · Technology');
 assert.equal(pictureLabel({use:'key:tech',place:'Slide 13 · Technology',pending:true}),'For Slide 13 · Technology · not applied yet');
 assert.equal(pictureLabel({use:'cover',pending:true}),'For the cover · not applied yet');
 assert.equal(pictureLabel({use:'cover'}),'On cover');
 assert.equal(pictureLabel({use:'logo',pending:true}),'Company logo · not applied yet');
 assert.equal(pictureLabel({use:'logo'}),'Company logo');
});

test('an unused picture has no label; one whose page is gone says so',()=>{
 assert.equal(pictureLabel({use:''}),'');
 assert.equal(pictureLabel({use:'page:9'}),'Page removed');
});
