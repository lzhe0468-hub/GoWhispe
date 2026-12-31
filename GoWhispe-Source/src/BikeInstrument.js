// Rear friction: a disc that turns under a fixed pointer. What has been turned past, from stock to the pointer, is covered by a fan.
const DISC={min:80,max:150,peak:120,radius:128,x:150,y:152};
const discTurn=1.5*Math.PI/(DISC.max-DISC.min),BETTER='#8fd4e4',WORSE='#ff7a55',COST='#e0391f';
// The face is turned metal: fine rings, and highlights that stay put while the disc moves, as they do under a fixed lamp.
let turned;
function metal(){
  if(turned)return turned;
  const R=DISC.radius;turned=document.createElement('canvas');turned.width=turned.height=R*4;
  const c=turned.getContext('2d');c.scale(2,2);c.translate(R,R);
  const disc=r=>{c.beginPath();c.arc(0,0,r,0,2*Math.PI)};
  const shine=c.createConicGradient(-2.2,0,0);
  [[0,'#a7b0b8'],[.05,'#7d868e'],[.15,'#3d454c'],[.27,'#2b3137'],[.36,'#4a535b'],[.45,'#6b757d'],[.5,'#87919a'],[.56,'#626c74'],[.66,'#363d44'],[.78,'#2a3036'],[.88,'#454e56'],[.96,'#8a949c'],[1,'#a7b0b8']].forEach(z=>shine.addColorStop(...z));
  disc(R);c.fillStyle=shine;c.fill();
  // Tool marks. The same pattern every time.
  let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let r=2;r<R-3;r+=.7){const k=random()-.5;disc(r);c.strokeStyle=k>0?`rgba(255,255,255,${k*.11})`:`rgba(0,0,0,${-k*.2})`;c.lineWidth=.7;c.stroke()}
  const depth=c.createRadialGradient(0,0,0,0,0,R);depth.addColorStop(0,'#0b0e10b0');depth.addColorStop(.55,'#0b0e1030');depth.addColorStop(1,'#0b0e1055');disc(R);c.fillStyle=depth;c.fill();
  // A polished chamfer round the edge.
  const edge=c.createLinearGradient(-R*.6,-R,R*.6,R);[[0,'#f2f6f9'],[.35,'#6f7981'],[.6,'#2a3036'],[1,'#a9b2ba']].forEach(z=>edge.addColorStop(...z));
  disc(R-1.6);c.strokeStyle=edge;c.lineWidth=3.2;c.stroke();disc(R-3.6);c.strokeStyle='#0a0d0fa0';c.lineWidth=.8;c.stroke();
  return turned;
}
// A small dial in the quarter the fan never reaches, from 13 degrees above level to straight down. It does not turn with the disc.
// It has a fan and a needle of its own: straight up is stock, clockwise is more nitrous.
function subDial(c,{ratio,figure,unit}){
  const r=37.5,up=-Math.PI/2,turn=Math.max(-1,Math.min(1,Math.log(ratio)/Math.log(2.7)))*2.4,colour=turn>.02?BETTER:turn<-.02?WORSE:'#eef2f5';
  const disc=q=>{c.beginPath();c.arc(0,0,q,0,2*Math.PI)};
  c.save();c.translate(51.5,33);
  const well=c.createRadialGradient(0,5,3,0,0,r);well.addColorStop(0,'#20272c');well.addColorStop(.75,'#13181b');well.addColorStop(1,'#06080a');disc(r);c.fillStyle=well;c.fill();
  // The toothed rim of a tourbillon, standing still like everything else on the page. The middle stays clear.
  disc(31.2);c.strokeStyle='#76818a';c.lineWidth=2.6;c.stroke();
  for(let i=0;i<30;i++){const a=i*Math.PI/15;c.beginPath();c.moveTo(31.5*Math.cos(a),31.5*Math.sin(a));c.lineTo(35*Math.cos(a),35*Math.sin(a));c.strokeStyle='#8d98a1';c.lineWidth=2.6;c.stroke()}
  for(let i=0;i<3;i++){const a=Math.PI/2+i*2*Math.PI/3;c.beginPath();c.arc(31.2*Math.cos(a),31.2*Math.sin(a),2.5,0,2*Math.PI);c.fillStyle='#ff7443';c.fill();c.strokeStyle='#2a1610';c.lineWidth=.8;c.stroke()}
  if(Math.abs(turn)>.02){
    c.beginPath();c.moveTo(0,0);c.arc(0,0,28.5,Math.min(up,up+turn),Math.max(up,up+turn));c.closePath();
    const tint=c.createRadialGradient(0,0,4,0,0,28);tint.addColorStop(0,colour+'50');tint.addColorStop(1,colour+'c0');c.fillStyle=tint;c.fill();
  }
  const ray=(a,from,to,color,width)=>{c.beginPath();c.moveTo(from*Math.cos(a),from*Math.sin(a));c.lineTo(to*Math.cos(a),to*Math.sin(a));c.strokeStyle=color;c.lineWidth=width;c.stroke()};
  ray(up,23,28.5,'#fff',1.8);
  const lip=c.createLinearGradient(-r,-r,r,r);lip.addColorStop(0,'#0a0d0f');lip.addColorStop(.45,'#5d6870');lip.addColorStop(1,'#e2e9ee');disc(r);c.strokeStyle=lip;c.lineWidth=2.4;c.stroke();
  c.save();c.shadowColor='#000c';c.shadowBlur=4;ray(up+turn,-4,28,'#fff',2);disc(3);c.fillStyle='#e9eef2';c.fill();
  c.textAlign='center';c.font='italic 900 14px Arial, sans-serif';c.fillStyle=colour;c.fillText(figure,-1,17);c.font='700 8px Arial, sans-serif';c.fillStyle='#d5dae0';c.fillText(unit,0,25.5);c.restore();
  c.restore();
}
// shown is where the disc stands, which trails the value for a moment. words: [below stock, above stock, beyond the grip peak].
// earn: how fast a drift fills the tank, as a ratio of stock, for the small dial.
export function drawFriction(canvas,value,shown,words,earn){
  canvas.setAttribute('aria-valuenow',String(value));canvas.setAttribute('aria-valuetext',value+'%');
  const c=canvas.getContext('2d'),R=DISC.radius,at=v=>(v-shown)*discTurn-Math.PI/2;
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,canvas.width/2,canvas.height/2);
  c.translate(DISC.x,DISC.y);c.textAlign='center';
  const text=(s,x,y,font,color)=>{c.font=font;c.fillStyle=color;c.fillText(s,x,y)};
  const circle=r=>{c.beginPath();c.arc(0,0,r,0,2*Math.PI)};
  const spoke=(v,from,to,color,width)=>{const a=at(v);c.beginPath();c.moveTo(from*Math.cos(a),from*Math.sin(a));c.lineTo(to*Math.cos(a),to*Math.sin(a));c.strokeStyle=color;c.lineWidth=width;c.stroke()};
  c.save();c.shadowColor='#000c';c.shadowBlur=16;c.shadowOffsetY=5;circle(R-1);c.fillStyle='#20262b';c.fill();c.restore();
  c.drawImage(metal(),-R,-R,R*2,R*2);
  function fan(from,to,color,word){
    if(to-from<.05)return;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,R-3.6,at(from),at(to));c.closePath();
    const light=c.createRadialGradient(0,0,10,0,0,R);light.addColorStop(0,color+'50');light.addColorStop(1,color+'a8');c.fillStyle=light;c.fill();
    // The words wait until the fan has room for all of them.
    c.font='700 17px Arial, sans-serif';
    const m=at((from+to)/2),half=(to-from)*discTurn/2,w=c.measureText(word).width/2,x=72*Math.cos(m),y=72*Math.sin(m);
    const fits=half>=Math.PI/2||[[-w,-9],[w,-9],[-w,9],[w,9]].every(([dx,dy])=>{const a=Math.atan2(y+dy,x+dx)-m;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<half});
    if(fits){c.save();c.shadowColor='#0009';c.shadowBlur=5;text(word,x,y+6,'700 17px Arial, sans-serif','#fff');c.restore()}
  }
  fan(shown,100,COST,words[0]);
  fan(100,Math.min(shown,DISC.peak),BETTER,words[1]);
  fan(DISC.peak,shown,COST,words[2]);
  // The scale runs inward from the edge.
  for(let v=DISC.min;v<=DISC.max;v+=2){
    const long=v%10===0,beyond=v>DISC.peak;
    // Engraved: a dark cut with a bright lip.
    spoke(v+.13,R-(long?14:9),R-4,'#0009',long?2.4:1.4);spoke(v,R-(long?14:9),R-4,beyond?'#ffab99':'#fff',long?2:1);
    if(long){c.save();c.rotate(at(v)+Math.PI/2);c.shadowColor='#000a';c.shadowBlur=4;text(v,0,-(R-27),'700 12px Arial, sans-serif',beyond?'#ffab99':'#fff');c.restore()}
  }
  // Both edges of the fan stop short of the figures.
  spoke(100,0,R-40,'#eef2f5',1.5);
  if(Math.abs(shown-100)>.05){c.beginPath();c.moveTo(0,0);c.lineTo(0,40-R);c.strokeStyle='#ff7443';c.lineWidth=2;c.stroke()}
  // One number, on a soft dark spot where the fans meet.
  const spot=c.createRadialGradient(-6,-3,18,-6,-3,46);spot.addColorStop(0,'#14191df2');spot.addColorStop(1,'#14191d00');circle(52);c.fillStyle=spot;c.fill();
  text(value,-8,7,'italic 900 30px Arial, sans-serif','#f7f8fa');
  subDial(c,earn);
  c.save();c.shadowColor='#000b';c.shadowBlur=6;c.beginPath();c.moveTo(-10,-R-16);c.lineTo(10,-R-16);c.lineTo(0,-R+5);c.closePath();c.fillStyle='#ff7443';c.fill();c.restore();
}
// Nitrous of the four cars: the same disc for the flow, with the seconds one bottle lasts in the middle.
const FLOW={min:60,max:150,step:5};
export function drawFlow(canvas,{value,shown,seconds,unit,words}){
  canvas.setAttribute('aria-valuenow',String(value));canvas.setAttribute('aria-valuetext',value+'%');
  const c=canvas.getContext('2d'),R=DISC.radius,per=1.5*Math.PI/(FLOW.max-FLOW.min),at=v=>(v-shown)*per-Math.PI/2;
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,canvas.width/2,canvas.height/2);
  c.translate(DISC.x,DISC.y);c.textAlign='center';
  const circle=r=>{c.beginPath();c.arc(0,0,r,0,2*Math.PI)};
  const text=(s,x,y,font,color)=>{c.font=font;c.fillStyle=color;c.fillText(s,x,y)};
  const spoke=(v,from,to,color,width)=>{const a=at(v);c.beginPath();c.moveTo(from*Math.cos(a),from*Math.sin(a));c.lineTo(to*Math.cos(a),to*Math.sin(a));c.strokeStyle=color;c.lineWidth=width;c.stroke()};
  c.save();c.shadowColor='#000c';c.shadowBlur=16;c.shadowOffsetY=5;circle(R-1);c.fillStyle='#20262b';c.fill();c.restore();
  c.drawImage(metal(),-R,-R,R*2,R*2);
  // Stronger is orange, longer is blue. Neither is better: it is the same bottle.
  if(Math.abs(shown-100)>.05){
    const more=shown>100,from=at(Math.min(shown,100)),to=at(Math.max(shown,100)),color=more?'#ff6a35':BETTER;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,R-3.6,from,to);c.closePath();
    const light=c.createRadialGradient(0,0,10,0,0,R);light.addColorStop(0,color+'50');light.addColorStop(1,color+'a8');c.fillStyle=light;c.fill();
    if(to-from>.85){const m=(from+to)/2;c.save();c.shadowColor='#0009';c.shadowBlur=5;text(words[+more],76*Math.cos(m),76*Math.sin(m)+6,'700 17px Arial, sans-serif','#fff');c.restore()}
  }
  for(let v=FLOW.min;v<=FLOW.max;v+=FLOW.step){
    const long=v%10===0;spoke(v+.17,R-(long?14:9),R-4,'#0009',long?2.4:1.4);spoke(v,R-(long?14:9),R-4,'#fff',long?2:1);
    if(long&&v%20===0||v===150){c.save();c.rotate(at(v)+Math.PI/2);c.shadowColor='#000a';c.shadowBlur=4;text(v,0,-(R-27),'700 12px Arial, sans-serif','#fff');c.restore()}
  }
  spoke(100,52,R-40,'#eef2f5',1.5);
  if(Math.abs(shown-100)>.05){c.beginPath();c.moveTo(0,-52);c.lineTo(0,40-R);c.strokeStyle='#ff7443';c.lineWidth=2;c.stroke()}
  const spot=c.createRadialGradient(0,0,34,0,0,62);spot.addColorStop(0,'#14191df5');spot.addColorStop(1,'#14191d00');circle(62);c.fillStyle=spot;c.fill();
  text(seconds.toFixed(1),0,9,'italic 900 40px Arial, sans-serif','#f7f8fa');text(unit,0,29,'600 13px Arial, sans-serif','#c5cbd1');
  c.save();c.shadowColor='#000b';c.shadowBlur=6;c.beginPath();c.moveTo(-10,-R-16);c.lineTo(10,-R-16);c.lineTo(0,-R+5);c.closePath();c.fillStyle='#ff7443';c.fill();c.restore();
}
// The jet of one bottle, lying down: as thick as it pushes, as long as it lasts. The area stays the same. A mark shows the factory length.
export function drawJet(canvas,flow){
  const box=canvas.getBoundingClientRect(),W=Math.max(60,box.width),H=Math.max(40,box.height),c=canvas.getContext('2d');
  canvas.width=W*2;canvas.height=H*2;c.setTransform(2,0,0,2,0,0);
  const x0=54,y=H/2,span=W-x0-14,length=span*(100/flow)/(100/FLOW.min),half=Math.min(H*.36,H*.2*flow/100);
  c.globalCompositeOperation='lighter';
  for(let x=0;x<length;x+=.5){
    const u=x/length,life=1-u**5,w=half*(1-.16*u);
    const glow=c.createLinearGradient(0,y-w*2.1,0,y+w*2.1);glow.addColorStop(0,'#0000');glow.addColorStop(.5,'#2f8cff');glow.addColorStop(1,'#0000');
    c.globalAlpha=.34*life;c.fillStyle=glow;c.fillRect(x0+x,y-w*2.1,.5,w*4.2);
    c.globalAlpha=.85*life;c.fillStyle='#49a4ff';c.fillRect(x0+x,y-w,.5,w*2);
    c.globalAlpha=life*(1-u)**.7;c.fillStyle='#fff';c.fillRect(x0+x,y-w*.5,.5,w);
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  const steel=c.createLinearGradient(0,y-half-10,0,y+half+10);[[0,'#8d949c'],[.3,'#f4f6f8'],[.7,'#b9c0c7'],[1,'#626a72']].forEach(a=>steel.addColorStop(...a));
  c.beginPath();c.moveTo(12,y-13);c.lineTo(30,y-13);c.lineTo(x0-4,y-half-5);c.lineTo(x0-4,y+half+5);c.lineTo(30,y+13);c.lineTo(12,y+13);c.quadraticCurveTo(6,y,12,y-13);c.fillStyle=steel;c.fill();
  c.fillStyle='#15181b';c.fillRect(x0-6,y-half-6,5,half*2+12);
  if(flow!==100){const x=x0+span*FLOW.min/100;c.fillStyle='#c5cbd1';c.fillRect(x-.75,y+H*.30,1.5,H*.16)}
}
// Drag the disc round, or roll the wheel over it. change(value, where the disc stands while it is held).
export const bindFlow=(canvas,change,bindWheel,held)=>bindFriction(canvas,change,bindWheel,held,FLOW);
export function bindFriction(canvas,change,bindWheel,held,{min,max,step:unit=1}=DISC){
  const discTurn=1.5*Math.PI/(max-min);
  let pointer=null,previous=0,raw=100;
  const current=()=>Number(canvas.getAttribute('aria-valuenow'));
  const clampValue=v=>Math.min(max,Math.max(min,v)),near=v=>unit*Math.round(v/unit);
  function point(e){
    const box=canvas.getBoundingClientRect(),scale=Math.min(box.width*2/canvas.width,box.height*2/canvas.height);
    const x=(e.clientX-box.left-box.width/2)/scale+canvas.width/4-DISC.x,y=(e.clientY-box.top-box.height/2)/scale+canvas.height/4-DISC.y;
    return {radius:Math.hypot(x,y),angle:Math.atan2(y,x)};
  }
  const set=v=>{v=clampValue(near(v));if(v!==current())change(v)};
  bindWheel(canvas,step=>set(current()+step*unit),e=>point(e).radius<=DISC.radius+6);
  canvas.onpointerdown=e=>{
    const p=point(e);
    if(pointer!==null||e.button!==0||p.radius>DISC.radius+6)return;
    e.preventDefault();canvas.classList.add('pointer-focus');canvas.focus({preventScroll:true});
    pointer=e.pointerId;canvas.setPointerCapture(pointer);previous=p.angle;raw=current();held(true);
  };
  canvas.onpointermove=e=>{
    const p=point(e);
    if(pointer===null){canvas.style.cursor=p.radius<=DISC.radius+6?'grab':'default';return}
    if(e.pointerId!==pointer)return;
    const turned=Math.atan2(Math.sin(p.angle-previous),Math.cos(p.angle-previous));previous=p.angle;
    if(p.radius<16)return; // the direction means nothing this close to the middle
    raw=clampValue(raw-turned/discTurn);change(near(raw),raw);
  };
  canvas.onblur=()=>canvas.classList.remove('pointer-focus');
  canvas.onlostpointercapture=()=>{pointer=null;held(false)};
  return e=>{canvas.classList.remove('pointer-focus');keyStep(e,current(),min,max,set,unit)};
}
// One of the three small gauges. Straight up is stock, full is the ratio at the end of the scale.
export function drawGauge(canvas,ratio,full,moreIsBetter){
  const c=canvas.getContext('2d'),reach=1.83,up=-Math.PI/2,a=Math.max(-1,Math.min(1,Math.log(ratio)/Math.log(full)))*reach;
  const better=ratio===1?null:ratio>1===moreIsBetter;
  c.setTransform(3,0,0,3,0,0);c.clearRect(0,0,100,62);c.translate(50,47);
  const arc=(from,to,color)=>{c.beginPath();c.arc(0,0,38,from,to);c.strokeStyle=color;c.lineWidth=7.5;c.stroke()};
  arc(up-reach,up+reach,'#3b434b');
  if(better!==null)arc(up+Math.min(0,a),up+Math.max(0,a),better?BETTER:WORSE);
  c.fillStyle='#eef2f5';c.fillRect(-1.2,-46,2.4,13);
  c.save();c.rotate(a);c.beginPath();c.moveTo(-2.4,4);c.lineTo(0,-32);c.lineTo(2.4,4);c.fill();c.restore();
  c.beginPath();c.arc(0,0,4.6,0,2*Math.PI);c.fillStyle='#cfd5da';c.fill();
  return better;
}
// Laboratory shortcuts capture keydown before it reaches the focused canvas.
function keyStep(e,v,min,max,update,unit=1){
  const dest={ArrowLeft:v-unit,ArrowDown:v-unit,ArrowRight:v+unit,ArrowUp:v+unit,PageUp:v+10,PageDown:v-10,Home:min,End:max};
  if(Object.hasOwn(dest,e.key)){e.preventDefault();update(dest[e.key])}
}

// Both drawings fill whatever room the page gives them. They are drawn from top to bottom. flat: laid down, from left to right.
function fill(canvas,flat){
  const box=canvas.getBoundingClientRect(),W=Math.max(60,flat?box.height:box.width),H=Math.max(120,flat?box.width:box.height),c=canvas.getContext('2d');
  canvas.width=(flat?H:W)*2;canvas.height=(flat?W:H)*2;
  const k=flat?Math.min(1.25,Math.max(1,W/110)):1; // laid down, the drawing grows with its room
  if(flat)c.setTransform(0,2*k,2*k,0,0,0);else c.setTransform(2,0,0,2,0,0);
  return [c,W/k,H/k];
}
// A quarter turn seen from above, to scale: in at the top, out at the bottom, the inside to the right. Only the bend, no straights.
// The line is the one the bike would take: pale until the nitrous opens, then the same light as beside it, thinning out ahead.
export function drawBend(canvas,{radius,angle,width,path,from,stock,push,colour,flat}){
  const [c,W,H]=fill(canvas,flat),k=flat?Math.min(H/.124,W/.052):Math.min(H/.158,W/.058),arc=radius*angle;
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
export function drawBeam(canvas,{push,stock,colour,flat}){
  const [c,W,H]=fill(canvas,flat),x=W/2,top=30,reach=v=>(H-top-6)*(v/1.5)**.8;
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
  return e=>{canvas.classList.remove('pointer-focus');keyStep(e,current(),50,150,update)};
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
