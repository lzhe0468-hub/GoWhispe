// The view of G, H, O and S: nothing at rest, lower and wider with speed, a jump with nitrous, and back again. It must never touch the driving.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRushView} from '../src/RushView.js';
const car=(id,speed,spraying=false)=>({speed,spraying,tankPush:1,boostActive:0,steerInput:0,setup:{car:id,thrust:1.5}}),run=(v,s,n=180,o)=>{for(let i=0;i<n;i++)v.step(1/60,s,o);return {...v}};
let v=createRushView();const rest=run(v,car(1,0));for(const k of ['fov','back','low','roll'])assert(Math.abs(rest[k])<1e-9,k);
let last=-1;for(const speed of [.05,.10,.15,.20,.235]){const a=run(createRushView(),car(1,speed));assert(a.fov>last&&a.low>=0);last=a.fov}
const top=run(createRushView(),car(1,.235));assert(top.fov>7&&top.fov<11&&top.low>.0015);
for(const id of [1,3]){ // nitrous: it swells within half a second, settles to a steady pull, and it lets go again
  v=createRushView();run(v,car(id,.2));const before=v.fov,back=v.back;let most=0,far=0,jump=0,was=v.fov;for(let i=0;i<50;i++){v.step(1/60,car(id,.2,true));jump=Math.max(jump,v.fov-was);was=v.fov;most=Math.max(most,v.fov);far=Math.max(far,v.back)}assert(most>before+6.5&&far>back+.0025,'car '+id);assert(jump<1,'it swells, it does not jump: '+jump);
  const held=run(v,car(id,.2,true));assert(held.fov>before+5&&held.fov<most);const after=run(v,car(id,.2),300);assert(Math.abs(after.fov-before)<.05);
}
// Brakes bring the car closer to the eye.
v=createRushView();run(v,car(1,.2));const cruise=v.back;for(let i=1;i<20;i++)v.step(1/60,car(1,.2-i*.0035));assert(v.back<cruise);
// Less motion: no shove, no tremble, no roll.
v=createRushView();for(let i=0;i<60;i++)v.step(1/60,{...car(1,.2,true),steerInput:1},{calm:true});assert(v.kick===0&&v.roll===0&&v.fov<8);
assert(!/state\.\w+\s*[-+*]?=[^=]/.test(readFileSync('src/RushView.js','utf8')),'the view only reads the car');
const kart=readFileSync('src/scene/MicroKartBuilder.js','utf8');assert(!kart.includes('performance.now() * 0.06')&&!/isEmitting =[\s\S]{0,80}steerInput/.test(kart));
// The wheels follow the road and the body rides above them. Standing still nothing moves. Whatever the body does, the tyres stay on the ground.
const {createRoadFeel}=await import('../src/RoadFeel.js'),at=[[5.3,6.4],[-5.3,6.4],[5.3,-6.9],[-5.3,-6.9]],go=(v,sec=2,fps=60,extra={})=>{const f=createRoadFeel();let s=0,most=0,body=0,rel=0;for(let i=0;i<sec*fps;i++){s+=v/fps;f.step(1/fps,{speed:v,s,setup:{spring:100,damping:70},...extra},at);most=Math.max(most,...f.wheels.map(w=>Math.abs(w.y)));body=Math.max(body,Math.abs(f.heave));rel=Math.max(rel,Math.abs(f.wheels[0].y-f.heave))}return{f,most,body,rel}};
const parked=go(0);assert(parked.most===0&&parked.body===0);const slow=go(.05),quick=go(.22);
assert(quick.most>.12&&quick.most<.6&&quick.body<quick.most*.7&&quick.rel>.08,JSON.stringify([quick.most,quick.body,quick.rel]));assert(quick.f.beats>slow.f.beats*3);
assert(Math.abs(go(.22,2,240).f.beats-quick.f.beats)<=4);assert(go(.22,2,30).most<.8);
{const f=createRoadFeel(),pitch=.02,roll=-.046;at.forEach(([x,z],i)=>assert(Math.abs(f.travel(i,[x,z],pitch,roll,0)+(-z*pitch+x*roll))<1e-12))}
console.log('PASS rush view: top speed +'+top.fov.toFixed(1)+' degrees, eye '+(top.low*1000).toFixed(1)+' mm lower');
