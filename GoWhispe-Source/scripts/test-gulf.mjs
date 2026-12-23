import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {buildGulfCity} from '../src/scene/GulfCity.js';

const track=buildShadowSplineData();
const {root}=buildGulfCity(track);
root.updateMatrixWorld(true);
const points=track.samples.map(s=>new Vector3(...s.position));
let closest=Infinity,count=0,landmark;
const m=new Matrix4();
root.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return;
  mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    const bounds=new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(m.premultiply(mesh.matrixWorld));
    for(const pt of points){
      const gap=bounds.distanceToPoint(pt);
      if(gap<closest){closest=gap;landmark={pt,bounds}}
    }
    count++;
  }
});
console.log({count,closest,landmark});
assert(closest>track.track_width_m/2+track.curb_width_m+.006);
