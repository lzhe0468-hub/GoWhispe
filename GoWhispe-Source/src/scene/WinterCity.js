import * as T from 'three';
import { buildFestival, aurora, hue } from './WinterFestival.js';

// Winter Star: Harbin and Moscow in one snowfall, some decades from now. Geometry is authored in millimetres, like the track.
// In the middle the main building of the Harbin Institute of Technology, in the snail Saint Sophia of Harbin, along the
// start straight a red wall with its clock tower, by the switchbacks a brick works and painted domes, ice towers in the
// hairpin, and stepped high-rises with stars around it all. An elevated train and two airships belong to the future part.
export function buildWinterCity(track) {
  const root = new T.Group(); root.name = 'Winter Star | Harbin and Moscow'; root.scale.setScalar(.001);
  let seed = 1920;
  const random = () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296), tau = Math.PI*2;
  const clock = { value: 0 }, party = { value: 0 };
  const fog = new T.FogExp2(0x59607a, .92);

  // ---- sky and ground ----
  const sky = new T.Mesh(new T.SphereGeometry(6000, 40, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time,party;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      ${aurora}
      void main(){vec3 r=normalize(d);float y=max(0.,r.y);
        // Low cloud lit from below by the city: a warm rose rim that fades into slate.
        vec3 c=mix(vec3(.30,.215,.225),vec3(.115,.135,.205),smoothstep(0.,.26,y));c=mix(c,vec3(.035,.05,.09),smoothstep(.2,.9,y));
        vec2 q=r.xz/(y+.22);float cloud=n(q*1.3)*.6+n(q*2.9)*.3+n(q*6.)*.1;c*=.78+.5*cloud;
        if(party>.5){ // the sky opens for the festival
          c=mix(vec3(.075,.085,.155),vec3(.010,.018,.050),smoothstep(0.,.45,y));
          vec2 g=vec2(atan(r.z,r.x)*70.,asin(r.y)*80.),id=floor(g);c+=vec3(.8,.9,1.)*smoothstep(.11,0.,length(fract(g)-vec2(.3+.4*h(id+1.),.3+.4*h(id+2.))))*step(.86,h(id))*smoothstep(.08,.3,y);
          c+=auroraAt(r)*vec3(.62,.70,.80);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, uniforms: { time: clock, party } }));
  sky.renderOrder = -10; root.add(sky);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  { const c = canvas.getContext('2d'); c.fillStyle = '#c9d0dc'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = 176+Math.floor(66*random()); c.fillStyle = `rgba(${v},${v+5},${v+14},.10)`; c.beginPath(); c.ellipse(random()*512, random()*512, 6+40*random(), 3+12*random(), random()*.5, 0, 7); c.fill(); } }
  const drift = new T.CanvasTexture(canvas); drift.wrapS = drift.wrapT = T.RepeatWrapping; drift.repeat.set(26, 26); drift.colorSpace = T.SRGBColorSpace; drift.anisotropy = 4;
  const snow = new T.Mesh(new T.PlaneGeometry(7000, 7000), new T.MeshStandardMaterial({ map: drift, color: 0xb9c2d4, roughness: .95 }));
  snow.rotation.x = -Math.PI/2; snow.receiveShadow = true; root.add(snow);

  // ---- light: a dim blue sky, one cold key, one warm fill from the city ----
  const air = new T.HemisphereLight(0xa9b9dc, 0x5a5560, 1.05); root.add(air);
  const moon = new T.DirectionalLight(0xcfdcff, 1.15); moon.position.set(-420, 760, 520); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -.85, right: .85, bottom: -.75, top: .75, near: .05, far: 2.6 }); moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -.0004; moon.shadow.normalBias = .0008; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true; root.add(moon);
  const town = new T.DirectionalLight(0xffa873, .55); town.position.set(600, 190, -500); root.add(town);

  // ---- materials. Snow lies on everything that faces up ----
  function snowy(mat, windows) {
    mat.onBeforeCompile = s => {
      s.uniforms.time = clock; s.uniforms.party = party;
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
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time,party;varying vec3 at6;'+hue+'\nvarying vec3 up3,at3,face3;varying float die;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lit=0.; vec3 lamp=vec3(0.);
          ${windows ? `if(face3.y<.5){
            // Tall windows between pilasters, some of them lit.
            float along=face3.x>.5?at3.z:at3.x; vec2 cell=vec2(along/${windows.w.toFixed(1)},at3.y/${windows.h.toFixed(1)}), id=floor(cell), f=fract(cell);
            float fw=max(fwidth(cell.x),fwidth(cell.y)), seen=1.-smoothstep(.25,.9,fw);
            float hole=smoothstep(.24-fw,.24+fw,f.x)*smoothstep(.76+fw,.76-fw,f.x)*smoothstep(.20-fw,.20+fw,f.y)*smoothstep(.80+fw,.80-fw,f.y);
            float house=floor(die*911.+.5), share=${windows.on.toFixed(2)}*(.35+1.1*fract(house*.618)); // every building has its own habits
            float on=step(1.-share,hh(id+mod(house,83.)));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.055,.08),hole*(1.-on)*.85*seen);
            diffuseColor.rgb*=1.-.13*step(.90,f.x)-.10*step(.92,f.y);
            vec3 tint=mix(vec3(1.,.60,.27),vec3(1.,.80,.54),hh(id+3.));
            lamp=tint*mix(share*.24,hole*on*(.55+.45*hh(id+9.)),seen)*${(windows.glow ?? 1).toFixed(2)};
            // One light show for the whole skyline: colour runs round the town, a brighter band climbs the houses.
            if(party>.5){
              float around=atan(at6.z,at6.x)*.159+at6.y*.0011-time*.045,climb=exp(-pow((fract(at6.y*.0042-time*.16+around*2.)-.5)*5.,2.));
              float some=step(.42,hh(id+floor(time*.7)+3.));
              lamp=hue(around*2.)*(mix(.30,hole*(.30+.85*some),seen)*(.42+1.35*climb))+hue(around*2.+.5)*.05*climb;
            }
          }` : ''}
          float cover=smoothstep(.45,.78,up3.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.94),cover);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lamp*(1.-cover);');
    };
    mat.customProgramCacheKey = () => 'winter'+JSON.stringify(windows ?? 0);
    return mat;
  }
  const solid = snowy(new T.MeshStandardMaterial({ roughness: .82 })), stone = snowy(new T.MeshStandardMaterial({ roughness: .85 }), { w: 4.2, h: 6.2, on: .30, glow: .85 });
  const flats = snowy(new T.MeshStandardMaterial({ roughness: .9 }), { w: 8.5, h: 9, on: .34, glow: .62 }), brick = snowy(new T.MeshStandardMaterial({ roughness: .9 }), { w: 7.5, h: 13, on: .7, glow: .9 });
  const metal = snowy(new T.MeshStandardMaterial({ roughness: .32, metalness: .75 })), glow = new T.MeshBasicMaterial();
  const ice = new T.MeshPhysicalMaterial({ roughness: .18, transparent: true, opacity: .78, emissive: 0xffffff, emissiveIntensity: .0 });
  ice.onBeforeCompile = s => {
    // Sawn blocks with pale joints, brighter at the edges and towards the foot, where the lamps are frozen in.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at5;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 s5=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));at5=position*s5;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at5;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 j=abs(fract(vec2((at5.x+at5.z)/3.2+.5*step(1.,mod(at5.y/2.4,2.)),at5.y/2.4))-.5);float joint=smoothstep(.44,.49,max(j.x,j.y)),rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*(.13+.34*rim+.13*joint);'); };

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
  function add(g, c, x, y, z, w, h, d, mat = solid, ry = 0, rx = 0, rz = 0) {
    const cs = Math.cos(turn), sn = Math.sin(turn);
    dummy.position.set(ox+x*cs+z*sn, y*tall, oz-x*sn+z*cs); dummy.rotation.set(rx, ry+turn, rz, 'YXZ'); dummy.scale.set(w, g === star ? h : h*tall, d); dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, new Map()); const m = batches.get(g); if (!m.has(mat)) m.set(mat, []);
    m.get(mat).push([dummy.matrix.clone(), new T.Color(c)]);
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
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T[lit ? 'MeshBasicMaterial' : 'MeshStandardMaterial']({ map, transparent: true, roughness: .8 })), cs = Math.cos(turn), sn = Math.sin(turn);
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

  // ---- the main building of the Harbin Institute of Technology ----
  // The forecourt faces the S-bend. Keep the wings within the 208 x 38 clearance envelope.
  const campus = new T.MeshStandardMaterial({color:0xffeed3, emissive:0xffab52, emissiveIntensity:.29});
  campus.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{time:clock,party});
    s.vertexShader='varying vec3 at7,n7;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat7=(instanceMatrix*vec4(position,1.)).xyz;n7=normal;');
    s.fragmentShader='uniform float time,party;varying vec3 at7,n7;'+hue+`
      float flake(vec2 p){float a=atan(p.y,p.x),r=length(p);a=abs(mod(a+.5236,1.0472)-.5236);vec2 q=r*vec2(cos(a),sin(a));float arm=smoothstep(.055,.02,q.y)*step(q.x,.95);
        float twig=0.;for(int i=0;i<3;i++){float x=.32+.22*float(i);vec2 b=q-vec2(x,0.);twig=max(twig,smoothstep(.05,.018,abs(b.y-b.x*1.2))*step(0.,b.x)*step(b.x,.20-.04*float(i)));}return max(arm,twig);}
      `+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(party>.5)diffuseColor.rgb*=.30;').replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(party>.5){
        // Projected on to the walls: drifting colour, turning snow crystals and a white line that sweeps along the front.
        vec2 w=vec2((at7.z-76.)*.98-(at7.x-108.)*.19,at7.y);float show=mod(floor(time/7.),3.),in_=smoothstep(0.,.12,fract(time/7.))*smoothstep(1.,.9,fract(time/7.));
        vec3 wash=hue(w.x*.0055+w.y*.006-time*.09);vec3 light=wash*.55;
        if(show<.5){vec2 c=vec2(w.x/26.+time*.10,(w.y-26.)/26.);vec2 id=floor(c+vec2(0.,.5)),q=(c-id-vec2(.5,0.))*2.3;float t=time*.5+id.x;q=mat2(cos(t),-sin(t),sin(t),cos(t))*q;light=vec3(.05,.12,.42)+vec3(.75,.92,1.)*flake(q)*1.7*in_;}
        else if(show<1.5){float bars=smoothstep(.0,.25,.5+.5*sin(w.x*.23))*step(w.y,14.+46.*abs(sin(floor(w.x*.0366)*1.7+time*2.6)*sin(time*1.1+floor(w.x*.0366))));light=wash*.16+hue(w.y*.012+.55)*bars*1.35*in_;}
        else{float ring=sin(length(w-vec2(0.,30.))*.26-time*3.4);light=mix(wash*.25,hue(time*.08+.1)*1.35,smoothstep(.2,.8,ring)*in_);}
        light+=vec3(1.)*exp(-pow(w.x-(fract(time*.12)*300.-150.),2.)*.02)*.9;
        totalEmissiveRadiance=light*(1.-.75*smoothstep(.5,.9,n7.y));
      }`);
  };
  const cornice = new T.MeshBasicMaterial({color:0xffd496});
  place(108, 76, 1.38, () => {
    const cream=0xffdfaa, chalk=0xffedd2, bronze=0x845232;
    const arch=new T.CircleGeometry(1,10,0,Math.PI);
    function block(x,y,width,depth,floors,bays) {
      const h=floors*7, z=depth/2;
      box(x,y,0,width,h,depth,cream,campus);
      box(x,y+h-.9,0,width+1,1,depth+1,bronze);
      box(x,y+h,0,width+2,1.3,depth+2,chalk);
      for(const side of [-1,1]){
        box(x,y+h-.6,side*(z+.62),width,.56,.38,0xffffff,cornice);
        const pitch=(width-3)/bays;
        for(let i=0;i<=bays;i++){
          const u=x+(i-bays/2)*pitch;
          box(u,y,side*(z+.35),i%3===0?.86:.44,h-1,.85,chalk);
          if(i===bays)continue;
          for(let j=0;j<floors;j++){
            const v=y+j*7+1.1,lit=(i*13+j*7+floors)%11<5;
            box(u+pitch/2,v,side*(z+.11),pitch*.56,4.45,.3,lit?0xffbd72:0x392e30,lit?glow:solid);
            if(side>0){
              if(floors===7 && j===6)
                add(arch,lit?0xffbd72:0x392e30,u+pitch/2,v+4.4,z+.29,pitch*.28,1,1,lit?glow:solid);
              box(u+pitch/2,v-.32,z+.3,pitch*.7,.48,.85,chalk);
              box(u+pitch/2,v+2.96,z+.31,pitch*.58,.25,.27,bronze);
              box(u+pitch/2,v,z+.32,.22,4.48,.26,bronze);
            }
          }
        }
        for(let k=-1;k<=1;k++)for(let j=0;j<floors;j++)
          box(x+side*width/2,y+j*7+1,k*depth*.28,.38,4.4,2.6,j%3?0x423741:0xffbc63,j%3?solid:glow);
      }
      return y+h+1.3;
    }
    for(const side of [-1,1]){
      block(side*40,0,50,26,7,15);
      block(side*85,0,36,34,4,10);
      box(side*66,0,-2,5,27,21,cream,campus);
      // Shallow hipped snowy roofs above the continuous row of arched windows.
      for(const [x,y,width,d] of [[40,50.3,50,26],[85,29.3,36,34]]){
        add(roof,0xb0bac5,side*x,y+2.5,0,width,5,d);
        box(side*x,y-1,0,width,1,d+1,0xffffff,cornice);
      }
    }
    const ledge=block(0,0,30,36,9,5);
    const crown=block(0,ledge,22,26,2,3);
    const top=block(0,crown,13,16,2,3);
    for(const [y,r] of [[crown,9],[top,5]])
      for(const x of [-1,1])for(const z of [-1,1]){
        box(x*r,y,z*r,1.8,2.4,1.8,chalk);
        add(roof,bronze,x*r,y+3.4,z*r,2.2,2,2.2);
      }
    pole(0,top,0,3,5,chalk,campus,eight);
    pole(0,top+5,0,4,1.1,bronze,metal);
    pole(0,top+6,0,.54,22,0xade5ff,glow);
    redStar(0,top+29,0,2.1);
    for(let i=0;i<5;i++)box(0,i*.68,24,50-i*.9,.68,25-i*2,chalk);
    box(0,3.4,18.6,29,12,1,0x75503d);
    for(let i=-2;i<=2;i++){
      box(i*5,3.4,19.3,4.8,10,.55,bronze);
      for(const u of [-1,1])box(i*5+u,4,19.7,1.75,9,.3,0xffb054,glow);
    }
    for(const x of [-21,-14,-7,0,7,14,21]){
      pole(x,3.4,28,.89,12,chalk,campus);
      for(const y of [3.4,14.6])pole(x,y,28,1.27,.8,chalk);
    }
    for(const x of [-21,21])for(const z of [15,21])pole(x,3.4,z,.87,12,chalk,campus);
    box(0,15.4,22,45,3.1,17,chalk,campus);
    box(0,18.5,22,46,.65,18,chalk);
    box(0,15.4,30,29,5,2,cream,campus);
    sign('哈尔滨工业大学',0,17.9,31.1,27,4.3,'#86510d','#ffedcc',0,true);
  });

  // ---- Saint Sophia of Harbin, inside the snail ----
  place(344, -126, .5, () => {
    const b = 0x7d3b31, t = 0xb98a6a;
    box(0, 0, 0, 34, 48, 34, b, brick); for (const [x, z, w, d] of [[0, 22, 20, 14], [0, -22, 20, 14], [22, 0, 14, 20], [-22, 0, 14, 20]]) { box(x, 0, z, w, 40, d, b, brick); box(x, 40, z, w+1.6, 2, d+1.6, t); }
    box(0, 48, 0, 36, 2.4, 36, t); pole(0, 50, 0, 14.5, 26, b, brick, new T.CylinderGeometry(1, 1, 1, 16)); pole(0, 76, 0, 15.6, 2, t);
    add(helmet, GREEN, 0, 78, 0, 16.4, 27, 16.4, metal); pole(0, 111, 0, .8, 9, GILT, metal); box(0, 114, 0, 5, 1, 1, GILT, metal); box(0, 117, 0, 3, .9, 1, GILT, metal);
    for (const [x, z] of [[0, 26], [0, -26], [26, 0], [-26, 0]]) { pole(x, 42, z, 5.4, 11, b, solid, eight); add(tent, GREEN, x, 62, z, 6.2, 18, 6.2, metal); add(onion, GREEN, x, 70, z, 2.6, 4.2, 2.6, metal); pole(x, 75.5, z, .4, 5, GILT, metal); }
    for (const s of [-1, 1]) box(s*4.4, 4, 29.2, 2.6, 13, .5, 0xffb765, glow);
  }, 1.25);

  // ---- painted domes at the last switchback, a clock tower in the one before ----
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
  place(-291, 112, 0, () => clockTower(168, 25));

  // ---- the red wall between the start straight and the lane beside it ----
  for (let x = -236; x <= 210; x += 8) { box(x, 0, -187, 8, 46, 7, RED); box(x-2, 46, -187, 3.2, 6, 3, RED); }
  for (const [x, h] of [[-244, 118], [-20, 150], [214, 118]]) place(x, -187, 0, () => clockTower(h, h > 130 ? 24 : 19));

  // ---- the brick works by the first switchbacks ----
  place(-176, 148, 0, () => {
    box(0, 0, 6, 46, 30, 78, 0x74402f, brick); for (let i = 0; i < 5; i++) add(flatWedge, 0x52443f, 0, 30, -25+i*15.6, 46, 9, 15.6);
    for (const [x, z, h] of [[-15, -26, 148], [2, -30, 126], [16, -26, 104]]) { pole(x, 0, z, 4.4, h, 0x7c4636, solid, needleWide); for (const k of [.90, .80]) pole(x, h*k, z, 3.1, h*.045, 0xd9d4c8); pole(x, h, z, 2.8, 1, 0xff4a2c, glow); smoke.push([x, h, z]); }
    box(24.5, 12, 6, 3, 2, 78, 0xff5a34, glow);
  });

  // ---- ice towers in the hairpin, lit from inside ----
  place(344, 152, .2, () => {
    const hues = [0x7fd0ff, 0x9ab8ff, 0xffa8c8, 0x8af0dd, 0xffd28a];
    for (let i = 0; i < 9; i++) { const a = i*tau/8, r = i === 8 ? 0 : 23, h = i === 8 ? 118 : 56+34*random(), x = r*Math.cos(a), z = r*Math.sin(a), c = hues[i%5], w = i === 8 ? 13 : 7;
      box(x, 0, z, w, h*.55, w, c, ice); box(x, h*.55, z, w*.72, h*.25, w*.72, c, ice); add(tent, c, x, h*.9, z, w*.40, h*.20, w*.40, ice); }
    for (let i = 0; i < 8; i++) { const a = (i+.5)*tau/8; box(23*Math.cos(a), 0, 23*Math.sin(a), 6, 13, 6, 0xbfe6ff, ice); }
    redStar(0, 124, 0, 4);
  });

  // ---- stepped high-rises with stars, near and far ----
  const highRise = (s, c) => {
    box(0, 0, 0, 96*s, 62*s, 60*s, c, stone); for (const k of [-1, 1]) { box(k*62*s, 0, 0, 34*s, 96*s, 44*s, c, stone); box(k*62*s, 96*s, 0, 20*s, 20*s, 26*s, c, stone); spire(k*62*s, 116*s, 0, 4*s, 26*s, 4.5*s); }
    box(0, 62*s, 0, 62*s, 84*s, 46*s, c, stone); for (const x of [-1, 1]) for (const z of [-1, 1]) spire(x*27*s, 146*s, z*19*s, 2.4*s, 16*s, .01, c);
    box(0, 146*s, 0, 42*s, 66*s, 34*s, c, stone); box(0, 212*s, 0, 27*s, 36*s, 23*s, c, stone); box(0, 248*s, 0, 16*s, 16*s, 14*s, c, stone);
    add(tent, 0x7f7a70, 0, 276*s, 0, 8*s, 26*s, 8*s); spire(0, 286*s, 0, 2.6*s, 50*s, 8*s);
    box(0, 60*s, 30.4*s, 60*s, 1.6*s, .8, 0xff4a30, glow); box(0, 144*s, 23.4*s, 40*s, 1.4*s, .8, 0xff4a30, glow);
  };
  for (const [x, z, s, r, c] of [[-60, -520, 1.15, 0, SAND], [520, -430, 1.0, -.7, STONE], [-640, -300, 1.1, .9, 0xb09a88], [700, 160, 1.1, -1.5, SAND], [-700, 330, .95, 1.8, STONE], [180, 560, 1.05, Math.PI, 0xada08f], [-300, 620, .9, 2.8, SAND]]) place(x, z, r, () => highRise(s, c));

  // ---- streets of flats out to the haze ----
  const path = track.samples.map(s => s.position.map(n => n*1000)), free = (x, z, r) => path.every(([u, , v]) => (x-u)**2+(z-v)**2 > (r+22)**2);
  const taken = [[-60, -520, 150], [520, -430, 140], [-640, -300, 150], [700, 160, 150], [-700, 330, 130], [180, 560, 140], [-300, 620, 130]];
  const shades = [0x8d8a86, 0x9b8f80, 0x7f848c, 0xa39584, 0x86776b];
  for (let ring = 0; ring < 5; ring++) for (let i = 0; i < 26+ring*9; i++) {
    const a = (i+.5*(ring%2)+.35*random())/(26+ring*9)*tau, R = 1+ring*.32, x = (700*R)*Math.cos(a), z = (520*R)*Math.sin(a);
    if (taken.some(([u, v, r]) => Math.hypot(x-u, z-v) < r)) continue;
    const w = 70+70*random(), h = 50+34*ring+70*random()**2, c = shades[Math.floor(random()*5)];
    place(x, z, -a+Math.PI/2+(random()-.5)*.3, () => { box(0, 0, 0, w, h, 26, c, flats);
      if(i%3===0)box(0,h+1,0,w*.63,9+i%11,18,c,flats); box(0, h, 0, w+2, 1.5, 28, 0x6f7177); if (random() < .3) box(0, h+1.5, 0, w*.6, 1.2, 1, random() < .5 ? 0xff4a30 : 0xffb46a, glow); });
  }

  // ---- firs, lamps ----
  function fir(x, z, s) { pole(x, 0, z, .9*s, 5*s, 0x3c3029); for (let k = 0; k < 3; k++) add(cone, 0x2e463e, x, (7+6*k)*s, z, (6.4-1.7*k)*s, 9*s, (6.4-1.7*k)*s, solid, random()*3); }
  for (let n = 0, tries = 0; n < 210 && tries < 5000; tries++) { const x = -640+1280*random(), z = -430+860*random(); if (!free(x, z, 7) || Math.abs(z+187) < 14 && x > -262 && x < 232 || nearSight(x, z)) continue; fir(x, z, .8+.75*random()); n++; }
  for (let n = 0, tries = 0; n < 90 && tries < 3000; tries++) { const x = -520+1040*random(), z = -340+640*random(); if (!free(x, z, 3) || nearSight(x, z)) continue; pole(x, 0, z, .45, 15, 0x22262c); add(ball, 0xffc27c, x, 16, z, 1.5, 1.5, 1.5, glow); n++; }
  function nearSight(x, z) { return [[108, 76, 109], [344, -126, 44], [-396, 146, 46], [-291, 112, 24], [-176, 152, 50], [344, 152, 40]].some(([u, v, r]) => Math.hypot(x-u, z-v) < r); }

  // ---- the future: a ring line with a train, and airships ----
  const RX = 610, RZ = 415, RY = 150;
  for (let i = 0; i < 64; i++) { const a = i*tau/64, x = RX*Math.cos(a), z = RZ*Math.sin(a); if (taken.some(([u, v, r]) => Math.hypot(x-u, z-v) < r*.62)) continue; if (i%2) box(x, 0, z, 5, RY-6, 5, 0x5d6068); }
  const loop = new T.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => new T.Vector3(RX*Math.cos(i*tau/64), RY, RZ*Math.sin(i*tau/64))), true);
  const beam = new T.Mesh(new T.TubeGeometry(loop, 200, 3.4, 6, true), snowy(new T.MeshStandardMaterial({ color: 0x5b5f69, roughness: .7 }))); root.add(beam);
  const strip = new T.Mesh(new T.TubeGeometry(loop, 200, .9, 5, true), new T.MeshBasicMaterial({ color: 0xff4326 })); strip.position.y = -5; root.add(strip);
  const cars = Array.from({ length: 7 }, (_, i) => { const g = new T.Group(); const body = new T.Mesh(new T.CapsuleGeometry(6.2, 30, 4, 10).rotateX(Math.PI/2), new T.MeshStandardMaterial({ color: 0xb9312a, roughness: .35, metalness: .3 }));
    const pane = new T.Mesh(new T.BoxGeometry(12.8, 3.4, 30), new T.MeshBasicMaterial({ color: 0xffce91 })); pane.position.y = 1.6; g.add(body, pane); root.add(g); return g; });
  const ships = [[1, 330, 300, 0], [-1, 420, 370, 2.4]].map(([way, r, y, phase]) => { const g = new T.Group();
    const hull = new T.Mesh(new T.SphereGeometry(1, 28, 16), snowy(new T.MeshStandardMaterial({ color: 0x8a9099, roughness: .45, metalness: .5 }))); hull.scale.set(19, 19, 74); g.add(hull);
    for (const rz of [0, Math.PI/2]) { const fin = new T.Mesh(new T.BoxGeometry(46, 1.4, 17), hull.material); fin.position.z = -62; fin.rotation.z = rz; g.add(fin); }
    const cabin = new T.Mesh(new T.BoxGeometry(7, 5, 24), new T.MeshBasicMaterial({ color: 0xffc98a })); cabin.position.set(0, -20, 14); g.add(cabin);
    const s = new T.Mesh(star, new T.MeshBasicMaterial({ color: 0xff3a26 })); s.scale.setScalar(9); s.position.set(way*19.6, 0, 16); s.rotation.y = way*Math.PI/2; g.add(s);
    const ray = new T.Mesh(new T.ConeGeometry(46, 340, 24, 1, true).translate(0, -170, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n,v;void main(){h=-position.y/340.;vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),v)),1.6);gl_FragColor=vec4(vec3(.62,.72,1.)*.13*e*(1.-h)*(1.-h),1.);}' })); ray.position.y = -22; g.add(ray);
    root.add(g); return { g, ray, way, r, y, phase }; });

  // ---- lettering ----
  function sign(text, x, y, z, w, h, ink, back, ry, bright = false) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024*h/w); const g = c.getContext('2d');
    if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.floor(c.height*.78)}px "Microsoft YaHei","PingFang SC",Arial,sans-serif`; g.fillText(text, 512, c.height*.54, 1000);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return plate(map, x, y, z, w, h, ry, bright);
  }
  const rooftop = (text, x, y, z, w, h, ry) => { sign(text, x, y+h/2, z, w, h, '#ff5a3a', null, ry, true); sign(text, x, y+h/2, z-.2*Math.cos(ry), w, h, '#ff5a3a', null, ry+Math.PI, true); };
  rooftop('ЗИМНЯЯ ЗВЕЗДА', -60, 134, -487, 150, 17, 0); rooftop('哈尔滨 — 莫斯科', 180, 126, 530, 150, 18, Math.PI); rooftop('冬 星 机 械 厂', -152.4, 41, 154, 62, 11, Math.PI/2);

  // Garlands on the campus, clock district and industrial perimeter share a single batch.
  const bulbs=new T.MeshBasicMaterial(),frost=new T.MeshBasicMaterial({transparent:true,opacity:.79});
  const festive=[],palette=[0xffbf58,0x52eddd,0xff6864,0xffebbf];
  function garland(x,y,z,width,n){
    for(let i=0;i<=n;i++)
      box(x+width*(i/n-.5),y-4*Math.abs(Math.sin(i/n*3*Math.PI)),z,1.65,1.5,1.6,palette[i%4],bulbs);
  }
  place(108,76,1.38,()=>{
    garland(0,64,19.2,30,18);
    for(const side of [-1,1]){
      garland(side*40,49,14.1,48,29);
      for(let i=0;i<5;i++)add(cone,0x8ef4ff,side*(40+i*5),10,22,3,20+Math.sin(i)*8,3,frost);
    }
  });
  for(const [x,z,a] of [[-60,-487,0],[180,527,Math.PI],[520,-430,-.7],[-640,-300,.9],[700,160,-1.5],[-700,330,1.8]])
    place(x,z,a,()=>{for(let j=0;j<3;j++)garland(0,54+j*23,34,144,48)});
  for(let i=0;i<64;i++){
    const a=i*tau/64;
    for(let k=0;k<8;k++){
      const b=a+k*tau/512;
      box(RX*Math.cos(b),RY-6-9*Math.sin(k*Math.PI/8),RZ*Math.sin(b),2,2,2,palette[(i+k)%4],bulbs);
    }
  }
  // Thin ribbons trail the airships.
  for(const {g} of ships)for(let i=-1;i<=1;i++){
    const trail=new T.Mesh(new T.CylinderGeometry(.5,2,115,5).rotateX(Math.PI/2),
      new T.MeshBasicMaterial({color:palette[i+1],transparent:true,opacity:.55,depthWrite:false}));
    trail.position.set(i*5,0,-127);g.add(trail);festive.push(trail);
  }
  // ---- everything batched ----
  for (const [geo, mats] of batches) for (const [mat, items] of mats) {
    const mesh = new T.InstancedMesh(geo, mat, items.length); items.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
    if(mat===bulbs || mat===frost)festive.push(mesh);
    mesh.castShadow = mat !== glow && mat !== ice && mat !== flats; mesh.receiveShadow = mat !== glow; mesh.frustumCulled = false; root.add(mesh);
  }

  // ---- smoke, snow ----
  const puff = smokeColumns(), flakes = snowfall();
  root.add(puff, flakes);
  function smokeColumns() {
    const N = 90, pos = new Float32Array(N*3), s = new Float32Array(N*2); smoke.forEach(([x, h, z], k) => { for (let i = 0; i < 30; i++) { pos.set([-176+x, h, 148+z], (k*30+i)*3); s.set([i/30, random()], (k*30+i)*2); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('s', new T.BufferAttribute(s, 2));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clock, px: { value: 800 } },
      vertexShader: 'attribute vec2 s;uniform float time,px;varying float a;void main(){float t=fract(s.x+time*.045);vec3 p=position+vec3(t*70.+sin(t*9.+s.y*6.)*6.,t*85.,-t*24.+s.y*8.);a=(1.-t)*smoothstep(0.,.08,t);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(220.,(.006+.034*t)*px/-v.z);}',
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.42,.42,.48),a*.17*(1.-smoothstep(.1,1.,d)));}' })); m.frustumCulled = false; m.renderOrder = 5; return m;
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
  // The festival itself is only built when it is first wanted.
  let show = null;
  function event(on){
    if (on && !show) show = buildFestival({ root, clock, palette, free, campus: [108, 76, 1.38] });
    if (show) show.root.visible = on;
    party.value = +on;
    festive.forEach(m=>m.visible=on);
    cornice.color.set(0xffd496); strip.material.color.set(0xff4326);
    fog.color.set(on ? 0x2a3560 : 0x59607a); fog.density = on ? .62 : .92;
    air.color.set(on ? 0x8fa8ff : 0xa9b9dc); air.groundColor.set(on ? 0x5a3f7c : 0x5a5560); air.intensity = on ? .82 : 1.05;
    town.color.set(on ? 0xff7ad0 : 0xffa873); town.intensity = on ? .9 : .55; moon.intensity = on ? .7 : 1.15;
    snow.material.color.set(on ? 0x6f7cab : 0xb9c2d4);
    ice.emissiveIntensity = 0; flakes.material.uniforms.many.value = on ? .35 : 1;
  }
  event(false);
  const tone = new T.Color();
  return { root, fog, event, get festival() { return show; }, update(t, camera, renderer) {
    clock.value = t;
    sky.position.copy(camera.position).multiplyScalar(1000);
    flakes.material.uniforms.eye.value.copy(camera.position).multiplyScalar(1000);
    if (renderer) { renderer.getDrawingBufferSize(size); flakes.material.uniforms.px.value = puff.material.uniforms.px.value = size.y/(2*Math.tan(camera.fov*Math.PI/360)); }
    if (party.value) {
      show.update(t, camera, flakes.material.uniforms.px.value);
      cornice.color.copy(tone.setHSL((t*.07)%1, .9, .62)); strip.material.color.setHSL((t*.05+.5)%1, 1, .58);
      ice.emissive.setHSL((t*.045)%1, .85, .5); ice.emissiveIntensity = .55+.2*Math.sin(t*1.3);
      town.color.setHSL((t*.045+.5)%1, .8, .68);
    }
    cars.forEach((g, i) => { const u = ((t*.012-i*.0128)%1+1)%1; loop.getPointAt(u, P); loop.getTangentAt(u, Q); g.position.copy(P); g.position.y += 10; g.lookAt(root.localToWorld(Q.multiplyScalar(10).add(g.position))); });
    for (const { g, ray, way, r, y, phase } of ships) { const a = phase+way*t*.021; g.position.set(r*1.15*Math.cos(a), y+6*Math.sin(t*.2+phase), r*.72*Math.sin(a)); g.rotation.y = -a+(way > 0 ? 0 : Math.PI); ray.rotation.set(.35*Math.sin(t*.31+phase), 0, .35*Math.cos(t*.23+phase)); }
  } };
}
