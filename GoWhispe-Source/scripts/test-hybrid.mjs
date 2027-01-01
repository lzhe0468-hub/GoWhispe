import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {floorFlow} from '../src/physics/Floor.js';
import {performance,cornerSpeed,overLimit} from '../src/physics/Cars.js';
import {modeKit,tune} from '../src/physics/Setup.js';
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
// Equal brake time at different render rates, including the ramp and full braking.
for(const duration of [.1,.3]){
  const runs=[30,60,120,240].map(hz=>{
    start(false);s.speed=.235;game.setBrakeHeld(true);
    for(let i=0;i<duration*hz;i++)game.stepPhysics(1/hz);
    return [s.speed,s.nitro];
  });
  for(const [v,q] of runs){
    assert(q>0 && Math.abs(q-runs[0][1])<.0002);
    assert(Math.abs(v-runs[0][0])<.0001);
  }
}
for(const wing of [0,8,20]){
  start(true);s.setup=tune({car:3,wing});s.speed=.14;game.setBrakeHeld(true);step(4);
  assert(Math.abs(s.nitro-.224823)<.0001);
}
for(const car of [1,3]){
  const custom=tune({car,plate:12,pitch:0});
  assert.equal(floorFlow(modeKit(custom,true)).suction,floorFlow(tune({car})).suction);
  assert.equal(modeKit(custom,false),custom);
  assert.notEqual(floorFlow(custom).suction,floorFlow(modeKit(custom,true)).suction);
  for(const nose of [0,1,2])for(const tail of [0,1,2])for(const floor of [0,1,2])
    for(const pod of [0,1,2])for(const wing of [0,8,12,17,20])
      for(const pitch of [0,6,12])for(const plate of [0,5,12]){
        const kit=tune({car,nose,tail,floor,pod,wing,pitch,plate}), c=performance(kit);
        assert([kit.cd,kit.load,kit.grip,c.top,c.brake].every(x=>x>0&&Number.isFinite(x)));
        assert(Math.abs(c.power-c.air*c.top**3)<1e-10);
        const turn=10, limit=cornerSpeed(c,turn);
        assert(Math.abs(overLimit(c,limit,turn))<1e-10);
      }
}
console.log('PASS H hybrid and G/H aero');
