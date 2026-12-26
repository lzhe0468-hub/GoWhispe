// Basic must stay the driving of v2.0. Pro must keep its corner limits. Both share one car and one setup.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune} from '../src/physics/Setup.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));

// Second lap with W held, measured with the v2.0 source: stock, and the kit with the least drag.
const v20={coaster:[15.43,15.00],apex_gp:[14.03,12.98],suzuka_gp:[11.15,10.65],shadow:[17.07,16.60]};
const light={nose:0,pod:0,tail:0,floor:0,wing:0};
for(const track of [Object.assign(read('track_spline'),{id:'coaster'}),buildApexGpSplineData(),buildSuzukaGpSplineData(),buildShadowSplineData()]){
  const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false),s=game.state;
  const lap=kit=>{
    game.resetToStart();game.clearTouchKeys();s.setup=tune(kit);game.notifyLightsOut();
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,1,{lift:false});game.stepPhysics(1/60)}
    return s.lapTimes[1];
  };
  const pro=lap({});
  game.setBasic(true);
  v20[track.id].forEach((time,i)=>{
    const now=lap(i?light:{});
    assert(Math.abs(now-time)<.02,track.id+' basic '+now+' v2.0 '+time);
  });
  assert.equal(s.slide,0);
  game.setBasic(false);
  assert.equal(lap({}),pro,'Pro is unchanged after a visit to Basic');

  // The brake key stops the car in both modes, also with W still held, and never reverses it then.
  for(const basic of [true,false])for(const w of [true,false]){
    game.setBasic(basic);game.clearTouchKeys();s.setup=tune();game.notifyLightsOut();
    game.setTouchKey('forward',true);
    for(let i=0;i<60;i++)game.stepPhysics(1/60);
    assert(s.speed>.08);
    game.setTouchKey('forward',w);game.setBrakeHeld(true);
    let steps=0;
    while(s.speed>.005&&steps<120){game.stepPhysics(1/60);steps++}
    assert(steps<(basic?60:90),'stops in time');
    if(w)for(let i=0;i<60;i++){game.stepPhysics(1/60);assert(s.speed>=0&&s.speed<.01)}
    game.setBrakeHeld(false);game.setTouchKey('forward',true);
    for(let i=0;i<30;i++)game.stepPhysics(1/60);
    assert(s.speed>.03,'drives on after releasing the brake');
  }
  game.world.free();
}
console.log('PASS Basic equals v2.0, Pro unaffected, brake key in both modes');
