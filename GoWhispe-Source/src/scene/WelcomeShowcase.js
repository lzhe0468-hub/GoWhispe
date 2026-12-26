import { fitAero } from '../physics/Setup.js';
import * as THREE from 'three';
import { createHomeWall } from './HomeWall.js';

// Shared with --stage in grid.css, so the canvas meets the page without a seam.
export const STAGE = 0x1c1d1f;

// Plain studio: one large warm key, a cool-neutral fill and a rim from behind.
function makeStudio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STAGE);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2826, 1.25));
  for (const [color, power, x, y, z] of [[0xfff4e6, 2.7, 2, 4, 3], [0xe6ebf2, 1.5, -3, 2, 2], [0xffffff, 2.2, -1.5, 3, -4]]) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  // Concrete floor: a soft pool of light that fades into the page colour.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { edge: { value: new THREE.Color(STAGE) } },
      vertexShader: `
        varying vec2 floorPos;
        void main(){floorPos=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader: `
        varying vec2 floorPos;
        uniform vec3 edge;
        void main(){
          float r=length(floorPos);
          vec3 col=mix(edge,vec3(.135,.133,.13),exp(-r*r*.2));
          gl_FragColor=vec4(col,.93);
          #include <colorspace_fragment>
        }
      `
    }));
  floor.renderOrder = -10;
  floor.position.y = -.001;
  scene.add(floor);
  // The car's own shadow, just above the floor so it also falls on a road that passes underneath.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;void main(){gl_FragColor=vec4(0.,0.,0.,.72*(1.-smoothstep(.45,1.25,length(p/vec2(.68,1.22)))));}',
  }));
  shade.position.y = .009;
  shade.renderOrder = -4;
  scene.add(shade);
  return { scene, shade };
}

export function createWelcomeShowcase(renderer, kartRoot, tracks, environment) {
  const carSlot = document.getElementById('welcome-car-viewport');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const { scene: carScene, shade } = makeStudio();
  carScene.environment = environment;
  carScene.environmentIntensity = .6;
  const car = kartRoot.clone();
  const lights = [];
  car.traverse((part) => { if (part.isLight) lights.push(part); });
  lights.forEach((light) => light.removeFromParent());
  // The race shadow floats above the road and would darken the foot of each wheel. The studio floor has its own.
  car.getObjectByName('Contact shadow').removeFromParent();
  car.scale.setScalar(97);
  // How far the visitor has turned the car. It sways a little until they do.
  let turned=0,turn=0,drag=null,manual=false;
  carSlot.onpointerdown=e=>{
    carSlot.setPointerCapture(e.pointerId);
    turned=turn;
    manual=true;
    drag=e.clientX;
  };
  carSlot.onpointermove=e=>{
    if(drag===null)return;
    turned+=(e.clientX-drag)*.009;
    drag=e.clientX;
  };
  carSlot.onlostpointercapture=()=>{drag=null};
  carSlot.ondblclick=()=>{turned=0;manual=false};
  carScene.add(car);
  // Reflection shares geometry and materials. Omit transparent decals and FX.
  const reflection=car.clone();
  reflection.scale.y *= -1;
  reflection.traverse(part=>{if(part.material?.transparent)part.visible=false;});
  carScene.add(reflection);

  const carCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  carCamera.position.set(3.4, 2.62, 4.35);
  carCamera.lookAt(0, 0.29, 0);
  const renderWall = createHomeWall(renderer, environment, tracks);

  const size = new THREE.Vector2();
  const clearColor = new THREE.Color();

  // frame: optional element the subject is fitted into while the scene fills the panel.
  function renderPanel(element, scene, camera, horizontalSpan, verticalSpan, frame = element) {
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
    const fit = frame.getBoundingClientRect();
    const halfHeight = Math.max(verticalSpan * height / fit.height, horizontalSpan * height / fit.width) * 0.5;
    const lift = (fit.top + fit.height / 2 - rect.top - rect.height / 2) / height * 2 * halfHeight;
    const side = (fit.left + fit.width / 2 - rect.left - rect.width / 2) / height * 2 * halfHeight;
    camera.left = -halfHeight * aspect - side;
    camera.right = halfHeight * aspect - side;
    camera.top = halfHeight + lift;
    camera.bottom = -halfHeight + lift;
    camera.updateProjectionMatrix();
    renderer.setViewport(x, y, width, height);
    renderer.setScissor(left, bottom, clippedWidth, clippedHeight);
    renderer.render(scene, camera);
  }

  const sway = time => turn = turned + (manual || !time ? 0 : Math.sin(time*.41)*.11);
  // For the display that draws the real car on the grid.
  renderWelcome.turn = elapsedTime => sway(reduceMotion.matches ? 0 : elapsedTime);

  function renderWelcome(trackId, elapsedTime) {
    renderer.getSize(size);
    renderer.getClearColor(clearColor);
    const previousAlpha = renderer.getClearAlpha();
    const previousExposure = renderer.toneMappingExposure;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(STAGE, 1);
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    try {
      if(renderWelcome.lab?.(renderer,reduceMotion.matches?0:elapsedTime))return;
      const time = reduceMotion.matches ? 0 : elapsedTime;
      const view=renderWelcome.studio;
      if(view){
        if(car.parent!==carScene)carScene.add(car,reflection);
        car.rotation.y=reflection.rotation.y=shade.rotation.y=view.angle;
        reflection.visible=!view.side;
        // T is much smaller than the cars, so the garage brings it closer.
        const near=car.getObjectByName('GW-05')?.visible?1.42:1;
        car.scale.setScalar(97*near);reflection.scale.set(97*near,-97*near,97*near);shade.scale.set(near===1?1:.52,1,near===1?1:.92);
        carCamera.position.y=view.side ? .74 : 1.76;
        carCamera.lookAt(0,.29,0);
        renderPanel(view,carScene,carCamera,2.66,1.5);
        reflection.visible=true;
        car.scale.setScalar(97);reflection.scale.set(97,-97,97);shade.scale.set(1,1,1);
        return;
      }
      sway(time);
      renderWall(car,reflection,size,time,trackId,turn);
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
    car.traverse(part=>{if(part.name==='Tail glow')part.visible=false});
    fitAero(reflection,setup);
  };
  renderWelcome.reflection = reflection;
  renderWelcome.preview = car;
  return renderWelcome;
}
