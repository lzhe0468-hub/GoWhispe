import * as T from 'three';
import { flutter, billow } from './Effects.js';

// Track 02: a plateau above the clouds, after the snow mountains of Yunnan and Sichuan and the great stupas
// of Nepal. A fictional place: the summits are drawn after real ones, but they do not stand together like this.
// The circuit runs clockwise, the way one walks around a stupa, so the great stupa stands inside it and every lap goes
// round it once. Everything one should pass on the right (stupas, mani cairns) is on the right-hand side of the road.
// Geometry is authored in millimetres, like the track. dawn runs from 0, moonlight on silver peaks, to 1, first sun on gold.
const tau = Math.PI*2;
const mix = (a, b, t) => a+(b-a)*t;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v-a)/(b-a))); return t*t*(3-2*t); };
const hash = (x, y) => { const s = Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v);
  return mix(mix(hash(i, j), hash(i+1, j), a), mix(hash(i, j+1), hash(i+1, j+1), a), b);
}
const ridged = (x, y, n = 4) => { let sum = 0, w = .55; for (let k = 0; k < n; k++) { sum += w*(1-Math.abs(2*noise(x, y)-1)); x = x*2.03+7.1; y = y*2.03+3.7; w *= .5; } return sum; };

const STUPA = { x: -285, z: 52 }, LAKE = { x: -90, z: 452, rx: 250, rz: 92 };
// Mountains are built from their skylines. Each has a crest seen from the track, left to right: [across, height, further
// away], and spurs that come down towards the viewer. at: the middle of the crest. size: scale, chosen so that
// every summit clears the road and still fits under the top of the screen. Shapes after photographs.
const MOUNTAINS = [
  { name: 'Gongga', at: [-770, -2860], size: 0.80,                                      // a broad blunt block standing up out of a long saw-toothed wall
    crest: [[-1560, 560, 170], [-1390, 760, 110], [-1260, 640, 90], [-1090, 880, 60], [-960, 730, 60], [-780, 1010, 20], [-640, 880, 20], [-470, 1130, 0], [-330, 1070, 0], [-245, 1290, 0], [-165, 1590, 0], [-85, 1725, 0], [10, 1745, 0], [85, 1690, 0], [165, 1450, 0], [225, 1330, 0], [310, 1330, 0], [430, 1080, 10], [560, 950, 30], [730, 1060, 40], [880, 830, 50], [1060, 930, 80], [1230, 680, 110], [1420, 760, 160], [1640, 540, 240]],
    spurs: [[[-10, 1700, 0], [-50, 1250, -170], [-30, 860, -400], [-90, 420, -690]], [[-330, 1090, 0], [-400, 780, -240], [-350, 420, -520]], [[300, 1360, 0], [370, 900, -210], [330, 520, -480]], [[-780, 1010, 20], [-820, 560, -330]], [[730, 1060, 40], [760, 560, -330]]] },
  { name: 'Kawagarbo', at: [-3160, 190], size: 0.68,                                     // a wide pyramid whose ridges come down in steps
    crest: [[-1180, 520, 120], [-990, 760, 60], [-850, 660, 40], [-660, 960, 10], [-520, 920, 0], [-370, 1150, 0], [-250, 1190, 0], [-110, 1400, 0], [0, 1500, 0], [80, 1390, 0], [230, 1270, 0], [330, 1090, 0], [500, 1040, 10], [640, 820, 30], [800, 930, 50], [960, 640, 90], [1150, 560, 140]],
    spurs: [[[0, 1500, 0], [-40, 1010, -230], [30, 620, -480], [10, 260, -740]], [[-370, 1150, 0], [-440, 700, -260], [-400, 330, -520]], [[230, 1270, 0], [320, 740, -270], [300, 360, -540]]] },
  { name: 'Miancimu', at: [-2560, -1790], size: 0.66,                                   // a slender spear on hollow shoulders
    crest: [[-760, 470, 60], [-600, 700, 20], [-480, 610, 10], [-330, 840, 0], [-210, 900, 0], [-120, 1090, 0], [-55, 1330, 0], [0, 1450, 0], [38, 1340, 0], [95, 1080, 0], [185, 900, 0], [330, 830, 0], [470, 610, 20], [640, 520, 60]],
    spurs: [[[0, 1450, 0], [24, 960, -160], [-20, 560, -380], [40, 220, -620]], [[-210, 900, 0], [-250, 480, -280]]] },
  { name: 'Five crowns', at: [-2560, 1790], size: 0.74,                                 // five flat towers, like the battlements of a castle
    crest: [[-700, 480, 60], [-560, 690, 20], [-470, 980, 0], [-400, 1000, 0], [-365, 800, 0], [-300, 1040, 0], [-225, 1050, 0], [-185, 820, 0], [-105, 1100, 0], [-15, 1110, 0], [25, 850, 0], [100, 1060, 0], [170, 1040, 0], [210, 810, 0], [285, 990, 0], [350, 960, 0], [430, 660, 10], [620, 520, 50]],
    spurs: [[[-60, 1100, 0], [-60, 560, -300]], [[-435, 990, 0], [-480, 520, -260]], [[320, 980, 0], [360, 500, -270]]] },
  { name: 'Leaning wedge', at: [1500, -2720], size: 0.72,
    crest: [[-900, 560, 90], [-700, 760, 40], [-520, 690, 20], [-330, 900, 0], [-150, 1020, 0], [20, 1290, 0], [75, 1240, 0], [120, 960, 0], [260, 870, 0], [420, 990, 0], [540, 740, 30], [760, 620, 70]],
    spurs: [[[20, 1290, 0], [90, 760, -260], [60, 360, -540]], [[-330, 900, 0], [-380, 480, -300]]] },
  { name: 'Twin horns', at: [3060, -640], size: 0.72,
    crest: [[-820, 520, 70], [-600, 690, 30], [-390, 860, 0], [-240, 1180, 0], [-190, 1140, 0], [-95, 900, 0], [20, 940, 0], [130, 1080, 0], [175, 1060, 0], [290, 800, 0], [470, 890, 10], [640, 640, 50], [860, 540, 90]],
    spurs: [[[-240, 1180, 0], [-220, 700, -240], [-260, 330, -500]], [[130, 1080, 0], [190, 600, -260]]] },
  { name: 'Long ridge', at: [2560, 1700], size: 0.76,
    crest: [[-900, 500, 80], [-740, 720, 40], [-610, 660, 20], [-430, 840, 0], [-300, 800, 0], [-130, 930, 0], [40, 880, 0], [190, 1010, 0], [320, 860, 0], [500, 780, 10], [700, 560, 60]],
    spurs: [[[-130, 930, 0], [-160, 480, -300]], [[190, 1010, 0], [230, 520, -320]]] },
  { name: 'Dome', at: [420, 3060], size: 0.72,
    crest: [[-980, 520, 90], [-760, 700, 40], [-560, 860, 10], [-390, 1010, 0], [-200, 1120, 0], [0, 1150, 0], [170, 1090, 0], [300, 900, 0], [470, 930, 0], [640, 700, 30], [900, 540, 90]],
    spurs: [[[-100, 1140, 0], [-60, 640, -300]], [[300, 900, 0], [340, 480, -280]]] },
];
// All crest lines as segments [x, z, height, x, z, height] in plan.
function crests() {
  const list = [], join = (points) => points.slice(1).forEach((p, i) => list.push([...points[i], ...p]));
  for (const { at: [cx, cz], size, crest, spurs } of MOUNTAINS) {
    const r = Math.hypot(cx, cz), ox = cx/r, oz = cz/r, plan = ([u, h, v]) => [cx+(ox*v-oz*u)*size, cz+(ox*u+oz*v)*size, h*size];
    join(crest.map(plan)); for (const spur of spurs) join(spur.map(plan));
  }
  // A lower, broken wall closes the circle behind them.
  const back = []; for (let i = 0; i <= 96; i++) { const a = tau*(i%96)/96, r = 4050+240*Math.sin(a*5)+130*Math.sin(a*11); back.push([r*Math.cos(a), r*Math.sin(a), 430+470*ridged(i%96*.41+2, 5, 2)+(i%2 ? 90 : -60)]); }
  join(back); return list;
}

