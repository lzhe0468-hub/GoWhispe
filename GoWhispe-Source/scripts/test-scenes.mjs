// The second face of each circuit: when it shows, that it is built only once and on demand, and that it keeps the road clear.
import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h).fill(255)}):k==='measureText'?()=>({width:10}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {sceneEvents}=await import('../src/scene/SceneEvents.js');
const {buildShadowSplineData,buildWinterSplineData,buildApexGpSplineData}=await import('../src/scene/TrackPresets.js');
const {buildGulfCity}=await import('../src/scene/GulfCity.js'),{buildWinterCity}=await import('../src/scene/WinterCity.js'),{buildSnowPeaks}=await import('../src/scene/SnowPeaks.js');

// ---- when
const log=[],city={event:(on,slow)=>log.push([on,!!slow])},events=sceneEvents(),last=()=>log.at(-1);
events.enter('shadow',city);assert.deepEqual(last(),[false,false]);
events.set('shadow','fixed');assert.deepEqual(last(),[true,false]);assert.equal(events.active,'shadow');
events.preview(false);assert.deepEqual(last(),[false,false]);events.preview(null);assert.deepEqual(last(),[true,false]); // back to what is set
events.set('shadow','nonsense');assert.equal(events.get('shadow'),'normal');events.set('nowhere','fixed');assert.equal(events.get('nowhere'),'normal');
const dice=Math.random;Math.random=()=>.1;
events.set('shadow','random');events.prepare();assert.equal(events.active,null);events.start();assert.deepEqual(last(),[true,true]);
events.tick(23);assert.equal(events.active,'shadow');events.tick(2);assert.equal(events.active,null);
const sun={lasting:true,event:(on,slow)=>log.push([on,!!slow])};events.set('apex_gp','random');events.enter('apex_gp',sun);events.prepare();events.start();events.tick(500);assert.equal(events.active,'apex_gp'); // the sun stays up
Math.random=()=>.9;events.reset();events.prepare();events.start();assert.equal(events.active,null);Math.random=dice;

// ---- what
const camera={position:new Vector3(.1,.1,.1),fov:41},m=new Matrix4(),box=new Box3();
function near(root,track){let gap=Infinity;const pts=track.samples.filter((_,i)=>i%2===0).map(s=>new Vector3(...s.position));root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isInstancedMesh)return;o.geometry.computeBoundingBox();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);box.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld));for(const p of pts)gap=Math.min(gap,box.distanceToPoint(p))}});return gap}
const gulfTrack=buildShadowSplineData(),gulf=buildGulfCity(gulfTrack);assert.equal(gulf.storm,null);
gulf.event(true);const storm=gulf.storm;for(let t=0;t<40;t+=.05)gulf.update(t,camera);gulf.event(false);assert(!storm.root.visible);gulf.event(true);assert.equal(gulf.storm,storm);
for(const [x,z] of storm.funnels){const d=Math.min(...gulfTrack.samples.map(s=>Math.hypot(s.position[0]*1000-x,s.position[2]*1000-z)));assert(d>260,'a funnel over the road '+d)}
gulf.update(3,camera); // the clock may be set back
const winterTrack=buildWinterSplineData(),winter=buildWinterCity(winterTrack);assert.equal(winter.festival,null);const before=near(winter.root,winterTrack);
winter.event(true);for(let t=0;t<12;t+=.1)winter.update(t,camera);assert(winter.festival.root.visible);assert(near(winter.root,winterTrack)>=before-1e-9);winter.event(false);assert(!winter.festival.root.visible);
const peaks=buildSnowPeaks(buildApexGpSplineData());peaks.update(0,camera);assert.equal(peaks.root.getObjectByName('Griffons').visible,false);peaks.event(true);assert.equal(peaks.dawn,1);assert(peaks.root.getObjectByName('Griffons').visible);peaks.event(false);assert.equal(peaks.dawn,0);
console.log('PASS scenes');
