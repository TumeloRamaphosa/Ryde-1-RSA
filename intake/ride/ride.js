'use strict';

// Browser-only review prototype. Never uses query parameters, a live dispatch API,
// PII, payment amount, or a wallet address. The only cross-page state is a strictly
// validated synthetic status published by the companion airport-staff demo.
const DEMO_ID = 'DEMO-RYDE-001';
const BRIDGE_KEY = 'ryde-demo-journey-v1';
const STEPS = [
  { key:'REQUESTED', label:'Request created', desc:'Example request pending review' },
  { key:'ASSIGNED', label:'Team assigned', desc:'Dispatch confirms roles' },
  { key:'MEET_READY', label:'Meet point ready', desc:'Escort or pickup is prepared' },
  { key:'MET_GUEST', label:'Guest met', desc:'Team confirms the handoff' },
  { key:'IN_TRANSIT', label:'In progress', desc:'Transfer or escort underway' },
  { key:'COMPLETED', label:'Journey complete', desc:'Service evidence ready for review' },
];
const LOCATIONS = {
  departure: { pickup:['Sandton hotel (example)','Johannesburg business district (example)','Airport hotel (example)'], destination:['OR Tambo departures (example)','Lanseria departures (example)'] },
  arrival: { pickup:['OR Tambo arrivals (example)','Lanseria arrivals (example)'], destination:['Sandton hotel (example)','Johannesburg business district (example)','Airport hotel (example)'] },
  city: { pickup:['Sandton hotel (example)','Johannesburg business district (example)','Airport hotel (example)'], destination:['Johannesburg business district (example)','Sandton hotel (example)','Airport hotel (example)'] },
};
const SERVICE_LABELS = { chauffeur:'Chauffeur transfer', 'meet-assist':'Airport meet & assist', both:'Complete airport journey' };

function parseBridge(raw, direction) {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (Object.keys(parsed).sort().join(',') !== 'direction,id,status,updatedAt') return null;
  if (parsed.id !== DEMO_ID || parsed.direction !== direction || !Object.hasOwn(LOCATIONS, direction)) return null;
  if (!STEPS.some(s=>s.key===parsed.status) || typeof parsed.updatedAt !== 'string' || !Number.isFinite(Date.parse(parsed.updatedAt))) return null;
  return { id:DEMO_ID, direction, status:parsed.status, updatedAt:parsed.updatedAt };
}
function validateRequest(input) {
  if (!input || !Object.hasOwn(LOCATIONS, input.direction)) return 'Choose a journey type.';
  const loc = LOCATIONS[input.direction];
  if (!loc.pickup.includes(input.pickup)||!loc.destination.includes(input.destination)) return 'Choose an example route.';
  if (input.pickup===input.destination) return 'Pickup and drop-off must be different.';
  if (!Object.hasOwn(SERVICE_LABELS,input.service) || (input.direction==='city' && input.service!=='chauffeur')) return 'Choose a valid service.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{2}:\d{2}$/.test(input.time)) return 'Choose a date and pickup time.';
  const date = new Date(input.date+'T'+input.time+':00+02:00');
  if(!Number.isFinite(date.getTime()) || new Date(date.getTime()+7200000).toISOString().slice(0,16) !== input.date+'T'+input.time) return 'Choose a valid date and time.';
  if (!['1','2','3','4','5','6'].includes(input.passengers)||!['0','1','2','3','4+'].includes(input.bags)) return 'Choose passenger and baggage counts.';
  return null;
}
function formatHandoff(req) {
  return ['RYDE ONE — DEMO ONLY / NOT A BOOKING', 'Reference: '+DEMO_ID, 'Direction: '+req.direction, 'Pickup: '+req.pickup, 'Drop-off: '+req.destination, 'Pickup time: '+req.date+' '+req.time+' SAST', 'Service: '+SERVICE_LABELS[req.service], 'Passengers: '+req.passengers+' · Bags: '+req.bags, 'Next: dispatch review and verified quote. No payment taken.'].join('\n');
}

