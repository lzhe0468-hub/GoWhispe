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
