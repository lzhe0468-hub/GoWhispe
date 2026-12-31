// The two facts on T's nitrous page against the real controller, on a flat loop of 90 degree bends.
import assert from 'node:assert/strict';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...a)=>({data:new Uint8ClampedArray(4*a.at(-2)*a.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {sprayPoint,launch,widest,topSpeed,BEND}=await import('../src/physics/Preview.js');
const {tune}=await import('../src/physics/Setup.js');
const {performance:numbers,cornerSpeed,KMH}=await import('../src/physics/Cars.js');
const {rearTyre}=await import('../src/physics/Drift.js');
const {buildCoasterTrack}=await import('../src/scene/CoasterTrackBuilder.js');
const {createKartPhysicsController}=await import('../src/physics/KartPhysicsController.js');
// A flat loop of four 90 degree bends with long straights, for the real controller.
function square(width,R=.066,S=.5,step=.003){
  const samples=[];let x=-S/2,z=-(R+S/2),h=0,at=0;const push=()=>{const t=[Math.cos(h),0,Math.sin(h)];samples.push({index:samples.length,sector:1,position:[x,.1,z],tangent:t,right:[-t[2],0,t[0]],normal:[0,1,0],bank_deg:0,arc_length_m:at})};
  const arc=R*Math.PI/2,ns=Math.round(S/step),na=Math.round(arc/step);
  for(let k=0;k<4;k++){for(let i=0;i<ns;i++){push();x+=Math.cos(h)*S/ns;z+=Math.sin(h)*S/ns;at+=S/ns}
    for(let i=0;i<na;i++){push();const m=h+Math.PI/4/na;x+=Math.cos(m)*arc/na;z+=Math.sin(m)*arc/na;h+=Math.PI/2/na;at+=arc/na}}
  return {id:'square',is_closed_periodic_loop:true,track_width_m:width,total_length_m:at,start_finish_index:0,racing_profile:{autopilotCruiseSpeed:.2},sectors:[{id:1,name:'a'}],samples,bend:S,arc};
}

const flows=[60,75,100,125,150],HZ=240;
for(const width of [.022,.024,.025]){
  const track=square(width),game=await createKartPhysicsController(track,{},buildCoasterTrack(track).roadGeo,false),s=game.state;let hit=false;game.onRailImpact(()=>hit=true);
  assert(Math.abs(game.trackWidth-width)<1e-9);game.setBasic(false);
  const clean=(setup,p)=>{
    const base=numbers(setup),h=rearTyre(setup).hold,v=cornerSpeed({...base,grip:base.grip*h,aero:base.aero*h},1/BEND.radius);
    game.clearTouchKeys();s.setup=setup;game.resetToStart();game.notifyLightsOut();game.stepPhysics(1/HZ);
    Object.assign(s,{s:track.bend-.002,speed:v,lateralOffset:0,headingYaw:0,runWide:0,nitro:1,boostActive:0});hit=false;
    game.setTouchKey('right',true);game.tapDrift();
    for(let i=0,d=0;i<2000&&d<track.arc+.06;i++){const on=d>=p*track.arc;game.setTouchKey('forward',on);game.setNitroHeld(on);if(!on)s.speed=v;if(d>=track.arc)game.setTouchKey('right',false);game.stepPhysics(1/HZ);d+=s.speed/HZ}
    game.setNitroHeld(false);return !hit;
  };
  for(const rearFriction of [100,80,120,150]){
    const row=flows.map(shot=>{const setup=tune({car:5,shot,rearFriction});let p=1;while(p>.005&&clean(setup,p-.01))p-=.01;return [p,sprayPoint(setup,width)]});
    // The page keeps a little room, so it may ask for a slightly later spray than the very limit. It must not ask for an earlier one.
    for(const [real,shown] of row)assert(shown>real-.02&&shown<real+.09,'spray point '+[width,rearFriction,real,shown]);
    row.forEach(([real,shown],i)=>i&&assert(shown>row[i-1][1]&&real>=row[i-1][0],'a bigger flow has to wait longer'));
    console.log(width*1000+' mm, friction',rearFriction,row.map(([a,b])=>(a*100).toFixed(0)+'/'+(b*100).toFixed(0)).join('  '),'% game/page');
  }
  if(width===.025){
    const row=flows.map(shot=>{
      const setup=tune({car:5,shot});game.clearTouchKeys();s.setup=setup;game.resetToStart();s.s=.02;game.notifyLightsOut();game.setTouchKey('forward',true);game.setNitroHeld(true);
      let n=0;while(s.speed*KMH<100&&n<2000){game.stepPhysics(1/HZ);n++}game.setNitroHeld(false);return [n/HZ,launch(setup)]});
    row.forEach(([real,shown],i)=>{assert(Math.abs(real-shown)<.02,'launch '+[real,shown]);if(i)assert(shown<row[i-1][1])});
    console.log('to 100 km/h',row.map(([a,b])=>a.toFixed(2)+'/'+b.toFixed(2)).join('  '),'s game/page');
  }
  if(width===.025){ // flat out on the straight, then a full tank until it is empty
    const row=[60,100,150].map(shot=>{
      const setup=tune({car:5,shot});game.clearTouchKeys();s.setup=setup;game.resetToStart();game.notifyLightsOut();Object.assign(s,{s:.05,speed:205/KMH,nitro:0,boostActive:0,lateralOffset:0,headingYaw:0});game.setTouchKey('forward',true);
      const drive=sec=>{let most=0;for(let i=0;i<sec*HZ;i++){game.stepPhysics(1/HZ);if(s.s>track.bend-.12)s.s=.05;s.lateralOffset=0;s.headingYaw=0;most=Math.max(most,s.speed)}return most*KMH};
      drive(4);s.nitro=1;game.setNitroHeld(true);const most=drive(setup.duration+.3);game.setNitroHeld(false);return [most,topSpeed(setup)]});
    row.forEach(([real,shown],i)=>{assert(Math.abs(real-shown)<4,'top speed '+[real,shown]);if(i)assert(shown>row[i-1][1])});
    console.log('top speed',row.map(([a,b])=>a.toFixed(0)+'/'+b.toFixed(0)).join('  '),'km/h game/page');
  }
  game.world.free();
}
assert(widest(tune({car:5}),.022,1)<.2,'without nitrous in the bend it stays off the rail');
console.log('PASS T nitrous page');
