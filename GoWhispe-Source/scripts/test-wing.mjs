// The rear wing of G and H in Pro. One change at a time: every other part stays stock. A simulated driver, not human laps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {tune,fitAero} from '../src/physics/Setup.js';
import {rearWing,tails} from '../src/physics/Wing.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json')),near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' '+b);

// Stock is untouched, and so are O and Basic, which keep the old straight line.
const base=tune();
near(base.cd,.57072);near(base.load,.48);near(base.balance,0);near(base.turnIn,0);assert.equal(base.grip,1);assert.equal(base.top,1);
for(let tail=0;tail<3;tail++)for(let wing=0;wing<=20;wing++){
  const [g,o,h]=[1,2,3].map(car=>tune({tail,wing,car}));
  for(const k of ['cd','load','balance','turnIn','grip','top'])assert.equal(g[k],h[k]);
  assert.deepEqual(g.basic,o.basic);assert.equal(o.turnIn,o.balance);
  near(o.load,.2+.035*wing*(1+.32*(tail-1))+.047*(tail-1)*(.6+.4*Math.min(1,wing/8)));
  // The map and the panel share one number: what the wing adds to −Cl is what its colours show.
  if(g.load>.12)near(g.load-base.load,g.rear.load-base.rear.load);
}
// Lift climbs to the stall and falls after it, while drag only ever climbs.
tails.forEach(({stall},type)=>{
  const at=[...Array(21).keys()].map(a=>rearWing(type,a)),peak=Math.max(...at.map(x=>x.load));
  for(let a=1;a<=20;a++){assert(at[a].drag>at[a-1].drag,'drag '+type+' '+a);if(a<=stall)assert(at[a].load>at[a-1].load&&at[a].stall===0)}
  assert(at[20].load<peak-.02&&at[20].stall>.05);
});
// The same downforce costs least with the fewest elements that can still give it.
assert(rearWing(2,4).drag>rearWing(1,8).drag&&rearWing(1,7).drag>rearWing(0,10).drag);
assert(rearWing(2,8).load>rearWing(1,8).load&&rearWing(1,8).load>rearWing(0,8).load);

for(const name of ['GW-01','GW-03']){
  const file=readFileSync('models/'+name+'.glb');
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  scene.getObjectByName('RearWing').name='Adjustable wing';
  const nodes=['Tail0','Adjustable wing','Tail2'];
  for(const tail of [0,1,2]){
    fitAero(scene,tune({tail,wing:15}));
    assert.deepEqual(nodes.map(n=>scene.getObjectByName(n).visible),nodes.map((_,i)=>i===tail),name);
    assert(Math.abs(scene.getObjectByName(nodes[tail]).rotation.x-15*Math.PI/180)<1e-6);
  }
}

const rows=[],best={},all=[['track_spline',()=>Object.assign(read('track_spline'),{id:'coaster'})],['',buildApexGpSplineData],['',buildSuzukaGpSplineData],['',buildShadowSplineData]];
for(const [,make] of all){
  const track=make(),game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false),s=game.state;
  let hits=0;game.onRailImpact(()=>hits++);
  const lap=kit=>[.93,.95,.97].reduce((sum,margin)=>{
    game.resetToStart();game.clearTouchKeys();s.setup=tune(kit);game.notifyLightsOut();
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,margin);game.stepPhysics(1/60)}
    assert.equal(s.lapTimes.length,2);
    return sum+s.lapTimes[1]/3;
  },0);
  const stock=lap({}),row={track:track.id,stock:+stock.toFixed(2)};
  best[track.id]=[8,10,12,14].reduce((list,wing)=>list.map((v,tail)=>Math.min(v,lap({tail,wing})-stock)),[9,9,9]);
  ['one','two','three'].forEach((n,i)=>row[n]=+best[track.id][i].toFixed(2));
  row.oneTooSteep=+(lap({tail:0,wing:18})-stock).toFixed(2);
  row.longDiffuserSmallWing=+(lap({floor:2,tail:0,wing:10})-lap({floor:2})).toFixed(2);
  // The weaker axle sets the limit: a big rear wing gains nothing until the front wing grows with it.
  row.threeWithCascade=+(lap({tail:2,wing:12,nose:2,pitch:9,plate:3})-stock).toFixed(2);
  assert(best[track.id][2]>.02,'a big rear wing alone is no gain');
  // On fast 02 the extra drag can outweigh the gain from a matched front.
  if(track.id==='apex_gp') assert(row.threeWithCascade>.05 && row.threeWithCascade<row.one,'02 stock beats the high-drag pair');
  else assert(row.threeWithCascade<best[track.id][2]-.05,'its partner makes it work');
  best[track.id][2]=Math.min(best[track.id][2],row.threeWithCascade);
  assert(row.oneTooSteep>best[track.id][0]+.15,'a stalled wing is slower');
  assert.equal(hits,0);
  rows.push(row);game.world.free();
}
console.table(rows);
const winner=Object.values(best).map(v=>v.indexOf(Math.min(...v)));
assert(new Set(winner).size>1,'no wing wins everywhere');
console.log('PASS stock unchanged, stall, map equals −Cl, models, and different circuits want different wings');
