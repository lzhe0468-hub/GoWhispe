import { performance as carPerformance, KMH } from './physics/Cars.js';

// Flat-road estimate for an established drift at the grip limit, not a lap replay.
// Both bikes lift at 120 km/h. Follow the same one-second interval, without nitrous.
function coast(car,tyre,radius){
  const dt=1/240,points=[];
  // Project the same distances onto the wide, shallow card. Speed stays in game units.
  let v=120/KMH,x=31,y=120,yaw=.62;
  for(let i=0;i<=240;i++){
    points.push([x,y,yaw]);
    if(i===240)break;
    const turn=Math.min(1/radius,tyre.hold*(car.grip/(v*v)+car.aero));
    yaw+=turn*v*dt;
    x+=v*Math.sin(yaw)*dt*4930;
    y-=v*Math.cos(yaw)*dt*2360;
    v-=(car.engineBrake*(1+3*v/car.base)+car.air*v*v)*dt;
    v-=v*tyre.scrub*dt;
  }
  return {points,speed:v*KMH};
}

export function drawCorner(canvas,setup,tyre,stock,radius){
  const c=canvas.getContext('2d'),car=carPerformance(setup);
  const base=coast(car,stock,radius),now=coast(car,tyre,radius),orange='#ff7845';
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,360,130);
  c.lineCap='round';c.lineJoin='round';
  function trace(points,stroke,width){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
  }
  const road=base.points;
  const [ex,ey,heading]=road.at(-1);
  const guide=[[-40,174],...road,[ex+160*Math.sin(heading),ey-160*Math.cos(heading)*2360/4930]];
  trace(guide,'#424950',48);
  trace(guide,'#272c31',46);
  trace(road,'#bcc3c8',2.5);
  const line=c.createLinearGradient(31,120,252,42);
  line.addColorStop(0,'#ff784533');line.addColorStop(.65,orange);line.addColorStop(1,'#ff996b');
  trace(now.points,line,5);
  return now.speed;
}

