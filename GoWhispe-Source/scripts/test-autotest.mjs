// Auto test: the line comes back from ghost frames, the ranking of kits holds, and the page's own game is untouched.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.document={documentElement:{lang:'zh-CN'},createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {buildCoasterTrack}=await import('../src/scene/CoasterTrackBuilder.js');
const {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData}=await import('../src/scene/TrackPresets.js');
const {createKartPhysicsController}=await import('../src/physics/KartPhysicsController.js');
const {stock,tune}=await import('../src/physics/Setup.js');
const {autoTest,kitsToTest,lineFromGhost}=await import('../src/AutoTest.js');
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));

const kits=kitsToTest(tune());
assert.equal(kits.length,15);
assert.equal(kitsToTest(tune({car:2})).length,11,'O has no front wing angles');
assert(kits.every(k=>Object.keys(stock).filter(x=>k[x]!==stock[x]).length<=1),'one part at a time');
const own=kitsToTest(tune({tail:2,wing:12}));
assert.equal(own.length,16);
assert(own.some(k=>k.nose===2&&k.tail===2&&k.wing===12),'parts are changed on the current kit');

let other;
for(const [code,track] of [['01',Object.assign(read('track_spline'),{id:'coaster'})],['02',buildApexGpSplineData()],['03',buildSuzukaGpSplineData()],['04',buildShadowSplineData()]]){
  const road=buildCoasterTrack(track).roadGeo,length=track.total_length_m;
  const game=await createKartPhysicsController(track,{},road,false),s=game.state;
  // A wandering driver leaves a line, saved as ghost frames are: world positions, 30 a second.
  const frames=[],truth=[];
  s.setup=tune();game.resetToStart();game.notifyLightsOut();
  for(let i=0;i<12000&&s.lapTimes.length<2;i++){
    const c=game.sampleTrackAtArcLength(s.s+.02).signedCurvature,want=(Math.abs(c)>.2?Math.sign(c)*.004:0)+.0015*Math.sin(i/70);
    const e=s.lateralOffset-want+.12*s.lateralVel,v=game.safeSpeed(.95);
    game.setTouchKey('left',e>.0008);game.setTouchKey('right',e<-.0008);
    game.setTouchKey('forward',s.speed<v);game.setTouchKey('backward',s.speed>v*1.03);
    game.stepPhysics(1/60);
    if(s.lapTimes.length===1&&i%2===0){frames.push([frames.length/30,...s.position.toArray(),0,0,0,1]);truth.push([s.s,s.lateralOffset])}
  }
  const line=lineFromGhost(frames,game,length);
  const miss=truth.map(([d,x])=>Math.abs(line[Math.floor(d/length*1500)%1500]-x)*1000).sort((a,b)=>a-b);
  assert(miss[Math.floor(miss.length*.98)]<.5,code+' line error '+miss[Math.floor(miss.length*.98)]);
  if(other)assert.equal(lineFromGhost(other,game,length),null,'a lap of another circuit is refused');
  other=frames;
  const before=JSON.stringify([s.s,s.speed,s.lapTimes,s.setup]);
  const some=[{...stock},{...stock,floor:0},{...stock,floor:2},{...stock,tail:2,wing:12}];
  const a=await autoTest({track,road,car:1,kits:some,frames}),b=await autoTest({track,road,car:1,kits:some,frames}),mid=await autoTest({track,road,car:1,kits:some});
  assert.equal(JSON.stringify(a.rows),JSON.stringify(b.rows),'same line, same kit, same time');
  assert(a.line&&!mid.line);
  for(const {rows} of [a,mid]){
    const [std,off,ext,wing]=rows;
    assert(rows.every(r=>r.time>10&&r.hits===0&&r.brake>1),code+' '+JSON.stringify(rows.map(r=>[r.time,r.hits])));
    assert(ext.time<std.time-.1&&off.time>std.time+.4,code+' diffuser order');
    // A rear-only change can now require longer braking: the front is still limiting.
    assert(wing.top<std.top-3 && wing.time>std.time && Math.abs(wing.brake-std.brake)<.5,code+' wing');
  }
  assert.equal(JSON.stringify([s.s,s.speed,s.lapTimes,s.setup]),before,'the page keeps its own car');
  const gap=(r,i)=>(r.rows[i].time-r.rows[0].time).toFixed(2);
  console.log(code,'line',a.rows[0].time.toFixed(2),'centre',mid.rows[0].time.toFixed(2),'| off/ext/wing on line',gap(a,1),gap(a,2),gap(a,3),'on centre',gap(mid,1),gap(mid,2),gap(mid,3));
  game.world.free();
}
let steps=0;
const t=buildApexGpSplineData();
assert.equal(await autoTest({track:t,road:buildCoasterTrack(t).roadGeo,car:2,kits,onStep:()=>++steps<4}),null);
assert.equal(steps,4,'closing the window stops it');
console.log('auto test ok');
