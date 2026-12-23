// Lap-time influence of each setup part. Usage: node scripts/measure-parts.mjs <trackIndex 0-3>
// Full throttle, standing start. A simple driver taps left / right to hold the centre line, so rail hits
// do not drown the setup. Three steering gains per kit: the spread shows how far a time can be trusted.
// A simulation, not a human lap.
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune} from '../src/physics/Setup.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=n=>JSON.parse(readFileSync('public/assets/data/'+n+'.json'));
const track=[()=>Object.assign(read('track_spline'),{id:'coaster'}),buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData][+process.argv[2]]();
const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false);
const s=game.state;
function lap(kit,gain,flip=1){
  game.resetToStart();s.setup=tune(kit);game.notifyLightsOut();game.setTouchKey('forward',true);
  let hits=0,was=false;
  for(let j=0;j<12000&&!s.lapTimes.length;j++){
    const e=(s.lateralOffset+gain*s.lateralVel)*flip;
    game.setTouchKey('left',e>.0008);game.setTouchKey('right',e<-.0008);
    game.stepPhysics(1/60);
    if(s.railImpactActive&&!was)hits++;
    was=s.railImpactActive;
  }
  game.setTouchKey('left',false);game.setTouchKey('right',false);
  return {t:s.lastLapValid?s.lastLapTime:NaN,hits};
}
const gains=[.08,.12,.18];
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const run=kit=>gains.map(g=>lap(kit,g,flip));
// Pick the steering sign that keeps the car off the rails.
const flip=[1,-1].map(f=>[f,lap({},.12,f)]).sort((a,b)=>a[1].hits-b[1].hits||a[1].t-b[1].t)[0][0];
const base=run({});
const row={track:track.id,stock:+mean(base.map(v=>v.t)).toFixed(3),hits:base.map(v=>v.hits)};
const kits={nose0:{nose:0},nose2:{nose:2},pod0:{pod:0},pod2:{pod:2},tail0:{tail:0},tail2:{tail:2},floor0:{floor:0},floor2:{floor:2},wing0:{wing:0},wing20:{wing:20},allLow:{nose:0,pod:0,tail:0,floor:0},allHigh:{nose:2,pod:2,tail:2,floor:2}};
for(const [k,v] of Object.entries(kits)){
  const r=run(v).map((x,i)=>x.t-base[i].t);
  row[k]=[+mean(r).toFixed(3),+(Math.max(...r)-Math.min(...r)).toFixed(3)];
}
console.log(JSON.stringify(row));
