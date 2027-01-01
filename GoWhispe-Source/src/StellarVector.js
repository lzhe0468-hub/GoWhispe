import * as T from 'three';

// H-1920 is a personal dedication. Both flanks use the same forward-pointing
// launch mark, but the serial on the centre fin reads normally from either side.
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
function ascent(c){
  // Canvas left is the tail. Two swept halves leave a dark centreline.
  function path(d,color,width=0){
    const p=new Path2D(d);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    else{c.fillStyle=color;c.fill(p)}
  }
  path('M 12 448 C 480 432 1040 262 1410 41 C 1160 246 542 450 12 448', '#329bd3');
  path('M 328 420 C 836 354 1176 176 1112 112 C 1068 68 702 134 425 265',ice,6);
  path('M 318 416 Q 560 377 752 270 L 770 288 Q 553 383 318 416',ice);
  path('M 688 268 L 745 224 Q 812 110 1009 69 Q 938 114 805 258 L 769 257 Z',pearl);
  path('M 1010 76 Q 975 193 870 253 L 843 312 L 813 270 Z',ice);
  path('M 763 270 L 800 274 L 603 367 Z',pearl);
  path('M 425 265 C 155 390 310 433 667 373 C 889 334 1130 245 1304 151',ice,8);
  for(const [x,y,r] of [[1116,74,18],[1192,103,6],[1253,66,8],[626,178,6],[556,213,4],[483,187,5],[1078,296,5]]){
    c.fillStyle=pearl;c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,s=i%2?r*.29:r;
      c.lineTo(x+Math.sin(a)*s,y+Math.cos(a)*s);
    }
    c.fill();
  }
}
let orbit,serial;
const black=rgb('#080c13'),blue=rgb('#092449'),edge=rgb('#134885');
export function stellarVector(m,pod,wing){
  const n=m.name;
  m.emissive.set(0);
  m.color.set('#101621');
  m.metalness=.36;m.roughness=.56;
  if(m.isMeshPhysicalMaterial)m.clearcoat=.16;
  if(n==='HV Copper'||n==='ERS Teal'){
    m.color.set(ice);m.roughness=.30;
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
        float tip=x-4.46-.44*(z-10.);
        base=mix(dark,navy,smoothstep(-.24,.22,tip));
        base=mix(base,frost,1.-smoothstep(.016,.016+fwidth(tip),abs(tip)));
      }else{
        base=${silver?'navy':'dark'};
        if(x>4.22)base=mix(dark,navy,smoothstep(4.55,5.85,y));
      }
    `;
  }else{
    maps.flightID=serial??=ink(768,168,c=>{
      c.font='bold 144px Arial,sans-serif';c.fillStyle=pearl;
      c.letterSpacing='8px';c.fillText('H-1920',68,136,680);
      c.fillStyle=ice;c.fillRect(8,32,25,104);
    });
    code+=`
      if(z>2.35 && x<1.75 && y>.66){
        float ridge=x-.21-.085*(10.6-z);
        base=mix(dark,navy,smoothstep(-.05,.04,ridge)*(1.-smoothstep(.25,.29,ridge)));
        base=mix(base,frost,1.-smoothstep(.009,.009+fwidth(ridge),abs(ridge-.08)));
      }else if(z< -1.7 && z> -8.3 && y>2.1 && x<1.5){
        float seam=y-.22*z;
        base=mix(dark,navy,smoothstep(5.60,5.64,seam));
        base=mix(base,azure,.65*smoothstep(5.76,5.80,seam));
        base=mix(base,frost,1.-smoothstep(.012,.012+fwidth(seam),abs(seam-5.61)));
        vec2 id=vec2(.5+(q.x>0.?-1.:1.)*(z+5.64)/2.54,(y-3.69)/.54);
        if(x<.16 && all(greaterThan(id,vec2(0.))) && all(lessThan(id,vec2(1.)))){
          vec4 mark=texture2D(flightID,id);
          base=mix(base,mark.rgb/max(mark.a,.002),mark.a);
        }
      }
    `;
  }
  return {maps,code:code+'diffuseColor.rgb=base;}'};
}
