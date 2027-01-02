import * as T from 'three';

// H-1920 is a personal dedication. Both flanks carry the same mark, flying forward. The serial on the centre fin reads
// normally from either side and leans with the edge above it.
const ice='#80dfff', pearl='#e4f6ff';
const rgb=hex=>'vec3('+new T.Color(hex).toArray().map(x=>x.toFixed(5)).join()+')';
function ink(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  draw(c.getContext('2d'));
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.premultiplyAlpha=true;
  map.anisotropy=8;
  return map;
}
// The mark: a cut star that flies forward, with three strokes of light behind it. The blue field of the pod is its plume,
// so everything follows one line, from the rear wheel up to the inlet. Canvas left is the tail.
function ascent(c){
  const TILT=-.10, X=1085, Y=226;
  // A stroke starts from nothing and is widest at the star. from: where it starts, off: its place beside the axis.
  const stroke=(from,off,width,color)=>{
    const at=u=>{const x=from+(X-40-from)*u;return [x,Y+off*(.35+.65*(1-u))+.055*(X-x)]};
    c.beginPath();
    for(let i=0;i<=60;i++){const [x,y]=at(i/60);c.lineTo(x,y-width/2*(i/60)**1.4)}
    for(let i=60;i>=0;i--){const [x,y]=at(i/60);c.lineTo(x,y+width/2*(i/60)**1.4)}
    c.fillStyle=color;c.fill();
  };
  stroke(300,-84,18,'#329bd3');
  stroke(20,0,32,pearl);
  stroke(190,84,21,ice);
  c.save();c.translate(X,Y);c.rotate(TILT);
  // Four arms, each folded along its middle: one half in the light, one in the shade.
  const arms=[[360,0],[0,146],[-165,0],[0,-146]], waist=33;
  const ring=c=>{c.beginPath();arms.forEach(([x,y],i)=>{const [p,q]=arms[(i+1)%4],a=Math.sign(x+p)*waist*1.25,b=Math.sign(y+q)*waist;c.lineTo(x,y);c.lineTo(a,b)});c.closePath()};
  // A dark rim keeps the star clear of the strokes that run into it.
  ring(c);c.strokeStyle='#092449';c.lineWidth=26;c.lineJoin='miter';c.miterLimit=3;c.stroke();
  arms.forEach(([x,y],i)=>{
    for(const k of [3,1]){
      const [p,q]=arms[(i+k)%4];
      c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.lineTo(Math.sign(x+p)*waist*1.25,Math.sign(y+q)*waist);c.closePath();
      c.fillStyle=(y+q)<0?(i%2?pearl:'#ffffff'):(i%2?'#4aa9dc':ice);c.fill();
    }
  });
  c.restore();
}
// Where it comes from: the main building in Harbin, a path that rises from its spire, and at the end a lilac of four petals,
// for the Lilac satellites that students there built. An own drawing, not the badge of the university. Right is forward.
function launch(c,w,h){
  const k=h/100, X=w*.36, B=h*.95;
  c.fillStyle=pearl;
  const box=(x,y,a,b)=>c.fillRect(X+(x-a/2)*k,B-(y+b)*k,a*k,b*k);
  // Wings, shoulders, tower in three steps, spire.
  for(const s of [-1,1]){box(s*31,0,22,19);box(s*42,0,7,23);box(s*15.5,0,11,29)}
  box(0,0,21,42);box(0,42,15,9);box(0,51,9,7);
  c.beginPath();c.moveTo(X-3*k,B-58*k);c.lineTo(X,B-80*k);c.lineTo(X+3*k,B-58*k);c.fill();
  // Windows: upright slits cut out of the walls.
  c.globalCompositeOperation='destination-out';
  for(let i=-3;i<=3;i++)box(i*2.8,6,1.1,32);
  for(const s of [-1,1]){for(let i=0;i<3;i++)box(s*(12.4+i*3.1),5,1.2,20);for(let i=0;i<5;i++)box(s*(23+i*3.5),4,1.3,11)}
  c.globalCompositeOperation='source-over';
  // The path thins out towards the ground.
  const from=[X+2*k,B-76*k],by=[X+18*k,B-97*k],to=[w-25*k,B-64*k],at=u=>[0,1].map(i=>(1-u)**2*from[i]+2*u*(1-u)*by[i]+u*u*to[i]);
  for(let i=0;i<40;i++){const a=at(i/40),b=at((i+1.4)/40);c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=(.7+2.3*i/40)*k;c.strokeStyle=ice;c.stroke()}
  c.save();c.translate(...to);c.rotate(.35);
  for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-11*k,-6*k,-8*k,-19*k,0,-17*k);c.bezierCurveTo(8*k,-19*k,11*k,-6*k,0,0);c.fillStyle=i%2?pearl:'#b9c8ff';c.fill()}
  c.beginPath();c.arc(0,0,2.6*k,0,7);c.fillStyle='#134885';c.fill();c.restore();
}
let orbit,serial,origin;
const black=rgb('#080c13'),blue=rgb('#092449'),edge=rgb('#134885');
export function stellarVector(m,pod,wing){
  const n=m.name;
  m.emissive.set(0);
  m.color.set('#101621');
  m.metalness=.36;m.roughness=.56;
  if(m.isMeshPhysicalMaterial)m.clearcoat=.16;
  if(n==='HV Copper'||n==='ERS Teal'){
    // Trim on the wings stays back, so that the star and the nose lead.
    m.color.set(wing&&n==='HV Copper'?'#2c78b4':ice);m.roughness=.30;
    if(n==='ERS Teal'){m.emissive.set('#2a80ab');m.emissiveIntensity=.55}
    return {};
  }
  const silver=n==='Titanium Mist';
  // Layered lacquer. Only paint changes; all coordinates come from the stock mesh.
  let code=`{
    float x=abs(q.x),y=q.y,z=q.z;
    vec3 dark=${black},navy=${blue},azure=${edge},frost=${rgb(ice)};
    // Fine twill fades away when the weave is smaller than a pixel.
    vec2 weave=vec2(z+x+y,z-x-y)*7.;
    float visibleWeave=1.-smoothstep(.16,.52,length(fwidth(weave)));
    dark*=1.+.23*visibleWeave*sin(weave.x*6.283)*sin(weave.y*6.283);
    vec3 base=dark;
  `;
  const maps={};
  if(pod){
    maps.ascentMark=orbit??=ink(1536,512,ascent);
    code+=`
      float v=.88295*y-.46947*x-.060*z;
      float cut=v-.19*z;
      float aa=max(.003,fwidth(cut));
      float shoulder=v+.155*z;
      float field=smoothstep(-1.10,-.75,cut)*(1.-smoothstep(.10,.15,shoulder));
      base=mix(dark,mix(navy,azure,.68*smoothstep(-.64,.12,shoulder)),field);
      base=mix(base,navy,.45*smoothstep(.14,.19,shoulder)*(1.-smoothstep(.26,.32,shoulder)));
      vec2 uvMark=vec2((z+4.63)/7.12,(v+1.31)/2.27);
      if(x>1.6 && all(greaterThan(uvMark,vec2(0.))) && all(lessThan(uvMark,vec2(1.)))){
        vec4 mark=texture2D(ascentMark,uvMark);
        base=mix(base,mark.rgb/max(mark.a,.002),mark.a*smoothstep(.04,.35,q.w));
      }
      base=mix(base,frost,(1.-smoothstep(.009,.009+aa,abs(cut+.97)))*smoothstep(.2,.7,q.w));
    `;
  }else if(wing){
    code+=`
      if(z>4.){
        float tip=x-4.62,soft=max(.006,fwidth(tip));
        base=mix(dark,navy,smoothstep(-soft,soft,tip));
      }else{
        base=${silver?'navy':'dark'};
        if(x>4.22)base=mix(dark,navy,smoothstep(4.55,5.85,y));
      }
    `;
  }else{
    maps.launchSite=origin??=ink(1024,720,c=>launch(c,1024,720));
    maps.flightID=serial??=ink(768,168,c=>{
      c.font='italic bold 150px Arial,sans-serif';c.textAlign='center';c.fillStyle=pearl;
      c.letterSpacing='10px';c.fillText('H-1920',389,137,720);
    });
    code+=`
      if(z>2.35 && x<1.75 && y>.66){
        float ridge=x-.21-.085*(10.6-z);
        base=mix(dark,navy,smoothstep(-.05,.04,ridge)*(1.-smoothstep(.25,.29,ridge))*smoothstep(2.5,4.6,z));
      }else if(z< -1.7 && z> -8.3 && y>2.1 && x<1.5){
        float seam=y-.22*z;
        base=mix(dark,navy,smoothstep(5.60,5.64,seam));
        base=mix(base,azure,.65*smoothstep(5.76,5.80,seam));
        base=mix(base,frost,1.-smoothstep(.012,.012+fwidth(seam),abs(seam-5.61)));
        vec2 id=vec2(.5+(q.x>0.?-1.:1.)*(z+5.60)/2.84,(y-.22*(z+5.60)-3.60)/.62);
        vec2 site=vec2((z+4.35)/2.30,(y-3.02)/1.617);
        if(all(greaterThan(site,vec2(0.))) && all(lessThan(site,vec2(1.)))){
          vec4 mark=texture2D(launchSite,site);
          base=mix(base,mark.rgb/max(mark.a,.002),mark.a*smoothstep(.1,.4,q.w));
        }
        if(x<.16 && all(greaterThan(id,vec2(0.))) && all(lessThan(id,vec2(1.)))){
          vec4 mark=texture2D(flightID,id);
          base=mix(base,mark.rgb/max(mark.a,.002),mark.a);
        }
      }
    `;
  }
  return {maps,code:code+'diffuseColor.rgb=base;}'};
}
