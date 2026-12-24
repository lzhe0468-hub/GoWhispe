import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {buildShadowSplineData,buildApexGpSplineData,buildSuzukaGpSplineData} from '../src/scene/TrackPresets.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const classic=read('track_spline');classic.id='coaster';
const rows=[];
for(const track of [classic,buildApexGpSplineData(),buildSuzukaGpSplineData(),buildShadowSplineData()]){
  const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false);
  const s=game.state;
  const launch=()=>{game.resetToStart();game.notifyLightsOut();game.keys.backward=false;game.keys.forward=true;for(let i=0;i<75;i++)game.stepPhysics(1/60);game.keys.forward=false;return s.speed};
  const v0=launch();
  let t=0,half=null,at1=null;
  for(;t<1800&&s.speed!==0;t++){game.stepPhysics(1/60);if(t===59)at1=s.speed/v0;if(half===null&&s.speed<v0/2)half=(t+1)/60;assert(s.speed>=0,'no roll back')}
  assert(at1>.15&&at1<.95&&t>90,'lifting slows the car, yet it keeps rolling');
  assert.equal(s.speed,0,'comes to rest');
  for(let i=0;i<120;i++)game.stepPhysics(1/60);
  assert.equal(s.speed,0,'stays parked');
  // Same start, brakes on.
  launch();game.keys.backward=true;let b=0;for(;b<600&&s.speed>.01;b++)game.stepPhysics(1/60);
  assert(b/60<t/60/3,'brakes stop far sooner than lifting');
  rows.push({track:track.id,launch:+v0.toFixed(3),after1s:+at1.toFixed(2),halfSpeed_s:half&&+half.toFixed(2),rest_s:+(t/60).toFixed(2),brake_s:+(b/60).toFixed(2)});
  game.world.free();
}
console.table(rows);
console.log('PASS coasting, rest, parking and braking');
