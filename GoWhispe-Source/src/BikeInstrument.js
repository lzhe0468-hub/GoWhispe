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
// Laboratory illustrations only. The angle and pressure time come from the T setup.
export function drawInstrument(canvas,mode,value,stock){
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
  const metal=gradient(-24,0,24,0,'#67727e','#e8edf0','#9ca8b3','#515d6b');
  if(mode==='tyre'){
    c.translate(135,32);
    // Fixed front contact patch. Sweep the rear over the target angle.
    const end=Math.PI/2;
    for(let i=0;i<=45;i++){
      const a=end-i*Math.PI/180;
      arc(0,0,i%5?157:160,a-.003,a+.003,i%5?'#67737c':'#cbd2d9',i%5?4:10);
    }
    c.beginPath();c.moveTo(0,0);c.arc(0,0,149,end-value,end);c.closePath();
    c.fillStyle=gradient(0,0,0,150,'#ff682400','#ff682450');c.fill();
    arc(0,0,149,end-value,end,amber,3);
    const shell='M0 -7C-24 -4 -29 71 -16 101L-10 124Q0 130 10 124L16 101C29 71 24 -4 0 -7Z';
    path(shell,'#c2d3e116');path(shell,'#d9e1e750',1);
    c.setLineDash([4,4]);path('M0 -16V171','#788795',1.5);
    c.save();c.rotate(-stock);path('M0 0V177','#e7ecf0',1.5);c.restore();c.setLineDash([]);
    c.rotate(-value);
    path('M0 125V171',amber,3);
    path('M-6 -11Q0 -15 6 -11L6 133Q0 139 -6 133Z','#090d12');
    c.shadowBlur=14;c.shadowColor='#0009';
    path(shell,metal);
    c.shadowBlur=0;
    path('M0 3C-15 8 -20 47 -12 68Q0 78 12 68C20 47 15 8 0 3Z',gradient(-13,0,15,4,'#16212d','#506070','#0b121b'));
    path('M-12 68Q0 79 12 68M-8 121H8',amber,3);
    path('M-12 83L-5 107M12 83L5 107','#53606b',2);
    path('M-3 91L0 97L3 91Z','#252c33');
  }else if(mode==='brake'){
    c.translate(180,110);
    // A shorter sweep denotes less time to full pressure. Stock is at noon.
    const start=.75*Math.PI,span=1.5*Math.PI;
    for(let i=0;i<60;i++){
      const a=start+i*span/60;
      arc(0,0,91,a,a+.053,i<60*value/.3?amber:'#3a444d',8);
    }
    const a=start+span*stock/.3;
    arc(0,0,99,a-.01,a+.01,'#ffffff',8);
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
}
