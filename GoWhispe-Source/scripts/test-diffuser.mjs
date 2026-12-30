// The diffuser of G and H in Pro. One change at a time: every other part stays stock. A simulated driver, not human laps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {tune,fitAero} from '../src/physics/Setup.js';
import {floorFlow} from '../src/physics/Floor.js';
import {KMH,performance as able,cornerSpeed} from '../src/physics/Cars.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const kits=[0,1,2].map(floor=>tune({floor})),near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' '+b);

// Downforce changes by half of the suction change that the lab map shows. Drag follows that downforce.
for(let nose=0;nose<3;nose++){
  const [off,std,ext]=[0,1,2].map(floor=>tune({nose,floor}));
  near(ext.load-std.load,.5*(floorFlow(ext).suction-floorFlow(std).suction));
  near(ext.cd-std.cd,.12*(ext.load-std.load));
  assert(off.load<std.load&&std.load<ext.load);
}
// Every kit stays drivable. H shares G's numbers. Basic keeps fixed part values for all cars, and O uses them in Pro too.
for(let i=0;i<81*21;i++){
  const kit={nose:i%3,pod:Math.floor(i/3)%3,tail:Math.floor(i/9)%3,floor:Math.floor(i/27)%3,wing:Math.floor(i/81)};
  const [g,o,h]=[1,2,3].map(car=>tune({...kit,car}));
  assert(g.load>0&&g.grip>0&&g.cd>.35);
  if(kit.floor===0)assert(g.load<tune({...kit,floor:1}).load);
  assert.deepEqual(g.basic,o.basic);
  assert.deepEqual(h.basic,o.basic);
  for(const k of ['cd','load','balance','top']){assert.equal(o[k],o.basic[k]);assert.equal(h[k],g[k])}
  assert.equal(h.grip,g.grip);
  // With the standard diffuser and the stock wings nothing differs from O. The wings have their own tests.
  if(kit.floor===1&&kit.nose===1&&kit.tail===1&&kit.wing===8)for(const k of ['cd','load','balance'])near(g[k],o[k]);
}

// Each choice shows its own diffuser on both cars.
for(const name of ['GW-01','GW-03']){
  const file=readFileSync('models/'+name+'.glb');
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  scene.getObjectByName('RearWing').name='Adjustable wing';
  for(const kit of kits){
    fitAero(scene,kit);
    assert.deepEqual(['Floor1','Floor2'].map(n=>scene.getObjectByName(n).visible),[kit.floor===1,kit.floor===2],name);
  }
}

const rows=[];
for(const track of [Object.assign(read('track_spline'),{id:'coaster'}),buildApexGpSplineData(),buildSuzukaGpSplineData(),buildShadowSplineData()]){
  const game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false),s=game.state;
  let hits=0;game.onRailImpact(()=>hits++);
  const lap=setup=>[.93,.95,.97].reduce((sum,margin)=>{
    game.resetToStart();game.clearTouchKeys();s.setup=setup;game.notifyLightsOut();
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,margin);game.stepPhysics(1/60)}
    assert.equal(s.lapTimes.length,2);
    return sum+s.lapTimes[1]/3;
  },0);
  const [off,std,ext]=kits.map(lap),swap=lap(tune({floor:2,wing:6,pitch:3})); // both ends give up the same, or the rear would let go first
  assert.equal(hits,0);
  assert(off>std+.2&&std>ext+.1,track.id+' three clearly different diffusers');
  assert(swap<std-.05,track.id+' longer diffuser with smaller wings beats stock');
  rows.push({track:track.id,off:+off.toFixed(2),standard:+std.toFixed(2),extended:+ext.toFixed(2),extendedWing6:+swap.toFixed(2)});
  if(track.id==='coaster'){
    // The tightest point of the three fast bends of track 01, found on the stock car.
    const at=[];for(let d=0;d<track.total_length_m;d+=.004){const {turn,bankDeg}=game.sampleTrackAtArcLength(d);at.push([turn,bankDeg])}
    const limit=(kit,[turn,bank])=>cornerSpeed(able(kit),turn,bank)*KMH;
    const bends=at.filter((p,i)=>{
      const v=limit(kits[1],p);if(v<225||v>260)return false;
      for(let j=-15;j<=15;j++)if(j&&Math.abs(at.at((i+j)%at.length)[0])>Math.abs(p[0]))return false;
      return true;
    }).map(p=>kits.map(kit=>Math.round(limit(kit,p))));
    console.log('track 01 fast bends, km/h, off / standard / extended',bends);
    assert(bends.length>=3);
    for(const [a,b,c] of bends)assert(a<b-15&&c>b+8,'a difference the driver can feel');
  }
  game.world.free();
}
console.table(rows);
console.log('PASS diffuser follows the lab map, three different characters, H equals G, Basic and O unchanged');
