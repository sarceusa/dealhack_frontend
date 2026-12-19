import test from 'node:test';
import assert from 'node:assert/strict';
import {monthCells,callsByDay,shiftMonth,localIso} from './meetingCalendar.js';

test('a month is whole Monday-first weeks, with the days of the months around it',()=>{
 const cells=monthCells('2026-12');
 assert.equal(cells.length%7,0);
 assert.deepEqual(cells.slice(0,2).map(c=>[c.iso,c.inMonth]),[['2026-11-30',false],['2026-12-01',true]]);
 assert.deepEqual(cells.at(-1),{iso:'2027-01-03',day:3,inMonth:false});
 assert.equal(cells.filter(c=>c.inMonth).length,31);
});

test('February 2027 starting on a Monday is exactly four weeks',()=>{
 const cells=monthCells('2027-02');
 assert.equal(cells.length,28);
 assert.equal(cells[0].iso,'2027-02-01');
});

test('calls are grouped by their local day and sorted by time',()=>{
 const at=(y,m,d,h,min)=>new Date(y,m-1,d,h,min).toISOString();
 const calls=[{_id:'b',startedAt:at(2026,12,16,15,0)},{_id:'a',startedAt:at(2026,12,16,14,1)},{_id:'c',startedAt:at(2026,12,18,10,2)},{_id:'x',startedAt:null}];
 const days=callsByDay(calls);
 assert.deepEqual(days.get('2026-12-16').map(c=>c._id),['a','b']);
 assert.deepEqual(days.get('2026-12-18').map(c=>c._id),['c']);
 assert.equal(days.size,2);
});

test('months move across the year end, and dates read as local days',()=>{
 assert.equal(shiftMonth('2026-12',1),'2027-01');
 assert.equal(shiftMonth('2026-01',-1),'2025-12');
 assert.equal(localIso(new Date(2026,11,5,23,59)),'2026-12-05');
});
