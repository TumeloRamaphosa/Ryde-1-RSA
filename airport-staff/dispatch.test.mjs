import test from 'node:test';
import assert from 'node:assert/strict';
import {createDemoJobs,applyCommand,permitted,bridgeRecord,serviceReceipt,DEMO_ID,BRIDGE_KEY,ESCORTS,DRIVERS,EXCEPTIONS} from './dispatch.mjs';
const time='2026-12-21T08:00:00.000Z';
const fresh=()=>createDemoJobs()[0];
function step(job,action,role,more={}){
  return applyCommand(job,{id:job.id,revision:job.revision,action,role,at:time,...more});
}
function toTransit(job=fresh()){
  if(job.stage==='REQUESTED')job=step(job,'ASSIGN','dispatch',{escort:ESCORTS[0],driver:DRIVERS[1]});
  job=step(job,'MEET_READY','escort');job=step(job,'MET_GUEST','escort');return step(job,'IN_TRANSIT','driver');
}
test('dispatch assignment and complete departure with ordered proofs',()=>{
  let j=toTransit();
  assert.equal(j.stage,'IN_TRANSIT');
  assert.throws(()=>step(j,'COMPLETE','dispatch'),/unavailable/);
  assert.throws(()=>step(j,'ESCORT_PROOF','escort'),/unavailable/);
  j=step(j,'DRIVER_PROOF','driver');
  j=step(j,'ESCORT_PROOF','escort');
  j=step(j,'COMPLETE','dispatch');
  assert.equal(j.stage,'COMPLETED');assert.equal(j.events.length,7);assert.equal(j.revision,7);
  const receipt=serviceReceipt(j);
  assert.equal(receipt.paymentStatus,'NOT_VERIFIED_BY_AIRPORT_STAFF');assert.equal(receipt.demo,true);
});
test('arrival accepts proof sequence appropriate for handover',()=>{
  let j=toTransit(createDemoJobs()[1]);
  j=step(j,'ESCORT_PROOF','escort');j=step(j,'DRIVER_PROOF','driver');
  assert.equal(step(j,'COMPLETE','dispatch').stage,'COMPLETED');
});
test('wrong role and skipped milestone rejected',()=>{
  assert.equal(permitted(fresh(),'driver','ASSIGN'),false);
  assert.throws(()=>step(fresh(),'ASSIGN','escort',{escort:ESCORTS[0],driver:DRIVERS[0]}));
  assert.throws(()=>step(fresh(),'MET_GUEST','escort'));
});
test('assignment requires valid synthetic staff labels',()=>{
  assert.throws(()=>step(fresh(),'ASSIGN','dispatch',{escort:'Guest name',driver:DRIVERS[0]}),/available/);
});
test('exception blocks progress until dispatch has cleared it',()=>{
  let j=step(fresh(),'EXCEPTION','escort',{reason:EXCEPTIONS[0]});
  assert.throws(()=>step(j,'ASSIGN','dispatch',{escort:ESCORTS[0],driver:DRIVERS[0]}));
  assert.throws(()=>step(j,'RESOLVE','escort'));
  j=step(j,'RESOLVE','dispatch');assert.equal(j.exception,null);
  j=step(j,'ASSIGN','dispatch',{escort:ESCORTS[0],driver:DRIVERS[0]});assert.equal(j.stage,'ASSIGNED');
});
test('stale revisions and unknown journey commands fail',()=>{
  const j=fresh();
  assert.throws(()=>step(j,'ASSIGN','dispatch',{revision:4}),/Stale/);
  assert.throws(()=>step(j,'ASSIGN','dispatch',{id:'OTHER'}),/Unknown/);
});
test('invalid timestamp and backwards timestamp rejected',()=>{
  assert.throws(()=>step(fresh(),'EXCEPTION','escort',{at:'invalid',reason:EXCEPTIONS[0]}),/timestamp/);
  let j=step(fresh(),'EXCEPTION','escort',{reason:EXCEPTIONS[0]});
  assert.throws(()=>step(j,'RESOLVE','dispatch',{at:'2026-12-20T00:00:00Z'}),/older/);
});
test('bridge exposes only agreed demo record, never other journeys',()=>{
  const j=step(fresh(),'ASSIGN','dispatch',{escort:ESCORTS[0],driver:DRIVERS[0]});
  assert.equal(BRIDGE_KEY,'ryde-demo-journey-v1');
  assert.deepEqual(bridgeRecord(j),{id:DEMO_ID,status:'ASSIGNED',direction:'departure',updatedAt:time});
  assert.throws(()=>bridgeRecord(createDemoJobs()[1]));
});
test('service receipt blocked for incomplete journeys and duplicate driver proof',()=>{
  let j=toTransit();assert.throws(()=>serviceReceipt(j));j=step(j,'DRIVER_PROOF','driver');
  assert.throws(()=>step(j,'DRIVER_PROOF','driver'));assert.throws(()=>serviceReceipt(j));
});
test('confirmed jobs cannot be mutated',()=>{
  let j=toTransit();j=step(j,'DRIVER_PROOF','driver');j=step(j,'ESCORT_PROOF','escort');j=step(j,'COMPLETE','dispatch');
  assert.throws(()=>step(j,'EXCEPTION','driver',{reason:EXCEPTIONS[0]}));
});
