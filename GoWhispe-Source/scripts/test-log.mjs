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
    const openingLap=s.lapTimes.length===0, beforeCharge=s.nitro;
    game.stepPhysics(1/60);log.update(s);
    if(kit.car===3 && openingLap && s.lapTimes.length===1){
      assert(beforeCharge>0 && s.nitro>=beforeCharge,'H carries recovered charge across the line');
    }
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

assert(wild.some(l=>l.slideSeconds>0&&l.slideLoss>0));
assert(stock.every(l=>l.axle===5&&l.spin===undefined&&Number.isFinite(l.slideLoss)));
assert.equal(compareKits(stock.map(l=>({...l,axle:4}))).length,0);
const hybrid=race({car:3,shot:120},{nitro:true});
assert(hybrid.every(l=>l.hybrid)&&hybrid[1].nitro>0);
assert.equal(compareKits(hybrid)[0].n,2);
assert.equal(compareKits(hybrid.map(l=>({...l,hybrid:false}))).length,0);
assert.equal(compareKits(hybrid.map(l=>({...l,regen:undefined}))).length,0);
assert.equal(kitText(hybrid[0].kit,true),'Motor output 120%');

// Grouping: flying laps only, stock is the reference, one changed part reads as one item.
const rows=compareKits([...stock,...long]);
assert.equal(rows.length,2);
assert(rows[0].kit.floor===2&&rows[0].n===2&&rows[0].gap===rows[0].best-rows[1].best && rows[0].gap<-.1&&rows[1].stock&&rows[1].gap===null);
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
// T: its own three settings tell kits apart, laps with nitrous count, and each slide is measured.
function slideRace(kit,{hold=40,rail=false}={}){
  const from=laps.length;let on=0,starts=0,was=false,full=0,held=0;
  game.clearTouchKeys();game.setBrakeHeld(false);s.setup=tune({car:5,...kit});game.resetToStart();log.update(s);game.notifyLightsOut();
  for(let i=0,n=0;i<20000&&!s.raceFinished;i++){
    drive(game,.95,{});game.setBrakeHeld(false);
    const turn=game.sampleTrackAtArcLength(s.s+.02).turn,side=Math.sign(turn);
    if(Math.abs(turn)>4&&n<hold&&(rail||side*s.lateralOffset<.0055)){
      if(!s.drift.on)game.tapDrift();
      const out=rail&&n>25;game.setTouchKey('right',(side>0)!==out);game.setTouchKey('left',(side<0)!==out);
      if(n===10)game.setBrakeHeld(true);
      n++;
    }else if(Math.abs(turn)<=4)n=0;
    game.setNitroHeld(!s.drift.on&&s.throttle>0&&s.nitro>.5);
    game.stepPhysics(1/60);log.update(s);
    if(s.raceFinished)break;
    if(s.drift.on){on++;if(!was)starts++;if(1-s.nitro-s.drift.charge<1e-6)full++;if(s.throttle<0)held++}
    was=s.drift.on;
  }
  game.setNitroHeld(false);game.setBrakeHeld(false);
  const now=laps.slice(from),sum=f=>now.reduce((a,l)=>a+f(l),0);
  assert.equal(now.length,3);
  assert(Math.abs(sum(l=>l.slides)-starts)<=1,'every slide is counted once');
  assert(Math.abs(sum(l=>l.slides*(l.slide??0))-on/60)<.5,'slide seconds '+[sum(l=>l.slides*(l.slide??0)),on/60]);
  assert(Math.abs(sum(l=>l.full)-full/60)<.1&&Math.abs(sum(l=>l.trail)-held/60)<.1);
  assert(now.every(l=>l.race===now[0].race));
  return now;
}
const calm=slideRace({}),loose=slideRace({rearFriction:80}),soft=slideRace({brakeSensitivity:50,shot:60}),rough=slideRace({},{rail:true,hold:200});
assert(calm[1].slides>3&&calm[1].trail>0&&calm[1].nitro>0&&calm.every(l=>l.lost===0));
assert(rough.some(l=>l.lost>0),'the rail takes a slide');
const sets=compareKits([...calm,...loose,...soft]);
assert.equal(sets.length,3);assert(sets.every(r=>r.n===2)&&sets.filter(r=>r.stock).length===1);
assert.equal(kitText(loose[0].kit),'Rear friction 80%');assert.equal(kitText(calm[0].kit),'原厂');
assert.equal(compareKits(calm.map(({kit:{rearFriction,...kit},...l})=>({...l,kit}))).length,0); // T laps from before the sliders
assert.equal(compareKits(calm.map(l=>({...l,feel:4})))[0].avg_feel,4);
// Laps from before T's last change in driving stay listed but are not compared.
assert.equal(compareKits([...calm.map(({scale,...l})=>l),...calm.map(l=>({...l,scale:3}))]).length,0);
assert.equal(compareKits(loose.map(l=>({...l,scale:4}))).length,0);
assert.equal(compareKits(calm.map(l=>({...l,scale:4}))).length,0);
assert.equal(compareKits(calm.map(l=>({...l,scale:5}))).length,0);
assert.equal(compareKits(calm.map(l=>({...l,scale:6}))).length,0);
assert.equal(compareKits(calm.map(l=>({...l,scale:7}))).length,0);
assert(calm.every(l=>l.scale===8&&l.rescue>=0&&l.rescue<=l.lift+.1&&(l.level===null||l.level>.4&&l.level<=1))&&calm.some(l=>l.level),'the rider here starts to spray above half');
assert(!('slides' in stock[0])&&!('rearFriction' in stock[0].kit),'the other cars are logged as before');
console.log('T',sets.map(r=>[kitText(r.kit),+r.best.toFixed(2),+r.avg_slide.toFixed(2),+r.avg_drop.toFixed(1),+r.avg_full.toFixed(2),r.avg_gap]));
game.setBasic(true);
const basic=race({floor:2,pitch:12,plate:0},{lift:false});
assert(basic.every(l=>l.kit.pitch===6 && l.kit.plate===5));
assert(basic[1].mode==='basic'&&basic[1].load===.562&&basic[1].top<200);
game.world.free();
console.log('PASS lap log: 3 laps per race, throttle, rail, nitrous, no AI laps, kits compared',rows.map(r=>[r.best,r.gap]));
