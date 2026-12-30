import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildWinterSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune,fromSaved,stock,tankPush} from '../src/physics/Setup.js';
import {KMH} from '../src/physics/Cars.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...a)=>({data:new Uint8ClampedArray(4*a.at(-2)*a.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {stepDrift, resetBike, tapDrift, failDrift, gripLeft, rearTyre} from '../src/physics/Drift.js';
const track=buildWinterSplineData(), args=[track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false];
const game=await createKartPhysicsController(...args);
const s0=game.state;
function replay(g,setup,basic,warm=tune({car:setup.car}),spray=false){
  const s=g.state, trace=[];
  g.setBasic(basic);g.clearTouchKeys();g.setBrakeHeld(false);s.setup=warm;g.resetToStart();g.notifyLightsOut();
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
  const lean=Math.abs(s.lean.angle),wide=s.runWide,angle=Math.abs(s.driftAngle),speed=s.speed*KMH,charge=s.drift.charge;
  g.setTouchKey(side,false);run(22);
  const residual=Math.abs(s.driftAngle),exit=s.speed*KMH;
  if(spray){g.setNitroHeld(true);run(90);g.setNitroHeld(false)}
  g.setBrakeHeld(true);run(6);
  const tap=s.speed*KMH,pedal=s.pedal;
  run(14);assert.equal(s.pedal,1);g.setBrakeHeld(false);run(1);assert.equal(s.pedal,0);
  assert(trace.flat().every(Number.isFinite));
  return {trace,lean,wide,angle,speed,charge,residual,exit,tap,pedal};
}
if(process.argv[2]){
  const old=async name=>import(pathToFileURL(resolve(process.argv[2],'src/physics/'+name+'.js')));
  const baseline=await (await old('KartPhysicsController')).createKartPhysicsController(...args);
  const original=(await old('Setup')).tune;
  for(const basic of [false,true])for(const car of [1,2,3,4,5]){
    // Run against 2.3.2: T's stock is what brake 130 % and flow 150 % were there. The other cars have no such settings.
    // T is compared without nitrous, which follows the tank now. The other cars spray as well.
    const now=tune(car===5?{car}:{car,rearFriction:80,brakeSensitivity:150}),then=original(car===5?{car,brakeSensitivity:130,shot:150}:{car});
    // T's earned nitrous changed. Compare its motion and controls without spraying.
    const motion=rows=>car===5?rows.map(([v,s,y,x,a,,p])=>[v,s,y,x,a,p]):rows;
    assert.deepEqual(motion(replay(game,now,basic,now,car!==5).trace),motion(replay(baseline,then,basic,then,car!==5).trace));
  }
  console.log('10 reference traces identical');
}
const T=(rearFriction,brakeSensitivity)=>tune({car:5,rearFriction,brakeSensitivity});
assert.deepEqual(T(NaN,Infinity),T(100,100));
assert.deepEqual(T(999,-1),T(150,50));
for(const slip of [0,1,2])assert.deepEqual(tune({car:5,slip}),T(120-slip*20,100));
// Setups from the old scale. An untouched one stays stock, saving and loading again changes nothing.
const kit=s=>[s.rearFriction,s.brakeSensitivity,s.shot];
assert.deepEqual(kit(tune(fromSaved({car:5,brakeSensitivity:130,shot:150}))),[100,100,100]);
assert.deepEqual(kit(tune(fromSaved({car:5,rearFriction:95,brakeSensitivity:120,shot:140}))),[95,90,95]);
assert.deepEqual(kit(tune(fromSaved({car:5}))),[100,100,100]);
assert.deepEqual(fromSaved(T(90,130)),T(90,130));
for(const car of [1,2,3,4]){assert.deepEqual(fromSaved({car,shot:150}),{car,shot:150});const s=tune({car,shot:150});assert(s.thrust===1.5&&s.duration===3)}
// The flow: more is always fiercer and shorter, and a tank always holds the same push. There is no right answer on the slider.
const flow=[60,70,80,90,100,110,120,130,140,150].map(shot=>tune({car:5,shot}));
for(let i=0;i<flow.length;i++){assert(Math.abs(flow[i].thrust*flow[i].duration-4.5)<1e-9);if(i)assert(flow[i].thrust>flow[i-1].thrust&&gripLeft(flow[i].thrust)<gripLeft(flow[i-1].thrust))}
// The tank: a fuller one gains more speed over the same quarter of a second, in both modes. Other cars do not care.
for(const basic of [false,true])for(const car of [5,1]){
  const gain=level=>{
    game.setBasic(basic);game.clearTouchKeys();game.setBrakeHeld(false);s0.setup=tune({car});game.resetToStart();game.notifyLightsOut();
    game.setTouchKey('forward',true);s0.nitro=level;s0.speed=.08;s0.boostActive=0;const from=s0.speed;
    game.setNitroHeld(true);for(let i=0;i<15;i++)game.stepPhysics(1/60);game.setNitroHeld(false);return s0.speed-from;
  };
  const [low,mid,full]=[.12,.5,1].map(gain);
  if(car===5)assert(low<mid&&mid<full,'T '+[basic,low,mid,full]);else assert(Math.abs(low-full)<1e-9);
}
assert(Math.abs(tankPush(0)-.7)<1e-9&&Math.abs(tankPush(1)-1.3)<1e-9&&Math.abs(tankPush(.5)-1)<1e-9);
// In the same bend at the same speed, a bigger flow runs wider in Pro. On the other cars, and in Basic, spraying takes no grip.
const wide=(car,shot,spray,basic=false)=>{
  game.setBasic(basic);game.clearTouchKeys();game.setBrakeHeld(false);s0.setup=tune({car});game.resetToStart();game.notifyLightsOut();
  for(let i=0;i<4000&&!(Math.abs(game.sampleTrackAtArcLength(s0.s).turn)>6&&s0.speed>.05);i++){drive(game,.95,{});game.stepPhysics(1/60)}
  s0.setup=tune({car,shot});game.clearTouchKeys();game.setBrakeHeld(false);game.setTouchKey('forward',true);s0.boostActive=0;s0.nitro=1;game.setNitroHeld(spray);
  let slide=0;for(let i=0;i<12;i++){s0.speed=.15;game.stepPhysics(1/60);slide+=s0.slide}game.setNitroHeld(false);return slide;
};
{const [none,small,stockFlow,big]=[wide(5,100,false),wide(5,60,true),wide(5,100,true),wide(5,150,true)];
  assert(none<small&&small<stockFlow&&stockFlow<big,'T runs wider '+[none,small,stockFlow,big]);
  console.log('running wide: no spray, 60, 100, 150 %',[none,small,stockFlow,big].map(v=>v.toFixed(2)).join(' '));}
