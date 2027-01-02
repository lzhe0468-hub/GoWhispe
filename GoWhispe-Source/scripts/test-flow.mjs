// The maps of the laboratory against answers that are known exactly, and the solved air round the cars against common sense.
import assert from 'node:assert/strict';
import {panelFlow,wingPressure} from '../src/physics/WingPanels.js';
import {flowBox,flowData} from '../src/scene/FlowFields.js';
import {frontWing,rearWing,tails} from '../src/physics/Wing.js';
import {wingLift} from '../src/physics/WingPanels.js';
import {tune} from '../src/physics/Setup.js';
// A round cylinder: Cp = 1 - 4 sin².
const ring=Array.from({length:61},(_,i)=>[Math.cos(2*Math.PI*i/60),Math.sin(2*Math.PI*i/60)]);
for(const p of panelFlow([ring]))assert(Math.abs(p.cp-(1-4*(p.y/Math.hypot(p.x,p.y))**2))<.01);
// A 12 % section: lift within 2 % of 2 pi (1 + .77 t) sin a, and none at 0 degrees.
const wing=a=>Array.from({length:81},(_,i)=>{const t=2*Math.PI*i/80,x=.5*(1+Math.cos(t)),y=.6*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4)*(i<=40?-1:1);return [x*Math.cos(a)+y*Math.sin(a),-x*Math.sin(a)+y*Math.cos(a)]});
for(const deg of [0,4,8]){const a=deg*Math.PI/180,cl=-panelFlow([wing(a)]).reduce((s,p)=>s+p.cp*p.n[1]*p.l,0),want=2*Math.PI*(1+.77*.12)*Math.sin(a);assert(Math.abs(cl-want)<.02*Math.max(.05,want),'Cl '+cl+' '+want)}
// More angle, more elements and the road nearby all make more suction below.
for(const n of [0,1,2])for(const front of [true,false])assert(wingPressure(n,10,front).gap>wingPressure(n,2,front).gap*.95);
assert(wingPressure(1,6,false).gap>wingPressure(0,6,false).gap&&wingPressure(1,6,true).gap>wingPressure(1,6,false).gap);
// The endplate: a vortex even at 0 degrees, and it grows faster than the angle.
const v=plate=>frontWing(1,6,plate).vortex;assert(v(0)>.2&&Math.abs(v(5)-1)<1e-9&&v(12)-v(6)>v(6)-v(0));
const [nx,ny,nz]=flowBox.size;
for(const car of [1,2,3,4]){
  const raw=Buffer.from(flowData[car],'base64');assert.equal(raw.length,nx*ny*nz*3);
  const at=(x,y,z)=>{const i=q=>Math.floor((q[0]-q[1][0])/(q[1][1]-q[1][0])*q[2]),k=(i([z,flowBox.z,nz])*ny+i([y,flowBox.y,ny]))*nx+i([x,flowBox.x,nx]);return [0,1,2].map(c=>raw[k*3+c]/255*4-2)},speed=(...p)=>Math.hypot(...at(...p));
  assert(Math.abs(speed(7.4,6.8,13)-1)<.06,'undisturbed far away');assert(at(3,6.5,0)[2]<-.9);
  const nose=Math.min(...[10.9,11.3,11.7,12.1].flatMap(z=>[.6,1,1.5].map(y=>speed(.2,y,z))));assert(nose<.8,'slow in front of the nose '+car+' '+nose);
  assert(Math.max(...[-3,-2,-1,0].flatMap(z=>[4.6,5.2,5.8,6.4].map(y=>speed(.2,y,z))))>1.05,'fast over the top '+car);
}
// What drives the car is what colours the map: up to the stall the load of every wing is the solved one, on one common scale.
for(const type of [0,1,2])for(let a=0;a<=tails[type].stall;a++)assert(Math.abs(rearWing(type,a).load/.28-wingLift(type,a,false)/wingLift(1,8,false))<1e-9);
for(const type of [0,1,2])for(let a=0;a<=9;a++)assert(Math.abs(frontWing(type,a).load/.20-wingLift(type,a,true)/wingLift(1,6,true))<1e-9);
// A cambered wing still presses at 0 degrees, and a short wing gives less than an endless one.
assert(rearWing(1,0).load>.6*.28&&rearWing(1,0).load<.7*.28);
// And it reaches the tyres of each axle: more rear wing holds the rear, not the front.
const plain=tune({car:1}),more=tune({car:1,wing:12});assert(more.axleHold[1]>plain.axleHold[1]+.02&&Math.abs(more.axleHold[0]-plain.axleHold[0])<1e-9);
console.log('PASS flow maps: cylinder, wing section, slots, road, endplate vortex, four cars');
