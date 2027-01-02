// G and H in Pro past the limit. Too fast into a bend: the kit decides which end goes, a balanced car forgives a little, a
// pushing car runs wide and can be helped with the brake, a loose one turns in but loses speed.
import assert from 'node:assert/strict';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>k in o?o[k]:String(k).endsWith('ImageData')?(...a)=>({data:new Uint8ClampedArray(4*a.at(-2)*a.at(-1))}):String(k).includes('Gradient')?()=>({addColorStop(){}}):()=>{}})})};
const {tune}=await import('../src/physics/Setup.js'),{performance:numbers,cornerSpeed,KMH}=await import('../src/physics/Cars.js'),{footing,axleOver,combinedGrip,stepAxles,freshSlip}=await import('../src/physics/Axles.js');
const {buildCoasterTrack}=await import('../src/scene/CoasterTrackBuilder.js'),{createKartPhysicsController}=await import('../src/physics/KartPhysicsController.js');
// Weight: brakes load the front and free the rear, power does the opposite. Grip spent along the road is missing sideways.
const rest=footing(0,0,false),brake=footing(1,0,false),power=footing(0,1,false);
assert(rest.front===1&&rest.rear===1&&brake.front>brake.rear+.15&&power.rear>1&&power.front<1);
// At the corner speed limit the weaker axle is exactly at its limit, and the other one has some left.
for(const kit of [{},{nose:2},{tail:2,wing:12},{nose:2,tail:2,pitch:9,plate:3,wing:12}])for(const r of [.04,.08,.12]){
  const setup=tune(kit),car=numbers(setup),v=cornerSpeed(car,1/r),o=axleOver(car,setup,v,1/r,0,rest);
  assert(Math.abs(Math.max(o.front,o.rear))<1e-9);
  if(Math.abs(setup.oversteer)>.1)assert(setup.oversteer>0?o.front<o.rear-.003:o.rear<o.front-.003);
  for(const speed of [0,v*.6,v,v*1.4])for(const [pedal,drive] of [[1,0],[0,1],[0,1.4],[0,0]]){
    const g=combinedGrip(car,setup,speed,1/r,0,pedal,drive,false);
    for(const a of [g.front,g.rear])assert(a.x*a.x+a.y*a.y<=1+1e-10);
    assert(g.scale>=0&&g.scale<=1);
    if(!speed) assert.equal(g.scale,1);
  }
}
// A flat loop of four 90 degree bends, for the real controller.
function square(width,R,S=.9,step=.003){
  const samples=[];let x=-S/2,z=-(R+S/2),h=0,at=0;const push=()=>{const t=[Math.cos(h),0,Math.sin(h)];samples.push({index:samples.length,sector:1,position:[x,.1,z],tangent:t,right:[-t[2],0,t[0]],normal:[0,1,0],bank_deg:0,arc_length_m:at})};
  const arc=R*Math.PI/2,ns=Math.round(S/step),na=Math.round(arc/step);
  for(let k=0;k<4;k++){for(let i=0;i<ns;i++){push();x+=Math.cos(h)*S/ns;z+=Math.sin(h)*S/ns;at+=S/ns}
    for(let i=0;i<na;i++){push();const m=h+Math.PI/4/na;x+=Math.cos(m)*arc/na;z+=Math.sin(m)*arc/na;h+=Math.PI/2/na;at+=arc/na}}
  return {id:'square',is_closed_periodic_loop:true,track_width_m:width,total_length_m:at,start_finish_index:0,racing_profile:{autopilotCruiseSpeed:.2},sectors:[{id:1,name:'a'}],samples,bend:S,arc};
}
const R=.075,track=square(.024,R),game=await createKartPhysicsController(track,{},buildCoasterTrack(track).roadGeo,false),s=game.state;let hit=false;game.onRailImpact(()=>hit=true);game.setBasic(false);
function bend(kit,over,{help=false,hz=240}={}){
  const setup=tune({car:1,...kit});game.clearTouchKeys();s.setup=setup;game.resetToStart();game.notifyLightsOut();game.stepPhysics(1/hz);
  Object.assign(s,{s:track.bend-.005,speed:cornerSpeed(numbers(setup),1/R)*over,lateralOffset:0,headingYaw:0,runWide:0,slide:0,driftAngle:0,boostActive:0});hit=false;
  game.setTouchKey('right',true);game.setTouchKey('forward',true);let out=0,angle=0,t=0,late=0;
  while(s.s<track.bend+track.arc&&s.s>.2&&t<4&&!hit){
    if(help&&!late&&s.lateralOffset<-.0015)late=t+.12; // a person sees it, and reacts
    if(late&&t>late){const wide=s.lateralOffset<-.0005||s.slide>.02;game.setTouchKey('forward',!wide);game.setTouchKey('backward',wide&&t<late+.3)}
    game.stepPhysics(1/hz);t+=1/hz;out=Math.max(out,-s.lateralOffset);angle=Math.max(angle,-s.driftAngle);
  }
  return {hit,out,angle,exit:s.speed*KMH};
}
const even={nose:2,tail:2,pitch:12,plate:3,wing:14},pushing={nose:0,tail:2,wing:12},loose={nose:2,pitch:12,plate:3};
const a=bend(even,1.06),b=bend(pushing,1),c=bend(loose,1.06),d=bend({tail:2,wing:10},1.04),e=bend({tail:2,wing:10},1.04,{help:true});
console.log({even:a,pushing:b,loose:c,'pushes a little':d,'and braked':e});
assert(!a.hit&&!c.hit&&b.hit&&!e.hit&&e.out<d.out-.0005);assert(c.out<a.out&&c.angle>.3&&a.angle<.2&&b.angle<.08);assert(c.exit<a.exit-5,'a tail that hangs out costs speed');
assert(bend(even,1.45).hit,'far too fast is still far too fast');
// The same at any frame rate.
for(const hz of [60,120])for(const kit of [even,loose]){const x=bend(kit,1.06,{hz}),y=bend(kit,1.06);assert(!x.hit&&Math.abs(x.out-y.out)<.0012&&Math.abs(x.angle-y.angle)<.05,hz+' '+JSON.stringify([x,y]))}
// With no slide the tyres consume no lateral work. Above the limit the work is non-negative.
for(const drive of [0,1]){
  const setup=tune(),car=numbers(setup),slip=freshSlip();
  for(const v of [.02,.16]){
    const grip=combinedGrip(car,setup,v,1/R,0,0,drive,false);
    stepAxles(slip,{v,turn:1/R,steer:1,drive,grip,dt:1/60});
    if(v<.1)assert(slip.power===0 && grip.scale===1);
    else assert(slip.power>0 && (drive===0 || grip.scale<1));
  }
}
// Same speed and input, no rail contacts: the weak floor loses more speed.
for(const hz of [60,120,240]){
  const run=floor=>{
    const kit={car:1,tail:0,floor,pitch:5,plate:6};
    return bend(kit,120/KMH/cornerSpeed(numbers(tune(kit)),1/R),{hz});
  };
  const extended=run(2),bare=run(0);
  console.log('120 km/h bend',hz,extended.exit,bare.exit);
  assert(!extended.hit&&!bare.hit&&bare.angle>extended.angle&&extended.exit>bare.exit+15);
}
const config=tune({car:3}),base=numbers(config);
const decel=turn=>combinedGrip(base,config,.16,turn,0,1,0,false);
assert(decel(0).scale===1 && decel(1/R).scale<1);
const straight=combinedGrip(base,config,.16,0,0,0,1,false,.35);
assert(straight.scale<1 && straight.recoveryForce>0);
const calm=bend(even,1.04),tidy=bend({nose:2,pitch:7,plate:3},1),wild=bend({nose:2,pitch:12,plate:3,tail:0},1.04);
console.log('exit km/h, even / loose / wild',calm.exit.toFixed(0),tidy.exit.toFixed(0),wild.exit.toFixed(0));
assert(calm.exit>tidy.exit+4&&tidy.exit>wild.exit+4,'the further the tail hangs out, the slower the exit');
// H drives like G. O, S and Basic never see any of this.
const slipped=JSON.stringify(s.slip);assert(!tune({car:2}).axleHold&&!tune({car:4}).axleHold);game.setBasic(true);s.setup=tune({car:1});game.resetToStart();for(let i=0;i<60;i++)game.stepPhysics(1/60);assert(s.slip.angle===0&&slipped);
console.log('PASS axles: push, balance, tail, rescue, frame rate');process.exit(0);
