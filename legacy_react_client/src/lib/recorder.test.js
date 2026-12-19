import test from 'node:test';
import assert from 'node:assert/strict';
import {pickAudioType,audioFileName,clock} from './recorder.js';

test('the first audio type the browser can record is used',()=>{
 assert.equal(pickAudioType(t=>t==='audio/ogg;codecs=opus'),'audio/ogg;codecs=opus');
 assert.equal(pickAudioType(t=>t.startsWith('audio/webm')),'audio/webm;codecs=opus');
 assert.equal(pickAudioType(()=>false),'');
});

test('a recording is named with the extension the server accepts',()=>{
 assert.equal(audioFileName('audio/webm;codecs=opus'),'voice-note.webm');
 assert.equal(audioFileName('audio/ogg'),'voice-note.ogg');
 assert.equal(audioFileName('audio/mp4'),'voice-note.m4a');
 assert.equal(audioFileName(''),'voice-note.webm');
});

test('the recording time reads as minutes and seconds',()=>{
 assert.equal(clock(0),'0:00');
 assert.equal(clock(75),'1:15');
 assert.equal(clock(300),'5:00');
});
