import test from 'node:test';
import assert from 'node:assert/strict';
import {groupVersions} from './folderFiles.js';

const f=(id,name,createdAt)=>({_id:id,name,createdAt,size:1000,uploadedBy:'System'});

test('the PDF and PPTX of one version share a row, newest first',()=>{
 const rows=groupVersions([f('a','DP-0004_CIM_v1.pptx','2026-12-06T09:46:47Z'),f('b','DP-0004_CIM_v1.pdf','2026-12-06T09:46:57Z'),
  f('c','DP-0004_CIM_v2.pptx','2026-12-08T07:10:06Z'),f('d','DP-0004_CIM_v2.pdf','2026-12-08T07:10:20Z')]);
 assert.deepEqual(rows.map(r=>r.name),['DP-0004_CIM_v2','DP-0004_CIM_v1']);
 assert.deepEqual(rows[0].files.map(x=>[x.ext,x.file._id]),[['PDF','d'],['PPTX','c']]);
 assert.equal(rows[0].createdAt,'2026-12-08T07:10:20Z');
});

test('the same file name saved twice stays two rows',()=>{
 const rows=groupVersions([f('a','Admin.docx','2026-12-08T07:22:24Z'),f('b','Admin.docx','2026-12-08T07:29:12Z')]);
 assert.equal(rows.length,2);
 assert.deepEqual(rows.map(r=>r.files[0].file._id),['b','a']);
});

test('a file without an extension keeps its whole name',()=>{
 const rows=groupVersions([f('a','README','2026-12-01T00:00:00Z')]);
 assert.deepEqual([rows[0].name,rows[0].files[0].ext],['README','FILE']);
});

