import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createDemoJobs, applyCommand, bridgeRecord, BRIDGE_KEY, DEMO_ID } from '../airport-staff/dispatch.mjs';
import ride from '../intake/ride/ride.js';
const base=new URL('../',import.meta.url);
test('desk links resolve to the three independent modules',async()=>{
 const html=await readFile(new URL('index.html',base),'utf8');
 for (const target of ['intake/ride/','airport-staff/','pay/']){assert.ok(html.includes(`href="${target}"`));await access(new URL(target+'index.html',base));}
});
test('staff assignment and passenger status share validated demo record',()=>{
 const demo=createDemoJobs().find(x=>x.id===DEMO_ID);
 assert.equal(BRIDGE_KEY,ride.BRIDGE_KEY);
 const assigned=applyCommand(demo,{id:DEMO_ID,revision:0,role:'dispatch',action:'ASSIGN',escort:'Escort Alpha',driver:'Driver Alpha',at:'2026-01-01T10:00:00Z'});
 const payload=bridgeRecord(assigned);
 assert.equal(ride.parseBridge(JSON.stringify(payload),'departure').status,'ASSIGNED');
 assert.equal(ride.parseBridge(JSON.stringify(payload),'arrival'),null);
 assert.equal(ride.parseBridge(JSON.stringify({...payload,passport:'not-allowed'}),'departure'),null);
});
test('passenger checkout does not forward invoice or amount from demo',async()=>{
 const html=await readFile(new URL('intake/ride/index.html',base),'utf8');
 assert.ok(html.includes('href="../../pay/"'));
 assert.ok(!html.includes('href="../../pay/?'));
});

test('single-origin review serves the linked modules and blocks all live payments/data',async(t)=>{
 const {reviewServer}=await import('../preview.mjs');
 const server=reviewServer(); await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port;
 for(const path of ['/','/portal.css','/airport-staff/','/airport-staff/app.mjs','/intake/ride/','/intake/ride/ride.js','/pay/','/pay/app.js']) {const res=await fetch(base+path);assert.equal(res.status,200,path);assert.ok((await res.text()).length>0,path)}
 for(const path of ['/pay/server.mjs','/tests/integration.test.mjs','/pay/solana.mjs','/.env','/airport-staff/README.md'])assert.equal((await fetch(base+path)).status,404,path);
 const res=await fetch(base+'/pay/api/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({invoice:'a'.repeat(64)})});assert.equal(res.status,503);assert.equal((await res.json()).state,'unavailable');
});
