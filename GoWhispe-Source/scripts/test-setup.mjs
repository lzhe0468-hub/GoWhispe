import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tune,suspension} from '../src/physics/Setup.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const track=read('track_spline');
const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo);
assert(tune({wing:20}).top<tune({wing:0}).top);
assert(tune({wing:20}).load>tune({wing:0}).load);
const s=game.state;
const speeds=[];
for(const shot of [60,100,150]){
  game.resetToStart();
  game.setNitroHeld(true);
  game.setTouchKey('forward',true);
  s.setup=tune({shot});
  s.countdownLocked=true;
  game.stepPhysics(1/60);
  assert.equal(s.nitro,1);
  game.notifyLightsOut();
  for(let i=1;i<=s.setup.duration*60+10;i++){
    game.stepPhysics(1/60);
    if(i===15)speeds.push(s.speed);
    if(i===Math.round(s.setup.duration*30))assert(Math.abs(s.nitro-.5)<1e-6);
  }
  assert.equal(s.nitro,0);
  assert(!s.spraying);
}
assert(speeds[0]<speeds[1] && speeds[1]<speeds[2]);
for(const spring of [60,150])for(const damping of [35,110]){
  const test={angle:0,rate:0};
  for(let i=0;i<80;i++)suspension(test,.05,1,tune({spring,damping}));
  assert(Math.abs(test.angle-100/spring)<1e-5);
}
game.world.free();
console.log('PASS wing balance, spring stability, launch lock, nitro duration, acceleration:',speeds);