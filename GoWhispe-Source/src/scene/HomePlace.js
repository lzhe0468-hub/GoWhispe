import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/* Home display "On the grid": the real car on the real start line of the chosen circuit.
   The race lighting is tuned for a chase camera. Up close and from the front it glares, so while this view
   is drawn the lights are turned down, and the car gets a shadow and a reflection of its own. */

// Per circuit: camera angle around the car and height; how far lamps, the sky light and the car's own headlight
// are turned down; reflection strength, how much water ripples it and how far behind the car it reaches (the road climbs there); shadow strength.
const LOOKS = {
  coaster: { side: -.68, high: .0029, lamp: .28, sky: .62, head: .1, env: .22, wet: .42, ripple: .25, far: .4, shade: .85, exposure: 1.05 },
  apex_gp: { side: -.68, high: .0029, lamp: .55, sky: .8, head: .1, env: .15, wet: .34, ripple: .3, far: .4, shade: .85, exposure: .86 },
  suzuka_gp: { side: .6, high: .0028, lamp: .62, sky: .7, head: .1, env: .2, wet: .66, ripple: 1, far: .4, shade: .9, exposure: .95 },
  winter: { side: .6, high: .0030, lamp: .6, sky: .8, head: .1, env: .2, wet: .42, ripple: .3, far: .4, shade: .85, exposure: .95 },
  shadow: { side: .6, high: .0031, lamp: .3, sky: 1.05, head: 0, env: .3, wet: .4, ripple: .2, far: .22, shade: .8, exposure: .8 },
};
const AWAY = .0225;     // camera to car
const SPAN = .011;      // half the side of the baked shadow
const TOP = .02;        // height the shadow is looked at from
const LAYER = 5;

// A light that casts a shadow but has no shadow map yet makes the graphics card drop every surface it falls on.
// That is the case in the first picture after a change of circuit. Asks for the missing maps and says whether there are any.
export function missingShadows(scene) {
  let missing = false;
  scene.traverseVisible(l => { if (l.isLight && l.castShadow && l.shadow && !l.shadow.map) { l.shadow.needsUpdate = true; missing = true; } });
  return missing;
}

