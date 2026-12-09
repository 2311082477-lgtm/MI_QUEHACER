import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduledProbe} from './scheduled-probe.mjs';
const time=Date.parse('2026-12-09T17:35:00Z');
function fixture(overrides={}){
 let state={uid:'test-user',status:'pending',dueAt:time-1000,expiresAt:time+300000,...overrides},sent=[];
 const ref={update:async patch=>Object.assign(state,patch)};
 const db={doc:path=>path==='notificationRunner/probe'?ref:{get:async()=>path.startsWith('users/')?{get:()=> 'test-house'}:{exists:true}},runTransaction:async fn=>fn({get:async()=>({data:()=>({...state})}),update:(_,patch)=>Object.assign(state,patch)}),collection:()=>({where:()=>({limit:()=>({get:async()=>({docs:[{data:()=>({houseId:'test-house',subscription:{endpoint:'https://fcm.googleapis.com/test'}})}]})})})})};
 return {options:{db,webpush:{sendNotification:async(s,p)=>sent.push(JSON.parse(p))},validEndpoint:()=>true,now:new Date(time),event:'schedule',runId:'123'},state,sent};
}
test('Manual and local runs cannot send the automatic diagnostic',async()=>{for(const event of ['workflow_dispatch',undefined]){const f=fixture();assert.equal((await scheduledProbe({...f.options,event})).status,'not-scheduled');assert.equal(f.sent.length,0);}});
test('Future, expired, already sent and leased diagnostics are skipped',async()=>{for(const patch of [{dueAt:time+1},{expiresAt:time},{status:'sent'},{leaseUntil:time+1}]){const f=fixture(patch);assert.equal((await scheduledProbe(f.options)).status,'not-due');assert.equal(f.sent.length,0);}});
test('A due scheduled diagnostic records the run and sends only once',async()=>{const f=fixture();assert.equal((await scheduledProbe(f.options)).status,'sent');assert.equal(f.state.runId,'123');assert.equal(f.sent[0].mq,true);assert.equal((await scheduledProbe(f.options)).status,'not-due');assert.equal(f.sent.length,1);});
test('No valid registered device marks failure without claiming delivery',async()=>{const f=fixture();await assert.rejects(scheduledProbe({...f.options,validEndpoint:()=>false}));assert.equal(f.state.status,'failed');assert.equal(f.sent.length,0);});
test('Provider rejection is recorded and fails the diagnostic job',async()=>{const f=fixture();await assert.rejects(scheduledProbe({...f.options,webpush:{sendNotification:async()=>{throw {statusCode:410};}}}));assert.equal(f.state.status,'failed');assert.equal(f.state.errorCode,'410');});
