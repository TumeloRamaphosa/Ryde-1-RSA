const test=require('node:test');
const assert=require('node:assert/strict');
const {parseBridge,validateRequest,formatHandoff,DEMO_ID,LOCATIONS}=require('../ride.js');
const sample={id:DEMO_ID,direction:'departure',status:'MEET_READY',updatedAt:'2026-12-21T10:00:00.000Z'};
const draft={direction:'departure',pickup:LOCATIONS.departure.pickup[0],destination:LOCATIONS.departure.destination[0],date:'2026-12-22',time:'10:00',passengers:'2',bags:'1',service:'both'};
test('valid staff bridge parsed',()=>assert.deepEqual(parseBridge(JSON.stringify(sample),'departure'),sample));
test('reject arbitrary IDs, directions, statuses and fields',()=>{
  for(const raw of [{...sample,id:'OTHER'},{...sample,status:'LIVE'},{...sample,client:'guest'},{...sample,updatedAt:'invalid'}])assert.equal(parseBridge(JSON.stringify(raw),'departure'),null);
  assert.equal(parseBridge(JSON.stringify(sample),'arrival'),null);assert.equal(parseBridge('{','departure'),null);
});
test('book valid synthetic route only',()=>assert.equal(validateRequest(draft),null));
test('reject unrecognized location and city escort',()=>{
  assert.match(validateRequest({...draft,pickup:'Actual client address'}),/route/);
  assert.match(validateRequest({...draft,direction:'city',pickup:LOCATIONS.city.pickup[0],destination:LOCATIONS.city.destination[0]}),/service/);
  assert.match(validateRequest({...draft,direction:'city',pickup:LOCATIONS.city.pickup[0],destination:LOCATIONS.city.pickup[0]}),/different/);
});
test('reject invalid dates and capacity',()=>{
  assert.match(validateRequest({...draft,time:'31:00'}),/valid/);
  assert.match(validateRequest({...draft,date:'2026-02-31'}),/valid/);
  assert.match(validateRequest({...draft,passengers:'999'}),/counts/);
});
test('handoff is labelled, with no payable amount or wallet',()=>{
  const copy=formatHandoff(draft);assert.match(copy,/DEMO ONLY \/ NOT A BOOKING/);assert.match(copy,/No payment taken/);assert.doesNotMatch(copy,/solana:|wallet|R20,125|\$/);
});
