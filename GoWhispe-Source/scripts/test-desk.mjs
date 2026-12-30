// The things on the desk of track 01: nothing touches the road, every figure stands clear of the cars.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Matrix4,Vector3} from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:()=>{}})})};
const {buildDeskLife}=await import('../src/scene/DeskLife.js');
const track=JSON.parse(readFileSync(new URL('../public/assets/data/track_spline.json',import.meta.url)));
const {root,people}=buildDeskLife(track);root.updateMatrixWorld(true);
const points=track.samples.map(s=>new Vector3(...s.position)),half=track.track_width_m/2+track.curb_width_m,m=new Matrix4(),box=new Box3();
let gap=Infinity,at,count=0,wide=0;
root.traverse(mesh=>{
  if(!mesh.isMesh||mesh.geometry.isInstancedBufferGeometry)return;mesh.geometry.computeBoundingBox();
  for(let i=0;i<(mesh.count??1);i++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(i,m);else m.identity();
    box.copy(mesh.geometry.boundingBox).applyMatrix4(m.premultiply(mesh.matrixWorld));count++;
    if(mesh.isInstancedMesh)wide=Math.max(wide,Math.abs(box.min.x),Math.abs(box.max.x));
    // Below the road there is room down to its underside. Beside it a car needs the full width.
    for(const p of points){if(box.max.y<p.y-.012)continue;const d=box.distanceToPoint(p);if(d<gap){gap=d;at=[p.toArray().map(v=>+v.toFixed(3)),box.min.toArray().map(v=>+v.toFixed(3)),box.max.toArray().map(v=>+v.toFixed(3))]}}
  }
});
console.log({count,people,gap:+gap.toFixed(4),wide:+wide.toFixed(3),at:JSON.stringify(at)});
assert(gap>half+.001,'on the road');assert(wide<.55,'over the edge of the desk');assert(people>90);
console.log('PASS desk');