assert(gripLeft(0)===1&&gripLeft(1.95)>.5);
// A clean slide on a full tank earns nothing more, but it still counts and still gives its shove. The rail still ends it.
{const s={speed:.12,hopVel:0,boostActive:0};resetBike(s);s.nitro=1;tapDrift(s);const setup=T(100,100);
  for(let i=0;i<60;i++){stepDrift(s,{dt:1/60,steer:1,turn:6,top:.15,setup,live:true});s.driftAngle=-.4}
  const lost=structuredClone(s);
  for(let i=0;i<15;i++)stepDrift(s,{dt:1/60,steer:0,turn:6,top:.15,setup,live:true});
  assert(!s.drift.on&&s.drift.result===1&&s.drift.last===0&&s.nitro===1&&s.boostActive>.3);
  failDrift(lost);assert(lost.drift.result===-1&&lost.boostActive===0);}
for(let f=80;f<=150;f++){
  const setup=T(f,117);
  assert.deepEqual(tune(JSON.parse(JSON.stringify(setup))),setup);
  for(const speed of [.21,.27]){
    const s={speed,hopVel:0};resetBike(s);tapDrift(s);
    stepDrift(s,{dt:1/60,steer:1,turn:6,top:1,setup,live:true});
    assert.equal(s.drift.on,speed>.24+.06*Math.min(1,(f-100)/20));
  }
}
for(const basic of [false,true]){
  let prev;
  for(const f of [80,100,120]){
    const rows=[50,100,150].map(b=>replay(game,T(f,b),basic));
    const [lo,mid,hi]=rows;
    assert(lo.tap>mid.tap&&mid.tap>hi.tap);
    assert.equal(lo.exit,hi.exit);
    if(prev){
      assert(prev.lean<mid.lean);
      if(!basic)assert(prev.speed>mid.speed);
    }
    if(prev)assert(prev.angle>mid.angle&&prev.residual>mid.residual&&prev.charge>mid.charge);
    prev=mid;
    console.log(basic?'Basic':'Pro',f,...[mid.lean,mid.wide,mid.angle,mid.speed,mid.charge,mid.residual,mid.exit,...rows.map(r=>r.tap)].map(v=>v.toFixed(4)));
  }
}
// Same speed, line and steering on 05. Isolate lateral capacity from scrub.
const banks=[];
for(const f of [80,100,120]){
  const s=game.state;
  game.setBasic(false);game.clearTouchKeys();game.setBrakeHeld(false);
  s.setup=T(100,50);game.resetToStart();game.notifyLightsOut();
  for(let i=0;i<4000&&!(Math.abs(game.sampleTrackAtArcLength(s.s).turn)>6&&s.speed>.06);i++){
    drive(game,.95,{});game.stepPhysics(1/60);
  }
  game.clearTouchKeys();game.setBrakeHeld(false);s.setup=T(f,50);
  game.setTouchKey(game.sampleTrackAtArcLength(s.s).turn>0?'right':'left',true);
  game.tapDrift();
  let slide=0;
  for(let i=0;i<12;i++){
    s.speed=.15;game.stepPhysics(1/60);slide+=s.slide;
    assert(Math.abs(s.lean.angle)<=rearTyre(s.setup).lean);
  }
  banks.push(slide);
  console.log('05',f,'limit deg',rearTyre(s.setup).lean*180/Math.PI,'outward speed',s.runWide,'slide sum',slide);
}
assert(banks[0]>banks[1]&&banks[1]>=banks[2]);
const ref=rearTyre(T(120,50));
for(let f=121;f<=150;f++){
  const tyre=rearTyre(T(f,50));
  assert.deepEqual({...tyre,scrub:ref.scrub,charge:ref.charge},ref);
  assert(tyre.charge<rearTyre(T(f-1,50)).charge);
  assert(tyre.scrub>rearTyre(T(f-1,50)).scrub);
  assert.equal(T(f,50).slip,0);
}
const speeds=[120,135,150].map(f=>replay(game,T(f,50),false).speed);
console.log('05 120/135/150% after 0.45 s',speeds);
assert(speeds[0]>speeds[1]&&speeds[1]>speeds[2]&&speeds[0]-speeds[2]>10);
// One second of steady drifting, the same bend and relative drift angle.
for(const f of [80,100,120,150]){
  const setup=T(f,50),tyre=rearTyre(setup),top=205/KMH;
  for(const [kmh,ratio] of [[100,1],[150,1],[175,.9375],[200,.875],[250,.75],[300,.75]]){
    const s={speed:kmh/KMH,hopVel:0,driftAngle:-tyre.angle};
    resetBike(s);tapDrift(s);
    const tick=()=>stepDrift(s,{dt:1/60,steer:1,turn:6,top,setup,live:true});
    tick();
    for(let i=0;i<60;i++){s.speed=kmh/KMH;tick()}
    const before=.14*tyre.charge*Math.min(1.15,kmh/205/.6);
    assert(Math.abs(s.drift.charge-before*ratio)<1e-10);
    assert.equal(s.nitro,.3);
  }
}
console.log('PASS T tuning');
