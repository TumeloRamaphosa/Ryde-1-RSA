import {DEMO_ID,BRIDGE_KEY,STAGES,ROLES,ESCORTS,DRIVERS,EXCEPTIONS,createDemoJobs,permitted,applyCommand,bridgeRecord,serviceReceipt} from './dispatch.mjs';
const get=id=>document.getElementById(id);
const $=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const labels={REQUESTED:'Requested',ASSIGNED:'Assigned',MEET_READY:'Meet ready',MET_GUEST:'Guest met',IN_TRANSIT:'In transit',COMPLETED:'Confirmed'};
const STORE='ryde-demo-staff-commands-v1';
const localeTime=new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
let jobs=createDemoJobs(),commands=[],selectedId=DEMO_ID, storageWarning=false;
const notice=(s,warning=false)=>{get('notice').textContent=s;get('notice').className='outcome'+(warning?' warn':'')};
function restore(){
  try {
    const stored=JSON.parse(sessionStorage.getItem(STORE)||'[]');
    if(!Array.isArray(stored)||stored.length>300)throw new Error('Invalid history');
    for(const cmd of stored){
      const i=jobs.findIndex(j=>j.id===cmd.id);
      if(i<0)throw new Error('Unknown job');
      jobs[i]=applyCommand(jobs[i],cmd);commands.push(cmd);
    }
  }catch{jobs=createDemoJobs();commands=[];storageWarning=true}
}
function publishBridge(){
  try{const r=bridgeRecord(jobs.find(j=>j.id===DEMO_ID));if(!r.updatedAt)r.updatedAt=new Date().toISOString();localStorage.setItem(BRIDGE_KEY,JSON.stringify(r))}
  catch{storageWarning=true}
}
function save(){
  try{sessionStorage.setItem(STORE,JSON.stringify(commands))}catch{storageWarning=true}
  publishBridge();
}
restore();
publishBridge();
function labelFor(job){return job.exception?'Exception':labels[job.stage]}
function badgeClass(job){return 'status'+(job.exception?' warn':job.stage==='COMPLETED'||job.stage==='MEET_READY'?' good':'')}
function badge(text,cls='status'){return $('span',text,cls)}
function mkButton(text,callback,cls='primary'){
  const b=$('button',text,cls);b.type='button';b.onclick=callback;return b
}
function choice(values,label){
  const select=$('select');select.setAttribute('aria-label',label);
  values.forEach(v=>{const o=$('option',v);o.value=v;select.append(o)});
  return select
}
function command(action,more={}){
  const i=jobs.findIndex(x=>x.id===selectedId);
  if(i<0)return;
  const at=new Date(Math.max(Date.now(), Date.parse(jobs[i].events.at(-1)?.at)||0)).toISOString();
  const cmd={id:selectedId,revision:jobs[i].revision,role:get('role').value,action,at,...more};
  try{jobs[i]=applyCommand(jobs[i],cmd);commands.push(cmd);save();render();notice('Saved demo update: '+jobs[i].events.at(-1).detail+(storageWarning?' (browser storage unavailable; this page still works in memory.)':''))}
  catch(e){notice(e.message,true)}
}
function renderQueue(){
  const filter=get('filter').value;
  const subset=jobs.filter(j=>filter==='all'||j.direction===filter||(filter==='exception'&&j.exception)||(filter==='completed'&&j.stage==='COMPLETED'));
  get('countOpen').textContent=String(jobs.filter(j=>j.stage!=='COMPLETED').length);
  get('countReady').textContent=String(jobs.filter(j=>j.stage==='MEET_READY').length);
  get('countExceptions').textContent=String(jobs.filter(j=>j.exception).length);
  get('countComplete').textContent=String(jobs.filter(j=>j.stage==='COMPLETED').length);
  const target=get('jobs');target.replaceChildren();
  if(!subset.length)target.append($('p','No matching synthetic journeys.','muted'));
  subset.forEach(j=>{
    const b=$('button',undefined,'job-card');b.type='button';b.setAttribute('aria-pressed',String(j.id===selectedId));
    const head=$('div',undefined,'job-head');
    head.append($('span',j.direction,'job-kind'),badge(labelFor(j),badgeClass(j)));
    b.append(head,$('span',j.service,'job-title'),$('span',j.id+' · '+j.window,'job-meta'),$('span',j.from+' → '+j.to,'job-meta'));
    b.onclick=()=>{selectedId=j.id;notice('');render()};
    target.append(b)
  });
}
function render(){
  renderQueue();
  const job=jobs.find(j=>j.id===selectedId);
  const role=get('role').value;
  get('deskLabel').textContent=job.id;
  get('status').textContent=labelFor(job);
  get('status').className=badgeClass(job);
  const route=$('div',undefined,'route-card');
  const h=$('h4',job.service);const list=$('ol',undefined,'route-points');list.append($('li',job.from),$('li',job.to));
  route.append(h,list,$('p',job.window+' · '+(job.escort||'Escort unassigned')+' · '+(job.driver||'Driver unassigned'),'route-meta'));
  get('route').replaceChildren(route);
  const milestone=get('milestones');milestone.replaceChildren();
  let stageIndex=STAGES.indexOf(job.stage);
  STAGES.forEach((stage,i)=>{
    const done=i<stageIndex||job.stage==='COMPLETED';
    const current=i===stageIndex&&!done;
    const item=$('li',labels[stage],'step'+(done?' complete':current?' current':''));
    if(current)item.setAttribute('aria-current','step');
    item.append($('small',done?'Recorded':current?'Current':'Pending'));
    milestone.append(item)
  });
  const act=get('stageActions'),ex=get('exceptionActions');act.replaceChildren();ex.replaceChildren();
  const hints={dispatch:'Assign escort and chauffeur, resolve exceptions, and review service confirmations.',escort:'Confirm meeting point, guest meet and the terminal or arrival handover.',driver:'Accept the escort handoff and confirm physical drop-off.'}
  get('roleHint').textContent=hints[role]||'Select a demo role.';
  if(permitted(job,role,'ASSIGN')){
    const grid=$('div',undefined,'action-grid');
    const escort=choice(ESCORTS,'Assign demo escort'),driver=choice(DRIVERS,'Assign demo driver');
    const labelE=$('label','Airport escort'),labelD=$('label','Chauffeur');labelE.append(escort);labelD.append(driver);
    grid.append(labelE,labelD,mkButton('Assign staff',()=>command('ASSIGN',{escort:escort.value,driver:driver.value})));act.append(grid)
  }
  const actionLabels={
    MEET_READY:'Confirm meeting point ready',
    MET_GUEST:'Confirm guest met',
    IN_TRANSIT:'Accept handoff / start transfer',
    DRIVER_PROOF:'Confirm vehicle drop-off',
    ESCORT_PROOF:job.direction==='departure'?'Confirm terminal handover':'Confirm arrival handover',
    COMPLETE:'Review and confirm service'
  };
  const row=$('div',undefined,'action-row');
  for(const [action,text] of Object.entries(actionLabels))if(permitted(job,role,action))row.append(mkButton(text,()=>command(action)));
  if(row.childElementCount)act.append(row);
  if(!act.childElementCount){
    const hint=job.stage==='COMPLETED'?'Service is confirmed in this demo.':job.exception?'Resolve the exception before continuing.':'Switch to the role needed for the next milestone.';
    act.append($('p',hint,'muted'));
  }
  if(job.exception)ex.append($('p',job.exception,'alert-text'));
  if(permitted(job,role,'RESOLVE'))ex.append(mkButton('Resolve exception',()=>command('RESOLVE'),'secondary'));
  if(permitted(job,role,'EXCEPTION')){
    const reason=choice(EXCEPTIONS,'Exception reason');ex.append(reason,mkButton('Report exception',()=>command('EXCEPTION',{reason:reason.value}),'danger'))
  }
  const proofs=$('div',undefined,'proof-list');
  proofs.append(badge('Driver drop-off '+(job.driverConfirmed?'confirmed':'pending'),job.driverConfirmed?'status good':'status'),
    badge('Escort handover '+(job.escortConfirmed?'confirmed':'pending'),job.escortConfirmed?'status good':'status'));
  get('proofs').replaceChildren(proofs);get('export').hidden=job.stage!=='COMPLETED';
  const audit=get('audit');audit.replaceChildren();
  if(!job.events.length)audit.append($('li','No demo updates recorded yet.','muted'));
  for(const ev of [...job.events].reverse()){
    const item=$('li'),time=$('time',localeTime.format(new Date(ev.at)));
    time.dateTime=ev.at;item.append($('span',ev.detail+' · '+ev.role),time);audit.append(item)
  }
}
get('role').onchange=()=>{notice('');render()};
get('filter').onchange=()=>renderQueue();
get('reset').onclick=()=>{
  if(!window.confirm('Reset all simulated desk journeys and their demo logs?'))return;
  jobs=createDemoJobs();commands=[];selectedId=DEMO_ID;get('filter').value='all';get('role').value='dispatch';save();render();notice('Demo reset.')
};
get('export').onclick=()=>{
  try{const receipt=serviceReceipt(jobs.find(j=>j.id===selectedId));
    const url=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)+'\n'],{type:'application/json'}));
    const a=$('a');a.href=url;a.download=selectedId+'-DEMO-SERVICE-CONFIRMATION.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    notice('Downloaded synthetic service confirmation.')
  }catch(e){notice(e.message,true)}
};
render();
if(storageWarning)notice('Browser storage unavailable: status will work in this tab only.',true);
