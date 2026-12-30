import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {buildSuzukaGpSplineData} from '../src/scene/TrackPresets.js';
import {buildRainCity} from '../src/scene/RainCity.js';
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})})};
const track=buildSuzukaGpSplineData();
const city=buildRainCity(track);
const {root}=city;
const points=track.samples.map(s=>new Vector3(...s.position));
let closest=Infinity,count=0,landmark;
const m=new Matrix4();
// Cover a complete moving-light-rail cycle, including both portal crossings.
for(let step=0;step<=40;step++){
const t=step/10;
city.update(t,{position:new Vector3()});
root.updateMatrixWorld(true);
root.traverse(mesh=>{
  if(!mesh.isInstancedMesh || (t && mesh.parent===root))return;
  mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    const bounds=new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(m.premultiply(mesh.matrixWorld));
    for(const pt of points){
      const gap=bounds.distanceToPoint(pt);
      if(gap<closest){closest=gap;landmark={pt,min:bounds.min,max:bounds.max}}
    }
    count++;
  }
});
}
console.log({count,closest,landmark});
assert(closest>track.track_width_m/2+track.curb_width_m+.005);
// The fallen city keeps the road clear as well. It is built when it is first shown.
const camera={position:new Vector3()};
assert.equal(city.after,null);city.event(true);city.update(5,camera);root.updateMatrixWorld(true);
assert(city.after.root.visible&&city.after.count>900,'the dead');
let gap=Infinity;
city.after.root.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return;mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);const b=new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(m.premultiply(mesh.matrixWorld));for(let k=0;k<points.length;k+=2)gap=Math.min(gap,b.distanceToPoint(points[k]))}
});
const where=city.after.root.getObjectByName('The dead').geometry.attributes.where;
for(let i=0;i<where.count;i++)for(let k=0;k<points.length;k+=4){const dy=points[k].y*1000-where.getY(i);if(dy<12&&dy>-8)gap=Math.min(gap,Math.hypot(points[k].x-where.getX(i)/1000,points[k].z-where.getZ(i)/1000)-.004)}
console.log({ruins:+gap.toFixed(4),dead:city.after.count,towers:city.after.fallen.length});
assert(gap>track.track_width_m/2+track.curb_width_m+.003,'ruins on the road: '+gap);
city.event(false);assert(!city.after.root.visible);city.update(6,camera);
