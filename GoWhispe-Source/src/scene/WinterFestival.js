import * as T from 'three';
import { flutter } from './Effects.js';
import { SITES } from './WinterLandmarks.js';
import { letter } from './Lettering.js';

// The night of the National Day on track 05: big fireworks, searchlights from the roof of the school, a swarm of drones
// that writes in the air, trees of lamps and gold leaf. Millimetres.
// Red into gold and back, once for every whole number.
export const feast = 'vec3 feast(float h){float k=.5+.5*cos(6.28319*h);return mix(vec3(1.,.045,.02),vec3(1.,.55,.10),k*k);}';
const hue = 'vec3 hue(float h){return .5+.5*cos(6.28319*(h+vec3(0.,.33,.67)));}';
export function buildFestival({ root: city, clock, free }) {
  const palette = [0xffbf58, 0xff5a3c, 0xffe2a0, 0xff3a26], root = new T.Group(); root.name = 'Festival'; root.visible = false; city.add(root);
  let seed = 505; const rand = () => ((seed = Math.imul(1664525, seed)+1013904223 >>> 0)/4294967296);
  const tau = Math.PI*2, glowing = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false };

  // ---- Fireworks: each spark is a streak along its own flight. Three kinds: peony, willow, ring.
  const SHELLS = 20, SPARKS = 190, g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position);
  const dir = [], tag = [];
  for (let s = 0; s < SHELLS; s++) for (let k = 0; k < SPARKS; k++) {
    const u = 1-2*(k+.5)/SPARKS, a = k*2.39996, q = Math.sqrt(1-u*u); dir.push(q*Math.cos(a), u, q*Math.sin(a)); tag.push(s, k < 14 ? -1 : 0, rand());
  }
  g.setAttribute('dir', new T.InstancedBufferAttribute(new Float32Array(dir), 3)); g.setAttribute('tag', new T.InstancedBufferAttribute(new Float32Array(tag), 3)); g.instanceCount = SHELLS*SPARKS;
  const fire = new T.Mesh(g, new T.ShaderMaterial({ ...glowing, side: T.DoubleSide, uniforms: { time: clock },
    vertexShader: `attribute vec3 dir,tag;uniform float time;varying vec3 col;varying vec2 q;float h(float x){return fract(sin(x*91.7)*4375.5);}${hue}
      void main(){
        float s=tag.x,beat=5.2+2.*h(s),run=time/beat+h(s+40.),id=floor(run)+s*17.,t=fract(run)*beat;
        float a=6.283*h(id+1.),r=250.+330.*h(id+2.),high=215.+185.*h(id+3.),big=78.+70.*h(id+4.),kind=floor(3.*h(id+5.));
        vec3 mid=vec3(r*1.15*cos(a),high,r*.8*sin(a));float rise=1.15,u=t-rise;q=position.xy*2.;
        vec3 at,vel;float bright,wide=.85;
        if(u<0.){ // on the way up only a few sparks trail behind
          float back=tag.z*.28,f=clamp((t-back)/rise,0.,1.);at=vec3(mid.x,high*(1.-pow(1.-f,2.2)),mid.z);vel=vec3(0.,1.,0.);bright=tag.y<0.?(1.-tag.z)*1.6:0.;col=vec3(1.,.62,.28);
        }else{
          vec3 d=dir;if(kind>1.5){float b=6.283*h(id+7.);d=normalize(vec3(d.x,d.y*.05,d.z));d=vec3(d.x,d.y*cos(b)-d.z*sin(b),d.y*sin(b)+d.z*cos(b));}
          float drag=kind<.5?2.5:kind<1.5?1.55:2.2,e=exp(-drag*u),go=(1.-e)/drag*2.4*big*(.86+.28*tag.z),fall=kind>.5&&kind<1.5?26.:15.;
          at=mid+d*go-vec3(0.,fall*u*u,0.);vel=d*e*2.4*big-vec3(0.,2.*fall*u,0.);
          float life=kind>.5&&kind<1.5?3.1:1.9;bright=smoothstep(0.,.05,u)*pow(max(0.,1.-u/life),1.35);bright*=.7+.5*step(.55,u)*step(.5,fract(tag.z*37.+time*7.));
          vec3 one=hue(h(id+6.)),two=hue(h(id+6.)+.38);col=kind>.5&&kind<1.5?vec3(1.,.66,.26):mix(one,two,smoothstep(.25,1.1,u));col=mix(col,vec3(1.),exp(-u*9.));wide=1.15;
        }
        vec4 m=modelViewMatrix*vec4(at,1.),w=modelViewMatrix*vec4(vel,0.);vec3 al=normalize(w.xyz+vec3(1e-6)),sd=normalize(cross(al,m.xyz));
        float len=wide*1.2+min(15.,length(vel)*.085),px=length(modelViewMatrix[0].xyz);
        m.xyz+=(al*position.y*len+sd*position.x*wide*2.)*px;col*=bright*2.6;if(bright<.004)m.xyz=vec3(0.,0.,9.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'varying vec3 col;varying vec2 q;void main(){float a=exp(-q.x*q.x*4.)*(1.-q.y*q.y);gl_FragColor=vec4(col*a,1.);\n#include <colorspace_fragment>\n}' }));
  fire.frustumCulled = false; fire.renderOrder = 8; fire.name = 'Fireworks'; root.add(fire);

  // ---- Beams from the roof of the main building and from the four corners of the town.
  const cone = new T.CylinderGeometry(1, .07, 1, 20, 1, true).translate(0, .5, 0), beams = [];
  const beamAt = [...[-4, -3, -2, -1, 1, 2, 3, 4].map(k => [SITES.school[0]+k*52, 134, SITES.school[1]-32, k*.13, 760, 34]), [-430, 30, -230, .3, 760, 34], [430, 30, -250, -.3, 760, 34], [-420, 30, 300, .2, 760, 34], [420, 30, 300, -.2, 760, 34]];
  beamAt.forEach(([x, y, z, lean, long, wide], i) => {
    const m = new T.Mesh(cone, new T.ShaderMaterial({ ...glowing, side: T.DoubleSide, uniforms: { time: clock, id: { value: i } }, vertexShader: 'varying float v;varying vec3 n,e;void main(){v=position.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying float v;varying vec3 n,e;uniform float time,id;${feast}void main(){float a=pow(abs(dot(normalize(n),normalize(e))),2.2)*pow(1.-v,1.5)*smoothstep(0.,.02,v)*.34;gl_FragColor=vec4(mix(feast(id*.21+time*.04),vec3(.85,.90,1.),step(.5,fract(id*.5)))*a,1.);\n#include <colorspace_fragment>\n}` }));
    m.position.set(x, y, z); m.scale.set(wide, long, wide); m.renderOrder = 7; m.frustumCulled = false; root.add(m); beams.push([m, lean, i]);
  });

  // ---- Drones. Eight hundred lights that fly from one picture to the next.
  const COUNT = 820, pictures = [];
  const sample = draw => { const c = document.createElement('canvas'); c.width = 300; c.height = 150; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round'; x.translate(150, 75); draw(x);
    const d = x.getImageData(0, 0, 300, 150).data, at = []; for (let v = 0; v < 150; v += 2) for (let u = 0; u < 300; u += 2) if (d[(v*300+u)*4+3] > 120) at.push([u-150, 75-v]);
    const out = []; for (let i = 0; i < COUNT; i++) { const [a, b] = at[Math.floor(i*at.length/COUNT)] ?? [0, 0]; out.push(a, b, 0); } return new Float32Array(out); };
  pictures.push(sample(x => { x.lineWidth = 4; for (let k = 0; k < 6; k++) { x.save(); x.rotate(k*Math.PI/3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -66); for (const s of [-1, 1]) { x.moveTo(0, -30); x.lineTo(s*15, -45); x.moveTo(0, -46); x.lineTo(s*12, -58); } x.stroke(); x.restore(); } }));
  pictures.push(sample(x => letter(x, 'МИР', -110, -58, 220, 116, [['#fff', .8]])));
  pictures.push(sample(x => { x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= 10; i++) { const a = -Math.PI/2+i*Math.PI/5, r = i%2 ? 28 : 68; x[i ? 'lineTo' : 'moveTo'](r*Math.cos(a), r*Math.sin(a)); } x.closePath(); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 72, 0, 7); x.stroke(); }));
  pictures.push(sample(x => { x.font = 'italic 900 58px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GoWhispe', 0, 4); }));
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pictures[0].slice(), 3)); pictures.forEach((a, i) => sg.setAttribute('p'+i, new T.BufferAttribute(a, 3)));
  const swarm = new T.Points(sg, new T.ShaderMaterial({ ...glowing, uniforms: { time: clock, px: { value: 800 }, side: { value: new T.Vector3(1, 0, 0) } },
    vertexShader: `attribute vec3 p0,p1,p2,p3;uniform float time,px;uniform vec3 side;varying vec3 col;${feast}float h(float x){return fract(sin(x*12.9)*4375.5);}
      void main(){float id=float(gl_VertexID),run=time/9.,k=mod(floor(run),4.),f=smoothstep(.0,.30,fract(run)-.06*h(id));vec3 a=k<.5?p3:k<1.5?p0:k<2.5?p1:p2,b=k<.5?p0:k<1.5?p1:k<2.5?p2:p3;
        vec3 q=mix(a,b,f);float fly=sin(f*3.14159);q.z+=fly*(h(id+3.)-.5)*120.;q.xy+=fly*vec2(h(id+5.)-.5,h(id+7.)-.5)*50.+vec2(sin(time*.8+id),cos(time*.7+id*1.7))*.25;
        vec3 w=vec3(108.,470.,-420.)+side*q.x*1.55+vec3(0.,q.y*1.55,0.)+cross(side,vec3(0.,1.,0.))*q.z;
        col=mix(feast(k*.5+q.x*.004+time*.05),vec3(1.,.93,.80),.30)*(.8+.35*sin(time*3.+id));vec4 m=modelViewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(.0034*px/-m.z,2.2,9.);}`,
    fragmentShader: 'varying vec3 col;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col*(exp(-d*d*5.)*1.7),1.);\n#include <colorspace_fragment>\n}' }));
  swarm.frustumCulled = false; swarm.name = 'Drones'; root.add(swarm);

  // ---- Trees of lights in the snow.
  const at = [], dye = [], c = new T.Color();
  for (let n = 0, tries = 0; n < 46 && tries < 2000; tries++) {
    const x = -500+1000*rand(), z = -330+620*rand(); if (!free(x, z, 14)) continue; n++;
    const high = 32+22*rand(), wide = high*.30, own = palette[n%palette.length];
    for (let k = 0; k < 150; k++) { const v = k/150, a = k*.62, r = wide*(1-v); at.push(x+r*Math.cos(a), 3+high*v, z+r*Math.sin(a)); c.set(k%5 ? own : 0xfff2d0); dye.push(c.r, c.g, c.b); }
    for (let k = 0; k < 12; k++) { at.push(x, 3+high+1.5, z); dye.push(1, .85, .4); }
  }
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(at, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(dye, 3));
  const trees = new T.Points(tg, new T.ShaderMaterial({ ...glowing, vertexColors: true, uniforms: { time: clock, px: { value: 800 } }, vertexShader: 'uniform float time,px;varying vec3 col;void main(){float id=float(gl_VertexID);col=color*(.45+.9*step(.35,fract(sin(id*7.7)*91.+time*.6)));vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(.0021*px/-m.z,1.4,11.);}', fragmentShader: 'varying vec3 col;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col*(exp(-d*d*4.)*1.5),1.);\n#include <colorspace_fragment>\n}' }));
  trees.frustumCulled = false; root.add(trees);

  const foil = flutter(root, clock, { count: 620, box: 330, size: [.6, 1.25], colours: [0xffd25e, 0xff3a26, 0xffb040, 0xfff0c8], speed: 14, wind: [10, 6], glow: .7, seed: 12, near: 11 }); foil.mesh.visible = true;
  return { root, update(t, camera, px) {
    foil.follow(camera); swarm.material.uniforms.px.value = trees.material.uniforms.px.value = px;
    // The pictures always face whoever looks at them.
    swarm.material.uniforms.side.value.set(-(camera.position.z+.42), 0, camera.position.x-.108).normalize().multiplyScalar(-1);
    for (const [m, lean, i] of beams) m.rotation.set(.34*Math.sin(t*.37+i*.6), 0, lean+.30*Math.sin(t*.29+i*1.1), 'YXZ');
  } };
}
