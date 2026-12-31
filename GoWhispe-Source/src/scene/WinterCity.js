import * as T from 'three';
import { buildFestival, feast } from './WinterFestival.js';
import { buildLandmarks, occupied as taken, SITES, AXIS } from './WinterLandmarks.js';
import { buildMetro, underSquare } from './WinterMetro.js';
import { mosaicTexture } from './Mosaic.js';
import { letter } from './Lettering.js';

// Winter Star: a Soviet city of the future, Harbin and Moscow in one. By day a clear summer noon, and as the surprise the
// snowy night of the National Day with every lamp lit. The leading buildings are in WinterLandmarks.js. This file has the
// light, the materials (snow lies and falls only at night), the old town inside the circuit, the avenues, the housing estates and everything that moves.
// Geometry is authored in millimetres, like the track.
// carve(name, done): makes a statue somewhere else and hands it over later. Without it the statues are cut here and now.
export function buildWinterCity(track, { carve } = {}) {
  const root = new T.Group(); root.name = 'Winter Star | Soviet city'; root.scale.setScalar(.001);
  let seed = 1920;
  const random = () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296), tau = Math.PI*2;
  const clock = { value: 0 }, party = { value: 0 }, night = { value: 0 }, SUN = new T.Vector3(-430, 860, 560).normalize(); // night runs from 0, noon, to 1
  const fog = new T.FogExp2(0xbfd3e8, .17);

  // ---- sky and ground ----
  const sky = new T.Mesh(new T.SphereGeometry(6000, 40, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time,night;uniform vec3 sun;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float f5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){vec3 r=normalize(d);float y=max(0.,r.y);vec2 q=r.xz/(y+.16);
        // Noon: hard winter blue, a pale rim and a few flat clouds.
        vec3 day=mix(vec3(.50,.68,.86),vec3(.13,.36,.72),smoothstep(0.,.34,y));day=mix(day,vec3(.035,.15,.46),smoothstep(.25,.95,y));
        float cloud=f5(q*vec2(.55,.95)+vec2(time*.004,0.)),soft=smoothstep(.52,.74,cloud)*smoothstep(.03,.16,y)*(1.-smoothstep(.65,.95,y));
        day=mix(day,mix(vec3(.70,.78,.88),vec3(1.02,1.01,.98),smoothstep(.54,.80,f5(q*vec2(.55,.95)+vec2(time*.004,0.)+sun.xz*.12))),soft*.85);
        float s=max(0.,dot(r,sun));day+=vec3(1.,.90,.70)*(pow(s,900.)*9.+pow(s,40.)*.22+pow(s,6.)*.07);
        // The night of the holiday: deep blue, stars, and the smoke of the fireworks in the red light of the town.
        vec3 dark=mix(vec3(.150,.062,.060),vec3(.030,.034,.085),smoothstep(0.,.24,y));dark=mix(dark,vec3(.006,.011,.036),smoothstep(.2,.85,y));
        dark+=vec3(.11,.045,.035)*smoothstep(.45,.8,f5(q*1.1+vec2(time*.012,0.)))*(1.-smoothstep(.1,.55,y));
        vec2 g=vec2(atan(r.z,r.x)*70.,asin(r.y)*80.),id=floor(g);dark+=vec3(.8,.9,1.)*smoothstep(.11,0.,length(fract(g)-vec2(.3+.4*h(id+1.),.3+.4*h(id+2.))))*step(.86,h(id))*smoothstep(.12,.4,y);
        gl_FragColor=vec4(mix(day,dark,night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, uniforms: { time: clock, night, sun: { value: SUN } } }));
  sky.renderOrder = -10; root.add(sky);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  { const c = canvas.getContext('2d'); c.fillStyle = '#c9d0dc'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = 176+Math.floor(66*random()); c.fillStyle = `rgba(${v},${v+5},${v+14},.10)`; c.beginPath(); c.ellipse(random()*512, random()*512, 6+40*random(), 3+12*random(), random()*.5, 0, 7); c.fill(); } }
  const drift = new T.CanvasTexture(canvas); drift.wrapS = drift.wrapT = T.RepeatWrapping; drift.repeat.set(26, 26); drift.colorSpace = T.SRGBColorSpace; drift.anisotropy = 4;
  const land = new T.MeshStandardMaterial({ map: drift, color: 0xffffff, roughness: .95 });
  land.onBeforeCompile = s => {
    s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 g9;').replace('#include <begin_vertex>', '#include <begin_vertex>\ng9=vec2(position.x,-position.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float night;varying vec2 g9;float h9(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n9(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h9(i),h9(i+vec2(1,0)),f.x),mix(h9(i+vec2(0,1)),h9(i+vec2(1,1)),f.x),f.y);}`).replace('#include <map_fragment>', `
        // By day a town of stone: large concrete slabs in two tones, worn in places, a little dry grass far out. Snow at night.
        vec3 white=texture2D(map,vMapUv).rgb*vec3(.80,.85,.96);float w9=n9(g9*.012)*.6+n9(g9*.05)*.3+n9(g9*.31)*.1,e9=fwidth(g9.x)+fwidth(g9.y);
        vec2 s9=g9/46.,q9=abs(fract(s9)-.5)*46.;float seam=smoothstep(23.-.55-e9,23.-.35,max(q9.x,q9.y))*(1.-smoothstep(6.,18.,e9));
        float big=mod(floor(g9.x/184.)+floor(g9.y/184.),2.);vec3 slab=mix(vec3(.385,.345,.280),vec3(.325,.295,.245),big)*(.90+.16*h9(floor(s9)))*(.86+.24*w9);
        vec3 day=mix(slab*(1.-.38*seam),vec3(.30,.285,.150)*(.8+.4*w9),smoothstep(.66,.74,n9(g9*.0036+4.))*smoothstep(500.,900.,length(g9))*.8);
        diffuseColor.rgb*=mix(day,white,night);`);
  };
  const snow = new T.Mesh(new T.PlaneGeometry(9000, 9000), land);
  snow.rotation.x = -Math.PI/2; snow.receiveShadow = true; root.add(snow);

  // ---- light. One direction serves the sun and the moon, so the shadows are drawn once.
  const air = new T.HemisphereLight(); root.add(air);
  const sun = new T.DirectionalLight(); sun.position.copy(SUN).multiplyScalar(1500); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -1.15, right: 1.15, bottom: -1.0, top: 1.0, near: .1, far: 3.2 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .0009; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; root.add(sun);
  const town = new T.DirectionalLight(); town.position.set(600, 190, -500); root.add(town);

  // ---- materials. Snow lies on everything that faces up. What differs between them is a number, never the text of a
  // shader: each new text costs the graphics card a third of a second before the place can be shown ----
  function snowy(mat, windows) {
    mat.onBeforeCompile = s => {
      s.uniforms.time = clock; s.uniforms.party = party; s.uniforms.night = night; s.uniforms.panes = { value: new T.Vector4(windows?.w ?? 0, windows?.h ?? 1, windows?.on ?? 0, windows?.glow ?? 1) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at6;varying vec3 up3,at3,face3;varying float die;').replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 s2=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
          up3=normalize(mat3(instanceMatrix)*(normal/s2)); at3=position*sqrt(s2); die=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5);
        #else
          up3=normal; at3=position; die=.5;
        #endif
        face3=abs(normal);
        #ifdef USE_INSTANCING
          at6=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          at6=position;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time,party,night;uniform vec4 panes;varying vec3 at6;'+feast+'\nvarying vec3 up3,at3,face3;varying float die;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lit=0.; vec3 lamp=vec3(0.);
          if(panes.x>0.&&face3.y<.5){
            // Tall windows between pilasters, some of them lit.
            float along=face3.x>.5?at3.z:at3.x; vec2 cell=vec2(along,at3.y)/panes.xy, id=floor(cell), f=fract(cell);
            float fw=max(fwidth(cell.x),fwidth(cell.y)), seen=1.-smoothstep(.25,.9,fw);
            float hole=smoothstep(.24-fw,.24+fw,f.x)*smoothstep(.76+fw,.76-fw,f.x)*smoothstep(.20-fw,.20+fw,f.y)*smoothstep(.80+fw,.80-fw,f.y);
            float house=floor(die*911.+.5), share=panes.z*(.35+1.1*fract(house*.618)); // every building has its own habits
            float on=step(1.-share,hh(id+mod(house,83.)));
            on*=night;
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.055,.095,.15),vec3(.10,.17,.25),hh(id+5.)),mix(.34,hole*(1.-on)*.92,seen));
            diffuseColor.rgb*=1.-.13*step(.90,f.x)-.10*step(.92,f.y);
            vec3 tint=mix(vec3(1.,.60,.27),vec3(1.,.80,.54),hh(id+3.));
            lamp=night*tint*mix(share*.24,hole*on*(.55+.45*hh(id+9.)),seen)*panes.w;
            // On the holiday a band of red and gold runs through the town and climbs the houses.
            if(party>.5){
              float around=atan(at6.z,at6.x)*.159+at6.y*.0011-time*.030,climb=exp(-pow((fract(at6.y*.0042-time*.12+around*2.)-.5)*5.,2.));
              lamp+=feast(around*3.)*(mix(.22,hole,seen)*(.10+.95*climb)+.05*climb);
            }
          }
          float cover=smoothstep(.45,.78,up3.y)*night; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.94),cover);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lamp*(1.-cover);');
    };
    mat.customProgramCacheKey = () => 'winter wall';
    return mat;
  }
  const solid = snowy(new T.MeshStandardMaterial({ roughness: .82 })), stone = snowy(new T.MeshStandardMaterial({ roughness: .85 }), { w: 4.2, h: 6.2, on: .30, glow: .85 });
  const flats = snowy(new T.MeshStandardMaterial({ roughness: .9 }), { w: 8.5, h: 9, on: .34, glow: .62 }), brick = snowy(new T.MeshStandardMaterial({ roughness: .9 }), { w: 7.5, h: 13, on: .7, glow: .9 });
  const metal = snowy(new T.MeshStandardMaterial({ roughness: .32, metalness: .75 }));
  // Things that shine at night. By day a lit window is dark glass, a lamp is white, and what is red stays red.
  const lit = kind => { const m = new T.MeshBasicMaterial(); m.onBeforeCompile = s => { s.uniforms.night = night; s.uniforms.kind = { value: kind }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night,kind;').replace('#include <color_fragment>', `#include <color_fragment>
    vec3 own=diffuseColor.rgb,day=kind>1.5?vec3(.62,.55,.45):kind>.5?(own.g<.2?own*.8:vec3(.80,.80,.78)):own.g<.2&&own.r>.5?own*vec3(.72,.9,.9):own.b>.7?vec3(.50,.56,.63):vec3(.050,.085,.135);
    diffuseColor.rgb=mix(day,own,night);`); }; m.customProgramCacheKey = () => 'winter lit'; return m; };
  const glow = lit(0), lamp = lit(1), cornice = lit(2);
  // Concrete, stone and steel of the monuments with floodlights at their feet. y: how far up the light carries.
  function lamped(color, { rough = .8, metal: shine = 0, tint = 0xffb060, power = .5, from = [0, -.3, 1], y = [0, 200], snow = 1, seams = false, bands = 0, both = false, round = false } = {}) {
    const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: shine, side: both ? T.DoubleSide : T.FrontSide }), own = { lampTo: { value: new T.Vector3(...from).normalize() }, lampTint: { value: new T.Color(tint).multiplyScalar(power) }, reach: { value: new T.Vector2(...y) }, make: { value: new T.Vector4(snow, bands, +seams, +round) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, own, { night });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 n8,at8,in8;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 s8=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
        n8=normalize(mat3(instanceMatrix)*(normal/s8));at8=(instanceMatrix*vec4(position,1.)).xyz;in8=position*sqrt(s8);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;uniform vec3 lampTo,lampTint;uniform vec2 reach;uniform vec4 make;varying vec3 n8,at8,in8;\nfloat r8(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 m8=normalize(n8)*(gl_FrontFacing?1.:-1.);
          float w8=abs(normalize(n8).x)>abs(normalize(n8).z)?at8.z:at8.x,k8=fwidth(w8/3.2);vec2 c8=vec2(at8.y/max(make.y,.1));c8.y=floor(c8.x);float b8=fwidth(c8.x);
          if(make.z>.5)diffuseColor.rgb*=1.-.22*smoothstep(.80-k8,.80+k8,fract(w8/3.2))*(1.-smoothstep(.3,.8,k8));
          if(make.y>0.)diffuseColor.rgb*=.90+.14*r8(vec2(c8.y,3.))-.20*smoothstep(.90-b8,.90+b8,fract(c8.x))*(1.-smoothstep(.3,.8,b8));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.96),night*make.x*(make.z>.5?smoothstep(.2,.6,m8.y)*(.86+.14*r8(floor(at8.xz/2.2))):smoothstep(.5,.8,m8.y)));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float up8=clamp((at8.y-reach.x)/(reach.y-reach.x),0.,1.),on8=make.w>.5?.30+.70*clamp(.5-.9*m8.y,0.,1.):.20+.80*max(0.,dot(m8,lampTo));
          totalEmissiveRadiance+=night*diffuseColor.rgb*lampTint*on8*mix(1.25,.45,up8);`);
    };
    m.customProgramCacheKey = () => 'winter lamped'; return m;
  }
  const ice = new T.MeshPhysicalMaterial({ roughness: .18, transparent: true, opacity: .78, emissive: 0xffffff, emissiveIntensity: .0 });
  ice.onBeforeCompile = s => {
    s.uniforms.night = night;
    // Sawn blocks with pale joints, brighter at the edges and towards the foot, where the lamps are frozen in.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at5;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 s5=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));at5=position*s5;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at5;uniform float night;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 j=abs(fract(vec2((at5.x+at5.z)/3.2+.5*step(1.,mod(at5.y/2.4,2.)),at5.y/2.4))-.5);float joint=smoothstep(.44,.49,max(j.x,j.y)),rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*(.13+.34*rim+.13*joint)*mix(.35,1.6,night);'); };

  // ---- shapes, drawn in one call per shape and material ----
  const cube = new T.BoxGeometry(), round = new T.CylinderGeometry(1, 1, 1, 20), eight = new T.CylinderGeometry(1, 1, 1, 8), tent = new T.CylinderGeometry(.05, 1, 1, 8),
    roof = new T.CylinderGeometry(.02, Math.SQRT1_2, 1, 4).rotateY(Math.PI/4), cone = new T.ConeGeometry(1, 1, 7), needle = new T.CylinderGeometry(.12, 1, 1, 6), ball = new T.SphereGeometry(1, 16, 10);
  const onion = new T.LatheGeometry([[.62, 0], [.66, .06], [.92, .22], [1.02, .42], [.95, .62], [.70, .84], [.38, 1.02], [.16, 1.20], [.06, 1.42], [0, 1.52]].map(p => new T.Vector2(...p)), 28);
  const helmet = new T.LatheGeometry([[1, 0], [1.03, .16], [.98, .42], [.80, .68], [.50, .88], [.20, 1.02], [.07, 1.2], [0, 1.3]].map(p => new T.Vector2(...p)), 32);
  const five = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI/2+i*Math.PI/5, r = i%2 ? .40 : 1; five[i ? 'lineTo' : 'moveTo'](r*Math.cos(a), r*Math.sin(a)); }
  const star = new T.ExtrudeGeometry(five, { depth: .22, bevelEnabled: true, bevelSize: .05, bevelThickness: .10, bevelSegments: 1 }).translate(0, 0, -.11);
  const wedge = new T.BufferGeometry(); // one bay of a sawtooth roof
  wedge.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, -.5, .5, 0, -.5, .5, 1, -.5, -.5, 1, -.5, -.5, 0, .5, .5, 0, .5], 3)); wedge.setIndex([1, 0, 2, 2, 0, 3, 3, 4, 2, 2, 4, 5, 0, 4, 3, 1, 2, 5]);
  const flatWedge = wedge.toNonIndexed(); flatWedge.computeVertexNormals();
  const batches = new Map(), dummy = new T.Object3D(); let ox = 0, oz = 0, turn = 0, tall = 1; // tall stretches a landmark upwards so that it clears the raised road
  function put(g, c, mat) {
    if (mat === glow && g === ball) mat = lamp;
    if (!batches.has(g)) batches.set(g, new Map()); const m = batches.get(g); if (!m.has(mat)) m.set(mat, []);
    m.get(mat).push([dummy.matrix.clone(), new T.Color(c)]);
  }
  function add(g, c, x, y, z, w, h, d, mat = solid, ry = 0, rx = 0, rz = 0) {
    const cs = Math.cos(turn), sn = Math.sin(turn);
    dummy.position.set(ox+x*cs+z*sn, y*tall, oz-x*sn+z*cs); dummy.rotation.set(rx, ry+turn, rz, 'YXZ'); dummy.scale.set(w, g === star ? h : h*tall, d); dummy.updateMatrix(); put(g, c, mat);
  }
  // A beam from one point to another, w wide and d deep.
  const from = new T.Vector3(), to = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function rod(x1, y1, z1, x2, y2, z2, w, c, mat = solid, g = cube, d = w) {
    const cs = Math.cos(turn), sn = Math.sin(turn); from.set(ox+x1*cs+z1*sn, y1, oz-x1*sn+z1*cs); to.set(ox+x2*cs+z2*sn, y2, oz-x2*sn+z2*cs);
    dummy.position.lerpVectors(from, to, .5); to.sub(from); dummy.scale.set(w, to.length(), d); dummy.quaternion.setFromUnitVectors(UP, to.normalize()); dummy.updateMatrix(); put(g, c, mat);
  }
  const place = (x, z, ry, build, up = 1) => { [ox, oz, turn, tall] = [x, z, ry, up]; build(); [ox, oz, turn, tall] = [0, 0, 0, 1]; };
  const box = (x, y, z, w, h, d, c, mat = solid) => add(cube, c, x, y+h/2, z, w, h, d, mat);
  const pole = (x, y, z, r, h, c, mat = solid, g = round) => add(g, c, x, y+h/2, z, r, h, r, mat);
  const redStar = (x, y, z, r) => add(star, 0xff3a26, x, y, z, r, r, r, glow);
  const RED = 0x8e3a30, SAND = 0xb8a98c, STONE = 0xa79f92, GILT = 0xd3a85c, GREEN = 0x3f7a62;
  const spire = (x, y, z, r, h, s, c = GILT) => { pole(x, y, z, r, h, c, metal, needle); redStar(x, y+h+s*.7, z, s); };

  const smoke = [], needleWide = new T.CylinderGeometry(.62, 1, 1, 16);
  // Painted domes: two colours wound around the onion.
  const swirl = new T.MeshStandardMaterial({ roughness: .5, metalness: .15 });
  swirl.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at4;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat4=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at4;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat w=sin(atan(at4.z,at4.x)*7.+at4.y*7.),k=fwidth(w)+.05;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.54,.40),smoothstep(-k,k,w)*.8);');
  };
  function plate(map, x, y, z, w, h, ry, lit) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), lit ? new T.MeshBasicMaterial({ map, transparent: true }) : new T.MeshStandardMaterial({ map, transparent: true, roughness: .8 })), cs = Math.cos(turn), sn = Math.sin(turn);
    m.position.set(ox+x*cs+z*sn, y*tall, oz-x*sn+z*cs); m.rotation.y = ry+turn; root.add(m); return m;
  }
  let face;
  function dial(x, y, z, r, ry) {
    if (!face) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.strokeStyle = g.fillStyle = '#ffd98a'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { g.save(); g.rotate(i*tau/12); g.fillRect(-4, -106, 8, i%3 ? 16 : 28); g.restore(); }
      for (const [a, l, w] of [[-.95, 58, 12], [.85, 88, 8]]) { g.save(); g.rotate(a); g.fillRect(-w/2, -l, w, l+14); g.restore(); }
      face = new T.CanvasTexture(c); face.colorSpace = T.SRGBColorSpace; }
    plate(face, x, y, z, r*2, r*2, ry, true);
  }

  // ---- walls of the Harbin Institute of Technology: cream by day, amber from the foot upwards at night ----
  const campus = new T.MeshStandardMaterial({ roughness: .86 });
  campus.onBeforeCompile = s => {
    Object.assign(s.uniforms, { time: clock, party, night });
    s.vertexShader = 'varying vec3 at7,n7;varying vec2 v7;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nat7=(instanceMatrix*vec4(position,1.)).xyz;n7=normal;float h7=length(instanceMatrix[1].xyz);v7=vec2(position.y+.5,.5-position.y)*h7;');
    s.fragmentShader = 'uniform float time,party,night;varying vec3 at7,n7;varying vec2 v7;'+feast+`
      float flower(vec2 p){float a=atan(p.y,p.x),r=length(p);return smoothstep(.06,.0,abs(r-.62-.20*cos(a*5.)))+smoothstep(.05,.0,abs(r-.30-.08*cos(a*5.+.6)))+smoothstep(.13,.05,r);}
      `+s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.96),smoothstep(.6,.9,n7.y)*night);`).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=night*diffuseColor.rgb*vec3(1.,.50,.14)*(.10+.95*exp(-v7.x/26.)+.55*exp(-v7.y/7.))*(1.-n7.y*n7.y);
      if(party>.5){
        // The holiday projection: peonies that open, fountains of gold, rings that run outwards from the tower.
        vec2 w=vec2(at7.x-${AXIS.toFixed(1)},at7.y-26.);float show=mod(floor(time/8.),3.),k=fract(time/8.),in_=smoothstep(0.,.12,k)*smoothstep(1.,.9,k),light=0.;
        if(show<.5){vec2 c=vec2(w.x/64.,(w.y-46.)/64.);vec2 id=floor(c+vec2(0.,.5)),q=(c-id-vec2(.5,0.))*2.2/(.35+.9*smoothstep(0.,.5,fract(time*.25+id.x*.37)));light=flower(q);}
        else if(show<1.5)light=smoothstep(.1,.5,.5+.5*sin(w.x*.12))*step(w.y,20.+110.*abs(sin(floor(w.x*.0191)*1.7+time*2.2)*sin(time*.9+floor(w.x*.0191))));
        else light=smoothstep(.25,.9,sin(length(w-vec2(0.,60.))*.11-time*3.));
        totalEmissiveRadiance+=feast(w.x*.0025+w.y*.004-time*.08)*light*in_*.62*(1.-n7.y*n7.y);
      }`);
  };

  // ---- Saint Sophia of Harbin, inside the snail ----
  place(344, -126, .5, () => {
    const b = 0x7d3b31, t = 0xb98a6a;
    box(0, 0, 0, 34, 48, 34, b, brick); for (const [x, z, w, d] of [[0, 22, 20, 14], [0, -22, 20, 14], [22, 0, 14, 20], [-22, 0, 14, 20]]) { box(x, 0, z, w, 40, d, b, brick); box(x, 40, z, w+1.6, 2, d+1.6, t); }
    box(0, 48, 0, 36, 2.4, 36, t); pole(0, 50, 0, 14.5, 26, b, brick, new T.CylinderGeometry(1, 1, 1, 16)); pole(0, 76, 0, 15.6, 2, t);
    add(helmet, GREEN, 0, 78, 0, 16.4, 27, 16.4, metal); pole(0, 111, 0, .8, 9, GILT, metal); box(0, 114, 0, 5, 1, 1, GILT, metal); box(0, 117, 0, 3, .9, 1, GILT, metal);
    for (const [x, z] of [[0, 26], [0, -26], [26, 0], [-26, 0]]) { pole(x, 42, z, 5.4, 11, b, solid, eight); add(tent, GREEN, x, 62, z, 6.2, 18, 6.2, metal); add(onion, GREEN, x, 70, z, 2.6, 4.2, 2.6, metal); pole(x, 75.5, z, .4, 5, GILT, metal); }
    for (const s of [-1, 1]) box(s*4.4, 4, 29.2, 2.6, 13, .5, 0xffb765, glow);
  }, 1.25);

  // ---- painted domes at the last switchback ----
  place(-396, 146, .3, () => {
    const cols = [[0x2f6f8c, 0xd9d2c3], [0x3c7d5a, 0xd8b45f], [0xa33c33, 0xe0d6c4], [0x35538a, 0xc9a24f], [0xb5803a, 0x5b8f77], [0x7c4a7b, 0xd8c7a8]];
    box(0, 0, 0, 56, 14, 56, RED, brick); box(0, 14, 0, 58, 1.6, 58, 0xcbb896);
    pole(0, 15, 0, 10, 34, RED, brick, eight); add(tent, 0x9b4a3b, 0, 74, 0, 10.6, 50, 10.6); add(onion, GILT, 0, 97, 0, 4.4, 7, 4.4, metal); pole(0, 107, 0, .5, 7, GILT, metal);
    cols.forEach(([c, d], i) => { const a = i*tau/6, r = 20, x = r*Math.cos(a), z = r*Math.sin(a), h = 26+(i%2)*13; pole(x, 15, z, 5.6, h, i%2 ? RED : 0xb8a184, solid, eight); pole(x, 15+h, z, 6.2, 1.6, d);
      add(onion, c, x, 16+h, z, 7.2, 11.5, 7.2, swirl); pole(x, 32.6+h, z, .4, 5, GILT, metal); });
  }, 1.45);
  const clockTower = (h, w) => {
    box(0, 0, 0, w, h*.52, w, RED, brick); box(0, h*.52, 0, w+3, 2.4, w+3, 0xcfc3ae);
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(roof, 0xcfc3ae, x*w*.5, h*.52+7, z*w*.5, 3.4, 10, 3.4);
    box(0, h*.54, 0, w*.72, h*.20, w*.72, RED); for (const [x, z, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI/2], [-1, 0, -Math.PI/2]]) { add(round, 0x14161c, x*w*.365, h*.64, z*w*.365, w*.27, .8, w*.27, solid, ry, Math.PI/2); dial(x*(w*.365+.7), h*.64, z*(w*.365+.7), w*.25, ry); }
    pole(0, h*.74, 0, w*.30, h*.08, 0xcfc3ae, solid, eight); add(tent, GREEN, 0, h*.905, 0, w*.33, h*.17, w*.33, metal); redStar(0, h*1.035, 0, h*.036);
  };

  // ---- the red wall between the start straight and the lane beside it. Its gate tower stands on the axis ----
  for (let x = -236; x <= 210; x += 8) { box(x, 0, -187, 8, 46, 7, RED); box(x-2, 46, -187, 3.2, 6, 3, RED); }
  place(AXIS, -187, 0, () => clockTower(152, 25));
  for (const [x, h] of [[-244, 104], [-126, 92], [-12, 96], [214, 104]]) place(x, -187, 0, () => { pole(0, 0, 0, 10, h*.52, RED, brick, eight); pole(0, h*.52, 0, 11.4, 2.2, 0xcfc3ae, solid, eight); pole(0, h*.54, 0, 8, h*.12, RED, solid, eight); add(tent, GREEN, 0, h*.80, 0, 9.4, h*.28, 9.4, metal); redStar(0, h*.985, 0, 3.4); });

  // ---- the brick works by the first switchbacks ----
  place(-176, 148, 0, () => {
    box(0, 0, 6, 46, 30, 78, 0x74402f, brick); for (let i = 0; i < 5; i++) add(flatWedge, 0x52443f, 0, 30, -25+i*15.6, 46, 9, 15.6);
    for (const [x, z, h] of [[-15, -26, 148], [2, -30, 126], [16, -26, 104]]) { pole(x, 0, z, 4.4, h, 0x7c4636, solid, needleWide); for (const k of [.90, .80]) pole(x, h*k, z, 3.1, h*.045, 0xd9d4c8); pole(x, h, z, 2.8, 1, 0xff4a2c, glow); smoke.push([x-176, h, z+148, 1]); }
    box(24.5, 12, 6, 3, 2, 78, 0xff5a34, glow);
  });

  // ---- the leading buildings and monuments, and the hairpin under Gagarin square ----
  const murals = [], pictures = new Map(), occupied = (x, z, r) => taken(x, z, r) || underSquare(x, z, r);
  const kit = { add, box, pole, rod, place, sign, plate, mosaic, redStar, lamped, solid, metal, glow, cornice, campus, ice, flats, stone, cube, round, eight, roof, tent, star, needle, needleWide, ball, cone, smoke, random, carve, arrived: () => { sun.shadow.needsUpdate = true; } };
  buildLandmarks(kit); buildMetro(kit, track);

  // ---- stepped high-rises with stars, on the horizon ----
  const highRise = (s, c) => {
    box(0, 0, 0, 96*s, 62*s, 60*s, c, stone); for (const k of [-1, 1]) { box(k*62*s, 0, 0, 34*s, 96*s, 44*s, c, stone); box(k*62*s, 96*s, 0, 20*s, 20*s, 26*s, c, stone); spire(k*62*s, 116*s, 0, 4*s, 26*s, 4.5*s); }
    box(0, 62*s, 0, 62*s, 84*s, 46*s, c, stone); for (const x of [-1, 1]) for (const z of [-1, 1]) spire(x*27*s, 146*s, z*19*s, 2.4*s, 16*s, .01, c);
    box(0, 146*s, 0, 42*s, 66*s, 34*s, c, stone); box(0, 212*s, 0, 27*s, 36*s, 23*s, c, stone); box(0, 248*s, 0, 16*s, 16*s, 14*s, c, stone);
    add(tent, 0x7f7a70, 0, 276*s, 0, 8*s, 26*s, 8*s); spire(0, 286*s, 0, 2.6*s, 50*s, 8*s);
    box(0, 60*s, 30.4*s, 60*s, 1.6*s, .8, 0xff4a30, glow); box(0, 144*s, 23.4*s, 40*s, 1.4*s, .8, 0xff4a30, glow);
  };
  const palaces = [[1010, -720, 1.40, 0xd8c6a4], [1130, 520, 1.25, 0xcdbd9f], [-1230, 300, 1.35, 0xd2bfa0], [330, 1060, 1.25, 0xd8c8ac], [-640, -1010, 1.30, 0xcbbca2]];
  for (const [x, z, s, c] of palaces) place(x, z, Math.atan2(-x, -z), () => highRise(s, c));

  // ---- avenues: two along the circuit, two across, and the axis from the school to the cinema under the road ----
  const asphalt = new T.MeshStandardMaterial({ roughness: .9 });
  asphalt.onBeforeCompile = s => { s.uniforms.night = night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.8+vec3(.10,.115,.15),night);'); };
  const street = (x, z, w, d) => { box(x, 0, z, w+(w > d ? 0 : 9), .7, d+(w > d ? 9 : 0), 0x9d968a, asphalt); box(x, 0, z, w, 1.1, d, 0x4b4d52, asphalt); const n = Math.floor(Math.max(w, d)/26); for (let i = 0; i < n; i++) { const q = (i+.5)/n-.5; box(x+(w > d ? q*w : 0), 1.1, z+(w > d ? 0 : q*d), w > d ? 11 : .9, .12, w > d ? .9 : 11, 0xe6e2d6, asphalt); } };
  street(0, -303, 3600, 26); street(0, 318, 3600, 26); street(-560, 0, 24, 3600); street(650, 0, 24, 3600); street(AXIS, -254, 18, 72); street(AXIS, -80, 18, 190); street(AXIS, 238, 18, 134);

  // ---- housing estates: slabs in rows that all face the same way, towers at the corners, wide gaps between ----
  const path = track.samples.map(s => s.position.map(n => n*1000)), free = (x, z, r) => path.every(([u, , v]) => (x-u)**2+(z-v)**2 > (r+22)**2);
  const far = [...palaces.map(([x, z]) => [x, z, 150]), [...SITES.tv, 90], [-960, 870, 210]], open = (x, z, r) => !occupied(x, z, r) && far.every(([u, v, q]) => Math.hypot(x-u, z-v) > q+r);
  const shades = [0xd0c2a9, 0xc9bba2, 0xc4b8a3, 0xd5c8b0, 0xbfb29b], KRAFT = 0xc49f6b; // concrete that has yellowed like old prints, and the brown of wrapping paper for the stairwells
  let walls = 0;
  function slab(w, h, d, c) { // a panel house: stairwells in brown, a parapet, lift houses
    box(0, 0, 0, w, h, d, c, flats); box(0, h, 0, w+2, 2.4, d+2, 0x8f8c87); for (let i = 0; i < Math.round(w/62); i++) { const x = (i+.5)*62-Math.round(w/62)*31; box(x, 0, 0, 9, h+1, d+1.6, KRAFT); box(x, h, 0, 16, 9, d*.5, 0xa9a49a); }
    // The gables of the nearer houses carry a mosaic over their whole height.
    if (walls < 16 && Math.hypot(ox, oz) < 960) { const kind = ['rocket', 'atom', 'pilot', 'sputnik'][walls++%4], e = (ox*Math.cos(turn)-oz*Math.sin(turn)) > 0 ? -1 : 1; mosaic(kind, e*(w/2+1.3), h*.52, 0, d*.92, h*.86, e*Math.PI/2); }
  }
  const estate = (cx, cz, along, n, m, h, w = 196) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const u = (i-(n-1)/2)*(w+44), v = (j-(m-1)/2)*112, x = cx+(along ? u : v), z = cz+(along ? v : u), c = shades[(i*2+j*3+n)%5]; if (!open(x, z, 62)) continue;
    place(x, z, along ? 0 : Math.PI/2, () => slab(w, h+(j%2 ? 26 : 0), 36, c)); } };
  const point = (x, z, h, c = 0xd5cdbd) => { if (open(x, z, 50)) place(x, z, 0, () => { box(0, 0, 0, 74, h, 74, c, flats); for (const s of [-1, 1]) { box(s*24, 0, 0, 7, h+1, 76, KRAFT); box(0, 0, s*24, 76, h+1, 7, KRAFT); } box(0, h, 0, 78, 3, 78, 0x8f8c87); box(0, h, 0, 30, 14, 30, 0xa9a49a); }); };
  estate(-260, -880, true, 3, 3, 96); estate(560, -880, true, 3, 3, 100); estate(960, -470, true, 2, 2, 92); estate(960, 330, false, 2, 2, 92); estate(840, 640, true, 2, 3, 96); estate(110, 740, true, 4, 2, 58); estate(-420, 760, true, 3, 3, 96); estate(-920, 480, false, 3, 2, 92); estate(-1000, -420, false, 3, 2, 96);
  for (const [x, z, h] of [[-470, -760, 176], [800, -760, 190], [900, -90, 204], [1010, -90, 176], [1010, 180, 190], [610, 680, 204], [720, 780, 176], [-80, 900, 190], [330, 860, 204], [-700, 560, 190], [-1160, -160, 204], [-1130, 40, 176], [-860, -640, 190]]) point(x, z, h, shades[Math.abs(x+z)%5]);
  // Beyond them the town goes on block by block into the haze. The view along the avenues stays open.
  for (let i = -11; i <= 11; i++) for (let j = -10; j <= 10; j++) {
    const x = i*212+40*random(), z = j*200+40*random(), q = Math.hypot(x, z); if (q < 1190 || q > 2250 || random() < .28 || Math.abs(z+303) < 70 || Math.abs(z-318) < 70 || Math.abs(x+560) < 70 || Math.abs(x-650) < 70 || Math.abs(x-AXIS) < 90 || !open(x, z, 70)) continue;
    const tower = random() < .24, h = tower ? 170+90*random() : 56+64*random(), c = shades[Math.floor(random()*5)]; place(x, z, random() < .5 ? 0 : Math.PI/2, () => box(0, 0, 0, tower ? 70 : 130+80*random(), h, tower ? 70 : 34, c, flats));
  }

  // ---- trees, lamps, flags ----
  const clear = (x, z, r) => free(x, z, r) && !occupied(x, z, r);
  function fir(x, z, s) { pole(x, 0, z, .9*s, 5*s, 0x4a3a2c); for (let k = 0; k < 3; k++) add(cone, 0x2f5a3a, x, (7+6*k)*s, z, (6.4-1.7*k)*s, 9*s, (6.4-1.7*k)*s, solid, random()*3); }
  const greens = [0x5b7f35, 0x6b8d3c, 0x4f7434, 0x7b9444];
  function poplar(x, z, s) { pole(x, 0, z, .8*s, 7*s, 0x6a5a48); add(ball, greens[Math.floor(random()*4)], x, 17*s, z, 3.9*s, 12*s, 3.9*s, solid, random()*3); }
  // Few of them, and in rows: poplars along the avenues, a handful of firs by the cathedral.
  for (const z of [-303, 318]) for (let x = -1080; x <= 1080; x += 72) for (const e of [-1, 1]) { const Z = z+e*22; if (Math.abs(x+560) < 40 || Math.abs(x-650) < 40 || Math.abs(x-AXIS) < 70 || !free(x, Z, 5)) continue; poplar(x, Z, 1.05); }
  for (const [x, z] of [[300, -108], [312, -164], [378, -92], [386, -146]]) fir(x, z, 1.1);
  const lantern = new T.MeshBasicMaterial(), bulbs = new T.MeshBasicMaterial(), festive = [], cloth = new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide, emissive: 0xff2a14, emissiveIntensity: 0 });
  function lampPost(x, z, across, flag) {
    pole(x, 0, z, .55, 25, 0x2c323a); for (const e of [-1, 1]) { box(x+(across ? 0 : e*3), 24.4, z+(across ? e*3 : 0), across ? .7 : 6, .7, across ? 6 : .7, 0x2c323a); add(ball, 0xffd6a0, x+(across ? 0 : e*6), 23.6, z+(across ? e*6 : 0), 1.9, 1.9, 1.9, lamp); add(ball, 0xff2a18, x+(across ? 0 : e*6), 18.6, z+(across ? e*6 : 0), 2.7, 2.3, 2.7, lantern); }
    if (flag) for (const e of [-1, 1]) box(x+(across ? 0 : e*4.4), 8, z+(across ? e*4.4 : 0), across ? .3 : 6, 11, across ? 6 : .3, 0xc4301f, cloth);
  }
  for (const z of [-303, 318]) for (let x = -900; x <= 960; x += 66) if (Math.abs(x+560) > 26 && Math.abs(x-650) > 26 && free(x, z+15, 2)) for (const e of [-1, 1]) lampPost(x, z+e*15.5, true, x%132 === 0);
  for (const x of [-560, 650]) for (let z = -760; z <= 780; z += 70) if (Math.abs(z+303) > 30 && Math.abs(z-318) > 30) for (const e of [-1, 1]) lampPost(x+e*14.5, z, false, false);
  for (let n = 0, tries = 0; n < 60 && tries < 3000; tries++) { const x = -520+1100*random(), z = -270+560*random(); if (!clear(x, z, 4) || Math.abs(z+187) < 12) continue; pole(x, 0, z, .45, 15, 0x2c323a); add(ball, 0xffc27c, x, 16, z, 1.5, 1.5, 1.5, lamp); n++; }

  // ---- the future: a rail line round the town with a train, trams, and airships ----
  const stops = [[-556, 66, -250], [-556, 50, 60], [-548, 48, 240], [-470, 48, 306], [-200, 48, 318], [AXIS, 48, 318], [420, 48, 318], [590, 48, 300], [650, 48, 190], [650, 50, -60], [650, 66, -400], [628, 96, -640], [430, 112, -760], [0, 112, -775], [-380, 112, -755], [-540, 104, -600], [-556, 84, -430]];
  const loop = new T.CatmullRomCurve3(stops.map(p => new T.Vector3(...p)), true, 'centripetal'), LONG = loop.getLength(), P0 = new T.Vector3();
  for (let i = 0, n = Math.round(LONG/74); i < n; i++) { loop.getPointAt(i/n, P0); box(P0.x, 0, P0.z, 4.6, P0.y-5, 4.6, 0xa9a59d); box(P0.x, P0.y-6, P0.z, 9, 3, 9, 0xa9a59d); }
  const beam = new T.Mesh(new T.TubeGeometry(loop, 260, 3.2, 6, true), new T.MeshStandardMaterial({ color: 0xb4b0a8, roughness: .7 })); beam.castShadow = true; root.add(beam);
  const strip = new T.Mesh(new T.TubeGeometry(loop, 260, .9, 5, true), new T.MeshBasicMaterial({ color: 0xd0402a })); strip.position.y = -4.6; root.add(strip);
  const paneGlass = new T.MeshBasicMaterial(), coach = new T.MeshStandardMaterial({ color: 0xb9312a, roughness: .35, metalness: .3 }), ivory = new T.MeshStandardMaterial({ color: 0xe9dfc8, roughness: .5 });
  const cars = Array.from({ length: 7 }, () => { const g = new T.Group(); const body = new T.Mesh(new T.CapsuleGeometry(6.2, 30, 4, 10).rotateX(Math.PI/2), coach);
    const pane = new T.Mesh(new T.BoxGeometry(12.8, 3.4, 30), paneGlass); pane.position.y = 1.6; g.add(body, pane); root.add(g); return g; });
  const trams = Array.from({ length: 10 }, (_, i) => { const g = new T.Group(), part = (w, h, d, y, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.y = y; g.add(q); }; part(31, 4.6, 7.2, 4, coach); part(30.6, 3.6, 7.3, 8, paneGlass); part(31, 2.4, 7.2, 11, ivory); root.add(g); return { g, z: i%2 ? -303 : 318, way: i%4 < 2 ? 1 : -1, at: i*.1+.03, fast: .010+.0016*(i%3) }; });
  const ships = [[1, 380, 330, 0], [-1, 470, 420, 2.4]].map(([way, r, y, phase]) => { const g = new T.Group();
    const hull = new T.Mesh(new T.SphereGeometry(1, 28, 16), new T.MeshStandardMaterial({ color: 0xc9ced4, roughness: .4, metalness: .45 })); hull.scale.set(19, 19, 74); hull.castShadow = false; g.add(hull);
    for (const rz of [0, Math.PI/2]) { const fin = new T.Mesh(new T.BoxGeometry(46, 1.4, 17), coach); fin.position.z = -62; fin.rotation.z = rz; g.add(fin); }
    const belt = new T.Mesh(new T.SphereGeometry(1, 28, 16), coach); belt.scale.set(19.3, 3.4, 74.6); g.add(belt);
    const cabin = new T.Mesh(new T.BoxGeometry(7, 5, 24), paneGlass); cabin.position.set(0, -20, 14); g.add(cabin);
    const s = new T.Mesh(star, new T.MeshBasicMaterial({ color: 0xe0301c })); s.scale.setScalar(9); s.position.set(way*19.6, 0, 16); s.rotation.y = way*Math.PI/2; g.add(s);
    const ray = new T.Mesh(new T.ConeGeometry(46, 340, 24, 1, true).translate(0, -170, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n,v;void main(){h=-position.y/340.;vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),v)),1.6);gl_FragColor=vec4(vec3(.62,.72,1.)*.13*e*(1.-h)*(1.-h),1.);}' })); ray.position.y = -22; g.add(ray);
    root.add(g); return { g, ray, way, r, y, phase }; });

  // ---- lettering ----
  // Neon: a red letter with its bright tube and a dark edge. On cloth (back given) cream letters between two lines, a star at each end.
  function sign(text, x, y, z, w, h, ry, back) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(64, Math.round(1024*h/w)); const g = c.getContext('2d'), H = c.height;
    if (back) {
      g.fillStyle = back; g.fillRect(0, 0, 1024, H); g.strokeStyle = '#f0dcae'; g.lineWidth = H*.022; g.strokeRect(H*.07, H*.07, 1024-H*.14, H*.86); g.lineWidth = H*.010; g.strokeRect(H*.12, H*.12, 1024-H*.24, H*.76);
      g.fillStyle = '#f2c14e'; for (const X of [H*.55, 1024-H*.55]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI/2+i*Math.PI/5, r = H*(i%2 ? .105 : .26); g[i ? 'lineTo' : 'moveTo'](X+r*Math.cos(a), H*.52+r*Math.sin(a)); } g.closePath(); g.fill(); }
      letter(g, text, H*1.02, H*.23, 1024-H*2.04, H*.54, [['#6d130c', 1, .32, .32], ['#f6e6c0', 1]]);
    } else letter(g, text, 24, H*.07, 976, H*.84, [['#571008', 1.22], ['#e8371f', .92], ['#ffd2b8', .20]]);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return plate(map, x, y, z, w, h, ry, true);
  }
  function mosaic(kind, x, y, z, w, h, ry) {
    const key = kind+Math.round(w/h*8); if (!pictures.has(key)) { const map = mosaicTexture(kind, w/h, random), m = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 }); pictures.set(key, m); murals.push(m); }
    const m = new T.Mesh(new T.PlaneGeometry(w, h), pictures.get(key)), cs = Math.cos(turn), sn = Math.sin(turn); m.position.set(ox+x*cs+z*sn, y*tall, oz-x*sn+z*cs); m.rotation.y = ry+turn; root.add(m); return m;
  }
  // Letters on a frame above a roof. ry: the way they look.
  const rooftop = (text, x, y, z, w, h, ry) => place(x, z, ry, () => { sign(text, 0, y+h/2, 0, w, h, 0); for (let i = -3; i <= 3; i++) box(i*w*.15, y-4, -1.6, .9, h+3, .9, 0x4a4f58); box(0, y+h*.28, -1.6, w*.96, .8, .8, 0x4a4f58); box(0, y+h*.72, -1.6, w*.96, .8, .8, 0x4a4f58); });
  rooftop('ЗАВОД ЗВЕЗДА', -152.4, 41, 154, 66, 12, Math.PI/2); rooftop('ВПЕРЁД К ЗВЁЗДАМ', -420, 100, 632, 250, 30, Math.PI); rooftop('МИРУ МИР', 840, 102, 512, 170, 28, Math.PI); rooftop('СЛАВА ТРУДУ', -926, 100, -420, 210, 28, Math.PI/2);

  // ---- only on the holiday: red letters, lanterns, strings of lamps ----
  const only = (...m) => festive.push(...m), palette = [0xffbf58, 0xff5a3c, 0xffe2a0, 0xff3a26];
  function garland(x, y, z, width, n) { for (let i = 0; i <= n; i++) box(x+width*(i/n-.5), y-4*Math.abs(Math.sin(i/n*3*Math.PI)), z, 1.65, 1.5, 1.6, palette[i%4], bulbs); }
  place(...SITES.school, 0, () => {
    for (const s of [-1, 1]) { garland(s*120, 118, 3.5, 150, 60); garland(s*356, 84, 54, 230, 90); }
    only(sign('С ПРАЗДНИКОМ!', 0, 99, 68, 150, 24, 0, '#a51d12')); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(s*(100+i*62), 30, 72, 1, 40, 1, 0x30343c), box(s*(100+i*62)+9, 48, 72, 17, 20, .5, 0xd2281a, bulbs);
  });
  for (let i = 0, n = 420; i < n; i++) { const p = loop.getPointAt(i/n); box(p.x, p.y-7-5*Math.sin((i%8)/8*Math.PI), p.z, 2, 2, 2, palette[i%4], bulbs); }
  for (const { g } of ships) for (let i = -1; i <= 1; i++) { // ribbons behind the airships
    const trail = new T.Mesh(new T.CylinderGeometry(.5, 2, 115, 5).rotateX(Math.PI/2), new T.MeshBasicMaterial({ color: palette[i+1], transparent: true, opacity: .55, depthWrite: false })); trail.position.set(i*5, 0, -127); g.add(trail); only(trail);
  }
  // ---- everything batched ----
  for (const [geo, mats] of batches) for (const [mat, items] of mats) {
    const mesh = new T.InstancedMesh(geo, mat, items.length); items.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
    if (mat === bulbs || mat === lantern || mat === ice) festive.push(mesh);
    mesh.castShadow = ![glow, lamp, cornice, bulbs, lantern, ice, asphalt].includes(mat) && !mat.isMeshBasicMaterial && !mat.transparent; mesh.receiveShadow = !mat.isMeshBasicMaterial && !mat.transparent; if (mat.transparent) mesh.renderOrder = 4; mesh.frustumCulled = false; root.add(mesh);
  }

  // ---- smoke, snow ----
  const puff = smokeColumns(), flakes = snowfall();
  root.add(puff, flakes);
  function smokeColumns() {
    const N = smoke.length*30, pos = new Float32Array(N*3), s = new Float32Array(N*3); smoke.forEach(([x, h, z, big], k) => { for (let i = 0; i < 30; i++) { pos.set([x, h, z], (k*30+i)*3); s.set([i/30, random(), big], (k*30+i)*3); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('s', new T.BufferAttribute(s, 3));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clock, night, px: { value: 800 } },
      vertexShader: 'attribute vec3 s;uniform float time,px;varying float a;void main(){float t=fract(s.x+time*.045/s.z);vec3 p=position+s.z*vec3(t*70.+sin(t*9.+s.y*6.)*6.,t*85.,-t*24.+s.y*8.);a=(1.-t)*smoothstep(0.,.08,t);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(260.,(.006+.034*t)*s.z*px/-v.z);}',
      fragmentShader: 'varying float a;uniform float night;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(.93,.94,.96),vec3(.34,.24,.24),night),a*mix(.22,.17,night)*(1.-smoothstep(.1,1.,d)));\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 5; return m;
  }
  function snowfall() {
    const N = 5200, pos = new Float32Array(N*3), r = new Float32Array(N); for (let i = 0; i < N; i++) { pos.set([random(), random(), random()], i*3); r[i] = random(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('r', new T.BufferAttribute(r, 1));
    // A box of falling snow travels with the camera. Positions wrap, so the flakes stay put in the world as you drive through them.
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clock, eye: { value: new T.Vector3() }, px: { value: 800 }, many: { value: 1 } },
      vertexShader: `attribute float r;uniform float time,px,many;uniform vec3 eye;varying float a;
        void main(){vec3 size=vec3(340.,200.,340.);vec3 p=position*size;p.y-=time*(13.+11.*r);p.x+=time*7.+sin(time*(.6+r)+r*40.)*5.;p.z+=cos(time*(.5+r)+r*70.)*5.;
          p=mod(p-eye+size*.5,size)-size*.5+eye;vec4 v=modelViewMatrix*vec4(p,1.);float d=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=clamp((.00026+.00034*r)*px/d,1.2,9.);
          a=smoothstep(.004,.012,d)*(1.-smoothstep(.10,.17,d))*(.35+.55*r)*step(fract(r*17.),many);}`,
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.86,.90,1.),a*(1.-smoothstep(.35,1.,d)));}' })); m.frustumCulled = false; m.renderOrder = 6; return m;
  }

  const P = new T.Vector3(), Q = new T.Vector3(), size = new T.Vector2();
  // Noon or the night of the holiday. The show itself is only built when it is first wanted.
  let show = null, wanted = 0, speed = 0, last = null;
  const day = new T.Color(), dark = new T.Color(), blend = (to, a, b, k) => to.copy(day.set(a)).lerp(dark.set(b), k), mid = (a, b, k) => a+(b-a)*k;
  function light() {
    const k = night.value, on = k > .5; party.value = +on;
    if (on && !show) show = buildFestival({ root, clock, free });
    if (show) show.root.visible = on; for (const m of festive) m.visible = on;
    blend(fog.color, 0xbfd3e8, 0x1d2036, k); fog.density = mid(.17, .42, k);
    blend(air.color, 0xcfe2ff, 0x8396cf, k); blend(air.groundColor, 0xa59f86, 0x5a4a50, k); air.intensity = mid(.95, .80, k);
    blend(sun.color, 0xfff0d6, 0xb9c8ff, k); sun.intensity = mid(4.3, .75, k); blend(town.color, 0xa9c8ff, 0xff9a5a, k); town.intensity = mid(.35, .8, k);
    blend(paneGlass.color, 0x1b2a3a, 0xffce91, k); cloth.emissiveIntensity = .55*k; for (const m of murals) m.emissiveIntensity = .62*k;
    flakes.visible = k > .02; flakes.material.uniforms.many.value = k; for (const { ray } of ships) ray.visible = k > .3; blend(strip.material.color, 0xc23a26, 0xff4326, k);
  }
  function event(on, slow = false) { wanted = +on; speed = slow ? 1/6 : 0; if (!slow) { night.value = wanted; light(); } }
  event(false);
  return { root, fog, event, lasting: true, get festival() { return show; }, get night() { return night.value; }, update(t, camera, renderer) {
    const dt = last === null ? 0 : Math.min(.1, Math.max(0, t-last)); last = t; clock.value = t;
    if (night.value !== wanted) { night.value = wanted > night.value ? Math.min(wanted, night.value+dt*speed) : Math.max(wanted, night.value-dt*speed); light(); }
    sky.position.copy(camera.position).multiplyScalar(1000);
    flakes.material.uniforms.eye.value.copy(camera.position).multiplyScalar(1000);
    if (renderer) { renderer.getDrawingBufferSize(size); flakes.material.uniforms.px.value = puff.material.uniforms.px.value = size.y/(2*Math.tan(camera.fov*Math.PI/360)); }
    if (party.value) show.update(t, camera, flakes.material.uniforms.px.value);
    cars.forEach((g, i) => { const u = ((t*.0095-i*43.5/LONG)%1+1)%1; loop.getPointAt(u, P); loop.getTangentAt(u, Q); g.position.copy(P); g.position.y += 10; g.lookAt(root.localToWorld(Q.multiplyScalar(10).add(g.position))); });
    for (const { g, z, way, at, fast } of trams) { const u = ((at+way*t*fast)%1+1)%1; g.position.set(-1300+2600*u, 0, z+way*(z < 0 ? -5.5 : 5.5)); }
    for (const { g, ray, way, r, y, phase } of ships) { const a = phase+way*t*.021; g.position.set(r*1.15*Math.cos(a), y+6*Math.sin(t*.2+phase), r*.72*Math.sin(a)); g.rotation.y = -a+(way > 0 ? 0 : Math.PI); ray.rotation.set(.35*Math.sin(t*.31+phase), 0, .35*Math.cos(t*.23+phase)); }
  } };
}
