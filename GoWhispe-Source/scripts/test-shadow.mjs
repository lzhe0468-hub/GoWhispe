import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
const context = new Proxy({}, {get(o,k){
  if(k in o)return o[k];
  if(k==='getImageData'||k==='createImageData')return (...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))});
  if(String(k).includes('Gradient'))return ()=>({addColorStop(){}});
  return ()=>{};
}});
globalThis.document={createElement:()=>({getContext:()=>context})};
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const manifest=JSON.parse(readFileSync('public/assets/data/desk_manifest.json'));
import {buildShadowSplineData} from '../src/scene/TrackPresets.js';
const track=buildShadowSplineData();
const game=await createKartPhysicsController(track,manifest,buildCoasterTrack(track).roadGeo,false);
const s=game.state;
console.log(track.total_length_m,track.start_finish_index);
const results=[];
for(const mode of ['straight','flat','lift']){
  game.resetToStart();
  game.keys.forward=true;
  game.notifyLightsOut();
  let hits=0,i=0;
  game.onRailImpact(()=>hits++);
  for(;i<3600 && s.lapCount===1;i++){
    game.keys.left=mode!=='straight' && s.signedCurvature<-.25;
    game.keys.right=mode!=='straight' && s.signedCurvature>.25;
    const load=Math.abs(s.signedCurvature)*(s.speed/.195)**2;
    game.keys.forward=mode!=='lift' || load<1.05;
    game.stepPhysics(1/60);
  }
  assert.equal(s.lapCount,2);
  results.push({mode,hits,time:i/60});
}
console.table(results);
const [straight,flat,lift]=results;
assert(straight.time>flat.time);
assert(flat.hits===0 && lift.hits===0);
// Compare non-neighbouring centreline samples over the entire closed lap.
const points=track.samples.map(p=>p.position);
let gap=Infinity;
for(let i=0;i<points.length;i++){
 const [x,y,z]=points[i];
 for(let j=i+40;j<Math.min(points.length,i+points.length-39);j++){
   const [u,v,w]=points[j];
   if(Math.hypot(x-u,z-w)<.032) gap=Math.min(gap,Math.abs(y-v));
 }
}
console.log({gap});
assert(Number.isFinite(gap) && gap>.04);

import {buildProceduralDeskDiorama} from '../src/scene/DeskDioramaBuilder.js';
import {Box3,Vector3} from 'three';
document.documentElement={hasAttribute:()=>true};
const {root}=buildProceduralDeskDiorama(manifest);
const cat=root.getObjectByName('ginger_cat_figurine');
function clearance(){
  const box=new Box3().setFromObject(cat,true);
  return Math.min(...points.map(p=>box.distanceToPoint(new Vector3(...p))));
}
console.log('original cat clearance',clearance());
cat.position.fromArray(track.catPosition);
console.log('new cat clearance',clearance());
assert(clearance()>track.track_width_m/2+.01);

const catBox=new Box3().setFromObject(cat,true);

root.updateMatrixWorld(true);
for(const obj of root.children){
 if(obj===cat || obj.name==='oak_desk_tabletop') continue;
 obj.traverse(o=>{if(o.isMesh) assert(!new Box3().setFromObject(o,true).intersectsBox(catBox),obj.name)});
}

import {tune} from '../src/physics/Setup.js';
const classic=JSON.parse(readFileSync('public/assets/data/track_spline.json'));
classic.id='coaster';
for(const course of [classic,track]){
  game.setTrack(course,buildCoasterTrack(course).roadGeo);
  for(const car of [1,2]){
    s.setup=tune({car,wing:20,nose:2,floor:2,pod:2,tail:2});
    game.resetToStart();
    game.keys.forward=true;
    game.notifyLightsOut();
    let hits=0;
    game.onRailImpact(()=>hits++);
    for(let i=0;i<3600 && s.lapCount===1;i++){
      game.keys.left=s.signedCurvature<-.25;
      game.keys.right=s.signedCurvature>.25;
      game.stepPhysics(1/60);
    }
    console.log(course.id,car,s.setup.grip,hits,s.lastLapTime);
    assert.equal(s.lapCount,2);
    assert.equal(hits,0);
  }
}

const firstDrop=points.findIndex((p,i)=>i>track.start_finish_index && p[1]<points[i-1][1]);
const crest=points[firstDrop-1];
console.log('crest',crest);
assert(Math.hypot(crest[0]-.201,crest[2]+.032)<.012);
const bottom=points.findIndex((p,i)=>i>firstDrop && p[1]>points[i-1][1]);
assert(crest[1]-points[bottom][1]>.16);
for(const obj of root.children){
 let min=1,closest;
 obj.traverse(o=>{
   if(!o.isMesh || o.isInstancedMesh) return;
   o.geometry.computeBoundingBox();
   const box=o.geometry.boundingBox;
   for(let i=0;i<points.length;i++){
     const d=box.distanceToPoint(o.worldToLocal(new Vector3(...points[i]))) * Math.min(...o.getWorldScale(new Vector3()).toArray());
     if(d<min){min=d;closest=[i,points[i],o.geometry.type]}
   }
 });
 if(min<.04)console.log(obj.name,min,closest);
}
