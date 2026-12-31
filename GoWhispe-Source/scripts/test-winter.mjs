// Track 05: nothing of the city may stand in the way of a car, by day or by night, and the hall under Gagarin square leaves room for the camera.
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h).fill(255)}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {buildWinterSplineData}=await import('../src/scene/TrackPresets.js'),{buildWinterCity}=await import('../src/scene/WinterCity.js'),{buildLandmarks,SITES}=await import('../src/scene/WinterLandmarks.js');
const track=buildWinterSplineData(),city=buildWinterCity(track);assert(typeof buildLandmarks==='function');
assert.equal(city.night,0);city.event(true);assert.equal(city.night,1);assert(city.festival.root.visible);city.event(false);assert(!city.festival.root.visible);
// Driving into the evening takes a few seconds.
const camera={position:new Vector3(.1,.1,.1),fov:41};city.update(0,camera);city.event(true,true);assert(city.night<.1);for(let t=0;t<9;t+=.05)city.update(t,camera);assert.equal(city.night,1);city.event(false);

// A car and its camera need this much: 15 mm to each side of the middle, from the road up to 17 mm.
city.root.updateMatrixWorld(true);const m=new Matrix4(),inv=new Matrix4(),p=new Vector3(),probes=[];
for(let i=0;i<track.samples.length;i+=3){const s=track.samples[i],[x,y,z]=s.position,l=Math.hypot(s.tangent[0],s.tangent[2]),rx=-s.tangent[2]/l,rz=s.tangent[0]/l;for(const o of [-15,-8,0,8,15])for(const h of [3,8,13,17])probes.push([x+rx*o/1000,y+(h)/1000,z+rz*o/1000,i])}
const hits=new Map();let boxes=0;
city.root.traverse(o=>{if(!o.isInstancedMesh)return;const g=o.geometry;g.computeBoundingBox();const b=g.boundingBox,big=b.max.x-b.min.x>30;
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);if(big&&g.attributes.position.count>100){ // long ribbons and shells: test their triangles
      const q=g.attributes.position,ix=g.index?.array,n=ix?ix.length:q.count,V=k=>new Vector3().fromBufferAttribute(q,ix?ix[k]:k).applyMatrix4(m);
      for(let k=0;k<n;k+=3){const a=V(k),c=V(k+1).add(V(k+2)).add(a).divideScalar(3);for(const r of probes)if(Math.abs(c.x-r[0])<.012&&Math.abs(c.z-r[2])<.012&&(c.x-r[0])**2+(c.y-r[1])**2+(c.z-r[2])**2<.0016**2)hits.set('surface '+Math.round(c.x*1000)+','+Math.round(c.z*1000),r[3])}continue}
    boxes++;inv.copy(m).invert();const e=m.elements,cx=e[12],cz=e[14],R=Math.hypot(e[0],e[1],e[2])*(b.max.x-b.min.x)+Math.hypot(e[4],e[5],e[6])*(b.max.y-b.min.y)+Math.hypot(e[8],e[9],e[10])*(b.max.z-b.min.z);
    for(const r of probes){if(Math.abs(r[0]-cx)>R||Math.abs(r[2]-cz)>R)continue;p.set(r[0],r[1],r[2]).applyMatrix4(inv);if(b.containsPoint(p)){hits.set([cx,e[13],cz].map(v=>Math.round(v*1000)).join(','),r[3]);break}}}});
for(const [k,i] of hits)console.log('in the way',k,'at sample',i);
assert.equal(hits.size,0);for(const [name,[x,z]] of Object.entries(SITES))assert(Number.isFinite(x+z),name);
console.log('PASS winter city: noon and night, '+boxes+' parts keep the road free');
