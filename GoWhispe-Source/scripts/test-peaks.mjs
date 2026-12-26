// The snow scene of track 02: nothing stands in the road, the ground stays below it, flags keep their order,
// the great stupa is circled clockwise, and both lights work.
import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {buildApexGpSplineData}=await import('../src/scene/TrackPresets.js');
const {buildSnowPeaks,terrain}=await import('../src/scene/SnowPeaks.js');
const track=buildApexGpSplineData(),half=(track.track_width_m??.058)/2+(track.curb_width_m??.004);
const place=buildSnowPeaks(track),{root}=place;root.updateMatrixWorld(true);
const points=track.samples.map(s=>new Vector3(...s.position)),m=new Matrix4(),box=new Box3();
let closest=Infinity,count=0;
root.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return;mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);box.copy(mesh.geometry.boundingBox).applyMatrix4(m.premultiply(mesh.matrixWorld));count++;
    for(const p of points)closest=Math.min(closest,box.distanceToPoint(p));
  }
});
assert(count>1500&&closest>half+.004,'solid too close to the road: '+closest);
// Flags hang clear of the cars as well.
const flags=root.getObjectByName('Prayer flags').geometry,at=flags.attributes.position,dye=flags.attributes.color;let flag=Infinity;
for(let i=0;i<at.count;i+=2)for(let k=0;k<points.length;k+=2)flag=Math.min(flag,Math.hypot(at.getX(i)/1000-points[k].x,at.getY(i)/1000-points[k].y,at.getZ(i)/1000-points[k].z));
assert(flag>half+.004,'flag over the road: '+flag);
const colours=[0,4,8,12,16,20].map(i=>[dye.getX(i),dye.getY(i),dye.getZ(i)].map(v=>v.toFixed(2)).join());
assert.equal(new Set(colours.slice(0,5)).size,5);assert.equal(colours[5],colours[0]);
// Terrain under the whole width of the road.
const ground=terrain(track);let gap=Infinity;
for(const s of track.samples)for(const side of [-1,0,1])gap=Math.min(gap,s.position[1]*1000-ground((s.position[0]+s.right[0]*side*half)*1000,(s.position[2]+s.right[2]*side*half)*1000));
assert(gap>8,'snow reaches the road: '+gap);
// Seen from above, x right and z down, a growing angle is clockwise.
let turn=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];let d=Math.atan2(b.z*1000-52,b.x*1000+285)-Math.atan2(a.z*1000-52,a.x*1000+285);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;turn+=d}
assert(Math.abs(turn-2*Math.PI)<.01,'one clockwise round of the stupa per lap: '+turn);
const camera={position:new Vector3()};
place.light(true);assert.equal(place.dawn,1);place.light(false);assert.equal(place.dawn,0);
place.update(0,camera);place.light(true,2);for(let t=0;t<=1;t+=.05)place.update(t,camera);assert(place.dawn>.4&&place.dawn<.6);for(let t=1;t<3;t+=.05)place.update(t,camera);assert.equal(place.dawn,1);
console.log({solids:count,closest:+closest.toFixed(4),flag:+flag.toFixed(4),gap:+gap.toFixed(1)});console.log('PASS snow peaks');
