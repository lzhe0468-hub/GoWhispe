// The front wing of G and H in Pro: it balances a big rear wing, and it pays with drag and less air under the car.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...args)=>({data:new Uint8ClampedArray(4*args.at(-2)*args.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {buildCoasterTrack}=await import('../src/scene/CoasterTrackBuilder.js');
const {buildApexGpSplineData,buildSuzukaGpSplineData,buildShadowSplineData}=await import('../src/scene/TrackPresets.js');
const {tune,fitAero}=await import('../src/physics/Setup.js');
const {frontWing,noses}=await import('../src/physics/Wing.js');
const THREE=await import('three');
const {floorFlow}=await import('../src/physics/Floor.js');
const {autoTest}=await import('../src/AutoTest.js');
const read=name=>JSON.parse(readFileSync('public/assets/data/'+name+'.json')),near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' '+b);

const base=tune(),big={tail:2,wing:12};
near(base.load,.48);near(base.cd,.57072);near(base.turnIn,0);assert.equal(base.grip,1);
for(let nose=0;nose<3;nose++){
  const [g,o,h]=[1,2,3].map(car=>tune({nose,car}));
  for(const k of ['cd','load','balance','turnIn','grip','top'])assert.equal(g[k],h[k]);
  // O and Basic keep the fixed steps.
  near(o.load,.48+.076*(nose-1));near(o.balance,.074*(nose-1));near(o.cd,.57072+.034*(nose-1));
  assert.deepEqual(g.basic,o.basic);
  // −Cl moves by what the wing map shows plus what the underbody map shows.
  near(g.load-base.load,g.front.load-base.front.load+.5*(floorFlow(g).suction-floorFlow(base).suction));
}
const [one,,four]=[0,1,2].map(nose=>tune({nose}));
assert(one.top>1&&one.turnIn<-.05&&four.top<1&&four.turnIn>.1);
const push=tune(big).turnIn,mended=tune({...big,nose:2}).turnIn;
assert(push<-.15&&mended>-.1&&mended<0,'the cascade brings most of the turn-in back');
assert(tune({...big,nose:0}).turnIn<push-.05);

// The three wings at the stock 6° and 5°, with the loads solved in WingPanels.js.
[[.4516,.5435],[.48,.57072],[.5238,.6523]].forEach(([load,cd],nose)=>{const x=tune({nose,pitch:6,plate:5});assert(Math.abs(x.load-load)<.0006&&Math.abs(x.cd-cd)<.0006,nose+' '+x.load+' '+x.cd)});
noses.forEach(({stall},type)=>{
  for(let a=1;a<=12;a++){
    const [x,y]=[frontWing(type,a-1),frontWing(type,a)];
    if(a<=stall)assert(y.load>x.load&&y.stall===0&&y.vortex>x.vortex);
    // A stronger vortex always moves more tyre wake, and always costs the wing some downforce.
    const [p,q]=[frontWing(type,6,a-1),frontWing(type,6,a)];
    assert(q.shield>p.shield&&q.load<p.load&&q.air>p.air);
  }
});
// Drag is lowest at some angle in between, and more elements need less angle.
const least=[0,1,2].map(nose=>[...Array(13).keys()].reduce((b,plate)=>tune({nose,plate}).cd<tune({nose,plate:b}).cd?plate:b,0));
assert(least[2]>0&&least[2]<least[1]&&least[1]<least[0],'least drag at '+least);
assert(tune({pitch:9}).turnIn>.02&&tune({pitch:3}).turnIn<-.02);
// Which end lets go first. Even wings hold together, and grip is what the weaker end gives.
assert.equal(base.oversteer,0);
assert(tune(big).oversteer<-.5&&tune({nose:0}).oversteer<-.5&&tune({nose:2}).oversteer>.5);
assert(Math.abs(tune({...big,nose:2,pitch:9,plate:3}).oversteer)<.15);
assert(Math.abs(tune(big).grip-1)<.002,'a big rear wing alone corners no faster');
assert(tune({nose:2}).grip<.98&&tune({...big,nose:2}).grip>1.05);
for(const car of [2,4,5])assert.equal(tune({car,...big,nose:2}).oversteer,0);
for(const angles of [{pitch:12},{plate:12},{pitch:0,plate:0}])for(const k of ['cd','load','turnIn','grip','top']){
  assert.equal(tune({car:2,...angles})[k],tune({car:2})[k]);
  if(k!=='turnIn')assert.equal(tune(angles).basic[k],tune().basic[k]);
}