export function createHomePlace({ renderer, scene, camera, composer, bokehPass, bloomPass, kart }) {
  const X = new THREE.Vector3(), F = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3();
  const v = new THREE.Vector3(), w = new THREE.Vector3(), clear = new THREE.Color();
  const basis = new THREE.Matrix4();

  // ---- Shadow. The car is drawn as a flat silhouette along the light, then blurred once.
  const target = (size) => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
  const flat = [target(512), target(512), target(512)], baked = target(512);
  const ink = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const above = new THREE.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 0, TOP * 2);
  above.layers.set(LAYER);
  const shear = new THREE.Matrix4();
  const soften = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { low: { value: flat[0].texture }, body: { value: flat[1].texture }, thrown: { value: flat[2].texture } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D low,body,thrown;
      float blur(sampler2D map,float size){
        float sum=0.;
        for(int i=0;i<48;i++){float f=float(i)+.5,r=sqrt(f/48.)*size,a=f*2.39996;sum+=texture2D(map,u+r*vec2(cos(a),sin(a))).a;}
        return sum/48.;
      }
      void main(){
        // Tyres and floor touch the road, the body only blocks the sky, the lights throw the long one.
        float light=(1.-.9*blur(low,.014))*(1.-.62*blur(body,.07))*(1.-.7*blur(thrown,.022));
        gl_FragColor=vec4(1.-light);
      }`,
  }));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 2, SPAN * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { map: { value: baked.texture }, strength: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;uniform sampler2D map;uniform float strength;void main(){gl_FragColor=vec4(0.,0.,0.,texture2D(map,u).r*strength);}',
  }));
  shadow.renderOrder = 6;

  // ---- Reflection. The same scene once more, from under the road, at half size.
  const mirrored = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  const under = new THREE.PerspectiveCamera();
  const project = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const LONG = .09;
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(1, LONG), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { map: { value: mirrored.texture }, project: { value: project }, wet: { value: 0 }, wave: { value: 0 }, far: { value: .4 }, eye: { value: new THREE.Vector3() }, width: { value: 1 } },
    vertexShader: `varying vec4 at;varying vec2 u;varying vec3 world;uniform mat4 project;
      void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;at=project*p;u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec4 at;varying vec2 u;varying vec3 world;
      uniform sampler2D map;uniform float wet,width,wave,far;uniform vec3 eye;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 road=vec2(u.x*width,u.y*${LONG / 2});
        vec2 ripple=vec2(n(road*2600.),n(road*2600.+9.))-.5;
        vec2 c=at.xy/at.w+ripple*.006*wave;
        vec3 sum=vec3(0.);float jitter=h(gl_FragCoord.xy);
        // Asphalt smears a reflection up and down far more than sideways.
        for(int i=0;i<10;i++){float k=(float(i)+jitter)/10.-.5;sum+=min(texture2D(map,c+vec2(k*.004*sin(float(i)*4.),k*.03)).rgb,vec3(1.4));}
        float puddle=mix(.62,1.,smoothstep(.35,.62,n(road*420.)));
        float edge=smoothstep(1.,.86,abs(u.x))*smoothstep(u.y<0.?far:.62,u.y<0.?.1:.16,abs(u.y));
        gl_FragColor=vec4(sum/10.,wet*puddle*edge);
      }`,
  }));
  gloss.renderOrder = 5;
  gloss.visible = shadow.visible = false;
  for (const mesh of [gloss, shadow]) { mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; scene.add(mesh); }

  const raceShadow = kart.kartRoot.getObjectByName('Contact shadow');
  let lights;                       // [light, belongs to the car]
  function gather() {
    lights = [];
    scene.traverse((o) => { if (o.isLight) lights.push([o, false]); });
    const own = new Set(); kart.kartRoot.traverse((o) => { if (o.isLight) own.add(o); });
    for (const l of lights) l[1] = own.has(l[0]);
  }

  function bake(side) {
    // Offset of the thrown shadow per unit of height. The lights stand behind the car, so it falls towards the visitor.
    const sx = -.85 * Math.sign(side), sy = -.3;
    const parts = [];
    kart.kartRoot.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent && !o.material.isShaderMaterial) { parts.push(o); o.layers.enable(LAYER); }
    });
    above.position.copy(P).addScaledVector(N, TOP);
    above.up.copy(F); above.lookAt(P); above.updateMatrixWorld();
    const { background, overrideMaterial } = scene;
    scene.background = null; scene.overrideMaterial = ink;
    renderer.setClearColor(0, 0);
    for (const [i, reach] of [[0, .0011], [1, TOP], [2, TOP]]) {
      above.near = TOP - reach; above.far = TOP * 1.5; above.updateProjectionMatrix();
      if (i === 2) {
        shear.identity();
        shear.elements[8] = -sx; shear.elements[9] = -sy; shear.elements[12] = -sx * TOP; shear.elements[13] = -sy * TOP;
        above.projectionMatrix.multiply(shear); above.projectionMatrixInverse.copy(above.projectionMatrix).invert();
      }
      renderer.setRenderTarget(flat[i]); renderer.clear(); renderer.render(scene, above);
    }
    scene.background = background; scene.overrideMaterial = overrideMaterial;
    for (const o of parts) o.layers.disable(LAYER);
    renderer.setRenderTarget(baked); renderer.clear(); soften.render(renderer);
  }

  // three.js' Reflector, reduced to one camera and one plane.
  function reflect() {
    plane.setFromNormalAndCoplanarPoint(N, P);
    const side = 2 * plane.distanceToPoint(camera.position);
    under.position.copy(camera.position).addScaledVector(N, -side);
    camera.getWorldDirection(v).reflect(N).add(under.position);
    under.up.setFromMatrixColumn(camera.matrixWorld, 1).reflect(N);
    under.lookAt(v); under.near = camera.near; under.far = camera.far;
    under.updateMatrixWorld();
    under.projectionMatrix.copy(camera.projectionMatrix);
    project.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    plane.applyMatrix4(under.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = under.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - .00002; e[14] = clip.w;
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
    renderer.setRenderTarget(mirrored); renderer.clear(); renderer.render(scene, under);
  }

  let key = '', settle = 0;
  const size = new THREE.Vector2();
  // before(): lets the caller move the sky and rain along with this camera.
  return function renderPlace(time, state, track, turn, setup, before) {
    const look = LOOKS[track.id];
    P.copy(state.position); N.copy(state.normal); F.copy(state.tangent); X.crossVectors(F, N).normalize();
    lights || gather();

    const wide = camera.aspect > 1.2, fov = camera.fov;
    const a = look.side + turn, across = Math.abs(Math.sin(a)), away = AWAY * (wide ? 1 : 1.12);
    // Seen from the side the camera stands outside the rails, so it looks over them.
    const high = THREE.MathUtils.lerp(look.high, .0092, THREE.MathUtils.smoothstep(across, .66, 1));
    camera.position.copy(P).addScaledVector(F, away * Math.cos(a)).addScaledVector(state.right, away * Math.sin(a)).addScaledVector(N, high);
    v.copy(P).addScaledVector(N, wide ? .0026 : .002);
    camera.up.set(0, 1, 0).lerp(N, .35).normalize(); camera.lookAt(v);
    camera.fov = wide ? 31 : 50; camera.updateProjectionMatrix();
    // Beside the letters on a wide page, above the buttons on a phone.
    if (wide) camera.projectionMatrix.elements[8] -= .2; else if (camera.aspect < .6) camera.projectionMatrix.elements[9] -= .2;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    before?.();

    const had = { exposure: renderer.toneMappingExposure, env: scene.environmentIntensity, auto: renderer.shadowMap.autoUpdate, race: raceShadow.visible };
    const alpha = renderer.getClearAlpha(); renderer.getClearColor(clear);
    const power = lights.map(([l]) => l.intensity);
    raceShadow.visible = false;
    try {
      const now = track.id + JSON.stringify(setup);
      if (now !== key) { key = now; settle = 3; }
      renderer.shadowMap.autoUpdate = false;
      if (settle) { settle--; bake(look.side * Math.sign(state.right.dot(X))); }
      lights.forEach(([l, own]) => { l.intensity *= own ? look.head : l.isHemisphereLight || l.isPointLight ? look.sky : look.lamp; });
      scene.environmentIntensity = look.env;
      renderer.setClearColor(clear, alpha);
      renderer.getDrawingBufferSize(size).multiplyScalar(.5).floor();
      if (mirrored.width !== size.x || mirrored.height !== size.y) mirrored.setSize(size.x, size.y);
      if (missingShadows(scene)) renderer.shadowMap.autoUpdate = true;
      reflect();
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = had.auto;

      const width = track.track_width_m;
      shadow.matrix.copy(basis.makeBasis(X, F, N)).setPosition(v.copy(P).addScaledVector(N, .00004));
      gloss.matrix.copy(basis).scale(w.set(width * .96, 1, 1)).setPosition(v.copy(P).addScaledVector(N, .00003));
      shadow.material.uniforms.strength.value = look.shade;
      gloss.material.uniforms.wet.value = look.wet; gloss.material.uniforms.wave.value = look.ripple; gloss.material.uniforms.far.value = look.far; gloss.material.uniforms.width.value = width / 2;
      gloss.visible = shadow.visible = true;
      renderer.toneMappingExposure = look.exposure;
      bokehPass.enabled = true;
      bokehPass.uniforms.focus.value = away; bokehPass.uniforms.aperture.value = .0038; bokehPass.uniforms.maxblur.value = .0045;
      composer.render();
    } finally {
      gloss.visible = shadow.visible = false;
      raceShadow.visible = had.race;
      lights.forEach(([l], i) => { l.intensity = power[i]; });
      scene.environmentIntensity = had.env;
      renderer.shadowMap.autoUpdate = had.auto;
      renderer.toneMappingExposure = had.exposure;
      renderer.setClearColor(clear, alpha);
      camera.fov = fov; camera.updateProjectionMatrix();
    }
  };
}
