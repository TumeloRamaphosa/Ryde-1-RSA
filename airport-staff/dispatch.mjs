/* Synthetic airport dispatch model. Roles emulate permissions only; real auth is server-side. */
export const DEMO_ID = 'DEMO-RYDE-001';
export const BRIDGE_KEY = 'ryde-demo-journey-v1';
export const STAGES = Object.freeze(['REQUESTED','ASSIGNED','MEET_READY','MET_GUEST','IN_TRANSIT','COMPLETED']);
export const ROLES = Object.freeze(['dispatch','escort','driver']);
export const ESCORTS = Object.freeze(['Escort Alpha','Escort Bravo']);
export const DRIVERS = Object.freeze(['Driver Alpha','Driver Bravo']);
export const EXCEPTIONS = Object.freeze(['Flight or pickup timing changed','Guest not at meeting point','Vehicle issue','Additional assistance needed']);
const initial = [
  {id:DEMO_ID,direction:'departure',service:'VIP departure & transfer',from:'Sandton pickup',to:'JNB terminal',window:'07:00–08:30 SAST',stage:'REQUESTED'},
  {id:'DEMO-RYDE-002',direction:'arrival',service:'Meet & assist / onward transfer',from:'JNB arrivals',to:'Sandton hotel',window:'10:30–12:00 SAST',stage:'ASSIGNED',escort:ESCORTS[1],driver:DRIVERS[1]},
  {id:'DEMO-RYDE-003',direction:'departure',service:'Terminal escort & transfer',from:'Sandton pickup',to:'JNB terminal',window:'14:00–15:30 SAST',stage:'REQUESTED'}
];
const fail = (message) => { throw new Error(message); };
export function createDemoJobs(){
  return initial.map(x=>({...x,revision:0,exception:null,driverConfirmed:false,escortConfirmed:false,events:[]}));
}
export function permitted(job, role, action){
  if (!ROLES.includes(role) || job.stage==='COMPLETED') return false;
  if (action==='EXCEPTION') return !job.exception;
  if (action==='RESOLVE') return role==='dispatch' && !!job.exception;
  if (job.exception) return false;
  const expected={
    ASSIGN:['REQUESTED','dispatch'],
    MEET_READY:['ASSIGNED','escort'],
    MET_GUEST:['MEET_READY','escort'],
    IN_TRANSIT:['MET_GUEST','driver'],
    DRIVER_PROOF:['IN_TRANSIT','driver'],
    ESCORT_PROOF:['IN_TRANSIT','escort'],
    COMPLETE:['IN_TRANSIT','dispatch']
  }[action];
  if(!expected||job.stage!==expected[0]||role!==expected[1]) return false;
  if(action==='DRIVER_PROOF') return !job.driverConfirmed;
  if(action==='ESCORT_PROOF') return !job.escortConfirmed && (job.direction!=='departure'||job.driverConfirmed);
  if(action==='COMPLETE') return job.escortConfirmed&&job.driverConfirmed;
  return true;
}
export function applyCommand(job, command){
  if(!job || command.id!==job.id) fail('Unknown demo job.');
  if(command.revision!==job.revision) fail('Stale state. Reload the latest demo job.');
  if(!permitted(job,command.role,command.action)) fail('This action is unavailable for the selected role or stage.');
  const time=new Date(command.at);
  if(typeof command.at!=='string'||Number.isNaN(time.valueOf())) fail('Invalid event timestamp.');
  if(job.events.length && time.valueOf()<Date.parse(job.events.at(-1).at)) fail('Event timestamp is older than the audit history.');
  const at=time.toISOString();
  let patch={},detail;
  switch(command.action){
    case 'ASSIGN':
      if(!ESCORTS.includes(command.escort)||!DRIVERS.includes(command.driver)) fail('Choose an available demo escort and driver.');
      patch={stage:'ASSIGNED',escort:command.escort,driver:command.driver};
      detail='Escort and driver assigned';break;
    case 'MEET_READY': patch={stage:'MEET_READY'};detail='Meeting point ready';break;
    case 'MET_GUEST': patch={stage:'MET_GUEST'};detail='Guest met by escort';break;
    case 'IN_TRANSIT': patch={stage:'IN_TRANSIT'};detail='Driver accepted guest handoff';break;
    case 'DRIVER_PROOF':
      patch={driverConfirmed:true};detail='Driver confirmed drop-off';break;
    case 'ESCORT_PROOF':
      patch={escortConfirmed:true};detail=job.direction==='departure'?'Escort confirmed terminal handover':'Escort confirmed arrival handover';break;
    case 'COMPLETE':
      patch={stage:'COMPLETED'};detail='Dispatch reviewed service confirmations';break;
    case 'EXCEPTION':
      if(!EXCEPTIONS.includes(command.reason)) fail('Select an exception reason.');
      patch={exception:command.reason};detail='Exception reported: '+command.reason;break;
    case 'RESOLVE':patch={exception:null};detail='Dispatch resolved the reported exception';break;
    default:fail('Unknown action.');
  }
  return {...job,...patch,revision:job.revision+1,events:[...job.events,{revision:job.revision+1,action:command.action,role:command.role,detail,at}]};
}
export function bridgeRecord(job){
  if(job.id!==DEMO_ID||!STAGES.includes(job.stage)||!['arrival','departure','city'].includes(job.direction)) fail('Not a bridge demo job.');
  return {id:job.id,status:job.stage,direction:job.direction,updatedAt:job.events.at(-1)?.at||null};
}
export function serviceReceipt(job){
  if(job.stage!=='COMPLETED'||!job.driverConfirmed||!job.escortConfirmed) fail('Service cannot be confirmed before review.');
  return {
    schema:'ryde-service-confirmation-v1',demo:true,jobId:job.id,direction:job.direction,
    status:job.stage,confirmedAt:job.events.at(-1).at,
    driverConfirmed:true,escortConfirmed:true,paymentStatus:'NOT_VERIFIED_BY_AIRPORT_STAFF',
    disclaimer:'Synthetic record only: not an invoice, payment receipt, boarding confirmation or proof of real service.'
  };
}
