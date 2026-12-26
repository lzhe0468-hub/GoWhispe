// S in the game: model nodes, shared switches, and laps on all four tracks between O and G. A simulated driver, not human laps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildCoasterTrack} from '../src/scene/CoasterTrackBuilder.js';
import {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData} from '../src/scene/TrackPresets.js';
import {createKartPhysicsController} from '../src/physics/KartPhysicsController.js';
import {tune,fitAero,parts,openWheel} from '../src/physics/Setup.js';
import {KMH} from '../src/physics/Cars.js';
import {drive} from '../src/physics/Driver.js';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json'));

assert.equal(tune({car:4}).car,4);assert.equal(tune({car:6}).car,1);assert(!openWheel(4)&&openWheel(1)&&openWheel(3)&&!openWheel(2));
for(const mode of ['cd','load','grip','top'])assert(Number.isFinite(tune({car:4})[mode]));
const file=readFileSync('models/GW-04.glb');
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
scene.name='GW-04';scene.getObjectByName('RearWing').name='Adjustable wing';
for(const [key,,,names] of parts)for(let i=0;i<3;i++){
  fitAero(scene,tune({car:4,[key]:i}));
  names.forEach((n,j)=>{if(!n)return;const node=scene.getObjectByName(n);assert(node,'missing '+n);assert.equal(node.visible,i===j,n)});
}
for(const w of ['FrontL','FrontR','RearL','RearR'])assert(scene.getObjectByName(w).position.y>1);
assert(scene.getObjectByName('FrontL').position.x>0);
// The rear wheel covers sit outside the tyres and clear the road.
assert(scene.getObjectByName('RearCoverLight'),'missing cover light');
const cover=new Box3().setFromObject(scene.getObjectByName('RearCover')),tyre=new Box3().setFromObject(scene.getObjectByName('RearL'));
assert(cover.max.x>tyre.max.x+.02&&cover.min.x< -tyre.max.x-.02&&cover.min.y>.45,'rear cover touches the tyre or the road');
// Flush with the body: the cover never stands proud of the widest point of the car.
for(const side of ['L','R'])assert(scene.getObjectByName('RearBrake'+side),'missing rear brake '+side);
assert(cover.max.x<5.25,'rear cover bulges out of the body');

// A slip in the body script can throw panels far off, so the size is checked too.
const size=new Box3().setFromObject(scene);
assert(size.max.x<5.6&&size.min.x>-5.6&&size.max.y<6.8&&size.min.y>-.05&&size.max.z<12.2&&size.min.z>-12.4,'body size '+JSON.stringify(size));

const table=[],all={coaster:()=>Object.assign(read('track_spline'),{id:'coaster'}),apex:buildApexGpSplineData,suzuka:buildSuzukaGpSplineData,shadow:buildShadowSplineData};
// Name tracks on the command line to run only those.
const pick=process.argv.slice(2);
for(const name of pick.length?pick:Object.keys(all)){
  const track=all[name](),game=await createKartPhysicsController(track,read('desk_manifest'),buildCoasterTrack(track).roadGeo,false),s=game.state;
  const lap={};
  for(const car of [1,4,2]){
    game.resetToStart();game.clearTouchKeys();s.setup=tune({car});game.notifyLightsOut();
    let max=0;
    for(let i=0;i<15000&&s.lapTimes.length<2;i++){drive(game,.95,{});game.stepPhysics(1/60);assert(Number.isFinite(s.speed));max=Math.max(max,s.speed)}
    assert.equal(s.lapTimes.length,2);lap[car]=s.lapTimes[1];
    table.push({track:name,car:'GOHS'[car-1],lap:+lap[car].toFixed(2),top:Math.round(max*KMH)});
  }
  assert(lap[1]<lap[4]&&lap[4]<lap[2],name+': S must sit between G and O');
}
console.table(table);
console.log('PASS S car');
