// T's auto test: it follows a given line, both ways of spraying finish cleanly enough, and the trade-off of the flow shows.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.document={documentElement:{lang:'zh-CN'},createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {buildCoasterTrack}=await import('../src/scene/CoasterTrackBuilder.js');
const {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData,buildWinterSplineData}=await import('../src/scene/TrackPresets.js');
const {createKartPhysicsController}=await import('../src/physics/KartPhysicsController.js');
const {tune}=await import('../src/physics/Setup.js');
const {bikeTest,bikeKitsToTest}=await import('../src/AutoTest.js');
const all={'01':()=>Object.assign(JSON.parse(readFileSync('public/assets/data/track_spline.json')),{id:'coaster'}),'02':buildApexGpSplineData,'03':buildSuzukaGpSplineData,'04':buildShadowSplineData,'05':buildWinterSplineData};
const kits=bikeKitsToTest(tune({car:5}));
assert.equal(kits.length,10);assert.deepEqual(kits[0],{rearFriction:100,brakeSensitivity:100,shot:100});
assert.equal(bikeKitsToTest(tune({car:5,shot:110})).length,11);
const names=process.argv.slice(2).filter(n=>all[n]);
for(const code of names.length?names:['01','05']){
  const track=all[code](),road=buildCoasterTrack(track).roadGeo;
  // A person's line: wide in, tight at the middle, wide out. Saved the way ghost frames are.
  const game=await createKartPhysicsController(track,{},road,false),s=game.state,frames=[];
  s.setup=tune({car:5});game.resetToStart();game.notifyLightsOut();
  for(let i=0;i<12000&&s.lapTimes.length<2;i++){
    const c=game.sampleTrackAtArcLength(s.s+.02).turn,want=(Math.abs(c)>3?Math.sign(c)*.004:0)+.001*Math.sin(i/70),e=s.lateralOffset-want+.12*s.lateralVel,v=game.safeSpeed(.95);
    game.setTouchKey('left',e>.0008);game.setTouchKey('right',e<-.0008);game.setTouchKey('forward',s.speed<v);game.setTouchKey('backward',s.speed>v*1.03);
    game.stepPhysics(1/60);
    if(s.lapTimes.length===1&&i%2===0)frames.push([frames.length/30,...s.position.toArray(),0,0,0,1]);
  }
  game.world.free();
  const some=names.length?kits:kits.filter(k=>k.rearFriction===100&&k.brakeSensitivity===100&&[60,100,150].includes(k.shot));
  const t0=performance.now(),{rows,line}=await bikeTest({track,road,kits:some,frames}),mid=names.length?await bikeTest({track,road,kits:some}):null;
  assert(line);
  for(const [title,set] of [['line',rows],...(mid?[['centre',mid.rows]]:[])]){
    console.log(code,title,(performance.now()-t0|0)+' ms');
    for(const r of set)console.log('  ',JSON.stringify(Object.values(r.kit)).padEnd(15),['bend','exit'].map(w=>w+' '+r[w].time.toFixed(2)+' hits '+r[w].hits.toFixed(1)+' n'+r[w].laps).join(' | '));
  }
  const by=v=>rows.find(r=>r.kit.shot===v&&r.kit.rearFriction===100&&r.kit.brakeSensitivity===100),small=by(60),big=by(150);
  if(!names.length){
    assert(rows.every(r=>r.bend.laps===12&&r.exit.laps===12),'every driver finishes');
    assert(small.bend.time-big.bend.time<small.exit.time-big.exit.time-.2,'a big flow is worth more once the bike is straight');
    assert.equal(JSON.stringify((await bikeTest({track,road,kits:[small.kit],frames})).rows[0]),JSON.stringify(small),'same line, same setup, same time');
  }
}
let steps=0;const t=buildWinterSplineData();
assert.equal(await bikeTest({track:t,road:buildCoasterTrack(t).roadGeo,kits,onStep:()=>++steps<2}),null);assert.equal(steps,2,'closing the window stops it');
console.log('PASS T auto test');
