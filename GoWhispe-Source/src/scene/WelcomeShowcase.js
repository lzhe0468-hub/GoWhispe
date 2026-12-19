import { fitAero } from '../physics/Setup.js';
import * as THREE from 'three';

function makeStudio(background) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x232025, 1.16));

  const key = new THREE.DirectionalLight(0xfff1de, 2.24);
  key.position.set(2, 4, 3);
  const fill = new THREE.DirectionalLight(0x9ab5ff, 2.1);
  fill.position.set(-3, 2, -3);
  scene.add(key, fill);
  return scene;
}

// Polar LED strips, radial falloff and anti-aliased grid on the studio floor.
function lightStage(scene, radius, isCar) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),
    new THREE.ShaderMaterial({
      transparent:isCar, depthWrite:!isCar,
      uniforms:{radius:{value:radius},clock:{value:0},car:{value:isCar?1:0}},
      vertexShader:`
        varying vec2 floorPos;
        void main(){floorPos=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 floorPos;
        uniform float radius,clock,car;
        void main(){
          vec2 p=floorPos/radius;
          float r=length(p), a=atan(p.y,p.x);
          float side=smoothstep(-1.,1.,(p.x*.8-p.y*.6));
          vec3 hue=mix(vec3(.72,.012,.55),vec3(.008,.64,1.),side);
          vec2 cells=(p+.5)*8.;
          vec2 grid=abs(fract(cells-.5)-.5)/fwidth(cells);
          float lines=1.-min(1.,min(grid.x,grid.y));
          float ticks=step(.7,fract(a*30.55775));
          float glow=exp(-abs(r-1.)*13.);
          float beam=exp(-abs(r-1.)*170.);
          float sweep=pow(max(0.,cos(a-clock)),12.);
          vec3 col=vec3(.002,.004,.018)+hue*(.042*lines+.087*glow+.005)*exp(-.65*r);
          col+=hue*(.11*exp(-r*r*1.9)+(.32+sweep)*glow+.85*beam);
          col+=vec3(.56,.86,1.)*beam;
          col+=hue*(ticks*.41*step(abs(r-1.065),.016)+.24*exp(-abs(r-.94)*340.));
          col+=hue*.18*exp(-abs(r-1.28)*200.);
          col*=1.-.69*car*(1.-smoothstep(.18,.9,r));
          gl_FragColor=vec4(col,1.-car*.17*(1.-smoothstep(.45,1.,r)));
          #include <colorspace_fragment>
        }
      `
    }));
  floor.renderOrder=-10;
  floor.position.y=-.001;
  scene.add(floor);
  return floor.material.uniforms.clock;
}

function makeTrackModel(track, { roadGeo, supportColumns, startFinishSample: start }, accent) {
  const terrain = new THREE.Group();
  const geometryBounds = new THREE.Box3().setFromBufferAttribute(roadGeo.attributes.position);
  const center = geometryBounds.getCenter(new THREE.Vector3());
  const size = geometryBounds.getSize(new THREE.Vector3());
  const scale = 2.8 / Math.max(size.x, size.z);

  const course = new THREE.Group();
  course.scale.setScalar(scale);
  course.position.set(-center.x * scale, 0.025, -center.z * scale);
  course.add(new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({
    color: 0x5156aa, metalness: 0.22, roughness: 0.68, side: THREE.DoubleSide,
  })));
  course.add(supportColumns.clone());

  const halfWidth = track.track_width_m / 2;
  const edgeMaterial = new THREE.MeshBasicMaterial({ color: accent, toneMapped:false, side: THREE.DoubleSide });
  const point = new THREE.Vector3();
  const right = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (const side of [-1, 1]) {
    const vertices = [];
    const triangles = [];
    for (let index = 0; index <= track.samples.length; index++) {
      const sample = track.samples[index % track.samples.length];
      right.fromArray(sample.right);
      normal.fromArray(sample.normal);
      for (const offset of [halfWidth - 0.0048, halfWidth - 0.00035]) {
        point.fromArray(sample.position).addScaledVector(right, side * offset)
          .addScaledVector(normal, 0.0009);
        vertices.push(point.x, point.y, point.z);
      }
      if (index > 0) {
        const previous = (index - 1) * 2;
        triangles.push(previous, previous + 1, previous + 2, previous + 1, previous + 3, previous + 2);
      }
    }
    const edge = new THREE.BufferGeometry();
    edge.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    edge.setIndex(triangles);
    course.add(new THREE.Mesh(edge, edgeMaterial));
  }

  const gate = new THREE.Group();
  gate.position.fromArray(start.position);
  gate.rotation.y = Math.atan2(start.tangent[0], start.tangent[2]);
  const gateMaterial = new THREE.MeshBasicMaterial({ color: 0xfff5df });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.0023, 0.020, 0.0022), gateMaterial);
    post.position.set(side * (halfWidth + 0.002), 0.010, 0);
    gate.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(track.track_width_m + 0.006, 0.003, 0.0024), gateMaterial);
  beam.position.y = 0.020;
  gate.add(beam);
  course.add(gate);
  terrain.add(course);
  return terrain;
}

