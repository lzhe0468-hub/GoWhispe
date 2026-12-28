import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildWinterSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune} from '../src/physics/Setup.js';
import {KMH} from '../src/physics/Cars.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...a)=>({data:new Uint8ClampedArray(4*a.at(-2)*a.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {stepDrift, resetBike, tapDrift} from '../src/physics/Drift.js';
const track=buildWinterSplineData(), args=[track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false];
const game=await createKartPhysicsController(...args);
function replay(g,setup,basic){
  const s=g.state, trace=[];
  g.setBasic(basic);g.clearTouchKeys();g.setBrakeHeld(false);s.setup=tune({car:setup.car});g.resetToStart();g.notifyLightsOut();
  function run(n){
    for(let i=0;i<n;i++){
      g.stepPhysics(1/60);
      trace.push([s.speed,s.s,s.headingYaw,s.lateralOffset,s.driftAngle,s.nitro,s.pedal,s.drift.charge]);
    }
  }
  for(let i=0;i<4000 && !(Math.abs(g.sampleTrackAtArcLength(s.s).turn)>6&&s.speed>.06);i++){
    drive(g,.95,{});run(1);
  }
  s.setup=setup;const side=g.sampleTrackAtArcLength(s.s).turn>0?'right':'left';
  g.clearTouchKeys();g.setTouchKey('forward',true);g.tapDrift();g.setTouchKey(side,true);run(27);
  const angle=Math.abs(s.driftAngle),speed=s.speed*KMH,charge=s.drift.charge;
  g.setTouchKey(side,false);run(22);
  const residual=Math.abs(s.driftAngle),exit=s.speed*KMH;
  g.setBrakeHeld(true);run(6);
  const tap=s.speed*KMH,pedal=s.pedal;
  run(14);assert.equal(s.pedal,1);g.setBrakeHeld(false);run(1);assert.equal(s.pedal,0);
  assert(trace.flat().every(Number.isFinite));
  return {trace,angle,speed,charge,residual,exit,tap,pedal};
}
if(process.argv[2]){
  const old=async name=>import(pathToFileURL(resolve(process.argv[2],'src/physics/'+name+'.js')));
  const baseline=await (await old('KartPhysicsController')).createKartPhysicsController(...args);
  const original=(await old('Setup')).tune;
  for(const basic of [false,true])for(const car of [1,2,3,4,5]){
    const input=car===5?{car}:{car,rearFriction:80,brakeSensitivity:150};
    assert.deepEqual(replay(game,tune(input),basic).trace,replay(baseline,original({car}),basic).trace);
  }
  console.log('10 reference traces identical');
}
const T=(rearFriction,brakeSensitivity)=>tune({car:5,rearFriction,brakeSensitivity});
assert.deepEqual(T(NaN,Infinity),T(100,100));
assert.deepEqual(T(999,-1),T(120,50));
for(const slip of [0,1,2])assert.deepEqual(tune({car:5,slip}),T(120-slip*20,100));
for(let f=80;f<=120;f++){
  const setup=T(f,117);
  assert.deepEqual(tune(JSON.parse(JSON.stringify(setup))),setup);
  for(const speed of [.21,.27]){
    const s={speed,hopVel:0};resetBike(s);tapDrift(s);
    stepDrift(s,{dt:1/60,steer:1,turn:6,top:1,setup,live:true});
    assert.equal(s.drift.on,speed>.24+.06*((f-100)/20));
  }
}
for(const basic of [false,true]){
  let prev;
  for(const f of [80,100,120]){
    const rows=[50,100,150].map(b=>replay(game,T(f,b),basic));
    const [lo,mid,hi]=rows;
    assert(lo.tap>mid.tap&&mid.tap>hi.tap);
    assert.equal(lo.exit,hi.exit);
    if(prev)assert(prev.angle>mid.angle&&prev.residual>mid.residual&&prev.speed<mid.speed&&prev.charge>mid.charge);
    prev=mid;
    console.log(basic?'Basic':'Pro',f,...[mid.angle,mid.speed,mid.charge,mid.residual,mid.exit,...rows.map(r=>r.tap)].map(v=>v.toFixed(4)));
  }
}
console.log('PASS T tuning');
