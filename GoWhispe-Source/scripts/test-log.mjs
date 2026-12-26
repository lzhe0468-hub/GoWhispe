// The test log: what it records from real driving and how it compares kits.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune} from '../src/physics/Setup.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={documentElement:{lang:'zh-CN'},createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {createRecorder,compareKits,kitText}=await import('../src/TestLog.js');
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const track=Object.assign(read('track_spline'),{id:'coaster'});
const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false),s=game.state;
const laps=[],log=createRecorder(()=>track.id,l=>laps.push(l));
game.onRailImpact(()=>log.hit());
function race(kit,{nitro=false,lift=true}={}){
  const from=laps.length;
  game.clearTouchKeys();s.setup=tune(kit);game.resetToStart();log.update(s);
  game.notifyLightsOut();
  let held=0;
  for(let i=0;i<20000&&!s.raceFinished;i++){
    drive(game,.95,{lift});game.setNitroHeld(nitro&&s.lapTimes.length===1);
    game.stepPhysics(1/60);log.update(s);
    if(s.throttle<=0)held++;
  }
  game.setNitroHeld(false);
  for(let i=0;i<120;i++){game.stepPhysics(1/60);log.update(s)}  // after the flag nothing is added
  const now=laps.slice(from);
  assert.equal(now.length,3);
  now.forEach((l,i)=>{assert.equal(l.lap,i+1);assert(Math.abs(l.time-s.lapTimes[i])<.001);assert.equal(l.standing,i===0)});
  assert(Math.abs(now.reduce((a,l)=>a+l.lift,0)-held/60)<.1,'time off the throttle');
  return now;
}
const stock=race({}),long=race({floor:2}),boosted=race({},{nitro:true}),wild=race({},{lift:false});
assert.deepEqual([stock[1].cd,stock[1].load,long[1].cd,long[1].load],[.571,.48,.589,.63]);
assert(long[1].low>30&&long[1].top>280&&long[1].lift>0);
assert(stock.every(l=>l.hits===0&&l.nitro===0)&&boosted[1].nitro>3&&boosted[2].nitro===0);
assert(wild.some(l=>l.hits>0)&&wild.every(l=>l.hits<25)&&wild.every(l=>l.lift<.05),'holding W hits the rails');

// Grouping: flying laps only, stock is the reference, one changed part reads as one item.
const rows=compareKits([...stock,...long]);
assert.equal(rows.length,2);
assert(rows[0].kit.floor===2&&rows[0].n===2&&rows[0].gap<-.2&&rows[1].stock&&rows[1].gap===null);
assert.equal(compareKits(long)[0].gap,null);
assert.equal(compareKits(boosted)[0].n,1); // the lap with nitrous is left out
assert.equal(kitText(stock[0].kit),'原厂');
assert.equal(kitText(long[0].kit),'Diffuser Extended'); // the language store is English outside the page
assert.equal(compareKits([{old:true,time:20,kit:stock[0].kit}]).length,0);

assert.equal(compareKits([...stock,...long.map(l=>({...l,rev:1}))]).length,1); // laps on old numbers are not compared
assert.equal(compareKits([...stock,...long.map(l=>({...l,load:.562}))]).length,1); // nor a kit whose downforce has changed since

// Auto drive and an interrupted race add nothing. Basic shows its own numbers.
const before=laps.length;
game.resetToStart();game.setAutopilot(true);
for(let i=0;i<4000;i++){game.stepPhysics(1/60);log.update(s)}
game.setAutopilot(false);game.clearTouchKeys();game.resetToStart();game.notifyLightsOut();
for(let i=0;i<600;i++){drive(game);game.stepPhysics(1/60);log.update(s)}
game.resetToStart();log.update(s);
assert.equal(laps.length,before);
game.setBasic(true);
const basic=race({floor:2},{lift:false});
assert(basic[1].mode==='basic'&&basic[1].load===.562&&basic[1].top<200);
game.world.free();
console.log('PASS lap log: 3 laps per race, throttle, rail, nitrous, no AI laps, kits compared',rows.map(r=>[r.best,r.gap]));