// Both drawings fill whatever room the page gives them.
function fill(canvas){
  const box=canvas.getBoundingClientRect(),W=Math.max(60,box.width),H=Math.max(120,box.height),c=canvas.getContext('2d');
  canvas.width=W*2;canvas.height=H*2;
  c.setTransform(2,0,0,2,0,0);
  return [c,W,H];
}
// A quarter turn seen from above, to scale: in at the top, out at the bottom, the inside to the right. Only the bend, no straights.
// The line is the one the bike would take: pale until the nitrous opens, then the same light as beside it, thinning out ahead.
export function drawBend(canvas,{radius,angle,width,path,from,stock,push,colour}){
  const [c,W,H]=fill(canvas),k=Math.min(H/.158,W/.058),arc=radius*angle;
  // The bend itself is about 44 mm across at its ends. Centre it in the column.
  c.translate(W/2+(radius-.010)*k,H/2);
  // Distance along the road and metres to the inside, to a point on the drawing.
  const at=(s,side)=>{const f=s/radius-angle/2,r=(radius-side)*k;return [-r*Math.cos(f),r*Math.sin(f)]};
  const line=(points,color,w)=>{c.beginPath();points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.lineWidth=w;c.strokeStyle=color;c.stroke()};
  const along=side=>Array.from({length:65},(_,i)=>at(arc*i/64,side));
  c.lineCap='butt';c.lineJoin='round';
  line(along(0),'#2f353c',width*k);
  line(along(width/2),'#7d868f',1.25);line(along(-width/2),'#d5dbe1',2);
  const open=from*arc,before=path.filter(([s])=>s<=open).map(p=>at(...p)),after=path.filter(([s])=>s>=open&&s<=arc);
  const [x,y]=after.length?at(...after[0]):at(open,0);
  line([at(0,0),...before,[x,y]],'#dfe5eb',2.5);
  // Light, piece by piece, so that it can thin out.
  c.lineCap='round';
  for(let i=1;i<after.length;i++){
    const life=(1-(after[i][0]-open)/(arc-open))**.6,piece=[at(...after[i-1]),at(...after[i])];
    c.globalAlpha=life;line(piece,colour,(3+4*push)*(.45+.55*life));
  }
  for(let i=1;i<after.length;i++){
    const life=(1-(after[i][0]-open)/(arc-open))**.6;
    c.globalAlpha=life*life;line([at(...after[i-1]),at(...after[i])],'#fff',(1+1.6*push)*(.45+.55*life));
  }
  c.globalAlpha=1;
  // Both ends of the road dissolve, evenly from edge to edge.
  const share=angle/2/Math.PI,fade=c.createConicGradient(Math.PI-angle/2,0,0);
  for(const [o,a] of [[0,0],[.24*share,1],[.76*share,1],[share,0],[1,0]])fade.addColorStop(o,`rgba(0,0,0,${a})`);
  c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(-W*3,-H,W*6,H*2);c.globalCompositeOperation='source-over';
  // Where the factory setup opens, as an empty ring.
  if(Math.abs(stock-from)>.012){c.beginPath();c.arc(...at(stock*arc,0),4.5,0,2*Math.PI);c.lineWidth=1.25;c.strokeStyle='#9aa3ac';c.stroke()}
  c.beginPath();c.arc(x,y,6.5,0,2*Math.PI);c.fillStyle='#f6f8fa';c.fill();
}
// The light T leaves behind on the track, standing still: longer and thicker the harder it pushes. stock marks the factory length.
export function drawBeam(canvas,{push,stock,colour}){
  const [c,W,H]=fill(canvas),x=W/2,top=30,reach=v=>(H-top-6)*(v/1.5)**.8;
  const length=reach(push),half=3+7*push;
  c.globalCompositeOperation='lighter';
  // Many thin rows, so the light can thin out and fade towards its end as it does in the race.
  for(let y=0;y<length;y+=.5){
    const u=y/length,life=(1-u)**.8,w=half*(.4+.6*life);
    const glow=c.createLinearGradient(x-w*3.4,0,x+w*3.4,0);
    glow.addColorStop(0,'#0000');glow.addColorStop(.5,colour);glow.addColorStop(1,'#0000');
    c.globalAlpha=.30*life;c.fillStyle=glow;c.fillRect(x-w*3.4,top+y,w*6.8,.5);
    c.globalAlpha=life;c.fillStyle=colour;c.fillRect(x-w,top+y,w*2,.5);
    c.globalAlpha=life*life;c.fillStyle='#fff';c.fillRect(x-w*.5,top+y,w,.5);
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  // The tip of T's tail with the valve in it. The opening is as wide as the light it lets out.
  const o=half+2,b=o+11,shell=c.createLinearGradient(x-b,0,x+b,0);
  [[0,'#8d949c'],[.28,'#f4f6f8'],[.7,'#c5cbd1'],[1,'#6f777f']].forEach(a=>shell.addColorStop(...a));
  c.beginPath();c.moveTo(x-b,4);c.bezierCurveTo(x-b,16,x-o-3,20,x-o-2,top-3);c.lineTo(x+o+2,top-3);c.bezierCurveTo(x+o+3,20,x+b,16,x+b,4);
  c.quadraticCurveTo(x,-1,x-b,4);c.fillStyle=shell;c.fill();
  c.beginPath();c.roundRect(x-o-3,top-5,2*o+6,6,2);c.fillStyle='#15181b';c.fill();
  c.beginPath();c.roundRect(x-half,top-2.5,half*2,3.5,1.5);c.fillStyle='#fff';c.fill();
  if(Math.abs(push-stock)>.02){c.fillStyle='#9aa3ac';c.fillRect(x+22,top+reach(stock)-.75,12,1.5)}
}
// The dial and its hit area share a 300 x 260 view box, including letterboxing.
const dialStart=.75*Math.PI,dialSweep=1.5*Math.PI;
export function bindBrake(canvas,change,bindWheel){
  let pointer=null,previous=0;
  const current=()=>Number(canvas.getAttribute('aria-valuenow'));
  const update=v=>{
    const next=Math.min(150,Math.max(50,Math.round(v)));
    if(next!==current())change(next);
  };
  function point(e){
    const box=canvas.getBoundingClientRect(),scale=Math.min(box.width/300,box.height/260);
    const x=(e.clientX-box.left-box.width/2)/scale,y=(e.clientY-box.top-box.height/2)/scale-6;
    const angle=(Math.atan2(y,x)-dialStart+2*Math.PI)%(2*Math.PI);
    return {radius:Math.hypot(x,y),angle};
  }
  bindWheel(canvas,step=>update(current()+step),e=>point(e).radius<=126);
  canvas.onpointerdown=e=>{
    if(pointer!==null||e.button!==0)return;
    const {angle,radius}=point(e);
    if(radius<74||radius>126||(angle>dialSweep+.13&&angle<2*Math.PI-.13))return;
    e.preventDefault();
    canvas.classList.add('pointer-focus');
    canvas.focus({preventScroll:true});
    pointer=e.pointerId;canvas.setPointerCapture(pointer);
    previous=angle>dialSweep+.13?0:Math.min(angle,dialSweep);
    update(50+100*previous/dialSweep);
  };
  canvas.onpointermove=e=>{
    const {angle,radius}=point(e);
    if(pointer===null){
      canvas.style.cursor=radius>=74&&radius<=126&&(angle<=dialSweep+.13||angle>=2*Math.PI-.13)?'grab':'default';
      return;
    }
    if(e.pointerId!==pointer||radius<32)return;
    // Stop on the near end when the pointer travels through the open bottom.
    previous=angle<=dialSweep?angle:previous<dialSweep/2?0:dialSweep;
    update(50+100*previous/dialSweep);
  };
  canvas.onblur=()=>canvas.classList.remove('pointer-focus');
  canvas.onlostpointercapture=()=>{pointer=null};
  // Laboratory shortcuts capture keydown before it reaches the focused canvas.
  return e=>{
    canvas.classList.remove('pointer-focus');
    const v=current();
    const dest={ArrowLeft:v-1,ArrowDown:v-1,ArrowRight:v+1,ArrowUp:v+1,PageUp:v+10,PageDown:v-10,Home:50,End:150};
    if(Object.hasOwn(dest,e.key)){e.preventDefault();update(dest[e.key])}
  };
}
export function drawBrake(canvas,value,stockLabel){
  canvas.setAttribute('aria-valuenow',String(value));
  canvas.setAttribute('aria-valuetext',value+'%');
  const c=canvas.getContext('2d'),tau=2*Math.PI,amber='#ff7443';
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,canvas.width/2,canvas.height/2);
  const path=(shape,color,width=0)=>{
    const p=new Path2D(shape);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    else {c.fillStyle=color;c.fill(p)}
  };
  const arc=(x,y,r,a,b,color,w)=>{
    c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke();
  };
  function gradient(x,y,X,Y,...colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  c.translate(150,136);
  const fraction=(value-50)/100;
  for(let i=0;i<100;i++){
    const a=dialStart+i*dialSweep/100;
    arc(0,0,99,a,a+.032,i<value-50?amber:'#48515a',i%10===0?11:8);
  }
  c.font='500 12px Arial, sans-serif';c.textAlign='center';c.fillStyle='#c5cbd1';
  c.fillText(stockLabel,0,-120);
  c.fillText('50%',-85,94);c.fillText('150%',85,94);
  c.fillStyle='#f7f8fa';c.font='bold 23px Consolas, monospace';c.fillText(value+'%',0,102);
  c.save();
  c.rotate(dialStart+dialSweep*fraction);
  c.shadowColor='#0009';c.shadowBlur=8;
  const thumb=new Path2D();thumb.roundRect(85,-7,28,14,5);
  c.fillStyle='#f7f7f6';c.fill(thumb);c.shadowBlur=0;
  c.fillStyle='#ed5824';c.fillRect(89,-1.5,20,3);
  c.restore();
  arc(0,0,51,0,tau,gradient(-60,-60,55,60,'#414950','#c6cdd2','#515d66','#c8cdd2'),36);
  for(let i=0;i<24;i++){
    c.rotate(tau/24);arc(0,54,1,0,tau,'#242930',2);
    arc(5,62,1,0,tau,'#242930',2);
    if(i%4===0)arc(0,23,3,0,tau,'#a4adb5',2);
  }
  arc(0,0,35,0,tau,'#272f37',5);arc(0,0,12,0,tau,'#59616a',5);
  c.rotate(.28);
  path('M43 -35Q49 -46 63 -41Q88 0 63 41Q49 46 43 35L36 17V-17Z',gradient(38,0,75,0,'#923a21','#ff8050','#e84a19'));
  path('M52 -22L57 -12M52 -8L57 2M52 6L57 16','#732714',3);
}