export function createWelcomeShowcase(renderer, kartRoot, tracks, environment) {
  const carSlot = document.getElementById('welcome-car-viewport');
  const trackSlot = document.getElementById('welcome-track-viewport');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const carScene = makeStudio(0x06081a);
  carScene.environment = environment;
  carScene.environmentIntensity = .53;
  const carClock=lightStage(carScene,1.21,true);
  for(const side of [-1,1]){
    const light=new THREE.PointLight(side>0?0x19dbff:0xff16ba,6,4);
    light.position.set(1.45*side,1.22,-1.15*side);
    carScene.add(light);
  }
  const car = kartRoot.clone();
  const lights = [];
  car.traverse((part) => { if (part.isLight) lights.push(part); });
  lights.forEach((light) => light.removeFromParent());
  car.scale.setScalar(97);
  let heading=-.36,drag=null,manual=false;
  carSlot.onpointerdown=e=>{
    carSlot.setPointerCapture(e.pointerId);
    heading=car.rotation.y;
    manual=true;
    drag=e.clientX;
  };
  carSlot.onpointermove=e=>{
    if(drag===null)return;
    heading+=(e.clientX-drag)*.009;
    drag=e.clientX;
  };
  carSlot.onlostpointercapture=()=>{drag=null};
  carSlot.ondblclick=()=>{heading=-.36;manual=false};
  carScene.add(car);
  // Reflection shares geometry and materials. Omit transparent decals and FX.
  const reflection=car.clone();
  reflection.scale.y *= -1;
  reflection.traverse(part=>{if(part.material?.transparent)part.visible=false;});
  carScene.add(reflection);

  const trackScene = makeStudio(0x06081a);
  const mapClock=lightStage(trackScene,1.65,false);
  const accents = [0x5ffaff,0xff42b8,0xffcf52];
  const markers = [];
  const models = new Map(tracks.map(({ data, course }, index) => {
    const model = makeTrackModel(data, course, accents[index]);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(.009,16,10),
      new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}));
    model.children[0].add(marker);
    markers.push({model,marker,samples:data.samples});
    trackScene.add(model);
    return [data.id, model];
  }));

  const carCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  carCamera.position.set(3.4, 2.62, 4.35);
  carCamera.lookAt(0, 0.29, 0);
  const trackCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  trackCamera.position.set(1.1, 4.65, 5.2);
  trackCamera.lookAt(0, 0.38, 0);

  const size = new THREE.Vector2();
  const clearColor = new THREE.Color();

  function renderPanel(element, scene, camera, horizontalSpan, verticalSpan) {
    const rect = element.getBoundingClientRect();
    const x = Math.round(rect.left);
    const y = Math.round(size.y - rect.bottom);
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    const left = Math.max(0, x);
    const bottom = Math.max(0, y);
    const clippedWidth = Math.min(size.x, x + width) - left;
    const clippedHeight = Math.min(size.y, y + height) - bottom;
    if (clippedWidth <= 0 || clippedHeight <= 0) return;

    const aspect = width / height;
    const halfHeight = Math.max(verticalSpan, horizontalSpan / aspect) * 0.5;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setViewport(x, y, width, height);
    renderer.setScissor(left, bottom, clippedWidth, clippedHeight);
    renderer.render(scene, camera);
  }

  function renderWelcome(trackId, elapsedTime) {
    renderer.getSize(size);
    renderer.getClearColor(clearColor);
    const previousAlpha = renderer.getClearAlpha();
    const previousExposure = renderer.toneMappingExposure;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x050716, 1);
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    try {
      if(renderWelcome.lab?.(renderer,reduceMotion.matches?0:elapsedTime))return;
      car.rotation.y = heading + (manual || reduceMotion.matches ? 0 : Math.sin(elapsedTime*.41)*.22);
      for (const [id, model] of models) model.visible = id === trackId;
      reflection.rotation.copy(car.rotation);
      const time=reduceMotion.matches?0:elapsedTime;
      carClock.value=mapClock.value=time*.8;
      for(const {model,marker,samples} of markers) if(model.visible){
        const i=Math.floor(time*100)%samples.length;
        marker.position.fromArray(samples[i].position);
        marker.position.y+=.006;
      }
      renderPanel(carSlot, carScene, carCamera, 2.86, 1.75);
      renderPanel(trackSlot, trackScene, trackCamera, 3.5, 2.49);
    } finally {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      renderer.setScissor(0, 0, size.x, size.y);
      renderer.setClearColor(clearColor, previousAlpha);
      renderer.toneMappingExposure = previousExposure;
    }
  };
  renderWelcome.fitAero = setup => {
    fitAero(car,setup);
    // The GT uses the narrow emissive lamp strips baked into its body.
    car.traverse(part=>{if(part.name==='Tail glow')part.visible=setup.car!==2});
    fitAero(reflection,setup);
  };
  renderWelcome.preview = car;
  return renderWelcome;
}