for(const name of ['GW-01','GW-03']){
  const file=readFileSync('models/'+name+'.glb');
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  const nodes=['Nose0','NoseWing','Nose2'];
  for(const nose of [0,1,2]){
    fitAero(scene,tune({nose}));
    assert.deepEqual(nodes.map(n=>scene.getObjectByName(n).visible),nodes.map((_,i)=>i===nose),name);
    // Rear edges of both endplates move outward, and the wing's own rear edge moves up with pitch.
    const wing=scene.getObjectByName(nodes[nose]),at=(o,p)=>{scene.updateMatrixWorld(true);return o.localToWorld(new THREE.Vector3(...p))};
    for(const [side,sign] of [['L',1],['R',-1]]){
      const plate=scene.getObjectByName(nodes[nose]+side),before=at(plate,[0,0,-1.3]).x;
      fitAero(scene,tune({nose,plate:12}));
      assert(sign*(at(plate,[0,0,-1.3]).x-before)>.1,name+side);
      fitAero(scene,tune({nose}));
    }
    const low=at(wing,[0,1,8.5]).y;
    fitAero(scene,tune({nose,pitch:12}));
    assert(at(wing,[0,1,8.5]).y>low+.15&&Math.abs(at(wing,[0,.45,10.9]).y-.45)<1e-6,name+' pitch');
    fitAero(scene,tune({nose}));
    assert(wing.position.length()<1e-12&&wing.rotation.x===0);
  }
}

const kits=[{},{nose:0},{nose:2},big,{...big,nose:0},{...big,nose:2},{tail:0,wing:10},{tail:0,wing:10,nose:0},{tail:0,wing:10,nose:2},{tail:0,wing:10,nose:0,pitch:9,plate:9},{tail:2,wing:12,nose:2,pitch:9,plate:3}],rows=[];
for(const track of [Object.assign(read('track_spline'),{id:'coaster'}),buildApexGpSplineData(),buildSuzukaGpSplineData(),buildShadowSplineData()]){
  const {rows:r}=await autoTest({track,road:buildCoasterTrack(track).roadGeo,car:1,kits:kits.map(k=>{const {nose,pod,tail,floor,pitch,plate,wing,spring,damping,shot}=tune(k);return {nose,pod,tail,floor,pitch,plate,wing,spring,damping,shot}})});
  assert(r.every(x=>x.hits===0&&x.time>10));
  const t=r.map(x=>x.time-r[0].time);
  rows.push({track:track.id,one:t[1],cascade:t[2],bigRear:t[3],'bigRear+one':t[4],'bigRear+cascade':t[5],smallRear:t[6],'smallRear+one':t[7],'smallRear+cascade':t[8],lowPair:t[9],highPair:t[10]});
  assert(t[2]>-.05,'a big front wing alone is no gain');
  assert(t[2]>.2&&t[3]>.02,'either big wing alone is slower');
  assert(t[5]<t[3]-.05&&t[10]<t[3]-.10,'together they work');
}
console.table(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
const by=id=>rows.find(r=>r.track===id);
assert(by('apex_gp').lowPair<-.02&&by('apex_gp').lowPair<by('apex_gp').highPair-.1,'02 wants little wing');
for(const id of ['suzuka_gp','shadow'])assert(by(id).highPair<-.1&&by(id).highPair<by(id).lowPair,id+' wants a lot');

// Too fast into the long helix of 01, a bend to the right. lateralOffset is positive on its inside.
const {createKartPhysicsController}=await import('../src/physics/KartPhysicsController.js');
const {KMH}=await import('../src/physics/Cars.js');
const helix=Object.assign(read('track_spline'),{id:'coaster'}),game=await createKartPhysicsController(helix,read('desk_manifest'),buildCoasterTrack(helix).roadGeo,false),st=game.state;
let hit=0;game.onRailImpact(()=>hit++);
const enter=(kit,brake=false)=>{
  game.resetToStart();game.clearTouchKeys();game.setBrakeHeld(false);st.setup=tune(kit);game.notifyLightsOut();game.stepPhysics(1/60);
  st.s=.245*helix.total_length_m;st.speed=190/KMH;st.lateralOffset=0;st.headingYaw=0;hit=0;
  game.setTouchKey('forward',true);game.setTouchKey('right',true);
  let inside=0,angle=0,crash=0,early=0;
  for(let i=0;i<48;i++){
    if(brake&&i===18)game.setBrakeHeld(true);if(brake&&st.speed*KMH<178)game.setBrakeHeld(false);
    const x=st.lateralOffset;game.stepPhysics(1/60);
    if(i===15)early=st.lateralOffset;
    if(hit&&!crash)crash=Math.abs(x);
    if(!hit){inside=Math.max(inside,st.lateralOffset);angle=Math.min(angle,st.driftAngle)}
  }
  return {early,inside,angle,crash,tail:st.tailOut};
};
const spin=enter({nose:2,pitch:12}),saved=enter({nose:2,pitch:12},true),wide=enter(big),even=enter({});
console.log('helix from 190 km/h: tail',spin,'with a tap on the brake',saved,'push',wide,'stock',even);
assert(spin.early>.0015&&wide.early<even.early-.0005,'the tail lets go: the nose tucks in first. The front lets go: wide from the start');
assert(!spin.crash&&!saved.crash&&!even.crash&&spin.inside>even.inside+.001&&even.inside>wide.inside+.001,'the looser the tail, the further in it turns');
// Neither a balanced car nor a front-limited one needs to swing the tail.
assert(spin.angle<-.15 && even.angle>-.03 && wide.angle>-.03 && saved.tail<spin.tail,
  'only the loose car swings its tail significantly, braking settles it');
console.log('PASS front wing: stock unchanged, maps equal −Cl, balance, models, lap times');
process.exit(0);
