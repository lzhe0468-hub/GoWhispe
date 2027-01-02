// Dimensionless game tuning, calibrated around the original kart.
import {floorFlow} from './Floor.js';
import {rearWing,frontWing} from './Wing.js';
// In Pro the diffuser of G and H takes its downforce from the underbody channel, the same numbers the lab map shows.
// load: −Cl per unit of mean suction, about half of the stock downforce. drag: Cd per −Cl gained.
// balance: rearward shift per step, small because the suction acts under the middle of the car.
// The three factors are game tuning. They are not measured or CFD data.
const DIFFUSER={load:.5,drag:.12,balance:.005};
// The wings of G and H in Pro come from Wing.js. One presses the front axle, the other the rear. What counts is how much
// more one end gained than the other: TURN is how much that changes turn-in at speed.
// The axle that gives up first sets the corner limit, so a wing only pays with its partner. What presses an axle of the stock
// car is its own wing and half of the floor, see pressed below. Front first: the car pushes wide. Rear first: the tail steps out.
export const WINGS = {TURN:.9,LEAN:.12};
// G and H carry formula wings and use the wing model in Pro. O and S are closed cars on fixed part values.
export const openWheel = car => car===1||car===3;
export const stock = { nose:1,pod:1,tail:1,floor:1,pitch:6,plate:5,wing:8, spring:100, damping:70, shot:100 };
export const parts = [
  ['nose','Front wing',['Single','Twin','Cascade'],['Nose0','NoseWing','Nose2']],
  ['pod','Sidepods',['Slim','Standard','Outwash'],['Pod0','Pod1','Pod2']],
  ['tail','Rear wing',['Single','Twin','Triple'],['Tail0','Adjustable wing','Tail2']],
  ['floor','Diffuser',['Off','Standard','Extended'],[null,'Floor1','Floor2']]
];
export const fields = [
  ['pitch','Front wing angle',0,12,1,'°'],
  ['plate','Endplate outwash',0,12,1,'°'],
  ['wing','Rear wing angle',0,20,1,'°'],
  ['spring','Spring stiffness',60,150,5,'%'],
  ['damping','Damping ratio ζ',35,110,5,'%'],
  ['shot','Nitrous flow rate',60,150,5,'%']
];
// T's nitrous. 100 % is the strength that 150 % had up to 2.3.2. A tank always holds the same push: a small flow spreads it
// out, a big one gives it all at once. What a big one costs is grip in the bends, see gripLeft in Drift.js.
export const flowAt=shot=>({duration:300/shot,thrust:1.5*shot/100});
// T has a kit of its own: a rear tyre for drifting, and the nitrous flow every car has.
export const slips = ['Drift tyre',['Grip','Balanced','Loose']];
export const bike = car => car===5;
export function tune(input = {}) {
  const setup = {car:[1,2,3,4,5].includes(input?.car)?input.car:1};
  if (bike(setup.car)) {
    const legacy=[0,1,2].includes(input.slip)?input.slip:1;
    const percent=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):fallback;
    setup.rearFriction=percent(input.rearFriction,80,150,120-20*legacy);
    setup.brakeSensitivity=percent(input.brakeSensitivity,50,150,100);
    setup.slip=Math.max(0,Math.round((120-setup.rearFriction)/20)); // nearest kit for older readers
    setup.scale=2;
  }
  for (const [key,,min,max,step] of fields) {
    const v = Number.isFinite(input?.[key]) ? input[key] : stock[key];
    setup[key] = Math.min(max, Math.max(min, step*Math.round(v/step)));
  }
  const {wing,spring,damping,shot} = setup;
  for(const [k] of parts) setup[k]=[0,1,2].includes(input?.[k])?input[k]:stock[k];
  const fixed=coefficients(setup);
  // Basic keeps the fixed part values and the grip curve of v2.0. Pro reads the outer numbers.
  const basic={cd:fixed.cd,load:fixed.load,balance:fixed.balance,top:topSpeed(fixed.cd),
    grip:1+.26*Math.tanh((fixed.load-.48)*2.3)-.62*Math.abs(fixed.balance)};
  // rear, front: what each wing adds, for the lab maps. The old values rise in a straight line and never stall.
  basic.rear={load:fixed.rear,stall:0};
  basic.front={load:fixed.front,stall:0};
  const {cd,load,balance,rear,front,turnIn,axles}=openWheel(setup.car)?withWings(setup):{...fixed,rear:basic.rear,front:basic.front,turnIn:fixed.balance,axles:null};
  // A mismatched axle pair loses usable grip. Extra downforce helps less and less while its drag keeps growing,
  // so each circuit has its own best kit. The power is a game setting: a real tyre would gain far more from downforce. Cars.js applies this same number to the corner limits.
  const hold=axles?.map((a,i)=>(Math.max(a,.03)/pressed[i])**.24);
  const grip=(hold?Math.min(...hold):(load/.48)**.2)*(1-.62*Math.abs(balance));
  // -1: the front lets go first, 1: the rear does. 0: both together, as the stock car.
  const oversteer=hold?Math.max(-1,Math.min(1,(hold[0]-hold[1])/WINGS.LEAN)):0;
  return {...setup,...(openWheel(setup.car)&&{air:front.air,axleHold:hold}),cd,load,balance,turnIn,rear,front,grip,oversteer,top:topSpeed(cd),basic,
    response: Math.sqrt(spring/100)*(1-(damping-70)*.002),
    curb:1+(spring-100)*.006+Math.abs(damping-70)*.005,
    duration:450/shot, thrust:shot/100, ...(bike(setup.car)&&flowAt(shot))};
}
// T's tank works by pressure: a full one pushes hardest, a nearly empty one is soft. The tank empties at the same rate
// either way, so when to spray matters. A real bottle would also flow slower when low, which would even it out again.
export const TANK={empty:.7,full:1.3};
export const tankPush=level=>TANK.empty+(TANK.full-TANK.empty)*level;
// T setups kept by 2.3.2 and earlier: brake 130 % and flow 150 % of that scale are 100 % now. An untouched one stays stock.
export function fromSaved(saved){
  if(!saved||!bike(saved.car)||saved.scale===2)return saved;
  const old=tune(saved);
  if(old.rearFriction===100&&old.brakeSensitivity===100&&old.shot===100)return old;
  return {...old,brakeSensitivity:old.brakeSensitivity-30,shot:old.shot/1.5};
}
const topSpeed=cd=>Math.cbrt(.57072/cd);
// Drag, downforce and front-rear balance, relative to the original twin front, standard pods, rear and floor.
// With a diffuser model the floor terms follow the suction gained or lost against the standard diffuser.
function coefficients(setup,diffuser){
  const {wing}=setup,n=setup.nose-1,p=setup.pod-1,r=setup.tail-1,f=setup.floor-1;
  const rearEffect=1+.32*r,wash=.6+.4*Math.min(1,wing/8);
  const floor=diffuser?diffuser.load*(floorFlow(setup).suction-floorFlow({...setup,floor:1}).suction):.082*f*wash;
  const load=.2+.035*wing*rearEffect+(.076*n+.041*p+.047*r+.018*p*Math.max(0,f))*wash+floor;
  return {
    cd:.54+.034*n+.021*p+.039*r+(diffuser?diffuser.drag*floor:.026*f)+.00048*wing**2*rearEffect,
    load,rear:.035*wing*rearEffect+.047*r*wash,front:frontWing(stock.nose).load+.076*n*wash,
    balance:.074*n-(diffuser?.balance??.028)*f-.043*r-.006*(wing-8)*rearEffect,
  };
}
const rearNow=rearWing(stock.tail,stock.wing),frontNow=frontWing(stock.nose,stock.pitch,stock.plate);
// −Cl on the front and the rear axle of the stock car. The −Cl of .48 on the panel is the two wings. What the floor of the
// stock car adds is not in it, only what another floor adds or takes.
const under=DIFFUSER.load*floorFlow(stock).suction/2,pressed=[frontNow.load+under,rearNow.load+under];
function withWings(setup){
  const plain={...setup,nose:stock.nose,tail:stock.tail,wing:stock.wing};
  const rest=coefficients(plain,DIFFUSER),rear=rearWing(setup.tail,setup.wing),front=frontWing(setup.nose,setup.pitch,setup.plate);
  const back=rear.load-rearNow.load,nose=front.load-frontNow.load;
  // The front wing also decides how much air is left for the floor. O and Basic have no front wing angles.
  const floor=DIFFUSER.load*(floorFlow({...setup,air:front.air}).suction-floorFlow(plain).suction);
  const load=rest.load+back+nose+floor,uneven=nose-back,balance=rest.balance,both=(rest.load-.48+floor)/2;
  return {
    cd:rest.cd+rear.drag-rearNow.drag+front.drag-frontNow.drag+DIFFUSER.drag*floor,
    // Bare kits ease towards zero downforce instead of crossing it.
    load:load<.12?.12*Math.exp(load/.12-1):load,
    balance,turnIn:balance+WINGS.TURN*uneven,rear,front,axles:[pressed[0]+nose+both,pressed[1]+back+both],
  };
}
// The models are built at the stock angles, so only the difference is turned. The wing pitches about its leading edge.
// Each endplate turns about its own upright axis: the rear edge moves outward as the outwash angle grows.
const HINGE={y:.45,z:10.9};
function poseNose(node,name,pitch,plate){
  const a=pitch*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  node.rotation.x=a;
  node.position.set(0,HINGE.y*(1-c)+HINGE.z*s,HINGE.z*(1-c)-HINGE.y*s);
  for(const [side,sign] of [['L',-1],['R',1]]){
    const end=node.getObjectByName(name+side);
    if(end)end.rotation.y=sign*plate*Math.PI/180;
  }
}
// Hidden Pro angles must not alter the Basic model, floor map or lap comparison.
export function modeKit(setup,basic){
  return basic && openWheel(setup.car)
    ? {...setup,pitch:stock.pitch,plate:stock.plate,air:undefined}
    : setup;
}
export function fitAero(root, setup){
  const formula=root.getObjectByName('GW-01'), prototype=root.getObjectByName('GW-02'), hybrid=root.getObjectByName('GW-03'), shark=root.getObjectByName('GW-04'), cocoon=root.getObjectByName('GW-05');
  if(formula||prototype||hybrid||shark||cocoon){
    if(formula)formula.visible=setup.car===1;
    if(prototype)prototype.visible=setup.car===2;
    if(hybrid)hybrid.visible=setup.car===3;
    if(shark)shark.visible=setup.car===4;
    if(cocoon)cocoon.visible=setup.car===5;
    if(setup.car===5)return; // no wings, no pods
    root=setup.car===2?prototype:setup.car===3?hybrid:setup.car===4?shark:formula;
    if(!root)return;
  }
  for(const [key,,,names] of parts){
    // Models without alternate shapes keep their standard part on screen.
    const shown=names[setup[key]]===null||root.getObjectByName(names[setup[key]])?setup[key]:1;
    names.forEach((name,i)=>{
    if(!name)return;
    const node=root.getObjectByName(name);
    if(!node)return;
    node.visible=i===shown;
    if(key==='tail')node.rotation.x=setup.wing*Math.PI/180;
    if(key==='nose'&&openWheel(setup.car))poseNose(node,name,(setup.pitch??stock.pitch)-stock.pitch,(setup.plate??stock.plate)-stock.plate);
    });
  }
}
export function suspension(s,dt,target,setup) {
  const w=14*Math.sqrt(setup.spring/100);
  // Substep the damped spring for stable response at low frame rates.
  const n=Math.ceil(dt*120);
  for(let i=0;i<n;i++){
    s.rate+=((target*100/setup.spring-s.angle)*w*w-2*setup.damping/100*w*s.rate)*dt/n;
    s.angle+=s.rate*dt/n;
  }
}