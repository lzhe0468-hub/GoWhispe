import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tune} from '../src/physics/Setup.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const track=read('track_spline');
const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo);

const s=game.state;
const step=(n=1)=>{for(let i=0;i<n;i++)game.stepPhysics(1/60)};
function start(basic,shot=100,car=3){
  game.setNitroHeld(false);game.clearTouchKeys();game.setBrakeHeld(false);
  s.setup=tune({car,shot});game.setBasic(basic);game.resetToStart();
  game.notifyLightsOut();s.launchWindowTimer=0;
}
for(const basic of [true,false]){
  start(basic);
  assert.equal(s.nitro,0);
  game.setTouchKey('forward',true);game.setNitroHeld(true);step(30);
  assert(s.speed>0&&!s.spraying&&s.nitro===0);
  game.clearTouchKeys();step(2);assert.equal(s.nitro,0);
  for(const speed of [0,-.02]){
    start(basic);s.speed=speed;game.setBrakeHeld(true);step(3);assert.equal(s.nitro,0);
  }
  for(const flag of ['countdownLocked','raceFinished','autopilot']){
    start(basic);game.setBrakeHeld(true);s.speed=.15;s[flag]=true;step();
    assert.equal(s.nitro,0,flag);s[flag]=false;
  }
  const recover=speed=>{
    start(basic);s.speed=speed;
    game.setTouchKey('forward',true);game.setTouchKey('backward',true);game.setNitroHeld(true);
    step(2);assert(s.regenerating&&!s.spraying&&s.nitro>0&&s.speed<speed);
    return s.nitro;
  };
  assert(recover(.17)>recover(.08));
  start(basic);s.speed=.16;game.setBrakeHeld(true);step(basic?4:12);
  const earned=s.nitro;
  assert(earned>0&&earned<1);
  game.setBrakeHeld(false);step();assert(!s.regenerating&&s.nitro===earned);
  const initial=s.speed;
  game.setTouchKey('forward',true);game.setNitroHeld(true);step();
  assert(s.spraying&&s.nitro<earned&&s.speed>initial);
  const assisted=s.speed;
  start(basic);s.speed=.16;game.setBrakeHeld(true);step(basic?4:12);
  game.setBrakeHeld(false);step();game.setTouchKey('forward',true);step();
  assert(assisted>s.speed);
  console.log(basic?'Basic':'Pro','brake from .16:',(earned*100).toFixed(2)+'%');
  for(const shot of [60,100,150]){
    start(basic,shot);s.speed=.16;s.nitro=.9999;
    game.setBrakeHeld(true);step(3);assert.equal(s.nitro,1);
    game.setBrakeHeld(false);game.setTouchKey('forward',true);game.setNitroHeld(true);
    step(6);assert(Math.abs(s.nitro-(1-.1/s.setup.duration))<1e-8);
    step(Math.round(60*s.setup.duration)-7);
    assert(s.nitro>0&&s.spraying);
    step(2);assert.equal(s.nitro,0);
    s.nitro=.001;step(2);assert.equal(s.nitro,0);assert(!s.spraying);
    s.nitro=.6;game.resetToStart();assert.equal(s.nitro,0);
  }
  for(const car of [1,2,4,5]){
    start(basic,100,car);assert.equal(s.nitro,car===5 ? .3 : 1);
    s.speed=.15;s.nitro=.2;game.setBrakeHeld(true);step(5);
    assert.equal(s.nitro,.2);
  }
}
console.log('PASS H hybrid');
