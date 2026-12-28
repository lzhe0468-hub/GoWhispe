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
  }else{
    c.translate(80,55);
    const length=116*value,width=14+value*10;
    c.save();c.scale(width,length);
    const flame='M-1 0Q-1 .32 0 1Q1 .32 1 0Z';
    c.shadowColor='#ff5722';c.shadowBlur=24;
    path(flame,gradient(0,0,0,1,'#fff1be','#ff893a','#ff4619','#ff541950'));
    c.shadowBlur=0;c.scale(.55,.69);path(flame,gradient(0,0,0,1,'white','#ffedb5','#fff4bb30'));c.restore();
    path('M-48 -43H48L38 -26L20 -19H-20L-38 -26Z','#4c5660');
    path('M-25 -31H25L32 -5L26 1H-26L-32 -5Z',metal);
    path('M-19 -25H19L24 -10H-24Z','#20262c');
    path('M-26 -3H26',amber,3);
    for(let i=0;i<=15;i++)path('M47 '+(i*11.6)+'h'+(i%5?5:10),'#6e7984',1);
    c.translate(0,length);path('M36 0H56',amber,2);
  }
}