if (typeof module!=='undefined' && module.exports) module.exports={parseBridge,validateRequest,formatHandoff,DEMO_ID,BRIDGE_KEY,STEPS,LOCATIONS};
if (typeof document!=='undefined') {
  const $=id=>document.getElementById(id);
  const form=$('ride-form');
  let request=null;
  let bridge=null;
  const direction=()=>form.elements.direction.value;
  const selectedService=()=>form.elements.service.value;
  const read=()=>Object.fromEntries(new FormData(form));
  function replaceOptions(select, values) {
    select.replaceChildren(...values.map(value=>new Option(value, value)));
  }
  function dateSast() {
    const p=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Africa/Johannesburg'}).formatToParts();
    return ['year','month','day'].map(type=>p.find(x=>x.type===type).value).join('-');
  }
  $('service-date').value=dateSast();
  function resetRequest() {
    request=null;bridge=null;$('copy-request').disabled=true;
    $('form-error').hidden=true;$('handoff-text').hidden=true;$('handoff-text').value='';
    $('action-result').textContent='';
    render();
  }
  function changeDirection() {
    const d=direction(),loc=LOCATIONS[d];
    replaceOptions($('pickup'),loc.pickup);replaceOptions($('destination'),loc.destination);
    const isCity=d==='city';
    for (const [card,radio] of [['airport-assist-option','airport-assist'],['both-option','both']]) {
      $(card).hidden=isCity;$(radio).disabled=isCity;
    }
    if(isCity && selectedService()!=='chauffeur') form.elements.service.value='chauffeur';
    resetRequest();
  }
  function loadBridge() {
    bridge=null;
    if(!request) return render();
    try { bridge=parseBridge(localStorage.getItem(BRIDGE_KEY),request.direction); } catch { /* Optional preview bridge may be disabled. */ }
    render();
  }
  function render() {
    const view=request||read();
    $('summary-pickup').textContent=view.pickup;
    $('summary-destination').textContent=view.destination;
    $('trip-service').textContent=SERVICE_LABELS[view.service]||'Choose service';
    $('trip-time').textContent=request ? request.date+' · '+request.time+' SAST' : 'No booking yet';
    const status=request ? (bridge?.status || 'REQUESTED') : null;
    const current=STEPS.findIndex(step=>step.key===status);
    $('status-chip').textContent=current<0?'Not requested':'Demo · '+STEPS[current].label;
    $('source-label').textContent=bridge?'Local staff simulator':request?'This tab only':'No staff update';
    $('timeline').replaceChildren(...STEPS.map((step,i)=>{
      const li=document.createElement('li');
      if (current===i) { li.className='current';li.setAttribute('aria-current','step'); }
      else if(i<current)li.className='complete';
      const icon=document.createElement('span');icon.className='step-icon';icon.setAttribute('aria-hidden','true');icon.textContent=i<current?'✓':current===i?'●':'';
      const copy=document.createElement('span');const label=document.createElement('strong');const desc=document.createElement('small');label.textContent=step.label;desc.textContent=step.desc;copy.append(label,desc);li.append(icon,copy);return li;
    }));
    $('staff-update').textContent=bridge?'Shared example status, not live. Last demo staff update: '+new Date(bridge.updatedAt).toLocaleString('en-ZA',{timeZone:'Africa/Johannesburg'})+' SAST.': 'A real dispatch update requires an authenticated staff service. This page does not track a driver’s location.';
  }
  form.addEventListener('change',e=>{
    if(e.target.name==='direction') changeDirection(); else resetRequest();
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const draft=read(),problem=validateRequest(draft);
    if(problem){$('form-error').textContent=problem;$('form-error').hidden=false;return;}
    request=Object.freeze(draft);$('form-error').hidden=true;$('copy-request').disabled=false;
    $('action-result').textContent='Demo request ready. No message was sent.';
    loadBridge();
    $('journey').scrollIntoView({block:'start'});
  });
  $('copy-request').addEventListener('click',async()=>{
    if(!request)return;
    const handoff=formatHandoff(request);
    $('handoff-text').value=handoff;$('handoff-text').hidden=false;
    try{if(!navigator.clipboard)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(handoff);$('action-result').textContent='Demo handoff copied. Nothing sent.';}
    catch{$('handoff-text').focus();$('handoff-text').select();$('action-result').textContent='Copy the selected example handoff manually. Nothing sent.';}
  });
  $('refresh-status').addEventListener('click',()=>{
    loadBridge();
    $('action-result').textContent=bridge?'Refreshed synthetic staff update.':request?'No matching simulated staff update.':'Create an example request first.';
  });
  window.addEventListener('storage',event=>{if(event.key===BRIDGE_KEY || event.key===null)loadBridge();});
  $('show-checkout').addEventListener('click',()=>{
    const instructions=$('checkout-instructions');instructions.hidden=!instructions.hidden;$('show-checkout').setAttribute('aria-expanded',String(!instructions.hidden));
  });
  $('show-checkout').setAttribute('aria-expanded','false');$('show-checkout').setAttribute('aria-controls','checkout-instructions');
  changeDirection();
}
