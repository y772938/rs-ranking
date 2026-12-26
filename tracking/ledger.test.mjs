import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observe,settle} from './ledger.mjs';
const date=i=>new Date(Date.UTC(2026,0,i)).toISOString().slice(0,10);
const add=(l,i,states)=>observe(l,'US',{day:date(i),stocks:states.map((notificationState,j)=>({market:'US',symbol:'S'+j,signalSessionDate:date(i),notificationState,price:100}))},s=>s);
test('track every entry, ignore repeats and missing snapshots, permit re-entry',()=>{
 const l={};add(l,1,['READY','READY']);add(l,1,['WATCH']);add(l,2,[]);add(l,3,['READY','WATCH']);add(l,4,['READY','READY']);assert.equal(l.US.events.length,3);assert.equal(l.US.events[0].id,'US-S1-2026-01-04')
});
test('use next open, ignore pending days, freeze results at 30',()=>{
 const l={};add(l,1,['READY']);const e=l.US.events[0];
 const bars=Array.from({length:33},(_,i)=>({date:date(i+1),open:110,close:i===0?100:110+i}));
 settle(e,bars.slice(0,1));assert.equal(e.entryPrice,null);
 settle(e,bars.slice(0,4));assert.equal(e.entryPrice,110);assert.deepEqual(e.returns,{3:2.7273});
 assert.throws(()=>settle(e,[bars[0],...bars.slice(2)]));
 settle(e,bars);assert.equal(e.sessions,30);assert.equal(e.returns[30],27.2727);assert.equal(e.asOf,date(31));
});
test('fail closed on missing or adjusted history',()=>{
 const l={};add(l,1,['READY']);const e=l.US.events[0];
 assert.throws(()=>settle(e,[]));assert.throws(()=>settle(e,[{date:date(1),close:50}]));assert.equal(e.entryDate,null);
});