export function terrain(track) {
  const road = track.samples.filter((_, i) => i%6 === 0).map(s => s.position.map(v => v*1000));
  return (x, z) => {
    let hill = 0, ceiling = 1e9;
    for (const [u, y, v] of road) {
      const d = Math.hypot(x-u, z-v);
      if (d < 420) hill = Math.max(hill, (y-34)*Math.exp(-((d/118)**2)));
      ceiling = Math.min(ceiling, y-24+Math.max(0, d-46)*1.05);             // never above a road, whatever passes below it
    }
    const rough = ridged(x/210+3, z/210)*26+noise(x/46, z/46)*7-12;
    const site = 1-smooth(118, 185, Math.hypot(x-STUPA.x, z-STUPA.z)), lake = 1-smooth(.82, 1.35, Math.hypot((x-LAKE.x)/LAKE.rx, (z-LAKE.z)/LAKE.rz));
    let h = mix(mix(Math.max(rough, hill+rough*.35), 26, site), -9, lake);
    const edge = Math.hypot(x/980, (z-30)/660)+noise(x/130, z/130)*.12-.06;
    h -= smooth(.84, 1.24, edge)*430;
    return Math.min(h, ceiling);
  };
}

// letters: address of textures/tibetan.webp. Without it the stones stay blank.
// galaxy: address of textures/milkyway.webp, the real Milky Way. Without it the band stays dark.
export function buildSnowPeaks(track, letters, galaxy) {
  const root = new T.Group(); root.name = 'Apex | Snow peaks'; root.scale.setScalar(.001);
  let seed = 713; const random = () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296);
  const clock = { value: 0 }, dawn = { value: 0 };
  const band = { value: new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }; band.value.needsUpdate = true;
  if (galaxy) new T.TextureLoader().load(galaxy, map => { map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; map.anisotropy = 8; band.value = map; });
  const ground = terrain(track);
  const path = track.samples.filter((_, i) => i%3 === 0).map(s => s.position.map(v => v*1000));
  const free = (x, z, r) => path.every(([u, , v]) => (x-u)**2+(z-v)**2 > (r+34)**2);

  // ---- Sky, clouds, far range: one shader each, all reading the same light -----------------------------------------
  const light = `
    uniform float time, dawn;
    uniform sampler2D band;
    const vec3 moonAt = vec3(-.507, .438, -.742), sunAt = vec3(.62, .13, .774);
    float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n2(p);p=p*2.03+vec2(4.1,7.7);w*=.5;}return s;}
    vec3 haze(vec3 ray){
      vec3 night=mix(vec3(.075,.145,.265),vec3(.15,.255,.40),smoothstep(-.2,1.,dot(normalize(ray.xz),normalize(moonAt.xz))));
      vec3 day=mix(vec3(.25,.27,.44),vec3(.95,.46,.24),smoothstep(-.3,1.,dot(normalize(ray.xz),normalize(sunAt.xz))));
      return mix(night,day,dawn);
    }
    // The Milky Way, from the bright centre low over the far range up through the zenith. Derivatives are taken before the seam.
    const vec3 core=vec3(.7453,.3105,-.5900),pole=vec3(.5151,.2937,.8052),side=vec3(-.4234,.9040,-.0590);
    vec3 galaxyAt(vec3 ray){
      float lat=asin(clamp(dot(ray,pole),-1.,1.));vec2 l=vec2(dot(ray,core),dot(ray,side));
      float lon=atan(l.y,l.x)/6.28319;vec2 uv=vec2(.5-lon,.5+lat/1.25664);
      vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      if(abs(uv.y-.5)>.5)return vec3(0.);
      vec3 c=textureGrad(band,uv,dx,dy).rgb;c*=1.-smoothstep(.36,.5,abs(uv.y-.5));
      return c*c*mix(vec3(.62,.78,1.15),vec3(1.12,.95,.86),smoothstep(.1,.75,c.r));
    }
    // Shooting stars: three of them take turns, each on its own beat and never twice from the same place.
    float meteor(vec3 ray){
      float sum=0.;
      for(int k=0;k<3;k++){
        float q=float(k),beat=3.7+q*2.9,t=time/beat+q*.41,id=floor(t),f=fract(t)*beat/(.75+.35*h1(vec2(id,q+9.)));if(f>1.)continue;
        float az=6.283*h1(vec2(id,q)),up=.42+.42*h1(vec2(q,id+3.));vec3 from=vec3(cos(az)*sqrt(1.-up*up),up,sin(az)*sqrt(1.-up*up));
        vec3 to=normalize(cross(from,normalize(vec3(h1(vec2(id,1.))-.5,.35,h1(vec2(id,2.))-.5))));if(to.y>0.)to=-to;
        vec3 d=ray-from;float along=dot(d,to),off=length(d-along*to),head=f*(.45+.3*h1(vec2(id,7.)));
        float tail=smoothstep(head-.24,head,along)*step(along,head);
        sum+=tail*tail*exp(-off*off*(260000.-150000.*tail))*(1.-smoothstep(.65,1.,f))*2.4+exp(-(pow(along-head,2.)+off*off)*70000.)*(1.-f)*3.;
      }
      return sum;
    }`;
  function surface(geo, body, options = {}) {
    const mat = new T.ShaderMaterial({ ...options, uniforms: { time: clock, dawn, band },
      vertexShader: 'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
      fragmentShader: `varying vec3 world;${light}
        void main(){vec3 ray=normalize(world-cameraPosition);vec3 col;float alpha=1.;${body}
          gl_FragColor=vec4(col,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const mesh = new T.Mesh(geo, mat); root.add(mesh); return mesh;
  }
  const sky = surface(new T.SphereGeometry(6000, 48, 24), `
    float h=max(0.,ray.y);
    vec3 night=mix(haze(ray),vec3(.028,.070,.185),smoothstep(0.,.55,h));night=mix(night,vec3(.010,.026,.085),smoothstep(.4,1.,h));
    vec3 day=mix(haze(ray),vec3(.17,.24,.47),smoothstep(0.,.34,h));day=mix(day,vec3(.06,.13,.36),smoothstep(.28,1.,h));
    float dark=(1.-dawn)*smoothstep(.015,.26,ray.y);
    vec3 river=galaxyAt(ray);night+=river*.80/(1.+.75*max(river.r,max(river.g,river.b)))*(1.-.62*exp(-length(ray-moonAt)*3.2))*dark;
    // Beams fan out from the low sun.
    vec2 fan=vec2(atan(ray.y-sunAt.y,dot(ray,normalize(vec3(sunAt.z,0.,-sunAt.x)))),length(ray-sunAt));
    float beams=smoothstep(.42,.82,fbm(vec2(fan.x*5.5+7.,time*.035)))*smoothstep(.06,.25,fan.y)*exp(-fan.y*1.35);
    day+=vec3(1.05,.56,.22)*beams*.55*smoothstep(-.02,.1,ray.y);
    col=mix(night,day,dawn);
    col+=vec3(.86,.94,1.)*meteor(ray)*dark;
    // Stars sit on a grid in the direction of view, a few of them larger.
    vec2 g=vec2(atan(ray.z,ray.x)*62.,asin(ray.y)*78.);vec2 c=floor(g);float r=h1(c);
    float star=smoothstep(.05+.07*h1(c+3.),0.,length(fract(g)-vec2(.3+.4*h1(c+1.),.3+.4*h1(c+2.))))*step(.84,r);
    col+=vec3(.75,.86,1.)*star*(.5+.9*h1(c+5.))*smoothstep(.05,.3,h)*(1.-dawn)*(.8+.2*sin(time*1.7+r*40.));
    float d=length(ray-moonAt);
    vec3 disc=vec3(1.75,1.86,1.95)*(.82+.18*fbm(ray.xy*46.));
    col+=(vec3(.34,.48,.66)*(.0065/(.006+d*d))*.55+vec3(.10,.15,.22)*exp(-d*4.))*(1.-dawn);
    col=mix(col,disc,(1.-smoothstep(.050,.0525,d))*(1.-dawn*.90));
    float s=length(ray-sunAt);col+=vec3(1.3,.62,.22)*(.020/(.03+s*s))*dawn;
    // Thin cloud, laid round the sky in two overlapping halves so that no seam shows.
    float turn=atan(ray.z,ray.x);float veil=mix(fbm(vec2(turn*5.,h*26.)),fbm(vec2(atan(-ray.z,-ray.x)*5.+40.,h*26.)),smoothstep(1.9,2.7,abs(turn)))*smoothstep(-.01,.05,ray.y);
    col+=mix(vec3(.05,.08,.12),vec3(.34,.13,.07),dawn)*smoothstep(.5,.8,veil)*(1.-smoothstep(.08,.42,h));
  `, { side: T.BackSide, depthWrite: false });
  sky.renderOrder = -10;

  // The far range is one polar height field.
  const rings = 124, spokes = 580, spots = [], index = [], lines = crests();
  const fall = d => d < 260 ? 1.55*d : 403+1.22*(d-260);      // steep below the crest, easier further down
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) {
    const a = tau*(i%spokes)/spokes, r = 1450*3.2**(j/rings), bump = ridged(r*Math.cos(a)/250+4, r*Math.sin(a)/250, 2);
    const x = r*Math.cos(a)+(hash(i%spokes, j)-.5)*11, z = r*Math.sin(a)+(hash(j, i%spokes)-.5)*11;
    let h = -260;
    for (const [x1, z1, h1, x2, z2, h2] of lines) {
      const dx = x2-x1, dz = z2-z1, t = Math.min(1, Math.max(0, ((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz)));
      const top = h1+(h2-h1)*t; if (top < h) continue;
      const d = Math.hypot(x-x1-dx*t, z-z1-dz*t); if (d > 1900) continue;
      h = Math.max(h, top-fall(d*(.86+.44*bump)));                                           // ribs and gullies run down from the crest
    }
    h = mix(-260, h, smooth(1500, 2250, r));
    spots.push(x, h, z);
    if (i && j) { const k = j*(spokes+1)+i; index.push(k-spokes-2, k-1, k-spokes-1, k-spokes-1, k-1, k); }
  }
  const far = new T.BufferGeometry(); far.setAttribute('position', new T.Float32BufferAttribute(spots, 3)); far.setIndex(index);
  surface(far, `
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));if(n.y<0.)n=-n;
    float grain=fbm(world.xz*9.+world.y*5.),height=world.y;
    // Snow lies on what is flat enough, rock shows on the steep faces.
    float snow=smoothstep(.06,.60,n.y+grain*.55-.26+smoothstep(-.05,.75,height)*.27);
    float moon=max(0.,dot(n,moonAt*vec3(1.,1.,-1.))*.35+dot(n,normalize(vec3(-.75,.62,.32)))*.85);
    vec3 night=mix(vec3(.024,.040,.080),vec3(.070,.128,.250),snow)*(.55+.9*n.y)+mix(vec3(.05,.07,.10),vec3(.70,.88,1.12),snow)*pow(moon,2.3);
    // Sunrise: light first touches the summits, then the line sinks as dawn grows. Below it the snow is still blue.
    float line=mix(1.42,.30,dawn)+(grain-.5)*.12,lit=smoothstep(line,line+.16,height)*smoothstep(-.05,.45,dot(n,sunAt));
    vec3 day=mix(vec3(.07,.08,.14),vec3(.17,.22,.40),snow)*(.7+.6*n.y);
    vec3 gold=mix(vec3(.42,.15,.05),mix(vec3(.98,.27,.10),vec3(1.42,.62,.12),smoothstep(line,line+.8,height)),snow)*(.55+.6*max(0.,dot(n,sunAt)));
    day=mix(day,gold,lit);
    col=mix(night,day,smoothstep(0.,.35,dawn));
    float away=length(world.xz-cameraPosition.xz);
    col=mix(col,haze(ray),clamp((1.-exp(-max(0.,away-1.4)*.17))*(1.-smoothstep(.05,1.,height)*.74),0.,1.));
  `, { side: T.DoubleSide });

  // Sea of clouds: a rolling sheet, brighter on its crests.
  const cloud = new T.PlaneGeometry(9600, 9600, 190, 190); cloud.rotateX(-Math.PI/2);
  const cp = cloud.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i); cp.setY(i, -128+72*noise(x/310, z/310)+34*noise(x/118+9, z/118)); }
  surface(cloud, `
    float roll=fbm(world.xz*2.6+vec2(time*.006,time*.003)),puff=fbm(world.xz*8.5-vec2(time*.010,0.)+roll*1.6);
    float crest=smoothstep(-.125,-.035,world.y)*.6+puff*.7;
    vec3 night=mix(vec3(.035,.070,.145),vec3(.30,.42,.60),smoothstep(.25,1.05,crest));
    vec3 day=mix(vec3(.13,.16,.30),vec3(.86,.47,.34),smoothstep(.30,1.05,crest));
    col=mix(mix(night,day,dawn),haze(ray),smoothstep(1.4,4.6,length(world.xz)));
  `);
  // Frozen lake left of the grid.
  const lake = surface(new T.CircleGeometry(1, 72), `
    vec3 up=vec3(0.,1.,0.),back=reflect(ray,up);
    float vein=1.-smoothstep(0.,.05,abs(fbm(world.xz*24.)-.5)),fine=1.-smoothstep(0.,.03,abs(fbm(world.xz*58.+4.)-.5));
    vec3 ice=mix(vec3(.012,.060,.100),vec3(.08,.18,.28),dawn)+vec3(.02,.07,.09)*fbm(world.xz*11.);
    vec3 above=mix(haze(back),mix(vec3(.03,.07,.18),vec3(.30,.36,.62),dawn),smoothstep(0.,.6,back.y));
    col=mix(ice,above,.18+.62*pow(1.-max(0.,-ray.y),3.))+mix(vec3(.07,.13,.18),vec3(.18,.22,.28),dawn)*(vein*.7+fine*.4)+mix(vec3(.24,.33,.48),vec3(.62,.55,.62),dawn)*smoothstep(.55,.72,fbm(world.xz*7.+2.));
    col+=galaxyAt(back)*.6*(1.-dawn);
    float g=length(back-mix(moonAt,sunAt,dawn));col+=mix(vec3(.7,.9,1.1),vec3(1.6,.8,.3),dawn)*(.012/(.02+g*g));
  `);
  lake.geometry.rotateX(-Math.PI/2); lake.scale.set(LAKE.rx*1.12, 1, LAKE.rz*1.12); lake.position.set(LAKE.x, -3, LAKE.z);

  // ---- Lights ------------------------------------------------------------------------------------------------------
  const ambient = new T.HemisphereLight(0x86adff, 0x3e5fa6, 1); root.add(ambient);
  function lamp(colour, x, y, z) {
    const l = new T.DirectionalLight(colour, 1); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
    Object.assign(l.shadow.camera, { left: -.95, right: .95, bottom: -.95, top: .95, near: .025, far: 3.4 }); l.shadow.camera.updateProjectionMatrix();
    l.shadow.bias = -.00035; l.shadow.normalBias = .0007; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; root.add(l); return l;
  }
  const moon = lamp(0xc4dcff, -760, 1060, 560), sun = lamp(0xffb067, 900, 330, 1120);
  const cold = new T.Color(0x86adff), warm = new T.Color(0xc9c3e8), coldLow = new T.Color(0x3e5fa6), warmLow = new T.Color(0x8c86a8);
  const fog = new T.FogExp2(0x5d7ba6, .22), fogCold = new T.Color(0x2c4875), fogWarm = new T.Color(0x8f7488);
  let onDawn;
  function setDawn(v) {
    dawn.value = v;
    ambient.color.lerpColors(cold, warm, v); ambient.groundColor.lerpColors(coldLow, warmLow, v); ambient.intensity = mix(.36, .62, v);
    moon.intensity = .92*(1-smooth(0, .7, v)); sun.intensity = 1.9*smooth(.25, 1, v);
    moon.castShadow = v < .7; sun.castShadow = v >= .7;                     // one shadow at a time
    fog.color.lerpColors(fogCold, fogWarm, v);
    onDawn?.(v);
  }

  // ---- Plateau -----------------------------------------------------------------------------------------------------
  const nx = 216, nz = 168, x0 = -1260, z0 = -900, sx = 2520/nx, sz = 1900/nz, land = [], shade = [], faces = [];
  const heights = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0+i*sx+(hash(i, j)-.5)*sx*.55, z = z0+j*sz+(hash(j, i+9)-.5)*sz*.55, y = ground(x, z);
    land.push(x, y, z); heights.push(y);
  }
  const white = new T.Color(0xdfe9f7), hollow = new T.Color(0x9fb6da), stone = new T.Color(0x4d5a70), tint = new T.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const at = (a, b) => heights[Math.min(nz, Math.max(0, b))*(nx+1)+Math.min(nx, Math.max(0, a))];
    const steep = Math.hypot((at(i+1, j)-at(i-1, j))/(2*sx), (at(i, j+1)-at(i, j-1))/(2*sz)), dip = (at(i-1, j)+at(i+1, j)+at(i, j-1)+at(i, j+1))/4-at(i, j);
    tint.lerpColors(white, hollow, Math.min(1, Math.max(0, dip*.18))).lerp(stone, smooth(.85, 1.5, steep+noise(i*.7, j*.7)*.35));
    shade.push(tint.r, tint.g, tint.b);
    if (i && j) { const k = j*(nx+1)+i; faces.push(k-nx-2, k-1, k-nx-1, k-nx-1, k-1, k); }
  }
  const plateau = new T.BufferGeometry();
  plateau.setAttribute('position', new T.Float32BufferAttribute(land, 3)); plateau.setAttribute('color', new T.Float32BufferAttribute(shade, 3)); plateau.setIndex(faces); plateau.computeVertexNormals();
  const snowfield = new T.Mesh(plateau, new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, flatShading: true }));
  snowfield.receiveShadow = true; snowfield.name = 'Plateau'; root.add(snowfield);

  // ---- Batched solids ----------------------------------------------------------------------------------------------
  const batches = new Map(), dummy = new T.Object3D();
  const cube = new T.BoxGeometry(), round = new T.CylinderGeometry(1, 1, 1, 24), ball = new T.SphereGeometry(1, 20, 14), rough = new T.DodecahedronGeometry(1, 0);
  const lathe = (points, n = 40) => new T.LatheGeometry(points.map(p => new T.Vector2(...p)), n);
  const bowl = lathe([[0, 0], [1, 0], [1.02, .10], [1, .26], [.93, .46], [.80, .64], [.60, .79], [.34, .89], [0, .93]]);      // the wide dome of Nepal
  const vase = lathe([[0, 0], [.74, 0], [.80, .10], [.93, .55], [1, .86], [.93, 1.02], [.62, 1.12], [0, 1.16]], 28);          // the vase of a Tibetan chorten
  const rings13 = lathe(Array.from({ length: 27 }, (_, i) => [1-.72*i/26-(i%2 ? .09 : 0), i/26]).concat([[0, 1]]), 20);
  const cap = lathe([[0, 0], [1, 0], [1.02, .16], [.72, .44], [.30, .60], [0, .66]], 28);
  const tier = new T.ConeGeometry(1, 1, 7);
  const solid = new T.MeshStandardMaterial({ roughness: .74 }), metal = new T.MeshStandardMaterial({ roughness: .34, metalness: .72 }), glow = new T.MeshBasicMaterial();
  function add(geo, colour, x, y, z, w, h, d, ry = 0, mat = solid, rx = 0, rz = 0) {
    if (!batches.has(geo)) batches.set(geo, new Map());
    const m = batches.get(geo); if (!m.has(mat)) m.set(mat, []);
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix();
    m.get(mat).push([dummy.matrix.clone(), new T.Color(colour)]);
  }
  const box = (x, y, z, w, h, d, c, mat, ry = 0) => add(cube, c, x, y+h/2, z, w, h, d, ry, mat);
  const chalk = 0xdcd8cf, gilt = 0xc2913c, maroon = 0x5e2526, flame = 0xffb45e;

  // ---- Prayer flags: always blue, white, red, green, yellow --------------------------------------------------------
  const FIVE = [0x2f62b8, 0xf1efe6, 0xc23a34, 0x2f8a55, 0xe3b53c].map(c => new T.Color(c));
  const cloth = { at: [], side: [], colour: [], index: [] }, cords = [];
  function string(a, b, sag, size = 6, gap = 7.4) {
    const n = Math.max(5, Math.round(a.distanceTo(b)/gap)), p = new T.Vector3(), before = new T.Vector3(), along = new T.Vector3().subVectors(b, a).setY(0).normalize();
    const point = (t, out) => out.lerpVectors(a, b, t).setY(mix(a.y, b.y, t)-sag*4*t*(1-t));
    for (let i = 0; i < n*2; i++) cords.push(...point(i/(n*2), p).toArray(), ...point((i+1)/(n*2), before).toArray());
    for (let i = 0; i < n; i++) {
      point((i+.5)/n, p); const k = cloth.at.length/3, c = FIVE[i%5], phase = random()*6;
      for (const [u, v] of [[-.42, 0], [.42, 0], [-.42, -1], [.42, -1]]) { cloth.at.push(p.x+along.x*u*size, p.y+v*size, p.z+along.z*u*size); cloth.side.push(-along.z, along.x, -v*size, phase); cloth.colour.push(c.r, c.g, c.b); }
      cloth.index.push(k, k+2, k+1, k+1, k+2, k+3);
    }
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // ---- The great stupa ---------------------------------------------------------------------------------------------
  function eyes() {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 384;
    const c = canvas.getContext('2d'); c.fillStyle = '#d9a441'; c.fillRect(0, 0, 512, 384);
    c.strokeStyle = '#8d3a24'; c.lineWidth = 10; c.strokeRect(12, 12, 488, 360);
    for (const s of [-1, 1]) {
      c.save(); c.translate(256+s*112, 176); c.scale(s, 1);
      c.fillStyle = '#fbf7ec'; c.beginPath(); c.moveTo(-78, 10); c.bezierCurveTo(-40, -36, 34, -38, 84, -10); c.bezierCurveTo(46, 30, -34, 38, -78, 10); c.fill();
      c.save(); c.clip(); c.fillStyle = '#2a63ad'; c.beginPath(); c.arc(2, -8, 32, 0, 7); c.fill(); c.fillStyle = '#10131c'; c.beginPath(); c.arc(2, -8, 15, 0, 7); c.fill(); c.restore();
      c.strokeStyle = '#17140f'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-84, 12); c.bezierCurveTo(-42, -42, 36, -44, 92, -12); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.moveTo(-78, 12); c.bezierCurveTo(-34, 40, 44, 32, 84, -8); c.stroke();
      c.strokeStyle = '#2b4f8f'; c.lineWidth = 13; c.beginPath(); c.moveTo(-86, -44); c.bezierCurveTo(-40, -92, 40, -90, 104, -54); c.stroke(); c.restore();
    }
    // The mark between the brows, and the sign for one, unity, in place of a nose.
    c.fillStyle = '#a8322a'; c.beginPath(); c.arc(256, 92, 13, 0, 7); c.fill();
    c.strokeStyle = '#7a2f22'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(268, 214); c.bezierCurveTo(226, 208, 226, 258, 256, 258); c.bezierCurveTo(286, 258, 282, 300, 250, 318); c.stroke();
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return map;
  }
  {
    const { x, z } = STUPA; let y = 24;
    for (const [w, h] of [[216, 15], [180, 13], [148, 12]]) {
      // Each terrace is a square crossed by two bars, the plan of a mandala.
      box(x, y, z, w, h, w*.72, chalk); box(x, y, z, w*.72, h, w, chalk); box(x, y+h-2, z, w+2, 2.4, w*.72+2, 0xe2c79a); box(x, y+h-2, z, w*.72+2, 2.4, w+2, 0xe2c79a);
      for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { const u = i*w*.082; box(x+u, y+h, z+s*w*.485, 2, 2.6, 2, flame, glow); box(x+s*w*.485, y+h, z+u, 2, 2.6, 2, flame, glow); }
      y += h;
    }
    for (let i = 0; i < 40; i++) { const a = tau*i/40; add(round, 0xb9752e, x+69*Math.cos(a), y+4.5, z+69*Math.sin(a), 2.3, 7, 2.3, 0, metal); }    // prayer wheels
    add(round, chalk, x, y+4, z, 66, 8, 66); y += 8;
    add(bowl, chalk, x, y, z, 64, 72, 64); y += 64;
    box(x, y, z, 35, 5, 35, chalk); y += 5;
    box(x, y, z, 30, 23, 30, gilt, metal);
    const look = new T.MeshStandardMaterial({ map: eyes(), roughness: .55, emissive: 0xffffff, emissiveIntensity: .20 }); look.emissiveMap = look.map;
    for (let k = 0; k < 4; k++) { const a = k*Math.PI/2, face = new T.Mesh(new T.PlaneGeometry(30.4, 22.8), look); face.position.set(x+15.3*Math.sin(a), y+11.5, z+15.3*Math.cos(a)); face.rotation.y = a; root.add(face); }
    y += 23; box(x, y, z, 36, 3, 36, gilt, metal); y += 3;
    for (let i = 0; i < 13; i++) { const w = 30-i*1.75; box(x, y, z, w, 4.6, w, i%2 ? 0xc48f35 : gilt, metal); y += 4.6; }
    add(round, gilt, x, y+2, z, 4, 4, 4, 0, metal); y += 4;
    add(cap, gilt, x, y, z, 14, 13, 14, 0, metal); add(round, maroon, x, y-2.5, z, 13, 5, 13); y += 9;
    add(ball, gilt, x, y+3, z, 4, 5, 4, 0, metal); add(round, gilt, x, y+13, z, .9, 14, .9, 0, metal); add(ball, gilt, x, y+21, z, 1.9, 2.6, 1.9, 0, metal);
    for (let i = 0; i < 20; i++) { const a = tau*(i+.5)/20, r = 122+random()*14, X = x+r*Math.cos(a), Z = z+r*Math.sin(a), g = ground(X, Z); add(round, 0x6a5646, X, g+11, Z, 1, 24, 1); string(V(x, y-6, z), V(X, g+22, Z), 17, 3.6, 4.4); }
  }

  // ---- White chortens, thirteen in a row for the thirteen peaks, right of the grid ---------------------------------
  const tops = [];
  function chorten(x, z, s, ry = 0) {
    let y = Math.min(ground(x, z), ground(x+s*.5, z), ground(x-s*.5, z))-3; const b = (w, h, c, mat) => { box(x, y, z, w*s, h*s, w*s, c, mat, ry); y += h*s; };
    b(1.25, .30, 0xd9d2c4); b(1.02, .34, chalk); b(1.12, .06, maroon); b(.94, .09, chalk); b(.82, .09, chalk); b(.70, .09, chalk);
    add(vase, chalk, x, y, z, .37*s, .46*s, .37*s); box(x+.33*s*Math.sin(ry), y+.12*s, z+.33*s*Math.cos(ry), .14*s, .22*s, .07*s, maroon, solid, ry); y += .53*s;
    b(.20, .10, gilt, metal); add(rings13, gilt, x, y, z, .088*s, .56*s, .088*s, 0, metal); y += .54*s;
    add(cap, gilt, x, y, z, .10*s, .09*s, .10*s, 0, metal); y += .06*s; add(ball, gilt, x, y+.035*s, z, .018*s, .035*s, .018*s, 0, metal);
    return V(x, y, z);
  }
  for (let i = 0; i < 13; i++) tops.push(chorten(-6-i*25, 182, i === 6 ? 26 : 20));
  for (let i = 1; i < 13; i++) string(tops[i-1], tops[i], 5, 2.2, 2.7);
  for (let i = 0; i < 13; i++) { const x = -6-i*25; box(x, ground(x, 195)-1, 195, 1.1, 1.9, 1.1, flame, glow); }

  // ---- Carved stones. Rows of the sheet: 0 tashi delek, 1 Kawagarbo, 2 Menri, 3 Minyak Gangkar, 4 the mani mantra -----
  const script = letters && new T.TextureLoader().load(letters);
  if (script) { script.colorSpace = T.SRGBColorSpace; script.anisotropy = 16; }
  const carved = new T.MeshStandardMaterial({ map: script || null, transparent: true, depthWrite: false, color: 0xe6c47c, emissive: 0xe6c47c, emissiveMap: script || null, emissiveIntensity: .34, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function inscribe(row, x, y, z, w, ry, rx = 0) {
    if (!script) return;
    const g = new T.PlaneGeometry(w, w/4), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setY(i, 1-(row+1-uv.getY(i))/5);
    const m = new T.Mesh(g, carved); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); root.add(m);
  }
  // A stone beside the road, turned to whoever drives up to it. off: to the right. Returns [x, z, heading, road height].
  function beside(t, off) {
    const p = track.samples[Math.floor(((t%1)+1)%1*track.samples.length)], a = .30*Math.sign(off), [tx, , tz] = p.tangent, [rx, , rz] = p.right;
    return [p.position[0]*1000+rx*off, p.position[2]*1000+rz*off, Math.atan2(-tx*Math.cos(a)-rx*Math.sin(a), -tz*Math.cos(a)-rz*Math.sin(a)), p.position[1]*1000];
  }
  const steles = [];
  // The stones with names stand on the outside of the bends, where they stay in view, with their mountain behind them.
  for (const [row, t, off, lift] of [[0, .040, -72, 3], [1, .128, 72, 3], [3, .290, -72, 17], [2, .368, -72, 20], [0, .930, -72, 3]]) {
    const w = 50, h = 15, [x, z, ry, road] = beside(t, off); if (!free(x, z, 30)) continue;
    const g = ground(x, z)-4, y = Math.max(g+7, road+lift);                      // high enough to be read over the barrier
    box(x, g, z, 40, y-g-2, 9, 0x59616f, solid, ry); box(x, y-3, z, 54, 3, 11, 0x737c8b, solid, ry); box(x, y, z, w, h, 5, 0x3c4452, solid, ry);
    box(x, y+h, z, w+2, 2, 7, 0xd5e0ef, solid, ry); inscribe(row, x+2.7*Math.sin(ry), y+h/2, z+2.7*Math.cos(ry), w*.98, ry); steles.push([x, z]);
  }

  // ---- Mani cairns with a mast of flags ----------------------------------------------------------------------------
  const slate = [0x7c8594, 0x959dab, 0x666f80, 0xa9adb5, 0x86796e];
  function cairn(x, z, s, ry) {
    const y = ground(x, z)-2;
    // The slab in front carries the mantra.
    { const X = x+s*1.18*Math.sin(ry), Z = z+s*1.18*Math.cos(ry), lean = -.30; add(cube, 0x454d5b, X, y+s*.36, Z, s*1.9, s*.56, s*.10, ry, solid, lean); inscribe(4, X+s*.075*Math.sin(ry), y+s*.375, Z+s*.075*Math.cos(ry), s*1.8, ry, lean); }
    for (let k = 0; k < 7; k++) {                                             // courses of flat stones, smaller towards the top
      const n = 11-k, r = s*(1-k*.135);
      for (let i = 0; i < n; i++) { const a = tau*(i+k*.5)/n+random()*.3, w = s*(.30+random()*.16); add(rough, slate[Math.floor(random()*5)], x+r*.72*Math.cos(a), y+k*s*.15+s*.08, z+r*.72*Math.sin(a), w, s*.10, w*.8, random()*6); }
      add(round, 0x6d7583, x, y+k*s*.15+s*.06, z, r*.72, s*.16, r*.72);
    }
    for (let i = 0; i < 6; i++) { const a = tau*i/6+.4; add(cube, slate[i%4], x+s*.98*Math.cos(a), y+s*.24, z+s*.98*Math.sin(a), s*.42, s*.50, s*.07, Math.PI/2-a, solid, -.35); }   // carved slabs lean on it
    const h = s*3.1; add(round, 0x7a5a44, x, y+h/2, z, s*.035, h, s*.035); add(ball, gilt, x, y+h, z, s*.07, s*.1, s*.07, 0, metal);
    for (let i = 0; i < 5; i++) { const a = tau*i/5+random(), X = x+s*2.4*Math.cos(a), Z = z+s*2.4*Math.sin(a); if (free(X, Z, 6)) string(V(x, y+h*.96, z), V(X, ground(X, Z)+1, Z), s*.18, s*.15, s*.19); }
  }
  // Half way along each stretch, on the right of the direction of travel.
  const cairns = [];
  for (const [t, off, s] of [[.187, 92, 15], [.232, 90, 13], [.318, 94, 15], [.40, 88, 12], [.565, 84, 13], [.665, 84, 12], [.80, 80, 12], [.955, 86, 14]]) {
    const [x, z, ry] = beside(t, off);
    if (free(x, z, s*1.6) && steles.every(([u, v]) => Math.hypot(x-u, z-v) > 60) && Math.hypot(x-STUPA.x, z-STUPA.z) > 150) { cairn(x, z, s, ry); cairns.push([x, z]); }
  }

  // ---- A monastery on the shoulder behind the grid, with lit windows ----------------------------------------------
  function hall(x, z, w, h, d, ry, roof) {
    const y = ground(x, z)-14, c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x+u*c+v*s, z-u*s+v*c];
    const put = (u, yy, v, W, H, D, col, mat) => { const [X, Z] = at(u, v); box(X, yy, Z, W, H, D, col, mat, ry); };
    put(0, y, 0, w+5, 16, d+5, 0xcfc8ba); put(0, y+14, 0, w, h, d, chalk); put(0, y+12+h, 0, w+1.2, 7, d+1.2, maroon); put(0, y+19+h, 0, w+3, 1.8, d+3, chalk);
    const rows = Math.floor((h-6)/13), cols = Math.floor(w/12);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) for (const side of [-1, 1]) {
      const u = (k-(cols-1)/2)*12, on = random() < .62; put(u, y+19+r*13, side*(d/2+.3), 6.6, 8.6, 1, 0x2a2324); put(u, y+20+r*13, side*(d/2+.9), 4.2, 6.2, .8, on ? flame : 0x3b4660, on ? glow : solid); put(u, y+28+r*13, side*(d/2+1.4), 8, 1.2, 2.6, maroon);
    }
    if (roof) { let yy = y+20.8+h; for (const k of [1, .62]) { put(0, yy, 0, w*.62*k, 8*k, d*.62*k, maroon); const [X, Z] = at(0, 0); add(tier4, gilt, X, yy+8*k+5.5*k, Z, w*.58*k, 11*k, d*.62*k, ry+Math.PI/4, metal); yy += 14*k; } const [X, Z] = at(0, 0); add(ball, gilt, X, yy+7, Z, 1.8, 4, 1.8, 0, metal); }
  }
  const tier4 = new T.CylinderGeometry(.16, 1, 1, 4);
  for (const [x, z, w, h, d, ry, roof] of [[690, 262, 92, 58, 56, -1.45, 1], [650, 176, 60, 34, 44, -1.5], [668, 356, 66, 38, 46, -1.35], [756, 214, 58, 72, 46, -1.45, 1], [770, 322, 70, 48, 48, -1.4], [612, 304, 38, 22, 32, -1.4], [604, 232, 36, 20, 30, -1.5]])
    if (free(x, z, 40)) hall(x, z, w, h, d, ry, roof);
  chorten(566, 330, 34, -Math.PI/2); chorten(560, 196, 30, -Math.PI/2);

  // ---- Firs, dark under their snow ---------------------------------------------------------------------------------
  const clear = (x, z) => Math.hypot(x-STUPA.x, z-STUPA.z) > 158 && !(x > -330 && x < 30 && z > 150 && z < 214) && Math.hypot((x-LAKE.x)/LAKE.rx, (z-LAKE.z)/LAKE.rz) > 1.22 && !(x > 535 && z > 130 && z < 400) && [...cairns, ...steles].every(([u, v]) => Math.hypot(x-u, z-v) > 48);
  for (let i = 0, made = 0; i < 2600 && made < 330; i++) {
    const x = -930+random()*1860, z = -600+random()*1240; if (noise(x/120+5, z/120) < .50 || !free(x, z, 22) || !clear(x, z)) continue;
    const y = ground(x, z); if (y < -40 || y > 150) continue; made++;
    if(made%4===0){
      for(const dx of [-8,5]){
        const base=ground(x+dx,z+5);
        add(rough,0x54647c,x+dx,base-1,z+5,5,4,5,dx);
        add(rough,0xd6e4fa,x+dx,base+1.4,z+5,4,2,4,dx);
      }
    }
    const h = 17+random()*24, w = h*(.18+.024*(made%4)); add(round, 0x3b2d28, x, y+h*.08, z, h*.03, h*.24, h*.03);
    for (let k = 0; k < 4; k++) { const f = 1-k*.21, yy = y+h*(.28+k*.205); add(tier, k%2 ? 0x24443f : 0x1d3a37, x, yy, z, w*f, h*.33, w*f, random()*3); add(tier, 0xc9d8ec, x+w*.05, yy+h*.092, z+w*.04, w*f*.44, h*.155, w*f*.44, random()*3); }
  }

  // ---- Assemble ----------------------------------------------------------------------------------------------------
  for (const [geo, mats] of batches) for (const [mat, items] of mats) {
    const mesh = new T.InstancedMesh(geo, mat, items.length);
    items.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
    mesh.castShadow = mesh.receiveShadow = mat !== glow; root.add(mesh);
  }
  const flags = new T.BufferGeometry();
  flags.setAttribute('position', new T.Float32BufferAttribute(cloth.at, 3)); flags.setAttribute('sway', new T.Float32BufferAttribute(cloth.side, 4)); flags.setAttribute('color', new T.Float32BufferAttribute(cloth.colour, 3)); flags.setIndex(cloth.index);
  const banner = new T.Mesh(flags, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time: clock, dawn },
    vertexShader: `attribute vec4 sway;attribute vec3 color;varying vec3 dye;varying float lift;uniform float time;
      void main(){float w=sin(time*3.1+sway.w+position.x*.05)*.5+sin(time*5.3+sway.w*2.)*.22;vec3 p=position+vec3(sway.x,0.,sway.y)*sway.z*(w*.75+.35);p.y+=sway.z*.22*(w+.4);
        dye=color;lift=w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 dye;varying float lift;uniform float dawn;
      void main(){vec3 col=dye*mix(vec3(.62,.74,1.),vec3(1.25,.98,.80),dawn)*(.82+.30*lift);gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  banner.name = 'Prayer flags'; banner.frustumCulled = false; root.add(banner);
  const rope = new T.BufferGeometry(); rope.setAttribute('position', new T.Float32BufferAttribute(cords, 3));
  root.add(new T.LineSegments(rope, new T.LineBasicMaterial({ color: 0x57606e })));

  // Sunrise is the hour of the smoke offering. Paper horses in five colours are thrown into the wind, incense burns by the
  // stupa, and griffons turn over the plateau.
  const paper = flutter(root, clock, { count: 1500, box: 460, size: [2.6, 4.4], colours: [0x2f6fd0, 0xf6f2e6, 0xd23b2f, 0x2f9a5a, 0xf0c23a], speed: 15, wind: [46, 20], glow: .35, near: 10 });
  const level = { value: 0 };
  const incense = billow(root, clock, [[STUPA.x+96, 2, STUPA.z+92, 15, 210], [STUPA.x+92, 2, STUPA.z-96, 15, 190], [STUPA.x-104, 2, STUPA.z+76, 14, 200], [60, ground(60, 330), 330, 16, 230], [330, ground(330, -240), -240, 16, 240]],
    { dark: '#a08aa0', lit: '#ffd2a0', wind: [.75, .3], speed: .07, puffs: 20, level });
  const wing = new T.BufferGeometry();
  // Two wings with spread fingers, a body and a short tail. The third value of tip says how far a point beats.
  { const p = [], tip = [], f = [];
    const put = (x, y, z, k) => { p.push(x, y, z); tip.push(k); return p.length/3-1; };
    for (const s of [-1, 1]) { const a = put(0, 0, 2.4, 0), b = put(0, 0, -1.6, 0), c = put(s*6, .3, 2.7, .45), d = put(s*6, .3, -1.5, .45), e = put(s*11, .2, 1.7, 1), g = put(s*10.4, .2, .2, .95), h = put(s*9.2, .2, -1.1, .85), i = put(s*13, .1, .6, 1.2); f.push(a, b, c, b, d, c, c, d, e, d, h, g, d, g, e, e, g, i); }
    const n = put(0, .3, 4.6, 0), l = put(-.8, 0, 2, 0), m = put(.8, 0, 2, 0), t1 = put(-1.8, 0, -4.4, 0), t2 = put(1.8, 0, -4.4, 0), w = put(0, .1, -1.4, 0); f.push(n, l, m, l, w, m, w, t1, t2);
    wing.setAttribute('position', new T.Float32BufferAttribute(p, 3)); wing.setAttribute('tip', new T.Float32BufferAttribute(tip, 1)); wing.setIndex(f); }
  const flock = new T.InstancedMesh(wing, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time: clock },
    vertexShader: `attribute float tip;uniform float time;varying float shade;
      void main(){float id=float(gl_InstanceID),r=95.+37.*mod(id,5.),a=time*(.23+.03*mod(id,4.))+id*1.9;vec3 mid=vec3(mod(id,3.)*300.-330.,230.+38.*mod(id,4.),mod(id*7.,5.)*95.-210.);
        vec3 p=position*(1.+.25*mod(id,3.));p.y+=tip*(2.1*sin(time*(1.6+.3*mod(id,3.))+id*2.)*smoothstep(-.2,.7,sin(time*.37+id*3.))+1.1)*(1.+.25*mod(id,3.));
        float bank=.42;p=vec3(p.x*cos(bank)-p.y*sin(bank),p.x*sin(bank)+p.y*cos(bank),p.z);
        vec3 fwd=vec3(-sin(a),0.,cos(a)),out_=vec3(cos(a),0.,sin(a));vec3 at=mid+out_*r+vec3(0.,14.*sin(time*.21+id),0.)-out_*p.x+vec3(0.,p.y,0.)+fwd*p.z;
        shade=.35+tip*.35;gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);}`,
    fragmentShader: 'varying float shade;void main(){gl_FragColor=vec4(mix(vec3(.10,.055,.05),vec3(.55,.30,.16),shade),1.);\n#include <colorspace_fragment>\n}' }), 11);
  flock.frustumCulled = false; flock.name = 'Griffons'; root.add(flock);

  onDawn = v => { const high = smooth(.35, .9, v); paper.amount.value = level.value = high; paper.mesh.visible = incense.visible = flock.visible = high > .01; };
  setDawn(0);
  let target = 0, rate = 0;
  return {
    root, fog, get dawn() { return dawn.value; },
    // golden: true or false. seconds: how long the change takes, 0 for at once.
    light(golden, seconds = 0) { target = golden ? 1 : 0; rate = seconds ? 1/seconds : 0; if (!rate) { setDawn(target); moon.shadow.needsUpdate = sun.shadow.needsUpdate = true; } },
    // The sun rises during the race and stays up.
    lasting: true, event(on, slow) { this.light(on, on && slow ? 24 : 0); },
    update(t, camera) {
      const dt = Math.min(.1, Math.max(0, t-clock.value)); clock.value = t;
      if (rate && dawn.value !== target) setDawn(target > dawn.value ? Math.min(target, dawn.value+dt*rate) : Math.max(target, dawn.value-dt*rate));
      sky.position.copy(camera.position).multiplyScalar(1000);
      if (paper.mesh.visible) paper.follow(camera);
    },
  };
}
