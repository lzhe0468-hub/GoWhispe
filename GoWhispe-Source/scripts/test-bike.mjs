// T, the two-wheeler: its model, leaning, the rules of drifting, and laps on all five tracks. A simulated rider, not human laps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData,buildWinterSplineData,TRACK_CATALOG} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune,bike} from '../src/physics/Setup.js';
import {KMH} from '../src/physics/Cars.js';
import {LEAN_MAX} from '../src/physics/Drift.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...a)=>({data:new Uint8ClampedArray(4*a.at(-2)*a.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));

// Setup: only T carries a drift tyre, and nothing about the other cars changed.
assert(bike(5)&&!bike(4)&&tune({car:5}).slip===1&&tune({car:5,slip:2}).slip===2&&tune({car:5,slip:9}).slip===1);
for(const car of [1,2,3,4])assert(!('slip' in tune({car,slip:2})));

// Model: the nodes the game looks up, a sane size, wheels on the road and a shell that can be painted.
const file=readFileSync('models/GW-05.glb');
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
for(const n of ['Front','Rear','Shell','Canopy','NitroLine','NitroInner','Ledge','Cowl','Tail_light'])assert(scene.getObjectByName(n),'missing '+n);
for(const e of ['Front','Rear'])for(let i=0;i<3;i++)for(const d of 'LR')assert(scene.getObjectByName(`${e}Rim${i}${d}`),'missing rim');
let uv=0;scene.getObjectByName('Shell').traverse(o=>{if(o.isMesh&&o.material.name==='T shell')uv=o.geometry.attributes.uv?.count??0});assert(uv>1000,'the shell needs its UV');
const size=new Box3().setFromObject(scene);
assert(size.max.x<2.3&&size.min.x>-2.3&&size.max.y<5.8&&Math.abs(size.min.y)<.05&&size.max.z<7.6&&size.min.z>-7.1,'model size '+JSON.stringify(size));

const all={coaster:()=>Object.assign(read('track_spline'),{id:'coaster'}),apex:buildApexGpSplineData,suzuka:buildSuzukaGpSplineData,shadow:buildShadowSplineData,winter:buildWinterSplineData};
const pick=process.argv.slice(2),names=pick.length?pick:Object.keys(all),table=[];
assert(TRACK_CATALOG.some(t=>t.id==='winter'&&t.code==='05'));
const manifest=read('desk_manifest'),make=async name=>{const track=all[name]();return createKartPhysicsController(track,manifest,buildCoasterTrack(track).roadGeo,false)};
const start=(game,car,basic=false)=>{game.setBasic(basic);game.state.setup=tune({car});game.resetToStart();game.clearTouchKeys();game.setNitroHeld(false);game.notifyLightsOut()};

if(!pick.length||pick.includes('rules')){
  const game=await make('winter'),s=game.state,step=(n,f=()=>{})=>{for(let i=0;i<n;i++){f(i);game.stepPhysics(1/60)}};
  // The drift key does nothing on the four cars, even while steering through a bend.
  for(const car of [1,2,3,4]){start(game,car);assert.equal(s.nitro,car===3?0:1);step(200,()=>{game.tapDrift();drive(game,.9,{})});assert(!s.drift.on&&s.drift.charge===0,'car '+car+' must not drift')}
  const toBend=()=>{start(game,5);for(let i=0;i<4000&&!(Math.abs(game.sampleTrackAtArcLength(s.s).turn)>6&&s.speed>.06);i++){drive(game,.95,{});game.stepPhysics(1/60)}game.clearTouchKeys();game.setTouchKey('forward',true);return Math.sign(game.sampleTrackAtArcLength(s.s).turn)};
  // A tap alone is not a drift. A tap and then steering is.
  let side=toBend();assert(Math.abs(s.nitro-.3)<1e-9,'T starts with a part of its bottle');game.tapDrift();step(6);assert(!s.drift.on);
  game.setTouchKey(side>0?'right':'left',true);step(3);assert(s.drift.on&&s.drift.dir===side);
  step(24);assert(Math.sign(s.driftAngle)===-side&&Math.abs(s.driftAngle)>.2,'the rear steps out');assert(s.isDrifting);
  // Letting go straightens up and pays out.
  const before=s.nitro,due=s.drift.charge;assert(due>0);game.setTouchKey(side>0?'right':'left',false);step(20);assert(!s.drift.on);assert(s.drift.last>0&&s.nitro>before);
  step(90,()=>drive(game,.9,{}));assert(Math.abs(s.driftAngle)<.02,'straight again');
  // The rail takes it all.
  side=toBend();game.tapDrift();game.setTouchKey(side>0?'right':'left',true);step(30);assert(s.drift.on);const kept=s.nitro;
  game.setTouchKey(side>0?'right':'left',false);game.setTouchKey(side>0?'left':'right',true);for(let i=0;i<200&&s.drift.on;i++){s.speed=Math.max(s.speed,.12);game.stepPhysics(1/60)}
  assert(!s.drift.on);assert(s.drift.last===0?s.nitro<=kept+1e-9:s.nitro>=kept);
  // Nothing happens before the lights go out.
  start(game,5);s.countdownLocked=true;game.tapDrift();game.setTouchKey('left',true);step(30);assert(!s.drift.on);
  game.world.free();
}
for(const name of names.filter(n=>n!=='rules')){
  const game=await make(name),s=game.state,lap={};let hits=0;game.onRailImpact(()=>hits++);
  for(const basic of [true,false]){
    start(game,5,basic);let max=0,lean=0;const h=hits;
    // Basic: hold W and steer, nothing else. It has to get round by itself.
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,.95,basic?{lift:false}:{});game.stepPhysics(1/60);assert(Number.isFinite(s.speed+s.lean.angle+s.driftAngle));max=Math.max(max,s.speed);lean=Math.max(lean,Math.abs(s.lean.angle))}
    assert.equal(s.lapTimes.length,2,name+' was not finished');assert(lean>.45&&lean<LEAN_MAX*1.12,name+' lean '+lean);assert(hits-h<=(basic?2:0),name+' rail hits '+(hits-h));
    lap[basic]=s.lapTimes[1];table.push({track:name,mode:basic?'basic':'pro',lap:+lap[basic].toFixed(2),top:Math.round(max*KMH),lean:Math.round(lean*57.3)});
  }
  start(game,2);for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,.95,{});game.stepPhysics(1/60)}
  assert(Math.abs(lap.false/s.lapTimes[1]-1)<.08,name+': without drifting T is about as quick as O');
  game.world.free();
}
if(table.length)console.table(table);
console.log('PASS bike');
