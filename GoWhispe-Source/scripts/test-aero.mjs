import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildMicroKart} from '../src/scene/MicroKartBuilder.js';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {drive} from '../src/physics/Driver.js';
import {parts,tune,fitAero} from '../src/physics/Setup.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const model=readFileSync('models/GW-01.glb');
const {scene}=await new GLTFLoader().parseAsync(model.buffer.slice(model.byteOffset,model.byteOffset+model.byteLength),'');
const {kartRoot}=buildMicroKart(scene);
assert.deepEqual(tune({wing:8}),tune());
assert.equal(tune().top,1);
assert.equal(tune().grip,1);
for(let i=0;i<81;i++){
  const kit=Object.fromEntries(parts.map(([key],j)=>[key,Math.floor(i/3**j)%3]));
  for(let wing=0;wing<=20;wing++){
    const a=tune({...kit,wing});
    assert(a.load>0&&a.grip>0&&a.top>0);
    fitAero(kartRoot,a);
    for(const [key,,,names] of parts)names.forEach((name,j)=>{
      if(!name)return;
      const node=kartRoot.getObjectByName(name);
      assert(node,name);
      assert.equal(node.visible,j===a[key]);
      if(key==='tail')assert(Math.abs(node.rotation.x-wing*Math.PI/180)<1e-6);
    });
  }
}
console.log('PASS 81 kits x 21 angles');
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));
const manifest=read('desk_manifest');
const classic=read('track_spline');
classic.id='coaster';
for(const track of [classic,buildApexGpSplineData(),buildSuzukaGpSplineData()]){
  const game=await createKartPhysicsController(track,manifest,buildCoasterTrack(track).roadGeo);
  const s=game.state;
  const times=[];
  for(const v of [0,1,2]){
    game.setAutopilot(false);
    game.resetToStart();
    s.setup=tune({nose:v,pod:v,tail:v,floor:v});
    game.notifyLightsOut();
    for(let j=0;j<7200&&!s.lapTimes.length;j++){drive(game);game.stepPhysics(1/60)}
    assert(s.lastLapValid);
    times.push(+s.lastLapTime.toFixed(3));
  }
  console.log(track.id,'test driver, 8 degrees, sprint / stock / high load',times);
  assert(new Set(times).size>1); // two kits may finish in the same frame
  game.world.free();
}