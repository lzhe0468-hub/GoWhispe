// Car speeds, corner limits and lap lengths of v2.1. A simulated driver, not human laps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune} from '../src/physics/Setup.js';
import {KMH,performance as able,cornerSpeed,overLimit} from '../src/physics/Cars.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));

// The limit itself: at the limit speed the tyres are exactly used up, tighter is slower, downforce and banking help.
const g=able(tune({car:1})),o=able(tune({car:2}));
for(const radius of [.03,.06,.12])assert(Math.abs(overLimit(g,cornerSpeed(g,1/radius,5),1/radius,5))<1e-9);
assert(cornerSpeed(g,30)<cornerSpeed(g,15));
assert(cornerSpeed(g,-20,-15)===cornerSpeed(g,20,15)&&cornerSpeed(g,20,15)>cornerSpeed(g,20,0));
assert(cornerSpeed(able(tune({wing:20})),12)>cornerSpeed(able(tune({wing:0})),12));
assert(cornerSpeed(g,10)>cornerSpeed(o,10)&&g.top>o.top);
assert(cornerSpeed(g,3)===Infinity);

const rows=[];
for(const track of [Object.assign(read('track_spline'),{id:'coaster'}),buildApexGpSplineData(),buildSuzukaGpSplineData(),buildShadowSplineData()]){
  const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false);
  const s=game.state;
  let hits=0;game.onRailImpact(()=>hits++);
  // The turn rate is geometric: over a lap it adds up to whole turns on every circuit, however it is sampled.
  let sum=0;for(let d=0;d<track.total_length_m;d+=.001)sum+=game.sampleTrackAtArcLength(d).turn*.001;
  assert(Math.abs(sum/(2*Math.PI)-Math.round(sum/(2*Math.PI)))<.02,track.id+' turns '+sum);
  for(const car of [1,2])for(const [style,margin,opt] of [['driver',.95,{}],['W held',1,{lift:false}]]){
    game.resetToStart();game.clearTouchKeys();s.setup=tune({car});game.notifyLightsOut();hits=0;
    let max=0,min=9;
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){
      drive(game,margin,opt);game.stepPhysics(1/60);
      assert(Number.isFinite(s.speed)&&s.speed>=0);
      if(s.lapTimes.length===1){max=Math.max(max,s.speed);min=Math.min(min,s.speed)}
    }
    assert.equal(s.lapTimes.length,2);
    rows.push({track:track.id,car:'GO'[car-1],style,lap:+s.lapTimes[1].toFixed(2),hits,max:Math.round(max*KMH),min:Math.round(min*KMH)});
    const r=rows.at(-1);
    if(style==='driver'){
      assert.equal(hits,0);
      assert(car===1?r.max>290&&r.max<330:r.max>200&&r.max<250,'top speed '+r.max);
      assert(r.max/r.min>2.5,'straights and corners far apart');
      assert(r.lap>20&&r.lap<60,'lap length '+r.lap);
    }else assert(r.lap>rows.at(-2).lap,'holding W must not win');
  }
  // Someone who only lifts off W, a quarter of a second after the digits turn orange, beats holding W.
  for(const car of [1,2]){
    game.resetToStart();game.clearTouchKeys();s.setup=tune({car});game.notifyLightsOut();
    const orange=[];
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){
      orange.push(s.speed>game.safeSpeed(1.08,.35));
      drive(game,1,{lift:false});game.setTouchKey('forward',!orange[Math.max(0,orange.length-16)]);
      game.stepPhysics(1/60);
    }
    const held=rows.find(r=>r.track===track.id&&r.car==='GO'[car-1]&&r.style==='W held').lap;
    rows.push({track:track.id,car:'GO'[car-1],style:'lift at orange',lap:+s.lapTimes[1].toFixed(2)});
    assert(s.lapTimes[1]<held,'lifting at the warning must beat holding W: '+s.lapTimes[1]+' '+held);
  }
  // Autopilot laps cleanly with the same limits.
  game.clearTouchKeys();game.resetToStart();game.setAutopilot(true);hits=0;
  for(let i=0;i<3600;i++){game.stepPhysics(1/60);assert(s.speed>0&&s.speed<.26)}
  assert.equal(hits,0);
  game.world.free();
}
console.table(rows);
console.log('PASS car speeds, corner limits, lap length, no reward for holding W, autopilot');
