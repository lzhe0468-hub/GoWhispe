import {sceneEvents} from './scene/SceneEvents.js';
import { createDroneView } from './DroneView.js';
import { buildDeskLife } from './scene/DeskLife.js';
import { buildRainCity } from './scene/RainCity.js';
import { buildGulfCity } from './scene/GulfCity.js';
import { buildSnowPeaks } from './scene/SnowPeaks.js';
import { buildWinterCity } from './scene/WinterCity.js';
import { carve } from './scene/carve.js';
import tibetanURL from './textures/tibetan.webp?url&inline';
import milkywayURL from './textures/milkyway.webp?url&inline';
import prototypeURL from '../models/GW-02.glb?url&inline';
import formulaURL from '../models/GW-01.glb?url&inline';
import hybridURL from '../models/GW-03.glb?url&inline';
import sharkURL from '../models/GW-04.glb?url&inline';
import cocoonURL from '../models/GW-05.glb?url&inline';
import { createBike } from './scene/Cocoon.js';
import './grid.css';
import './testlog.css'; // test log
import { installTestLog } from './TestLog.js'; // test log
import wordmark from '../brand/GoWhispe.svg?inline';
import icon from '../brand/GoWhispe-icon.svg?inline';
import { initLanguage, onLanguageChange, t } from './i18n.js';
import { installFinish } from './Finish.js';
import { createGarage } from './Garage.js';
import { installSettings, effectsChannel } from './Settings.js';
import { createHomePlace, missingShadows } from './scene/HomePlace.js';
import { createBestLapGhost } from './BestLapGhost.js';
import { KMH, WARNING } from './physics/Cars.js';
import { punch } from './physics/Drift.js';
import { createRushView } from './RushView.js';

import { BASIC_KMH } from './physics/Basic.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { buildProceduralDeskDiorama } from './scene/DeskDioramaBuilder.js';
import { buildCoasterTrack } from './scene/CoasterTrackBuilder.js';
import {
  buildShadowSplineData,
  buildWinterSplineData,
  buildApexGpSplineData,
  buildSuzukaGpSplineData,
  TRACK_CATALOG,
} from './scene/TrackPresets.js';
import { buildMicroKart } from './scene/MicroKartBuilder.js';
import { createWelcomeShowcase } from './scene/WelcomeShowcase.js';
import { themes, applyTheme, mix, alpha } from './theme.js';
import { buildGoldenHourAtmosphere } from './scene/GoldenHourAtmosphere.js';
import { buildRoomEnvironment } from './scene/RoomEnvironmentBuilder.js';
import { createKartPhysicsController } from './physics/KartPhysicsController.js';
import { createWebAudioSynth } from './audio/WebAudioSynth.js';
import { createRaceMusic } from './audio/RaceMusic.js';

async function initApp() {
  for (const logo of document.querySelectorAll('.gw-logo')) logo.src=wordmark;
  const favicon=document.createElement('link');
  favicon.rel='icon';
  favicon.href=icon;
  document.head.append(favicon);
  initLanguage();
  const options = installSettings();
  const container = document.getElementById('canvas-container');

  // -------------------------------------------------------------------------
  // 1. THREE.JS SCENE, RENDERER & ACES FILMIC + UNREAL BLOOM POST-PROCESSING
  // -------------------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x181312);
  scene.fog = new THREE.FogExp2(0x181312, 0.018);

  const camera = new THREE.PerspectiveCamera(
    41.5,
    window.innerWidth / window.innerHeight,
    0.0018,
    12.0
  );
  let baseFov = 41.5;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const urlParams = new URLSearchParams(window.location.search);
  const isScreenshotUrl = urlParams.get('screenshot') === '1';
  const isScreenshotMode = isScreenshotUrl;

  // Immediately initialize Welcome Button warmup state & grab keyboard focus into the iframe
  // so pressing Enter never triggers a parent-frame toolbar Reload button or flashes prematurely
  const earlyBtnWelcomeStart = document.getElementById('btn-welcome-start');
  const earlyWelcomeStartText = document.getElementById('welcome-start-text');
  const earlyWelcomeEnterKbd = document.getElementById('welcome-enter-kbd');
  const earlyWelcomeProgressFill = document.getElementById('welcome-btn-progress-fill');
  if (!isScreenshotMode && earlyBtnWelcomeStart) {
    earlyBtnWelcomeStart.classList.add('is-warming-up');
    if (earlyWelcomeProgressFill) earlyWelcomeProgressFill.style.width = '8%';
    if (earlyWelcomeStartText) earlyWelcomeStartText.textContent = 'PREPARING CIRCUIT...';
    if (earlyWelcomeEnterKbd) earlyWelcomeEnterKbd.textContent = '8%';
    try {
      window.focus();
      earlyBtnWelcomeStart.focus({ preventScroll: true });
    } catch (_e) {
      // Ignore cross-origin focus restrictions
    }
  }

  const pixelRatio = isScreenshotUrl ? 1.0 : Math.min(window.devicePixelRatio, 2.0);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.68 + 0.08 * 1.15;
  container.appendChild(renderer.domElement);

  // Subtle 1-time PMREM studio environment so dark metallic/satin surfaces (monitor, BoYata, G915) have crisp reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.08;

  const composer = new EffectComposer(renderer);
  const rtSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  composer.renderTarget1.depthTexture = new THREE.DepthTexture(rtSize.x, rtSize.y, THREE.FloatType);
  composer.renderTarget2.depthTexture = new THREE.DepthTexture(rtSize.x, rtSize.y, THREE.FloatType);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bokehPass = new BokehPass(scene, camera, {
    focus: 0.12,
    aperture: 0.0065 * 0.35,
    maxblur: 0.0045 * 0.35,
  });
  const unusedDepthTarget = bokehPass._renderTargetDepth || bokehPass.renderTargetDepth;
  if (unusedDepthTarget) {
    unusedDepthTarget.dispose();
  }
  bokehPass.setSize = function (width, height) {
    this.materialBokeh.uniforms['aspect'].value = width / height;
  };

  // Single-pass hardware-depth BokehPass with a 25-tap Golden-Angle Vogel Spiral disc kernel:
  // - Reads hardware DepthTexture directly (DEPTH_PACKING = 0 -> zero MeshDepthMaterial geometry pass)
  // - Single render target pass (no extra downsample pass or dual-sampler branching)
  // - Uniform disc coverage at 40% fewer texture fetches than the stock 41-tap concentric ring shader
  bokehPass.materialBokeh.defines.DEPTH_PACKING = 0;
  bokehPass.materialBokeh.fragmentShader = /* glsl */ `
    #include <common>
    varying vec2 vUv;
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float maxblur;
    uniform float aperture;
    uniform float nearClip;
    uniform float farClip;
    uniform float focus;
    uniform float aspect;
    #include <packing>

    float getDepth( const in vec2 screenPosition ) {
      return texture2D( tDepth, screenPosition ).x;
    }

    float getViewZ( const in float depth ) {
      #if PERSPECTIVE_CAMERA == 1
        return perspectiveDepthToViewZ( depth, nearClip, farClip );
      #else
        return orthographicDepthToViewZ( depth, nearClip, farClip );
      #endif
    }

    void main() {
      vec2 aspectcorrect = vec2( 1.0, aspect );
      float viewZ = getViewZ( getDepth( vUv ) );
      float rawFactor = focus + viewZ;
      // Keep a generous crystal-sharp focal band (>= ±11mm in macro close-ups) so the entire 13mm
      // kart body, wheels, and helmet stay 100% tack-sharp while background props melt into bokeh
      float deadzone = max( 0.011, focus * 0.095 );
      float absDiff = max( 0.0, abs( rawFactor ) - deadzone );
      // Relative optical circle-of-confusion scaling so close-up macro shots (focus ~ 0.06m) and
      // wide shots (focus ~ 0.50m) both transition smoothly without sudden foreground clipping
      float normScale = 1.0 / max( 0.22, focus * 1.15 );
      float signedFactor = sign( rawFactor ) * absDiff * ( 0.42 + 0.16 * normScale );
      vec2 dofblur = vec2( clamp( signedFactor * aperture, -maxblur, maxblur ) );
      vec2 radius = dofblur * aspectcorrect;

      vec4 col = texture2D( tColor, vUv );
      float centerBlurMag = abs( dofblur.x );
      if ( centerBlurMag < 0.00020 ) {
        gl_FragColor = vec4( col.rgb, 1.0 );
        return;
      }

      // 48-point Golden-Angle Vogel spiral with depth-aware foreground occlusion protection
      // so sharp foreground objects (like the car) never bleed blurry halos onto the background behind them
      float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float thetaJitter = ( ign - 0.5 ) * 0.45;
      float cj = cos( thetaJitter );
      float sj = sin( thetaJitter );
      mat2 rotMat = mat2( cj, -sj, sj, cj );

      vec4 acc = col;
      float totalWeight = 1.0;
      for ( int i = 1; i <= 48; i++ ) {
        float fi = float( i );
        float r = sqrt( fi / 48.5 );
        float theta = fi * 2.39996323;
        vec2 offset = rotMat * ( vec2( cos( theta ), sin( theta ) ) * r );
        vec2 sampleUv = vUv + offset * radius;
        float sampleViewZ = getViewZ( getDepth( sampleUv ) );
        float sampleDiff = max( 0.0, abs( focus + sampleViewZ ) - deadzone );

        // Prevent background pixels from sampling sharp closer foreground pixels across depth edges
        float fgReject = ( sampleViewZ > viewZ + 0.006 )
          ? smoothstep( 0.0, max( 0.008, absDiff * 0.55 ), sampleDiff )
          : 1.0;
        float w = ( 1.0 - 0.26 * r * r ) * fgReject;
        acc += texture2D( tColor, sampleUv ) * w;
        totalWeight += w;
      }

      gl_FragColor = vec4( acc.rgb / totalWeight, 1.0 );
    }
  `;
  bokehPass.materialBokeh.needsUpdate = true;

  composer.addPass(bokehPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.06, // strength (crisp glow for night scene LEDs, cyan mousepad & under-track strips)
    0.22, // radius
    1.15  // threshold (only HDR embers/LEDs > 1.15 bloom — prevents white helmet halo!)
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const fxaaPass = new ShaderPass(FXAAShader);
  const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  fxaaPass.material.uniforms['resolution'].value.set(1.0 / drawSize.x, 1.0 / drawSize.y);
  composer.addPass(fxaaPass);

  // -------------------------------------------------------------------------
  // 2. LOAD THE DESK MANIFEST AND CLASSIC TRACK
  // -------------------------------------------------------------------------
  const embeddedSceneData = document.getElementById('gowhispe-scene-data');
  const isStandalone = Boolean(embeddedSceneData);
  const [manifest, splineData1] = embeddedSceneData
    ? JSON.parse(embeddedSceneData.textContent)
    : await Promise.all([
        fetch('/assets/data/desk_manifest.json').then((response) => response.json()),
        fetch('/assets/data/track_spline.json').then((response) => response.json()),
      ]);
  splineData1.id = splineData1.id || 'coaster';
  const splineData2 = buildApexGpSplineData();
  const shadowData = buildShadowSplineData();
  const winterData = buildWinterSplineData();
  const splineData3 = buildSuzukaGpSplineData();

  let activeTrackId = 'coaster';
  let activeSplineData = splineData1;

  // Sector lookup map
  const sectorNames = {};
  function updateSectorNames(sp) {
    for (const key of Object.keys(sectorNames)) {
      delete sectorNames[key];
    }
    for (const sec of sp.sectors || []) {
      sectorNames[sec.id] = sec.name;
    }
  }
  updateSectorNames(activeSplineData);

  // -------------------------------------------------------------------------
  // 3. BUILD WARM NIGHT-TIME ATMOSPHERE, DESK MONUMENTS, COASTER TRACKS, 1:87 KART & BEDROOM
  // -------------------------------------------------------------------------
  const settings = {
    sunIntensity: 0.0,
    sunbeamIntensity: 0.0,
    lampIntensity: 1.15,
    trackGlowIntensity: 1.00,
    micGlowIntensity: 0.85,
    bloomStrength: 0.06,
    dofStrength: 0.35,
    toneMappingExposure: 0.68 + 0.08 * 1.15,
    showDustMotes: false,
  };
  scene.environmentIntensity = 0.08 + 0.55 * settings.sunIntensity;

  const atmosphere = buildGoldenHourAtmosphere(scene);
  const diorama = buildProceduralDeskDiorama(manifest);
  const deskCat = diorama.root.getObjectByName('ginger_cat_figurine');
  const originalCatPosition = deskCat.position.toArray();
  const catFocus = new THREE.Vector3(-0.158, 0.068, -0.118);
  scene.add(diorama.root);
  if (diorama.nightGlowGroup) {
    scene.add(diorama.nightGlowGroup);
  }

  const roomEnv = buildRoomEnvironment(scene, settings);
  scene.add(roomEnv.roomRoot);

  const coaster1 = buildCoasterTrack(splineData1, diorama.root);
  const deskLife = buildDeskLife(splineData1); // sketch book, bricks, figures and tools round track 01
  scene.add(deskLife.root);
  scene.add(coaster1.trackGroup);
  if (coaster1.underTrackLedGroup) {
    scene.add(coaster1.underTrackLedGroup);
  }
  scene.add(coaster1.debugGroup);

  const coaster2 = buildCoasterTrack(splineData2);
  coaster2.trackGroup.visible = false;
  if (coaster2.underTrackLedGroup) {
    coaster2.underTrackLedGroup.visible = false;
  }
  coaster2.debugGroup.visible = false;
  scene.add(coaster2.trackGroup);
  if (coaster2.underTrackLedGroup) {
    scene.add(coaster2.underTrackLedGroup);
  }
  scene.add(coaster2.debugGroup);

  const coaster3 = buildCoasterTrack(splineData3);
  coaster3.trackGroup.visible = false;
  if (coaster3.underTrackLedGroup) {
    coaster3.underTrackLedGroup.visible = false;
  }
  coaster3.debugGroup.visible = false;
  scene.add(coaster3.trackGroup);
  if (coaster3.underTrackLedGroup) {
    scene.add(coaster3.underTrackLedGroup);
  }
  scene.add(coaster3.debugGroup);

  const deskFog = scene.fog;
  const gulfFog = new THREE.FogExp2(0xe59780,.49);
  const rainFog = new THREE.FogExp2(0x285362,1.74);
  let gulfCity, rainCity, snowPeaks, winterCity, winterCourse; // 05 is built when it is first chosen
  // Tracks with a world of their own. Only 01 stands on the desk.
  const isCityTrack=()=>activeTrackId!=='coaster';
  const shadowCourse = buildCoasterTrack(shadowData);
  shadowCourse.trackGroup.visible = false;
  if (shadowCourse.underTrackLedGroup) {
    shadowCourse.underTrackLedGroup.visible = false;
  }
  shadowCourse.debugGroup.visible = false;
  scene.add(shadowCourse.trackGroup);
  if (shadowCourse.underTrackLedGroup) {
    scene.add(shadowCourse.underTrackLedGroup);
  }
  scene.add(shadowCourse.debugGroup);

  // Restore primary glow field after building Track 2 & Track 3
  if (coaster1.activateGlowField) {
    coaster1.activateGlowField();
  }
  let activeCoaster = coaster1;
  let holding = null; // set while the shaders of the chosen place are not ready
  // The light under the track. In the storm of 04 the sea would only show its colours.
  const ledGlow=()=>(settings.trackGlowIntensity??1)*(activeTrackId==='shadow'&&gulfCity?.alert.value ? .22 : 1);
  let deskGlbScene = null;

  // The standalone build carries the GLB as a data URL, including its materials.
  const formula = await new GLTFLoader().loadAsync(formulaURL);
  const endurance=await new GLTFLoader().loadAsync(prototypeURL);
  const hybrid = await new GLTFLoader().loadAsync(hybridURL);
  const shark = await new GLTFLoader().loadAsync(sharkURL);
  const cocoon = await new GLTFLoader().loadAsync(cocoonURL);
  const microKart = buildMicroKart(formula.scene,endurance.scene,hybrid.scene,shark.scene,cocoon.scene);
  microKart.kartRoot.scale.setScalar(0.38);
  scene.add(microKart.kartRoot);
  const renderWelcome = createWelcomeShowcase(renderer, microKart.kartRoot, [
    { data: splineData1, course: coaster1 },
    { data: splineData2, course: coaster2 },
    { data: splineData3, course: coaster3 },
    { data: shadowData, course: shadowCourse },
    { data: winterData },
  ], scene.environment);

  // Dedicated post-Bokeh scene for 3D Drift & Boost Sparks so airborne sparks
  // flying off the edge of the track in front of distant background walls use
  // their OWN 3D view-space depth (mvPosition.z) rather than being blurred by
  // the background wall's depth in readBuffer.depthTexture!
  const sparkScene = new THREE.Scene();
  sparkScene.add(microKart.sparkPoints);

  // ZERO-GEOMETRY-PASS BOKEHPASS RENDER:
  // Because RenderPass already renders the opaque scene with a hardware DepthTexture attached to
  // readBuffer.depthTexture (and transparent sunbeams/dust/sparks/AO decals have depthWrite: false),
  // BokehPass reads readBuffer.depthTexture directly without re-rendering any 3D meshes!
  const renderBokehFullscreenQuad = (pass, rendererArg, mat) => {
    const fsQuad = pass._fsQuad || pass.fsQuad;
    if (fsQuad) {
      fsQuad.material = mat;
      fsQuad.render(rendererArg);
    } else if (pass.quad2 && pass.scene2 && pass.camera2) {
      pass.quad2.material = mat;
      rendererArg.render(pass.scene2, pass.camera2);
    }
  };

  bokehPass.render = function (rendererArg, writeBuffer, readBuffer /*, deltaTime, maskActive */) {
    this.uniforms['tColor'].value = readBuffer.texture;
    this.uniforms['tDepth'].value = readBuffer.depthTexture;
    this.uniforms['nearClip'].value = this.camera.near;
    this.uniforms['farClip'].value = this.camera.far;

    if (this.renderToScreen) {
      rendererArg.setRenderTarget(null);
      renderBokehFullscreenQuad(this, rendererArg, this.materialBokeh);
    } else {
      rendererArg.setRenderTarget(writeBuffer);
      if (this.clear) rendererArg.clear();
      renderBokehFullscreenQuad(this, rendererArg, this.materialBokeh);
    }

    if (microKart && microKart.sparkPoints && microKart.sparkPoints.visible) {
      const sMat = microKart.sparkPoints.material;
      if (sMat && sMat.uniforms) {
        sMat.uniforms.tSceneDepth.value = readBuffer.depthTexture;
        sMat.uniforms.uNearClip.value = this.camera.near;
        sMat.uniforms.uFarClip.value = this.camera.far;
        sMat.uniforms.uFocus.value = this.uniforms['focus'].value;
        sMat.uniforms.uAperture.value = this.uniforms['aperture'].value;
        sMat.uniforms.uMaxBlur.value = this.uniforms['maxblur'].value;
        sMat.uniforms.uResolution.value.set(
            readBuffer.width, readBuffer.height);
      }
      const prevAutoClear = rendererArg.autoClear;
      rendererArg.autoClear = false;
      rendererArg.render(sparkScene, this.camera);
      rendererArg.autoClear = prevAutoClear;
    }
  };

  // Helper to free GPU geometry buffers of hidden procedural fallback groups once a GLB replaces them
  function disposeGroupGeometries(group) {
    if (!group) return;
    group.traverse((child) => {
      if (child.isMesh && child.geometry) {
        child.geometry.dispose();
      }
    });
  }

  // Optional GLB Loader (Hybrid Architecture: seamlessly loads GLBs if/when present)
  const gltfLoader = new GLTFLoader();
  const loadedGlbStatus = {
    desk: false,
    room: false,
  };
  const loadingGlbInProgress = {
    desk: false,
    room: false,
  };
  const glbContainerGroup = new THREE.Group();
  glbContainerGroup.name = 'LoadedGLBAssetsGroup';
  scene.add(glbContainerGroup);

  // Keep room furniture available to both racing cameras.
  const highPolyRoomFurnitureNodes = [];

  function syncRoomVisibility() {
    for (const node of highPolyRoomFurnitureNodes) {
      node.visible = true;
    }
    if (roomEnv.roomContactAoGroup) {
      roomEnv.roomContactAoGroup.visible = true;
    }
    if (roomEnv.edisonPointLight) {
      roomEnv.edisonPointLight.visible = true;
    }
    if (atmosphere.godRayCurtainGroup) {
      atmosphere.godRayCurtainGroup.visible = false;
    }
  }

  function updateGlbBadge() {
    const badge = document.getElementById('glb-status-badge');
    if (!badge) return;
    const count =
      (loadedGlbStatus.desk ? 1 : 0) +
      (loadedGlbStatus.room ? 1 : 0);
    if (count === 2) {
      badge.textContent = '2/2 GLB + HYBRID SHADERS ACTIVE';
    } else if (count > 0) {
      badge.textContent = `${count}/2 GLB + PROCEDURAL HYBRID`;
    } else {
      badge.textContent = 'HYBRID PROCEDURAL + GLB READY';
    }
  }

  let activeCameraMode = 1; // Default: 1:150 Low Chase Cam
  let glbPollInterval = null;
  const settledGlbStatus = {
    desk: false,
    room: false,
  };
  const glbDownloadProgress = {
    desk: 0.0,
    room: 0.0,
  };
  const expectedGlbBytes = {
    desk: 4185040,
    room: 4537988,
  };
  let isCircuitReady = isScreenshotMode;
  let pendingRaceStartAfterWarmup = false;
  let onCircuitWarmupProgressCallback = null;
  let onCircuitReadyCallback = null;

  const texPropNames = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'lightMap',
    'bumpMap',
    'envMap',
  ];
  const initializedTextures = new Set();

  function tryInitTex(tex) {
    if (tex && tex.isTexture && !initializedTextures.has(tex)) {
      initializedTextures.add(tex);
      try {
        renderer.initTexture(tex);
      } catch (_e) {
        // Ignore fallback texture init warnings
      }
    }
  }

  function initObjectTextures(rootObj) {
    if (isScreenshotMode || !rootObj) return;
    rootObj.traverse((obj) => {
      if (!obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const prop of texPropNames) {
          if (mat[prop]) tryInitTex(mat[prop]);
        }
        if (mat.uniforms) {
          for (const uKey of Object.keys(mat.uniforms)) {
            const uVal = mat.uniforms[uKey] && mat.uniforms[uKey].value;
            if (uVal && uVal.isTexture) tryInitTex(uVal);
          }
        }
      }
    });
  }

  /**
   * Forces WebGL to upload all textures, vertex/index buffers (VBOs/IBOs), and compile + link
   * all active shader variants across all 360° sectors of the desk & room using a single
   * lightweight 64x64 off-screen render pass with frustum culling temporarily disabled.
   * Restores 100.0% of scene/camera state so Lap 1 has zero stutters and zero GPU spike.
   */
  function warmUpSceneOnGpu() {
    if (isScreenshotMode) return;
    let warmupTarget = null;
    try {
      if (scene.environment) {
        tryInitTex(scene.environment);
      }

      // Temporarily reveal race-time dynamic meshes (F1 start light pods, boost exhaust cones,
      // drift/boost sparks) so their shaders & VBOs are resident before Lap 1 begins
      const prevSparkVis = microKart.sparkPoints ? microKart.sparkPoints.visible : true;
      if (microKart.sparkPoints) {
        microKart.sparkPoints.visible = true;
      }

      const tempShownObjects = [];
      if (microKart.chassisGroup) {
        microKart.chassisGroup.traverse((c) => {
          if (c.userData && c.userData.jetMat && !c.visible) {
            tempShownObjects.push(c);
            c.visible = true;
          }
        });
      }
      if (atmosphere.godRayCurtainGroup && !atmosphere.godRayCurtainGroup.visible) {
        tempShownObjects.push(atmosphere.godRayCurtainGroup);
        atmosphere.godRayCurtainGroup.visible = true;
      }
      const isCountdownCurrentlyActive =
        typeof f1CountdownState !== 'undefined' && f1CountdownState && f1CountdownState.active;
      if (activeCoaster.setF1StartLights && !isCountdownCurrentlyActive) {
        activeCoaster.setF1StartLights(5);
      }

      if (!coaster2.trackGroup.visible) {
        tempShownObjects.push(coaster2.trackGroup);
        coaster2.trackGroup.visible = true;
      }
      if (coaster2.underTrackLedGroup && !coaster2.underTrackLedGroup.visible) {
        tempShownObjects.push(coaster2.underTrackLedGroup);
        coaster2.underTrackLedGroup.visible = true;
      }
      if (!coaster3.trackGroup.visible) {
        tempShownObjects.push(coaster3.trackGroup);
        coaster3.trackGroup.visible = true;
      }
      if (coaster3.underTrackLedGroup && !coaster3.underTrackLedGroup.visible) {
        tempShownObjects.push(coaster3.underTrackLedGroup);
        coaster3.underTrackLedGroup.visible = true;
      }

      const savedFrustumCulled = new Map();
      const prepareActiveTree = (rootObj) => {
        if (!rootObj || !rootObj.visible) return;
        savedFrustumCulled.set(rootObj, rootObj.frustumCulled);
        rootObj.frustumCulled = false;

        if (rootObj.material) {
          const mats = Array.isArray(rootObj.material) ? rootObj.material : [rootObj.material];
          for (const mat of mats) {
            if (!mat) continue;
            for (const prop of texPropNames) {
              if (mat[prop]) tryInitTex(mat[prop]);
            }
            if (mat.uniforms) {
              for (const uKey of Object.keys(mat.uniforms)) {
                const uVal = mat.uniforms[uKey] && mat.uniforms[uKey].value;
                if (uVal && uVal.isTexture) tryInitTex(uVal);
              }
            }
          }
        }

        if (rootObj.children) {
          for (let i = 0; i < rootObj.children.length; i++) {
            prepareActiveTree(rootObj.children[i]);
          }
        }
      };

      prepareActiveTree(scene);
      prepareActiveTree(sparkScene);

      const prevTarget = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      const prevLampShadowUpdate = atmosphere.lampKeyLight
        ? atmosphere.lampKeyLight.shadow.needsUpdate
        : false;
      const prevSunShadowUpdate = atmosphere.sunLight
        ? atmosphere.sunLight.shadow.needsUpdate
        : false;
      if (atmosphere.lampKeyLight) atmosphere.lampKeyLight.shadow.needsUpdate = false;
      if (atmosphere.sunLight) atmosphere.sunLight.shadow.needsUpdate = false;

      // Single 64x64 off-screen draw pass with frustumCulled=false compiles all visible shaders
      // and uploads all VBOs/IBOs across 360° with negligible fragment cost
      missingShadows(scene); // without its shadow map every surface would be refused
      warmupTarget = new THREE.WebGLRenderTarget(64, 64);
      renderer.setRenderTarget(warmupTarget);
      renderer.autoClear = true;
      renderer.render(scene, camera);

      if (
        microKart.sparkPoints &&
        microKart.sparkPoints.material &&
        microKart.sparkPoints.material.uniforms
      ) {
        const sMat = microKart.sparkPoints.material;
        const prevDepthTex = sMat.uniforms.tSceneDepth.value;
        sMat.uniforms.tSceneDepth.value = composer.renderTarget2.depthTexture;
        sMat.uniforms.uNearClip.value = camera.near;
        sMat.uniforms.uFarClip.value = camera.far;
        sMat.uniforms.uFocus.value = 0.12;
        sMat.uniforms.uAperture.value = 0.002;
        sMat.uniforms.uMaxBlur.value = 0.002;
        renderer.autoClear = false;
        renderer.render(sparkScene, camera);
        sMat.uniforms.tSceneDepth.value = prevDepthTex;
      }

      // Restore all saved states so the visible scene is 100.0% untouched
      for (const [obj, wasCulled] of savedFrustumCulled.entries()) {
        obj.frustumCulled = wasCulled;
      }
      for (const obj of tempShownObjects) {
        obj.visible = false;
      }
      if (microKart.sparkPoints) {
        microKart.sparkPoints.visible = prevSparkVis;
      }
      if (activeCoaster.setF1StartLights && !isCountdownCurrentlyActive) {
        activeCoaster.setF1StartLights(0);
      }
      syncRoomVisibility();

      if (atmosphere.lampKeyLight) {
        atmosphere.lampKeyLight.shadow.needsUpdate = prevLampShadowUpdate || true;
      }
      if (atmosphere.sunLight) {
        atmosphere.sunLight.shadow.needsUpdate = prevSunShadowUpdate;
      }

      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(prevTarget);
    } catch (err) {
      console.warn('GPU warmup warning:', err);
    } finally {
      if (warmupTarget) {
        warmupTarget.dispose();
      }
    }
  }

  function notifyWarmupProgress() {
    if (onCircuitWarmupProgressCallback) {
      onCircuitWarmupProgressCallback();
    }
  }

  function checkCircuitReady() {
    if (isCircuitReady) return;
    if (
      settledGlbStatus.desk &&
      settledGlbStatus.room
    ) {
      warmUpSceneOnGpu();
      isCircuitReady = true;
      if (onCircuitReadyCallback) {
        onCircuitReadyCallback();
      }
    }
  }

  const REMOTE_GLB_BASE_URL = 'https://www.gstatic.com/aistudio/starter-apps/desk-racer/models';
  const PROXY_GLB_BASE_URL = '/api/gstatic-models';
  const ASSETS_GLB_BASE_URL = '/assets/models';

  function tryLoadGlbAsset(fileName, key, onLoaded) {
    if (loadedGlbStatus[key] || loadingGlbInProgress[key]) return;
    loadingGlbInProgress[key] = true;

    const candidateUrls = [
      `${ASSETS_GLB_BASE_URL}/${fileName}`,
      `${PROXY_GLB_BASE_URL}/${fileName}`,
      `${REMOTE_GLB_BASE_URL}/${fileName}`,
    ];

    const handleLoaded = (gltf) => {
      loadingGlbInProgress[key] = false;
      if (loadedGlbStatus[key]) return;
      loadedGlbStatus[key] = true;
      settledGlbStatus[key] = true;
      glbDownloadProgress[key] = 1.0;
      gltf.scene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = key !== 'room' && key !== 'kart';
          child.receiveShadow = key !== 'kart';
        }
      });
      try {
        onLoaded(gltf.scene);
        initObjectTextures(gltf.scene);
      } catch (err) {
        console.error(`GLB onLoaded warning for ${key}:`, err);
      }
      if (atmosphere.requestShadowMapUpdate) {
        atmosphere.requestShadowMapUpdate();
      }
      updateGlbBadge();
      notifyWarmupProgress();
      if (
        loadedGlbStatus.desk &&
        loadedGlbStatus.room
      ) {
        if (glbPollInterval) {
          clearInterval(glbPollInterval);
          glbPollInterval = null;
        }
      }
      if (isCircuitReady) {
        // If the user started early before this GLB settled, warm up the newly added GLB now
        warmUpSceneOnGpu();
      } else {
        checkCircuitReady();
      }
    };

    const handleProgress = (xhr) => {
      if (xhr && xhr.loaded > 0) {
        const totalBytes = xhr.total > 0 ? xhr.total : (expectedGlbBytes[key] || 4000000);
        glbDownloadProgress[key] = Math.min(0.95, xhr.loaded / totalBytes);
        notifyWarmupProgress();
      }
    };

    const loadFromCandidateIndex = (idx) => {
      if (idx >= candidateUrls.length) {
        console.warn(`GLB load fallback for ${key}`);
        loadingGlbInProgress[key] = false;
        settledGlbStatus[key] = true;
        glbDownloadProgress[key] = 1.0;
        notifyWarmupProgress();
        checkCircuitReady();
        return;
      }
      gltfLoader.load(
        candidateUrls[idx],
        handleLoaded,
        handleProgress,
        () => loadFromCandidateIndex(idx + 1)
      );
    };

    loadFromCandidateIndex(0);
  }

  function checkAndLoadGlbModels() {
    tryLoadGlbAsset('desk_props.glb', 'desk', (glbScene) => {
      if (diorama.calibrateDeskPropsGlb) {
        diorama.calibrateDeskPropsGlb(glbScene);
      }
      if (diorama.updateLightingMaterials) {
        diorama.updateLightingMaterials(settings.sunIntensity ?? 0.0, settings.lampIntensity ?? 1.15);
      }
      deskGlbScene?.removeFromParent();
      deskGlbScene = glbScene;
      glbScene.visible = activeTrackId !== 'coaster' && !isCityTrack();
      diorama.root.visible = !isCityTrack() && !glbScene.visible;
      glbContainerGroup.add(glbScene);
    });
    tryLoadGlbAsset('room_environment.glb', 'room', (glbScene) => {
      if (roomEnv.calibrateRoomEnvironmentGlb) {
        roomEnv.calibrateRoomEnvironmentGlb(glbScene);
      }
      if (roomEnv.updateRoomLighting) {
        roomEnv.updateRoomLighting(settings.sunIntensity ?? 0.0, settings.lampIntensity ?? 1.15);
      }
      highPolyRoomFurnitureNodes.length = 0;
      glbScene.traverse((child) => {
        if (child.isMesh) {
          child.frustumCulled = true;
          if (child.geometry) {
            child.geometry.computeBoundingSphere();
          }
        }
        const n = (child.name || '').toLowerCase();
        if (
          n.includes('upholsteredbed') ||
          n.includes('boucledeskchair') ||
          n.includes('walnutdresser') ||
          n.includes('bedroomdoor')
        ) {
          highPolyRoomFurnitureNodes.push(child);
        }
      });
      roomEnv.proceduralRoomGroup.visible = false;
      disposeGroupGeometries(roomEnv.proceduralRoomGroup);
      glbContainerGroup.add(glbScene);
      syncRoomVisibility();
    });
  }

  const audioSynth = createWebAudioSynth();
  const music = createRaceMusic(() => !audioSynth.isMuted());
  options.bindSound('set-music', music);
  options.bindSound('set-effects', effectsChannel(audioSynth));
  if (!isStandalone) {
    checkAndLoadGlbModels();
    glbPollInterval = setInterval(checkAndLoadGlbModels, 10000);

    // If an optional model stalls, start with the built-in meshes.
    setTimeout(() => {
      if (!isCircuitReady) {
        settledGlbStatus.desk = true;
        settledGlbStatus.room = true;
        checkCircuitReady();
      }
    }, 15000);
  }

  // -------------------------------------------------------------------------
  // 4. INITIALIZE RAPIER3D WORLD & 60FPS BANKED COASTER VEHICLE CONTROLLER
  // -------------------------------------------------------------------------
  const physics = await createKartPhysicsController(
    activeSplineData,
    manifest,
    activeCoaster.roadGeo
  );

  if (urlParams.has('probe')) window.__physics = physics; // for scripted test rides
  const nitroHUD = createGarage(physics,microKart,renderWelcome,scene.environment,cancelF1StartCountdown);
  // Basic is the driving of v2.0, Pro has corner limits. Remembered on this device, Basic for a first visit.
  const levelKey='gowhispe.mode.v1';
  try{physics.setBasic(localStorage.getItem(levelKey)!=='pro')}catch{physics.setBasic(true)}
  // Laps of the two modes cannot be compared. Basic goes on with the v2.0 records, Pro has its own.
  // Separate the revised T8 layout records from earlier layouts.
  const recordId=()=> (physics.state.basic?'':'v21.') + (physics.state.setup.car===1?'':`gw0${physics.state.setup.car}.`) +
    (activeTrackId==='shadow'?'shadow.v5':activeTrackId);
  // Each world has a second face: always, never, or now and then during a race.
  const events=window.gwScene=sceneEvents(id=>{if(id===activeTrackId)hold(id)}); // a surprise that was just built
  options.bindEvents(events);
  const ghost = createBestLapGhost(microKart, document.querySelectorAll('.ghost-switch'), recordId(), physics.state);
  scene.add(ghost.mesh);
  installFinish(microKart.kartRoot,renderWelcome);
  const bike = createBike(microKart.kartRoot.getObjectByName('GW-05'), scene, microKart.kartRoot); // T
  const testLog = installTestLog({tracks:TRACK_CATALOG,state:physics.state,trackId:()=>activeTrackId,after:document.getElementById('track-menu'),circuit:()=>({data:activeSplineData,road:activeCoaster.roadGeo}),bestLap:()=>ghost.best}); // test log
  const levelButtons=document.querySelectorAll('[data-level]');
  function showLevel(){
    const {basic}=physics.state;
    for(const b of levelButtons)b.setAttribute('aria-pressed',String((b.dataset.level==='basic')===basic));
    document.getElementById('level-note').textContent=t(basic?'Hold W and steer':'Lift or brake for corners');
  }
  onLanguageChange(showLevel);
  showLevel();
  for(const button of levelButtons){
    button.onclick=()=>{
      const basic=button.dataset.level==='basic';
      if(basic===physics.state.basic)return;
      try{localStorage.setItem(levelKey,button.dataset.level)}catch{ /* private window */ }
      physics.setAutopilot(false);
      cancelF1StartCountdown();
      hideFinishOverlay();
      hideLapSplit();
      physics.setBasic(basic);
      nitroHUD.refreshMode();
      keepGrid();
      ghost.select(recordId(),physics.state);
      showLevel();
      showCarFacts();
    };
  }
  for(const button of document.querySelectorAll('[data-car]')){
    button.onclick=()=>{
      if(physics.state.setup.car===+button.dataset.car)return;
      nitroHUD.selectCar(+button.dataset.car);
      ghost.select(recordId(),physics.state);
      showCarFacts();
    };
  }
  // Three live facts under the car: its record here and its current setup.
  function showCarFacts(){
    const {setup,basic}=physics.state, {cd,load}=basic?setup.basic:setup, lap=ghost.best;
    document.getElementById('fact-lap').textContent=lap?lap.time.toFixed(2)+' s':'—';
    // T has no wings to report on. Its two parts are the drift tyre and the nitrous.
    const two=setup.car===5;
    document.getElementById('name-cd').textContent=t(two?'Rear friction':'Drag Cd');
    document.getElementById('name-cl').textContent=t(two?'Nitrous':'Downforce −Cl');
    document.getElementById('fact-cd').textContent=two?setup.rearFriction+'%':cd.toFixed(3);
    document.getElementById('fact-cl').textContent=two?setup.duration.toFixed(1)+' s':load.toFixed(3);
  }
  document.addEventListener('homechange',showCarFacts);
  onLanguageChange(showCarFacts);
  showCarFacts();

  // The home page may be opened in the middle of a race. It always shows the car on the grid.
  let grid;
  function keepGrid(){
    const st=physics.state;
    grid={...st,position:st.position.clone(),quaternion:st.quaternion.clone(),tangent:st.tangent.clone(),right:st.right.clone(),normal:st.normal.clone()};
  }
  keepGrid();

  let camShakeTimer = 0.0;
  let camShakeIntensity = 0.0;

  if (physics.onRailImpact) {
    physics.onRailImpact((severity = 0.7) => {
      testLog.hit(); // test log
      audioSynth.playRailImpact(severity);
      camShakeTimer = 0.18;
      camShakeIntensity = THREE.MathUtils.clamp(severity, 0.35, 1.0);
    });
  }

  // -------------------------------------------------------------------------
  // 5. CHASE AND COCKPIT CAMERAS
  // -------------------------------------------------------------------------
  const camCurrentUp = new THREE.Vector3(0, 1, 0);
  const camForward = new THREE.Vector3();

  const visorOverlay = document.getElementById('helmet-visor-overlay');
  const hudBrandLogo = document.getElementById('hud-brand-logo');
  const camButtons = document.querySelectorAll('.cam-pill');
  const _camDesiredPos = new THREE.Vector3();
  const _camDesiredLook = new THREE.Vector3();
  const _camBlendedUp = new THREE.Vector3();

  syncRoomVisibility();
  if (urlParams.get('hidelogo') === '1') hudBrandLogo?.classList.add('hidden');

  function setCameraMode(mode) {
    if (mode !== 1 && mode !== 2) return;
    activeCameraMode = mode;
    microKart.setCockpitRoadOnly?.(mode === 2);
    camButtons.forEach((btn) => {
      const selected = Number(btn.dataset.cam) === mode;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
    visorOverlay?.classList.add('hidden');
  }

  camButtons.forEach((btn) => {
    btn.addEventListener('click', () => { setCameraMode(Number(btn.dataset.cam)); options.keepView(activeCameraMode); });
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && !e.target.readOnly) return;
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

    if (e.key === '1' || e.key === '2') {
      setCameraMode(Number(e.key));
      options.keepView(activeCameraMode);
    } else if (e.code === 'KeyM') {
      const on = audioSynth.toggle();
      updateAudioButtonUI(on);
    }
  });

  // T sits lower and closer. The view swings a little with the slide, widens on speed/nitro for sprint rush, and from inside the world tilts with the lean.
  // The nitrous view follows the push itself: a full tank hits hard and fades as the pressure drops. kick is the first shove.
  const bikeView = { swing: 0, pull: 0, fov: 0, kick: 0, shake: 0, sprayed: false, up: new THREE.Vector3() };
  const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function updateBikeCamera(dt, elapsedTime, st, inside, shakeRight, shakeUp) {
    const ease = (rate) => (isScreenshotMode ? 1 : 1 - Math.exp(-dt * rate)), lean = st.lean?.angle ?? 0;
    const push = punch(st), boosting = push > 0, calm = calmMotion.matches;
    if (st.spraying && !bikeView.sprayed && !calm) bikeView.kick = Math.max(bikeView.kick, push);
    bikeView.sprayed = st.spraying;
    bikeView.kick *= Math.exp(-dt * 4.5);
    bikeView.shake = calm || !st.spraying ? 0 : (Math.sin(elapsedTime * 71) + .6 * Math.sin(elapsedTime * 113)) * Math.max(0, push - .6);
    const speedRatio = Math.min(1.4, Math.abs(st.speed) / Math.max(0.05, st.topSpeed || 0.15));
    const speedFov = Math.max(0, speedRatio - 0.55) * 3.5;
    const boostFov = (inside ? 7.5 : 6) * push + (inside ? 4 : 3) * bikeView.kick;
    const targetFovOffset = Math.min(inside ? 15 : 12, speedFov + boostFov);
    bikeView.swing += ((st.driftAngle || 0) * (inside ? .38 : .30) - bikeView.swing) * ease(5);
    bikeView.pull += (push - bikeView.pull) * ease(boosting ? 8 : 3.5);
    bikeView.fov += (targetFovOffset - bikeView.fov) * ease(boosting ? 8 : 3.5);
    if (Math.abs(camera.fov - (baseFov + bikeView.fov)) > 0.02) {
      camera.fov = baseFov + bikeView.fov;
      camera.updateProjectionMatrix();
    }
    camForward.applyAxisAngle(st.normal, bikeView.swing).normalize();
    camera.up.copy(st.normal);
    if (inside) {
      camera.position.copy(st.position).addScaledVector(camForward, .0008).addScaledVector(st.normal, .0030 + st.hopHeight * .38)
        .addScaledVector(st.right, Math.sin(lean) * .0011 + shakeRight).addScaledVector(st.normal, shakeUp);
      _camDesiredLook.copy(camera.position).addScaledVector(camForward, .03).addScaledVector(st.normal, -.0010 + .0007 * bikeView.pull); // the nose comes up with the push
      bikeView.up.copy(st.normal).applyAxisAngle(camForward, lean * .62);
    } else {
      camera.position.copy(st.position).addScaledVector(camForward, -.0112 - .0014 * bikeView.pull - .0008 * bikeView.kick).addScaledVector(st.normal, .0045 - .0002 * bikeView.pull + st.hopHeight * .38)
        .addScaledVector(st.right, shakeRight).addScaledVector(st.normal, shakeUp);
      _camDesiredLook.copy(st.position).addScaledVector(camForward, .014).addScaledVector(st.normal, .0015 + st.hopHeight * .22);
      bikeView.up.set(0, .5, 0).addScaledVector(st.normal, .5).normalize().applyAxisAngle(camForward, lean * .16);
    }
    camCurrentUp.lerp(bikeView.up, ease(inside ? 14 : 12)).normalize();
    camera.up.copy(camCurrentUp);
    camera.lookAt(_camDesiredLook);
  }

  const rush = createRushView(); // G, H, O and S: the view follows speed, nitrous and brakes
  let tailView = 0; // G and H: the view follows a tail that steps out a little
  function updateCamera(dt, elapsedTime, st) {
    // Compute kart-anchored forward unit vector directly from C2-smoothed st.tangent + 40% of st.headingYaw
    // (both already smoothed in KartPhysicsController.js) so the camera and kart have ZERO phase desync!
    camForward
      .copy(st.tangent)
      .applyAxisAngle(st.normal, (st.headingYaw || 0.0) * 0.40)
      .normalize();
    const tailWant = !bike.on && st.tailOut > .2 && !calmMotion.matches ? (st.driftAngle || 0) * .42 * st.tailOut : 0;
    tailView += (tailWant - tailView) * (isScreenshotMode ? 1 : 1 - Math.exp(-dt * 7));
    if (!bike.on && Math.abs(tailView) > 1e-4) camForward.applyAxisAngle(st.normal, tailView).normalize();
    // Subtle 1P guardrail impact camera shake (±0.8mm decayed over 0.18s)
    let shakeRight = 0.0;
    let shakeUp = 0.0;
    if (camShakeTimer > 0.0 && !isScreenshotMode) {
      camShakeTimer = Math.max(0.0, camShakeTimer - dt);
      const shakeDecay = (camShakeTimer / 0.18) * camShakeIntensity;
      shakeRight = Math.sin(elapsedTime * 95.0) * 0.0008 * shakeDecay;
      shakeUp = Math.cos(elapsedTime * 125.0) * 0.0008 * shakeDecay;
    }

    if (bike.on) return updateBikeCamera(dt, elapsedTime, st, activeCameraMode === 2, shakeRight, shakeUp);
    bikeView.fov = bikeView.pull = bikeView.kick = 0;
    rush.step(dt, st, { inside: activeCameraMode === 2, calm: calmMotion.matches, still: isScreenshotMode });
    if (Math.abs(camera.fov - (baseFov + rush.fov)) > 0.01) {
      camera.fov = baseFov + rush.fov;
      camera.updateProjectionMatrix();
    }
    if (activeCameraMode === 1) {
      // Chase view: 19.8 mm behind and 7.4 mm above at rest. With speed it comes lower and wider, see RushView.js.
      _camDesiredPos
        .copy(st.position)
        .addScaledVector(camForward, -0.0198 - rush.back)
        .addScaledVector(st.normal, 0.0074 - rush.low + st.hopHeight * 0.38);
      if (shakeRight !== 0.0 || shakeUp !== 0.0) {
        _camDesiredPos
          .addScaledVector(st.right, shakeRight)
          .addScaledVector(st.normal, shakeUp);
      }

      _camDesiredLook
        .copy(st.position)
        .addScaledVector(camForward, 0.018 + 0.004 * rush.rush)
        .addScaledVector(st.normal, 0.0016 + 0.0003 * rush.rush + st.hopHeight * 0.22);

      const smoothUp = isScreenshotMode ? 1.0 : 1.0 - Math.exp(-dt * 16.0);
      _camBlendedUp
        .set(0, 0.58, 0)
        .addScaledVector(st.normal, 0.42)
        .normalize()
        .applyAxisAngle(camForward, rush.roll); // leans a little into the bend
      camCurrentUp.lerp(_camBlendedUp, smoothUp).normalize();

      camera.up.copy(camCurrentUp);
      camera.position.copy(_camDesiredPos);
      camera.lookAt(_camDesiredLook);
    } else {
      // 1:150 N-Scale Pure Road Cockpit POV Cam (41.5° FOV, positioned at +2.2mm forward in front of the helmet visor
      // and 3.4mm above track surface, looking 32mm ahead and 2.6mm up — kart mesh hidden so only the road is visible!)
      _camDesiredPos
        .copy(st.position)
        .addScaledVector(camForward, 0.0022)
        .addScaledVector(st.normal, 0.0034 + st.hopHeight * 0.38);
      if (shakeRight !== 0.0 || shakeUp !== 0.0) {
        _camDesiredPos
          .addScaledVector(st.right, shakeRight)
          .addScaledVector(st.normal, shakeUp);
      }
      _camDesiredLook
        .copy(st.position)
        .addScaledVector(camForward, 0.032)
        .addScaledVector(st.normal, 0.0026 + 0.0006 * rush.pull);

      const smoothVisor = isScreenshotMode ? 1.0 : 1.0 - Math.exp(-dt * 24.0);
      camCurrentUp.lerp(_camBlendedUp.copy(st.normal).applyAxisAngle(camForward, rush.roll), smoothVisor).normalize();

      camera.up.copy(camCurrentUp);
      camera.position.copy(_camDesiredPos);
      camera.lookAt(_camDesiredLook);
    }
  }

  // -------------------------------------------------------------------------
  // 6. HUD TELEMETRY BINDINGS, TWEAKER CONTROLS & 2D SPLINE RADAR
  // -------------------------------------------------------------------------

  // Autopilot & Audio buttons
  const btnAutopilot = document.getElementById('btn-toggle-autopilot');
  const txtAutopilot = document.getElementById('autopilot-btn-text');
  const elDriveMode = document.getElementById('hud-drive-mode');

  function syncAutopilotUI(isAuto) {
    if (btnAutopilot) btnAutopilot.classList.toggle('autopilot-active', isAuto);
    if (txtAutopilot) {
      txtAutopilot.textContent = isAuto ? 'AI Coaster Cruise: ON' : 'Manual WASD Racing';
    }
    if (elDriveMode) {
      elDriveMode.textContent = isAuto
        ? 'COASTER AUTOPILOT'
        : 'MANUAL DRIVE — PRESS W / UP TO ACCELERATE';
      elDriveMode.classList.toggle('manual', !isAuto);
    }
  }

  physics.onModeChange(syncAutopilotUI);
  syncAutopilotUI(physics.state.autopilot);
  if (btnAutopilot) {
    btnAutopilot.addEventListener('click', () => {
      physics.setAutopilot(!physics.state.autopilot);
    });
  }

  const btnAudio = document.getElementById('btn-toggle-audio');
  const txtAudio = document.getElementById('audio-btn-text');
  const chkEngineAudio = document.getElementById('chk-engine-audio');
  const btnMuteSound = document.getElementById('btn-mute-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  function updateAudioButtonUI(on) {
    music.update();
    const enabled = Boolean(on);
    if (btnAudio) btnAudio.classList.toggle('autopilot-active', enabled);
    if (txtAudio)
      txtAudio.textContent = enabled ? 'Engine Audio: ON' : 'Engine Audio: OFF';
    if (chkEngineAudio) chkEngineAudio.checked = enabled;
    if (btnMuteSound) {
      btnMuteSound.classList.toggle('is-muted', !enabled);
      btnMuteSound.setAttribute('aria-pressed', enabled ? 'false' : 'true');
      btnMuteSound.title = t(enabled ? 'Mute Sound' : 'Unmute Sound');
    }
    if (iconSoundOn) iconSoundOn.classList.toggle('hidden', !enabled);
    if (iconSoundOff) iconSoundOff.classList.toggle('hidden', enabled);
  }
  if (btnAudio) {
    btnAudio.addEventListener('click', () => {
      const on = audioSynth.toggle();
      updateAudioButtonUI(on);
    });
  }
  if (btnMuteSound) {
    btnMuteSound.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = audioSynth.toggle();
      updateAudioButtonUI(on);
      btnMuteSound.blur();
    });
  }
  if (chkEngineAudio) {
    chkEngineAudio.addEventListener('change', (e) => {
      const on = audioSynth.setEnabled(e.target.checked);
      updateAudioButtonUI(on);
    });
  }

  // Sector Teleport Buttons (①-⑥)
  document.querySelectorAll('.tp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.sector);
      physics.teleportToSector(sec);
    });
  });

  // Collapsible Top-Right Settings Popover (Toggled with Escape key)
  const btnSettingsCog = document.getElementById('btn-settings-cog');
  const settingsPopover = document.getElementById('settings-popover');
  if (settingsPopover) {
    if (btnSettingsCog) {
      btnSettingsCog.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = settingsPopover.classList.toggle('hidden');
        btnSettingsCog.classList.toggle('active', !isHidden);
      });
    }

    window.addEventListener('pointerdown', (e) => {
      if (
        !settingsPopover.classList.contains('hidden') &&
        !settingsPopover.contains(e.target) &&
        (!btnSettingsCog || !btnSettingsCog.contains(e.target))
      ) {
        settingsPopover.classList.add('hidden');
        if (btnSettingsCog) btnSettingsCog.classList.remove('active');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        const isHidden = settingsPopover.classList.toggle('hidden');
        if (btnSettingsCog) btnSettingsCog.classList.toggle('active', !isHidden);
      }
    });
  }

  // Tweaker Sliders
  const sliderSun = document.getElementById('slider-sunbeams');
  const valSun = document.getElementById('val-sunbeams');
  if (sliderSun) {
    sliderSun.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      settings.sunIntensity = v;
      settings.sunbeamIntensity = v;
      scene.environmentIntensity = 0.08 + 0.55 * v;
      settings.toneMappingExposure = 0.68 + 0.08 * settings.lampIntensity + 0.14 * v;
      renderer.toneMappingExposure = settings.toneMappingExposure;
      if (valSun) valSun.textContent = `${v.toFixed(2)}x`;
      if (diorama.updateLightingMaterials) {
        diorama.updateLightingMaterials(v, settings.lampIntensity);
      }
      if (roomEnv.updateRoomLighting) {
        roomEnv.updateRoomLighting(v, settings.lampIntensity);
      }
    });
  }

  const sliderLamp = document.getElementById('slider-lamplight');
  const valLamp = document.getElementById('val-lamplight');
  if (sliderLamp) {
    sliderLamp.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      settings.lampIntensity = v;
      settings.toneMappingExposure = 0.68 + 0.08 * v + 0.14 * settings.sunIntensity;
      renderer.toneMappingExposure = settings.toneMappingExposure;
      if (valLamp) valLamp.textContent = `${v.toFixed(2)}x`;
      if (diorama.updateLightingMaterials) {
        diorama.updateLightingMaterials(settings.sunIntensity, v);
      }
      if (roomEnv.updateRoomLighting) {
        roomEnv.updateRoomLighting(settings.sunIntensity, v);
      }
    });
  }

  const sliderTrackGlow = document.getElementById('slider-trackglow');
  const valTrackGlow = document.getElementById('val-trackglow');
  if (sliderTrackGlow) {
    sliderTrackGlow.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      settings.trackGlowIntensity = v;
      if (valTrackGlow) valTrackGlow.textContent = `${v.toFixed(2)}x`;
      if (activeCoaster.updateUnderTrackLed) {
        activeCoaster.updateUnderTrackLed(clock.getElapsedTime(), v);
      }
    });
  }

  const sliderMic = document.getElementById('slider-micglow');
  const valMic = document.getElementById('val-micglow');
  if (sliderMic) {
    sliderMic.addEventListener('input', (e) => {
      settings.micGlowIntensity = parseFloat(e.target.value);
      if (valMic) valMic.textContent = `${settings.micGlowIntensity.toFixed(2)}x`;
      if (diorama.glbMicLedMaterials) {
        for (const m of diorama.glbMicLedMaterials) {
          m.emissiveIntensity = 1.15 * settings.micGlowIntensity;
        }
      } else if (diorama.micBlueLedRing) {
        diorama.micBlueLedRing.material.emissiveIntensity = 1.15 * settings.micGlowIntensity;
      }
    });
  }

  const sliderBloom = document.getElementById('slider-bloom');
  const valBloom = document.getElementById('val-bloom');
  if (sliderBloom) {
    sliderBloom.addEventListener('input', (e) => {
      settings.bloomStrength = parseFloat(e.target.value);
      bloomPass.strength = settings.bloomStrength;
      if (valBloom) valBloom.textContent = settings.bloomStrength.toFixed(2);
    });
  }

  const sliderFireLight = document.getElementById('slider-firelight');
  const valFireLight = document.getElementById('val-firelight');
  if (sliderFireLight) {
    sliderFireLight.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      if (microKart && typeof microKart.setFireLightMultiplier === 'function') {
        microKart.setFireLightMultiplier(v, true);
      }
      if (valFireLight) valFireLight.textContent = `${v.toFixed(2)}x`;
    });
  }

  const sliderDof = document.getElementById('slider-dof');
  const valDof = document.getElementById('val-dof');
  if (sliderDof) {
    sliderDof.addEventListener('input', (e) => {
      settings.dofStrength = parseFloat(e.target.value);
      if (valDof) valDof.textContent = `${settings.dofStrength.toFixed(2)}x`;
      bokehPass.enabled = settings.dofStrength > 0.01;
    });
  }

  const sliderSpeed = document.getElementById('slider-topspeed');
  const valSpeed = document.getElementById('val-topspeed');
  if (sliderSpeed) {
    sliderSpeed.addEventListener('input', (e) => {
      physics.state.topSpeedMultiplier = parseFloat(e.target.value);
      if (valSpeed) valSpeed.textContent = `${physics.state.topSpeedMultiplier.toFixed(2)}x`;
    });
  }

  const chkDebug = document.getElementById('chk-spline-debug');
  if (chkDebug) {
    chkDebug.addEventListener('change', (e) => {
      activeCoaster.debugGroup.visible = e.target.checked;
    });
  }

  const chkDust = document.getElementById('chk-dust-motes');
  if (chkDust) {
    chkDust.addEventListener('change', (e) => {
      settings.showDustMotes = e.target.checked;
    });
  }

  const chkHideLogo = document.getElementById('chk-hide-logo');
  const elBrandLogo = document.getElementById('hud-brand-logo');
  if (chkHideLogo && elBrandLogo) {
    if (urlParams.get('hidelogo') === '1') {
      chkHideLogo.checked = true;
      elBrandLogo.classList.add('hidden');
    }
    chkHideLogo.addEventListener('change', (e) => {
      elBrandLogo.classList.toggle('hidden', e.target.checked);
    });
  }

  const chkDofNearest = document.getElementById('chk-dof-nearest');
  settings.dofFocusNearest = urlParams.get('doffocus') === 'nearest';
  if (chkDofNearest) {
    chkDofNearest.checked = settings.dofFocusNearest;
    chkDofNearest.addEventListener('change', (e) => {
      settings.dofFocusNearest = e.target.checked;
    });
  }

  const btnReloadGlb = document.getElementById('btn-reload-glb');
  if (btnReloadGlb) {
    btnReloadGlb.addEventListener('click', () => {
      loadedGlbStatus.desk = false;
      loadedGlbStatus.room = false;
      checkAndLoadGlbModels();
    });
  }

  // Initialize Sleek Angled 18-Segment Speedometer Bar (6 left-riser ticks + 12 upper-bar ticks)
  const ticksGroup = document.getElementById('speedo-ticks-group');
  const speedoCasing = document.getElementById('speedo-bar-casing');
  const speedoSegEls = [];

  if (ticksGroup) {
    // Outer knee vertex K = (66, 36)
    const kx = 66.0;
    const ky = 36.0;
    // Left riser unit step (6 steps from bottom-left up-right to knee K)
    const ux = 7.2;
    const uy = -10.8;
    // Upper bar unit step (12 steps from knee K up-right across above speed digits & KM/H)
    const vx = 16.4;
    const vy = -2.25;
    // Shared inward thickness offset vector at the knee so riser and top bar meet at an exact miter edge
    const wx = 10.5;
    const wy = 11.2;

    if (speedoCasing) {
      const c0x = kx - 6.28 * ux - 2.4;
      const c0y = ky - 6.28 * uy + 2.2;
      const c1x = kx - 1.6;
      const c1y = ky - 2.8;
      const c2x = kx + 12.22 * vx + 2.8;
      const c2y = ky + 12.22 * vy - 2.6;
      const c3x = kx + 12.22 * vx + wx + 3.2;
      const c3y = ky + 12.22 * vy + wy + 2.2;
      const c4x = kx + wx + 2.0;
      const c4y = ky + wy + 2.4;
      const c5x = kx - 6.28 * ux + wx + 0.4;
      const c5y = ky - 6.28 * uy + wy + 2.8;
      speedoCasing.setAttribute(
        'points',
        `${c0x.toFixed(1)},${c0y.toFixed(1)} ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${c3x.toFixed(1)},${c3y.toFixed(1)} ${c4x.toFixed(1)},${c4y.toFixed(1)} ${c5x.toFixed(1)},${c5y.toFixed(1)}`
      );
    }

    let svgMarkup = '';
    const pad = 0.13;
    // 6 segments along the left diagonal riser (s = 0..5)
    for (let s = 0; s < 6; s++) {
      const s0 = s + pad;
      const s1 = s + 1.0 - pad;
      const p0x = kx - (6.0 - s0) * ux;
      const p0y = ky - (6.0 - s0) * uy;
      const p1x = kx - (6.0 - s1) * ux;
      const p1y = ky - (6.0 - s1) * uy;
      const q1x = p1x + wx;
      const q1y = p1y + wy;
      const q0x = p0x + wx;
      const q0y = p0y + wy;
      svgMarkup += `<polygon id="speedo-seg-${s}" class="speedo-seg" points="${p0x.toFixed(2)},${p0y.toFixed(2)} ${p1x.toFixed(2)},${p1y.toFixed(2)} ${q1x.toFixed(2)},${q1y.toFixed(2)} ${q0x.toFixed(2)},${q0y.toFixed(2)}" />`;
    }
    // 12 segments along the upper bar (t = 0..11, seg index 6..17)
    for (let t = 0; t < 12; t++) {
      const idx = 6 + t;
      const t0 = t + pad;
      const t1 = t + 1.0 - pad;
      const p0x = kx + t0 * vx;
      const p0y = ky + t0 * vy;
      const p1x = kx + t1 * vx;
      const p1y = ky + t1 * vy;
      const q1x = p1x + wx;
      const q1y = p1y + wy;
      const q0x = p0x + wx;
      const q0y = p0y + wy;
      svgMarkup += `<polygon id="speedo-seg-${idx}" class="speedo-seg" points="${p0x.toFixed(2)},${p0y.toFixed(2)} ${p1x.toFixed(2)},${p1y.toFixed(2)} ${q1x.toFixed(2)},${q1y.toFixed(2)} ${q0x.toFixed(2)},${q0y.toFixed(2)}" />`;
    }
    ticksGroup.innerHTML = svgMarkup;
    for (let i = 0; i < 18; i++) {
      speedoSegEls.push(document.getElementById(`speedo-seg-${i}`));
    }
  }

  // 2x Retina 3D Isometric-Tilted Track Minimap Renderer (Bottom-Left Racetrack
  // & Cyan Glowing Dot) Uses a tall 3D oblique projection:
  //   X2d = x - y * 0.08 + z * 0.04
  //   Y2d = z * 1.05 - y * 1.58
  // Exaggerating vertical elevation y by 1.58x (paired with z * 1.05 so each
  // loop stays wide open) expands vertical spiral height to fill the 600x390
  // canvas so the BoYata climb, Cat Helix, and multi-coil Lamp Corkscrew read
  // immediately as tall 3D rollercoaster spirals rather than a flat map.
  const radarCanvas = document.getElementById('minimap-canvas');
  const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
  let radarBgCanvas = null;

  const projMinimapRawX = (x, y, z) => x - y * 0.36 + z * 0.08;
  const projMinimapRawY = (_x, y, z) => z * 1.08 - y * 1.48;
  let mapMinimapX = (x, _y, _z) => x;
  let mapMinimapY = (_x, _y, z) => z;

  function rebuildMinimapBackground(splineForMap) {
    if (!radarCanvas || !splineForMap) return;
    if (!radarBgCanvas) {
      radarBgCanvas = document.createElement('canvas');
      radarBgCanvas.width = radarCanvas.width;
      radarBgCanvas.height = radarCanvas.height;
    }
    const bgCtx = radarBgCanvas.getContext('2d');
    const w = radarBgCanvas.width;
    const h = radarBgCanvas.height;
    bgCtx.clearRect(0, 0, w, h);

    const pts = splineForMap.samples;
    const nPts = pts.length;
    let minPX = Infinity;
    let maxPX = -Infinity;
    let minPY = Infinity;
    let maxPY = -Infinity;
    for (let i = 0; i < nPts; i++) {
      const pos = pts[i].position;
      const px = projMinimapRawX(pos[0], pos[1], pos[2]);
      const py = projMinimapRawY(pos[0], pos[1], pos[2]);
      if (px < minPX) minPX = px;
      if (px > maxPX) maxPX = px;
      if (py < minPY) minPY = py;
      if (py > maxPY) maxPY = py;
    }
    const padX = 44;
    const padY = 38;
    const spanX = Math.max(1e-4, maxPX - minPX);
    const spanY = Math.max(1e-4, maxPY - minPY);
    const scale = Math.min((w - padX * 2) / spanX, (h - padY * 2) / spanY);
    const offsetX = (w - spanX * scale) * 0.5 - minPX * scale;
    const offsetY = (h - spanY * scale) * 0.5 - minPY * scale;

    mapMinimapX = (x, y, z) => projMinimapRawX(x, y, z) * scale + offsetX;
    mapMinimapY = (x, y, z) => projMinimapRawY(x, y, z) * scale + offsetY;

    const p2d = new Array(nPts);
    for (let i = 0; i < nPts; i++) {
      const pos = pts[i].position;
      p2d[i] = {
        x: mapMinimapX(pos[0], pos[1], pos[2]),
        y: mapMinimapY(pos[0], pos[1], pos[2]),
        elev: pos[1],
      };
    }

    const traceSmoothClosedPath = (ctx, arr, yOffsetPx = 0.0) => {
      ctx.beginPath();
      const mid0x = (arr[nPts - 1].x + arr[0].x) * 0.5;
      const mid0y = (arr[nPts - 1].y + arr[0].y) * 0.5 + yOffsetPx;
      ctx.moveTo(mid0x, mid0y);
      for (let i = 0; i < nPts; i++) {
        const curr = arr[i];
        const next = arr[(i + 1) % nPts];
        const midX = (curr.x + next.x) * 0.5;
        const midY = (curr.y + next.y) * 0.5 + yOffsetPx;
        ctx.quadraticCurveTo(curr.x, curr.y + yOffsetPx, midX, midY);
      }
      ctx.closePath();
    };

    bgCtx.lineJoin = 'round';
    bgCtx.lineCap = 'round';

    // 1. Soft Ambient Drop Shadow beneath the full 3D track ribbon
    bgCtx.save();
    bgCtx.shadowColor = 'rgba(0, 0, 0, 0.90)';
    bgCtx.shadowBlur = 20;
    bgCtx.shadowOffsetX = 0;
    bgCtx.shadowOffsetY = 9;
    bgCtx.strokeStyle = 'rgba(0, 0, 0, 0.68)';
    bgCtx.lineWidth = 17.5;
    traceSmoothClosedPath(bgCtx, p2d, 2.5);
    bgCtx.stroke();
    bgCtx.restore();

    const elevTiers = [
      { min: -1.0, max: 0.042, shade: '#cdd8e8', side: '#52637a' },
      { min: 0.036, max: 0.068, shade: '#d8e2f0', side: '#5c6e87' },
      { min: 0.062, max: 0.096, shade: '#e3ebf6', side: '#667a94' },
      { min: 0.090, max: 0.128, shade: '#edf3fa', side: '#7186a1' },
      { min: 0.122, max: 0.160, shade: '#f6f9fd', side: '#7d92ae' },
      { min: 0.154, max: 1.0, shade: '#ffffff', side: '#8aa0bd' },
    ];

    const strokeElevationTier = (minE, maxE, strokeStyle, lineWidth, yOffsetPx = 0.0) => {
      bgCtx.strokeStyle = strokeStyle;
      bgCtx.lineWidth = lineWidth;
      bgCtx.beginPath();
      let active = false;
      for (let step = 0; step <= nPts + 2; step++) {
        const i = step % nPts;
        const prev = p2d[(i - 1 + nPts) % nPts];
        const curr = p2d[i];
        const next = p2d[(i + 1) % nPts];
        if (curr.elev >= minE && curr.elev <= maxE) {
          const startMidX = (prev.x + curr.x) * 0.5;
          const startMidY = (prev.y + curr.y) * 0.5 + yOffsetPx;
          const endMidX = (curr.x + next.x) * 0.5;
          const endMidY = (curr.y + next.y) * 0.5 + yOffsetPx;
          if (!active) {
            bgCtx.moveTo(startMidX, startMidY);
            active = true;
          }
          bgCtx.quadraticCurveTo(curr.x, curr.y + yOffsetPx, endMidX, endMidY);
        } else {
          active = false;
        }
      }
      bgCtx.stroke();
    };

    bgCtx.strokeStyle = 'rgba(0, 0, 0, 0.82)';
    bgCtx.lineWidth = 19.0;
    traceSmoothClosedPath(bgCtx, p2d, 2.2);
    bgCtx.stroke();

    bgCtx.strokeStyle = '#52637a';
    bgCtx.lineWidth = 12.2;
    traceSmoothClosedPath(bgCtx, p2d, 4.0);
    bgCtx.stroke();

    bgCtx.strokeStyle = '#cdd8e8';
    bgCtx.lineWidth = 12.0;
    traceSmoothClosedPath(bgCtx, p2d, 0.0);
    bgCtx.stroke();

    for (let t = 1; t < elevTiers.length; t++) {
      const tier = elevTiers[t];
      strokeElevationTier(tier.min, tier.max, 'rgba(0, 0, 0, 0.86)', 19.4, 2.2);
      strokeElevationTier(tier.min, tier.max, tier.side, 12.2, 4.0);
      strokeElevationTier(tier.min, tier.max, tier.shade, 12.0, 0.0);
    }

    // Crisp Gold/Dark Start-Finish Gate Marker across the minimap ribbon
    const sfIdx =
      typeof splineForMap.start_finish_index === 'number'
        ? ((splineForMap.start_finish_index % nPts) + nPts) % nPts
        : Math.min(646, nPts - 1);
    const sfPrev = p2d[(sfIdx - 2 + nPts) % nPts];
    const sfNext = p2d[(sfIdx + 2) % nPts];
    const sfPt = p2d[sfIdx];
    const tdx = sfNext.x - sfPrev.x;
    const tdy = sfNext.y - sfPrev.y;
    const tLen = Math.hypot(tdx, tdy) || 1.0;
    const nx = -tdy / tLen;
    const ny = tdx / tLen;
    bgCtx.save();
    bgCtx.lineCap = 'butt';
    bgCtx.strokeStyle = '#070a12';
    bgCtx.lineWidth = 7.5;
    bgCtx.beginPath();
    bgCtx.moveTo(sfPt.x - nx * 10.5, sfPt.y - ny * 10.5);
    bgCtx.lineTo(sfPt.x + nx * 10.5, sfPt.y + ny * 10.5);
    bgCtx.stroke();
    bgCtx.strokeStyle = themes[activeTrackId].second;
    bgCtx.lineWidth = 4.0;
    bgCtx.beginPath();
    bgCtx.moveTo(sfPt.x - nx * 9.5, sfPt.y - ny * 9.5);
    bgCtx.lineTo(sfPt.x + nx * 9.5, sfPt.y + ny * 9.5);
    bgCtx.stroke();
    bgCtx.restore();
  }

  rebuildMinimapBackground(activeSplineData);

  function drawMinimapRadar(st) {
    if (!radarCtx || !radarCanvas) return;
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    radarCtx.clearRect(0, 0, w, h);
    if (radarBgCanvas) {
      radarCtx.drawImage(radarBgCanvas, 0, 0);
    }

    const kx = mapMinimapX(st.position.x, st.position.y, st.position.z);
    const ky = mapMinimapY(st.position.x, st.position.y, st.position.z);
    const aheadX = mapMinimapX(
      st.position.x + st.tangent.x * 0.04,
      st.position.y + st.tangent.y * 0.04,
      st.position.z + st.tangent.z * 0.04
    );
    const aheadY = mapMinimapY(
      st.position.x + st.tangent.x * 0.04,
      st.position.y + st.tangent.y * 0.04,
      st.position.z + st.tangent.z * 0.04
    );
    const headingAngle = Math.atan2(aheadY - ky, aheadX - kx);

    radarCtx.save();
    const haloGrad = radarCtx.createRadialGradient(kx, ky, 3.0, kx, ky, 26.0);
    haloGrad.addColorStop(0.0, alpha(themes[activeTrackId].main, .85));
    haloGrad.addColorStop(0.45, alpha(themes[activeTrackId].main, .4));
    haloGrad.addColorStop(1.0, alpha(themes[activeTrackId].main, 0));
    radarCtx.fillStyle = haloGrad;
    radarCtx.beginPath();
    radarCtx.arc(kx, ky, 26.0, 0, Math.PI * 2);
    radarCtx.fill();

    // Direction arrow
    radarCtx.translate(kx, ky);
    radarCtx.rotate(headingAngle);
    radarCtx.fillStyle = 'rgba(10, 10, 10, 0.9)';
    radarCtx.beginPath();
    radarCtx.moveTo(17.5, 0);
    radarCtx.lineTo(-10.5, 11.5);
    radarCtx.lineTo(-6.5, 0);
    radarCtx.lineTo(-10.5, -11.5);
    radarCtx.closePath();
    radarCtx.fill();

    radarCtx.fillStyle = themes[activeTrackId].main;
    radarCtx.beginPath();
    radarCtx.moveTo(14.5, 0);
    radarCtx.lineTo(-8.5, 9.2);
    radarCtx.lineTo(-4.8, 0);
    radarCtx.lineTo(-8.5, -9.2);
    radarCtx.closePath();
    radarCtx.fill();

    radarCtx.fillStyle = '#ffffff';
    radarCtx.beginPath();
    radarCtx.arc(-0.5, 0, 4.0, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.restore();
  }

  // Cache HUD DOM elements
  const elScaleSpeed = document.getElementById('hud-scale-speed');
  const elLapCurr = document.getElementById('hud-lap-curr');
  const elLapTimer = document.getElementById('hud-lap-timer');
  const elLapSplit = document.getElementById('hud-lap-split');
  const lapDigitEls = [
    document.getElementById('lap-d0'),
    document.getElementById('lap-d1'),
    document.getElementById('lap-d2'),
    document.getElementById('lap-d3'),
    document.getElementById('lap-d4'),
    document.getElementById('lap-d5'),
  ];
  const elF1Countdown = document.getElementById('hud-f1-countdown');
  const elFinishOverlay = document.getElementById('hud-finish-overlay');
  const elFinishTime = document.getElementById('hud-finish-time');
  const elFinishSub = document.getElementById('hud-finish-sub');
  const elVisorInline = document.getElementById('visor-telem-inline');

  function formatLapTimerMMSSCC(seconds) {
    const totalCentis = Math.max(0, Math.floor((seconds || 0) * 100));
    const mins = Math.floor(totalCentis / 6000);
    const secs = Math.floor((totalCentis % 6000) / 100);
    const centis = totalCentis % 100;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
  }

  let lapSplitTimeout = null;
  let finishOverlayShown = false;

  function hideLapSplit() {
    if (lapSplitTimeout) {
      clearTimeout(lapSplitTimeout);
      lapSplitTimeout = null;
    }
    if (elLapSplit) {
      elLapSplit.classList.add('hidden');
    }
  }

  function showLapSplit(completedLapNum, lapTime) {
    if (!elLapSplit) return;
    if (lapSplitTimeout) {
      clearTimeout(lapSplitTimeout);
    }
    elLapSplit.textContent = `${t('Lap {n}',completedLapNum)}  ${formatLapTimerMMSSCC(lapTime)}`;
    elLapSplit.classList.remove('hidden');
    lapSplitTimeout = setTimeout(() => {
      elLapSplit.classList.add('hidden');
      lapSplitTimeout = null;
    }, 2400);
  }

  function hideFinishOverlay() {
    finishOverlayShown = false;
    if (elFinishOverlay) {
      elFinishOverlay.classList.add('hidden');
    }
    if (typeof syncMobileTouchControlsVisibility === 'function') {
      syncMobileTouchControlsVisibility();
    }
  }

  function showFinishOverlay(totalTime, bestLap, playAudio = true) {
    hideLapSplit();
    if (elFinishTime) {
      elFinishTime.textContent = formatLapTimerMMSSCC(totalTime);
    }
    if (elFinishSub) {
      const bestVal = bestLap != null ? bestLap : (totalTime || 0) / 3;
      elFinishSub.textContent = `${t('BEST LAP')} ${formatLapTimerMMSSCC(bestVal)}`;
    }
    if (elFinishOverlay) {
      elFinishOverlay.classList.remove('hidden');
    }
    if (typeof syncMobileTouchControlsVisibility === 'function') {
      syncMobileTouchControlsVisibility();
    }
    if (playAudio && !finishOverlayShown) {
      if (audioSynth.playRaceFinishFanfare) {
        audioSynth.playRaceFinishFanfare();
      } else {
        audioSynth.playLapChime();
      }
    }
    finishOverlayShown = true;
  }

  physics.onLapComplete((lapTime, bestLap, completedLapNum, totalTime, isFinish) => {
    if (isFinish) {
      const finalTotal =
        totalTime ?? physics.state.finishTotalTime ?? physics.state.totalRaceTime ?? lapTime;
      showFinishOverlay(finalTotal, bestLap ?? lapTime, true);
    } else {
      audioSynth.playLapChime();
      const lapNum = completedLapNum || Math.max(1, (physics.state.lapCount || 2) - 1);
      showLapSplit(lapNum, lapTime);
    }
  });

  if (physics.onRaceFinish) {
    physics.onRaceFinish((totalTime, _lapTimes, bestLap) => {
      showFinishOverlay(totalTime, bestLap, true);
    });
  }

  physics.onModeChange((isAuto) => {
    syncAutopilotUI(isAuto);
    if (isAuto) {
      hideFinishOverlay();
      hideLapSplit();
      cancelF1StartCountdown();
    }
  });

  // Formula 1 5-Light Start Sequence State (Triggered by pressing Enter)
  const f1CountdownState = {
    active: false,
    elapsed: 0.0,
    stepDuration: 0.85, // 0.85s per light (5 lights right-to-left = 4.25s total before Lights Out!)
    lastStepIndex: -1,
  };

  function cancelF1StartCountdown() {
    if (f1CountdownState.active) music.stop();
    f1CountdownState.active = false;
    f1CountdownState.elapsed = 0.0;
    f1CountdownState.lastStepIndex = -1;
    physics.state.countdownLocked = false;
    if (coaster1.setF1StartLights) coaster1.setF1StartLights(0);
    if (coaster2.setF1StartLights) coaster2.setF1StartLights(0);
    shadowCourse.setF1StartLights?.(0);
    if (coaster3.setF1StartLights) coaster3.setF1StartLights(0);
    if (elF1Countdown) {
      elF1Countdown.classList.add('hidden');
    }
  }

  function startF1StartCountdown() {
    hideFinishOverlay();
    hideLapSplit();
    physics.setAutopilot(false);
    const btnAutoText = document.getElementById('autopilot-btn-text');
    if (btnAutoText) btnAutoText.textContent = 'Manual WASD Racing';
    audioSynth.reset();
    physics.resetToStart();
    physics.state.countdownLocked = true;
    physics.state.raceClockActive = false;
    events.prepare();

    f1CountdownState.active = true;
    music.arm(activeTrackId);
    f1CountdownState.elapsed = 0.0;
    f1CountdownState.lastStepIndex = 1;

    if (activeCoaster.setF1StartLights) {
      activeCoaster.setF1StartLights(1); // Rightmost light (#1) turns RED immediately
    }
    if (audioSynth.playF1CountdownBeep) {
      audioSynth.playF1CountdownBeep(false);
    }
    if (elF1Countdown) {
      elF1Countdown.textContent = '5';
      elF1Countdown.classList.remove('hidden');
    }
  }

  function stepF1StartCountdown(dt) {
    if (!f1CountdownState.active) return;
    f1CountdownState.elapsed += dt;
    const stepIdx = Math.floor(f1CountdownState.elapsed / f1CountdownState.stepDuration) + 1;

    if (stepIdx <= 5) {
      if (stepIdx !== f1CountdownState.lastStepIndex) {
        f1CountdownState.lastStepIndex = stepIdx;
        if (activeCoaster.setF1StartLights) {
          activeCoaster.setF1StartLights(stepIdx); // Lights 1..stepIdx from right to left turn RED
        }
        if (audioSynth.playF1CountdownBeep) {
          audioSynth.playF1CountdownBeep(false);
        }
        if (elF1Countdown) {
          elF1Countdown.textContent = String(6 - stepIdx); // 5, 4, 3, 2, 1
          elF1Countdown.classList.remove('hidden');
        }
      }
    } else {
      // All 5 lights have turned red from right to left -> LIGHTS OUT AND AWAY WE GO!
      f1CountdownState.active = false;
      f1CountdownState.lastStepIndex = -1;
      if (activeCoaster.setF1StartLights) {
        activeCoaster.setF1StartLights(0); // All 5 lights turn OFF simultaneously
      }
      if (audioSynth.playF1CountdownBeep) {
        audioSynth.playF1CountdownBeep(true);
      }
      if (elF1Countdown) {
        elF1Countdown.classList.add('hidden');
      }
      physics.state.countdownLocked = false;
      physics.state.raceClockActive = true; // Lap timer immediately starts ticking!
      music.drop(activeTrackId);
      events.start();
      if (physics.notifyLightsOut) {
        physics.notifyLightsOut();
      }
    }
  }

  // -------------------------------------------------------------------------
  // WELCOME DIALOG & START RACE BUTTON (SHOWN ON LAUNCH)
  // -------------------------------------------------------------------------
  const elWelcomeOverlay = document.getElementById('welcome-dialog-overlay');
  const btnWelcomeStart = document.getElementById('btn-welcome-start');
  const elWelcomeStartText = document.getElementById('welcome-start-text');
  const elWelcomeEnterKbd = document.getElementById('welcome-enter-kbd');
  const elWelcomeProgressFill = document.getElementById('welcome-btn-progress-fill');
  const btnFinishRaceAgain = document.getElementById('btn-finish-race-again');
  const btnFinishAutopilot = document.getElementById('btn-finish-autopilot');

  function focusWelcomeStartButton() {
    if (isScreenshotMode) return;
    if (!options.open && !document.querySelector('.showcase-layout').hidden && elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden') && btnWelcomeStart) {
      try {
        window.focus();
        btnWelcomeStart.focus({ preventScroll: true });
      } catch (_e) {
        // Ignore cross-origin focus restrictions
      }
    }
  }

  function updateWelcomeWarmupUI() {
    if (isScreenshotMode || !btnWelcomeStart) return;
    if (isCircuitReady && !holding) {
      btnWelcomeStart.classList.remove('is-warming-up', 'is-queued');
      if (elWelcomeProgressFill) elWelcomeProgressFill.style.width = '100%';
      if (elWelcomeStartText) elWelcomeStartText.textContent = 'Start race';
      if (elWelcomeEnterKbd) elWelcomeEnterKbd.textContent = 'ENTER ↵';
      focusWelcomeStartButton();
      return;
    }

    const weightedFraction =
      glbDownloadProgress.desk * 0.5 +
      glbDownloadProgress.room * 0.5;
    const pct = Math.max(8, Math.min(99, Math.round(weightedFraction * 100)));

    btnWelcomeStart.classList.add('is-warming-up');
    btnWelcomeStart.classList.toggle('is-queued', pendingRaceStartAfterWarmup);
    if (elWelcomeProgressFill) {
      elWelcomeProgressFill.style.width = `${pct}%`;
    }
    if (elWelcomeStartText) {
      elWelcomeStartText.textContent = pendingRaceStartAfterWarmup
        ? 'STARTING TIME TRIAL...'
        : 'PREPARING CIRCUIT...';
    }
    if (elWelcomeEnterKbd) {
      elWelcomeEnterKbd.textContent = `${pct}%`;
    }
  }

  onCircuitWarmupProgressCallback = updateWelcomeWarmupUI;
  onCircuitReadyCallback = () => {
    updateWelcomeWarmupUI();
    if (pendingRaceStartAfterWarmup) {
      pendingRaceStartAfterWarmup = false;
      dismissWelcomeAndStartRace();
    }
  };
  updateWelcomeWarmupUI();
  focusWelcomeStartButton();

  // Ensure moving the cursor into the preview iframe while Welcome Dialog is open pulls keyboard
  // focus away from any parent toolbar button (e.g. Reload) so Enter always starts the race
  window.addEventListener(
    'pointermove',
    () => {
      if (
        elWelcomeOverlay &&
        !elWelcomeOverlay.classList.contains('hidden') &&
        !elWelcomeOverlay.contains(document.activeElement)
      ) {
        focusWelcomeStartButton();
      }
    },
    { passive: true }
  );

  // Hide welcome dialog in headless screenshot mode unless ?welcome=1 is explicitly requested
  if (
    elWelcomeOverlay &&
    urlParams.get('screenshot') === '1' &&
    urlParams.get('welcome') !== '1'
  ) {
    elWelcomeOverlay.classList.add('hidden');
  }
  if (urlParams.get('finish') === '1') {
    if (elWelcomeOverlay) elWelcomeOverlay.classList.add('hidden');
  }

  const elMobileTouchControls = document.getElementById('mobile-touch-controls');
  const mobileControlButtons = elMobileTouchControls
    ? Array.from(elMobileTouchControls.querySelectorAll('.mobile-ctrl-btn'))
    : [];
  const activeTouchDirs = new Set();
  const activePointerDirs = new Map();

  function applyMobileTouchState() {
    const allDirs = ['left', 'right', 'forward', 'backward'];
    for (const dir of allDirs) {
      let isPressed = activeTouchDirs.has(dir);
      if (!isPressed) {
        for (const pDir of activePointerDirs.values()) {
          if (pDir === dir) {
            isPressed = true;
            break;
          }
        }
      }
      if (physics.setTouchKey) {
        physics.setTouchKey(dir, isPressed);
      }
    }
    for (const btn of mobileControlButtons) {
      const dir = btn.dataset.control;
      const isPressed = Boolean(dir && physics.keys[dir]);
      btn.classList.toggle('is-pressed', isPressed);
      btn.setAttribute('aria-pressed', isPressed ? 'true' : 'false');
    }
  }

  function releaseAllMobileTouchControls() {
    activeTouchDirs.clear();
    activePointerDirs.clear();
    if (physics.clearTouchKeys) {
      physics.clearTouchKeys();
    }
    for (const btn of mobileControlButtons) {
      btn.classList.remove('is-pressed');
      btn.setAttribute('aria-pressed', 'false');
    }
  }

  function syncMobileTouchControlsVisibility() {
    if (!elMobileTouchControls) return;
    const isWelcomeOpen =
      elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden');
    const isFinishOpen =
      elFinishOverlay && !elFinishOverlay.classList.contains('hidden');
    const shouldHide = Boolean(isWelcomeOpen || isFinishOpen);
    elMobileTouchControls.classList.toggle('hidden', shouldHide);
    if (shouldHide) {
      releaseAllMobileTouchControls();
    }
  }

  if (elMobileTouchControls && mobileControlButtons.length > 0) {
    const updateFromTouches = (e) => {
      if (e.cancelable) {
        e.preventDefault();
      }
      activeTouchDirs.clear();
      const touches = e.touches || [];
      for (let i = 0; i < touches.length; i++) {
        const t = touches[i];
        const hitEl = document.elementFromPoint(t.clientX, t.clientY);
        const btn = hitEl && hitEl.closest ? hitEl.closest('.mobile-ctrl-btn') : null;
        if (btn && btn.dataset.control) {
          activeTouchDirs.add(btn.dataset.control);
        }
      }
      applyMobileTouchState();
    };

    elMobileTouchControls.addEventListener('touchstart', updateFromTouches, {
      passive: false,
    });
    elMobileTouchControls.addEventListener('touchmove', updateFromTouches, {
      passive: false,
    });
    elMobileTouchControls.addEventListener('touchend', updateFromTouches, {
      passive: false,
    });
    elMobileTouchControls.addEventListener('touchcancel', updateFromTouches, {
      passive: false,
    });
    elMobileTouchControls.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    for (const btn of mobileControlButtons) {
      const dir = btn.dataset.control;
      if (!dir) continue;

      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        e.preventDefault();
        e.stopPropagation();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignore pointer capture errors
        }
        activePointerDirs.set(e.pointerId, dir);
        applyMobileTouchState();
      });

      const releasePointer = (e) => {
        if (e.pointerType === 'touch') return;
        if (activePointerDirs.has(e.pointerId)) {
          activePointerDirs.delete(e.pointerId);
          applyMobileTouchState();
        }
      };

      btn.addEventListener('pointerup', releasePointer);
      btn.addEventListener('pointercancel', releasePointer);
      btn.addEventListener('lostpointercapture', releasePointer);
    }

    window.addEventListener('blur', releaseAllMobileTouchControls);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        releaseAllMobileTouchControls();
      }
    });
  }

  syncMobileTouchControlsVisibility();

  function showWelcomeDialog() {
    // The race loop pauses behind the home page, so a running countdown would leave its number on screen.
    cancelF1StartCountdown();
    hideLapSplit();
    events.reset();
    audioSynth.setMenu(true);
    music.playHome();
    showCarFacts();
    if (elWelcomeOverlay) {
      elWelcomeOverlay.classList.remove('hidden');
      focusWelcomeStartButton();
    }
    syncMobileTouchControlsVisibility();
  }

  function hideWelcomeDialog() {
    if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) {
      elWelcomeOverlay.classList.add('hidden');
      // Keyboard, touch and autopilot can all leave the home screen.
      if (!audioSynth.isMuted()) audioSynth.setEnabled(true);
      audioSynth.setMenu(false);
      music.stop();
    }
    syncMobileTouchControlsVisibility();
  }
  if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) {
    audioSynth.setMenu(true);
    music.playHome();
  }

  if (elBrandLogo) {
    elBrandLogo.addEventListener('click', (e) => {
      e.stopPropagation();
      showWelcomeDialog();
    });
    elBrandLogo.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        showWelcomeDialog();
      }
    });
  }

  function dismissWelcomeAndStartRace() {
    // Warmup may finish outside the user gesture that allows audio playback.
    if (holding && !audioSynth.isMuted() && !audioSynth.isEnabled()) audioSynth.setEnabled(true);
    if (holding) { pendingRaceStartAfterWarmup = true; updateWelcomeWarmupUI(); return; }
    if (!isCircuitReady) {
      warmUpSceneOnGpu();
      isCircuitReady = true;
      updateWelcomeWarmupUI();
    }
    pendingRaceStartAfterWarmup = false;
    hideWelcomeDialog();
    hideFinishOverlay();
    hideLapSplit();
    startF1StartCountdown();
  }

  if (btnWelcomeStart) {
    btnWelcomeStart.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissWelcomeAndStartRace();
      btnWelcomeStart.blur();
    });
    btnWelcomeStart.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        dismissWelcomeAndStartRace();
        btnWelcomeStart.blur();
      }
    });
  }

  if (btnFinishRaceAgain) {
    btnFinishRaceAgain.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissWelcomeAndStartRace();
      btnFinishRaceAgain.blur();
    });
  }

  if (btnFinishAutopilot) {
    btnFinishAutopilot.addEventListener('click', (e) => {
      e.stopPropagation();
      hideWelcomeDialog();
      hideFinishOverlay();
      hideLapSplit();
      cancelF1StartCountdown();
      physics.setAutopilot(true);
      btnFinishAutopilot.blur();
    });
  }

  // Circuit Switcher UI & Logic
  const trackSelectButtons = document.querySelectorAll('.track-select-btn');
  const btnSwitchTrack = document.getElementById('btn-switch-track');
  const elHudTrackCode = document.getElementById('hud-track-code');
  const elHudTrackName = document.getElementById('hud-track-name');
  const elFinishEyebrow = document.getElementById('finish-eyebrow');

  // Each card shows the plan view of its real centreline.
  const cardTracks = { coaster: splineData1, apex_gp: splineData2, suzuka_gp: splineData3, shadow: shadowData, winter: winterData };
  for (const btn of trackSelectButtons) {
    const data = cardTracks[btn.dataset.track];
    const xs = data.samples.map((p) => p.position[0]);
    const zs = data.samples.map((p) => p.position[2]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const pad = 0.03;
    const svg = btn.querySelector('.track-outline');
    svg.setAttribute('viewBox', [x0 - pad, z0 - pad, x1 - x0 + pad * 2, z1 - z0 + pad * 2].map((v) => v.toFixed(3)).join(' '));
    svg.innerHTML = `<path d="M${xs.map((x, i) => `${x.toFixed(4)} ${zs[i].toFixed(4)}`).join('L')}Z"/>`;
  }

  // The circuit list drops down on hover, on keyboard focus, or on a tap.
  const trackMenu = document.getElementById('track-menu');
  const trackToggle = document.getElementById('track-toggle');
  function openTrackMenu(open) {
    trackMenu.classList.toggle('open', open);
    trackToggle.setAttribute('aria-expanded', String(open));
  }
  trackMenu.onpointerenter = (e) => { if (e.pointerType === 'mouse') openTrackMenu(true); };
  trackMenu.onpointerleave = (e) => { if (e.pointerType === 'mouse') openTrackMenu(false); };
  trackMenu.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) openTrackMenu(true); });
  trackMenu.addEventListener('focusout', (e) => { if (!trackMenu.contains(e.relatedTarget) && !trackMenu.matches(':hover')) openTrackMenu(false); });
  trackToggle.onclick = (e) => { if (e.pointerType !== 'mouse') openTrackMenu(!trackMenu.classList.contains('open')); };
  document.addEventListener('pointerdown', (e) => { if (!trackMenu.contains(e.target)) openTrackMenu(false); });

  function syncTrackSelectorUI(trackId) {
    const info = TRACK_CATALOG.find((t) => t.id === trackId) || TRACK_CATALOG[0];
    applyTheme(info.id);
    document.getElementById('home-track-name').textContent = t(info.title);
    document.getElementById('home-track-length').textContent = `${cardTracks[info.id].total_length_m.toFixed(2)} m`;
    const from = document.querySelector(`.track-select-btn[data-track=${info.id}] .track-outline`);
    const mark = document.querySelector('#track-toggle .track-outline');
    mark.setAttribute('viewBox', from.getAttribute('viewBox'));
    mark.innerHTML = from.innerHTML;
    trackSelectButtons.forEach((btn) => {
      const selected = btn.dataset.track === info.id;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
    if (elHudTrackCode) elHudTrackCode.textContent = info.code;
    if (elHudTrackName) elHudTrackName.textContent = t(info.title);
    if (elFinishEyebrow) {
      elFinishEyebrow.textContent = t(info.title)+' · '+t('3 LAPS COMPLETE');
    }
  }

  const clock = new THREE.Clock();

  // ---- The five places. Each world is made once, ahead of time if the home page is quiet, else when it is chosen. ----
  function buildPlace(id) {
    if (id==='winter' && !winterCourse) {
      winterCourse = buildCoasterTrack(winterData);
      for (const g of [winterCourse.trackGroup, winterCourse.underTrackLedGroup, winterCourse.debugGroup]) if (g) { g.visible = false; scene.add(g); }
      return true;
    }
    if (id==='winter' && !winterCity) {
      winterCity = buildWinterCity(winterData, { carve });
      winterCity.root.visible = false;
      scene.add(winterCity.root);
      return true;
    }
    if (id==='suzuka_gp' && !rainCity) {
      rainCity=buildRainCity(splineData3,rainFog);
      rainCity.root.visible=false;
      scene.add(rainCity.root);
      return true;
    }
    if (id==='shadow' && !gulfCity) {
      gulfCity=buildGulfCity(shadowData,gulfFog);
      gulfCity.root.visible=false;
      scene.add(gulfCity.root);
      const road=shadowCourse.trackGroup.getObjectByName('CoasterAsphaltRoadbed').material;
      const stripes=road.onBeforeCompile;
      road.customProgramCacheKey=()=>'storm-asphalt-v1';
      road.onBeforeCompile=shader=>{
        stripes(shader);
        shader.uniforms.rainFilm=gulfCity.alert;
        shader.fragmentShader='uniform float rainFilm;\n'+shader.fragmentShader
          .replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,.685,rainFilm);`)
          .replace('#include <opaque_fragment>',`
            if(rainFilm>.5)outgoingLight=outgoingLight/(1.+outgoingLight*.85);
            #include <opaque_fragment>`)
          .replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            if(rainFilm>.5){
              float g=texture2D(map,vMapUv*vec2(.9,1.7)).r;
              float wet=abs(lat-.5+.28*(g-.35));
              float lamps=smoothstep(.4,.83,sin(vMapUv.y*.48+g*4.));
              totalEmissiveRadiance+=vec3(.035,.068,.098)*g+
                vec3(.21,.145,.065)*exp(-abs(wet-.32)*22.)*lamps;
            }`);
      };
      return true;
    }
    if (id==='apex_gp' && !snowPeaks) {
      snowPeaks=buildSnowPeaks(splineData2, tibetanURL, milkywayURL);
      snowPeaks.root.visible=false;
      scene.add(snowPeaks.root);
      return true;
    }
    return false;
  }
  const placeOf = id => ({ winter: winterCity, suzuka_gp: rainCity, shadow: gulfCity, apex_gp: snowPeaks })[id] ?? null;
  const courseOf = id => ({ winter: winterCourse, suzuka_gp: coaster3, shadow: shadowCourse, apex_gp: coaster2 })[id] ?? coaster1;
  // Which place can be seen, with its haze. Lamps and haze are part of every shader, so this also decides what is compiled.
  function dress(id) {
    const isWinter=id==='winter',isShadow=id==='shadow',isSuzuka=id==='suzuka_gp',isApex=id==='apex_gp',isCoaster=id==='coaster',urban=!isCoaster;
    coaster1.trackGroup.visible = deskLife.root.visible = isCoaster;
    if (deskGlbScene) deskGlbScene.visible = !isCoaster && !urban;
    if(snowPeaks) snowPeaks.root.visible=isApex;
    if(gulfCity) gulfCity.root.visible=isShadow;
    if(rainCity) rainCity.root.visible=isSuzuka;
    if(winterCity) winterCity.root.visible=isWinter;
    if(winterCourse) winterCourse.trackGroup.visible=isWinter;
    if(winterCourse?.underTrackLedGroup) winterCourse.underTrackLedGroup.visible=isWinter;
    scene.fog=isWinter ? winterCity.fog : isSuzuka ? rainFog : isShadow ? gulfFog : isApex ? snowPeaks.fog : deskFog;
    scene.environmentIntensity=isWinter ? .22 : isSuzuka ? .18 : isShadow ? .48 : isApex ? .15 : .08+.55*settings.sunIntensity;
    glbContainerGroup.visible=!urban;
    roomEnv.roomRoot.visible=!urban;
    atmosphere.atmosphereGroup.visible=!urban;
    diorama.root.visible=!urban && (!deskGlbScene || isCoaster);
    if(diorama.nightGlowGroup)diorama.nightGlowGroup.visible=!urban;
    if (coaster1.underTrackLedGroup) {
      coaster1.underTrackLedGroup.visible = isCoaster;
    }
    coaster2.trackGroup.visible = isApex;
    if (coaster2.underTrackLedGroup) {
      coaster2.underTrackLedGroup.visible = isApex;
    }
    coaster3.trackGroup.visible = isSuzuka;
    if (coaster3.underTrackLedGroup) {
      coaster3.underTrackLedGroup.visible = isSuzuka;
    }
    const showDebug = Boolean(chkDebug && chkDebug.checked);
    coaster1.debugGroup.visible = isCoaster && showDebug;
    coaster2.debugGroup.visible = isApex && showDebug;
    coaster3.debugGroup.visible = isSuzuka && showDebug;
    shadowCourse.trackGroup.visible = isShadow;
    if (shadowCourse.underTrackLedGroup) shadowCourse.underTrackLedGroup.visible = isShadow;
    shadowCourse.debugGroup.visible = isShadow && showDebug;
    if (winterCourse) winterCourse.debugGroup.visible = isWinter && showDebug;

  }

  // ---- Shaders. The graphics card needs seconds for the shaders of a new place. Asked for in time it works on them by the
  // side. Asked at the moment of drawing, the whole page stands still. Until they are ready the last picture stays up.
  const compiled = new Set();
  function compilePlace(id) { // the scene has to be dressed as this place
    const course = courseOf(id), roots = [course.trackGroup, course.underTrackLedGroup, placeOf(id)?.root, microKart.kartRoot].filter(Boolean), before = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.renderTarget1); // colours are written differently to a buffer than to the screen
    let done = Promise.resolve();
    try { done = renderer.compileAsync({ traverse: f => roots.forEach(r => r.traverse(f)), traverseVisible() {} }, camera, scene); }
    catch (err) { console.warn('Shaders are compiled while drawing:', err); }
    renderer.setRenderTarget(before);
    // three only waits for the last shader of each material. One material can need several, for single and for repeated parts.
    const rest = () => renderer.info.programs.every(p => p.isReady()) ? undefined : new Promise(r => setTimeout(r, 15)).then(rest);
    return Promise.race([done.then(rest), new Promise(r => setTimeout(r, 20000))]).then(() => compiled.add(id));
  }
  function hold(id) {
    if (isScreenshotMode || id === 'coaster') return;
    audioSynth.reset();
    const ticket = holding = {};
    compilePlace(id).then(() => { if (holding === ticket) { holding = null; placeReady(); } });
  }
  function placeReady() {
    updateWelcomeWarmupUI();
    if (pendingRaceStartAfterWarmup && isCircuitReady) { pendingRaceStartAfterWarmup = false; dismissWelcomeAndStartRace(); }
  }
  // While the home page is left alone: one small step at a time, the next place first built, then sent to the graphics card.
  let touched = performance.now();
  for (const kind of ['pointermove', 'pointerdown', 'keydown', 'wheel']) window.addEventListener(kind, () => { touched = performance.now(); }, { passive: true, capture: true });
  function ahead() {
    const id = ['winter', 'apex_gp', 'suzuka_gp', 'shadow'].find(k => !compiled.has(k)); if (!id) return;
    const home = document.querySelector('.showcase-layout');
    if (holding || drone.on || document.hidden || performance.now()-touched < 500 || !home || home.hidden || elWelcomeOverlay?.classList.contains('hidden')) return setTimeout(ahead, 500);
    if (buildPlace(id)) return setTimeout(ahead, 260);
    dress(id); const done = compilePlace(id); dress(activeTrackId);
    done.then(() => setTimeout(ahead, 200));
  }

  function switchTrack(requestedId) {
    let normalizedId = 'coaster';
    if (
      requestedId === '3' ||
      requestedId === 'suzuka' ||
      requestedId === 'suzuka_gp' ||
      requestedId === 'nordschleife' ||
      requestedId === 'nordschleife_gp'
    ) {
      normalizedId = 'suzuka_gp';
    } else if (
      requestedId === '2' ||
      requestedId === 'apex' ||
      requestedId === 'apex_gp'
    ) {
      normalizedId = 'apex_gp';
    }

    const isShadow = requestedId === '4' || requestedId === 'shadow';
    if (isShadow) normalizedId = 'shadow';
    const isWinter = requestedId === '5' || requestedId === 'winter';
    if (isWinter) normalizedId = 'winter';
    const isCoaster = normalizedId === 'coaster';
    const isApex = normalizedId === 'apex_gp';
    const isSuzuka = normalizedId === 'suzuka_gp';

    while (buildPlace(normalizedId)); // 05 is made in two steps
    activeTrackId = normalizedId;
    activeSplineData = isWinter ? winterData : isShadow ? shadowData : isSuzuka ? splineData3 : isApex ? splineData2 : splineData1;
    deskCat.position.fromArray(activeSplineData.catPosition ?? originalCatPosition);
    catFocus.set(.008,.068,-.01).add(deskCat.position);
    activeCoaster = isWinter ? winterCourse : isShadow ? shadowCourse : isSuzuka ? coaster3 : isApex ? coaster2 : coaster1;

    const urban=isCityTrack();
    events.enter(normalizedId,isWinter?winterCity:isSuzuka?rainCity:isShadow?gulfCity:isApex?snowPeaks:null);
    dress(normalizedId);
    microKart.kartRoot.getObjectByName('Headlight').intensity=isApex ? 2.6 : isWinter ? 4.5 : 9.5; // snow throws the beam back
    baseFov = urban ? 54 : 41.5;
    camera.fov = baseFov + (bike.on ? bikeView.fov : rush.fov);
    camera.updateProjectionMatrix();
    if (activeCoaster.activateGlowField) {
      activeCoaster.activateGlowField();
    }
    if (activeCoaster.updateUnderTrackLed) {
      activeCoaster.updateUnderTrackLed(
        clock ? clock.getElapsedTime() : 0.0,
        ledGlow()
      );
    }
    if (atmosphere.requestShadowMapUpdate) {
      atmosphere.requestShadowMapUpdate();
    }

    cancelF1StartCountdown();
    hideFinishOverlay();
    hideLapSplit();
    audioSynth.reset();
    physics.setTrack(activeSplineData, activeCoaster.roadGeo);
    keepGrid();
    if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) {
      music.playHome();
    } else {
      music.stop();
    }
    music.preload(activeTrackId);
    hold(activeTrackId);
    ghost.select(recordId(),physics.state);
    showCarFacts();
    updateSectorNames(activeSplineData);
    rebuildMinimapBackground(activeSplineData);
    syncTrackSelectorUI(normalizedId);
    lastLapTimerStr = '';
    lastLapCurr = -1;

    drawMinimapRadar(physics.state);
  }

  function cycleNextTrack() {
    const idx = TRACK_CATALOG.findIndex((t) => t.id === activeTrackId);
    const nextTrack = TRACK_CATALOG[(idx + 1) % TRACK_CATALOG.length];
    switchTrack(nextTrack.id);
  }

  trackSelectButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetTrack = btn.dataset.track;
      if (targetTrack && targetTrack !== activeTrackId) {
        switchTrack(targetTrack);
      }
      focusWelcomeStartButton();
    });
  });

  if (btnSwitchTrack) {
    btnSwitchTrack.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleNextTrack();
      btnSwitchTrack.blur();
    });
  }

  syncTrackSelectorUI(activeTrackId);
  onLanguageChange(()=>{
    syncTrackSelectorUI(activeTrackId);
    updateAudioButtonUI(!audioSynth.isMuted());
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && !e.target.readOnly) return;
    // Enter starts the race from the home page. On the track it never restarts anything: it is the
    // right-hand brake. Only on T in Basic it is the drift key instead. In Pro, T drifts with Space.
    if (e.key === 'Enter' && elWelcomeOverlay?.classList.contains('hidden')) {
      const finished = !elFinishOverlay.classList.contains('hidden');
      if (finished && e.target?.closest?.('button')) return;
      e.preventDefault(); // a button clicked earlier must not fire while braking
      if (physics.state.setup.car === 5 && physics.state.basic) { if (!finished && !e.repeat) physics.tapDrift(); }
      else physics.setBrakeHeld(!finished);
      return;
    }
    if (e.code === 'Space' && elWelcomeOverlay?.classList.contains('hidden') && elFinishOverlay.classList.contains('hidden')) {
      e.preventDefault(); // Space drifts on T in Pro and does nothing else during a race
      if (!e.repeat && !physics.state.basic) physics.tapDrift();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') {
      if (e.target?.closest?.('.cam-pill, [data-car], .track-select-btn, #track-toggle, #open-log, .ghost-switch, #open-garage, #open-lab, #open-controls, [data-lang]')) return;
      e.preventDefault();
      dismissWelcomeAndStartRace();
    } else if (
      e.code === 'KeyT' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.shiftKey
    ) {
      cycleNextTrack();
    } else if (
      e.code === 'KeyW' ||
      e.code === 'ArrowUp' ||
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      hideWelcomeDialog();
    } else if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      ghost.toggle();
    } else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Return: the whole race again, from the start lights.
      if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) return;
      startF1StartCountdown();
    } else if (e.code === 'KeyP') {
      hideWelcomeDialog();
      hideFinishOverlay();
      hideLapSplit();
      cancelF1StartCountdown();
    }
  });

  window.addEventListener('keyup', (e) => { if (e.key === 'Enter') physics.setBrakeHeld(false); });

  let lastScaleKmh = -1;
  let lastActiveSegs = -1;
  let lastLapCurr = -1;
  let lastLapTimerStr = '';
  let lastVisorStr = '';

  function updateHUD(st) {
    const absSpeed = Math.abs(st.speed);
    const scaleKmh = Math.round(absSpeed * (st.basic && !bike.on ? BASIC_KMH : KMH));

    // Pro: the digits warn, .35 s early, when the car is too fast for the next bend. The bar is full at this car's top speed.
    const fill = Math.min(1, absSpeed / st.topSpeed);
    elScaleSpeed?.classList.toggle('too-fast', !st.basic && !st.autopilot && !st.raceFinished && absSpeed > physics.safeSpeed(1.08, WARNING));
    if (elScaleSpeed && scaleKmh !== lastScaleKmh) {
      lastScaleKmh = scaleKmh;
      elScaleSpeed.textContent = String(scaleKmh);
      elScaleSpeed.closest('.hud-speedo-gauge').style.setProperty('--speed', fill.toFixed(3));
    }

    // Light up 0..18 angled speed segments (white to orange)
    const activeSegs =
      scaleKmh <= 0 ? 0 : Math.min(18, Math.max(1, Math.round(fill * 18)));
    if (activeSegs !== lastActiveSegs && speedoSegEls.length === 18) {
      lastActiveSegs = activeSegs;
      for (let i = 0; i < 18; i++) {
        const segEl = speedoSegEls[i];
        if (!segEl) continue;
        if (i < activeSegs) {
          segEl.style.fill = mix(themes[activeTrackId].main, Math.max(0, (i - 5) / 12));
          if (i >= 10) {
            segEl.setAttribute('filter', 'url(#speedoGlow)');
          } else {
            segEl.removeAttribute('filter');
          }
        } else {
          segEl.style.fill = 'rgba(255, 255, 255, 0.12)';
          segEl.removeAttribute('filter');
        }
      }
    }

    // Top-Right Lap Counter (LAP 1/3) & Continuous 3-Lap Total Timer (MM:SS.CC with rock-solid fixed-width digit spans)
    const isPAutoMode = Boolean(st.autopilot && !st.victoryCruise);
    const lapDisplay = isPAutoMode ? 1 : Math.min(3, Math.max(1, st.lapCount || 1));
    if (elLapCurr && lapDisplay !== lastLapCurr) {
      lastLapCurr = lapDisplay;
      elLapCurr.textContent = String(lapDisplay);
    }
    if (elLapTimer) {
      const displayTime = isPAutoMode
        ? 0.0
        : st.raceFinished && st.finishTotalTime != null
          ? st.finishTotalTime
          : st.totalRaceTime !== undefined
            ? st.totalRaceTime
            : st.currentLapTime;
      const timerStr = formatLapTimerMMSSCC(displayTime);
      if (timerStr !== lastLapTimerStr) {
        lastLapTimerStr = timerStr;
        // timerStr format: "MM:SS.CC" -> indices [0, 1, 3, 4, 6, 7]
        const digitIndices = [0, 1, 3, 4, 6, 7];
        for (let d = 0; d < 6; d++) {
          const spanEl = lapDigitEls[d];
          const ch = timerStr[digitIndices[d]];
          if (spanEl && spanEl.textContent !== ch) {
            spanEl.textContent = ch;
          }
        }
        elLapTimer.setAttribute('aria-label', timerStr);
      }
    }

    if (elVisorInline && activeCameraMode === 2) {
      const visorStr = `${scaleKmh} KM/H | ${t('BANK')} ${st.bankDeg.toFixed(1)}° | ${st.downforceG.toFixed(2)}G`;
      if (visorStr !== lastVisorStr) {
        lastVisorStr = visorStr;
        elVisorInline.textContent = visorStr;
      }
    }

    drawMinimapRadar(st);
  }

  // -------------------------------------------------------------------------
  // URL QUERY PARAMETERS (?track=1|2|3|apex_gp|suzuka_gp, ?cam=1..4/6, ?sector=1..6, ?s=..., ?finish=1, ?dof=..., and ?screenshot=1)
  // -------------------------------------------------------------------------
  if (urlParams.has('track')) {
    const requestedTrack = urlParams.get('track');
    if (requestedTrack === '4' || requestedTrack === 'shadow') {
      switchTrack('shadow');
    } else if (requestedTrack === '5' || requestedTrack === 'winter') {
      switchTrack('winter');
    } else if (
      requestedTrack === '3' ||
      requestedTrack === 'suzuka' ||
      requestedTrack === 'suzuka_gp' ||
      requestedTrack === 'nordschleife' ||
      requestedTrack === 'nordschleife_gp'
    ) {
      switchTrack('suzuka_gp');
    } else if (
      requestedTrack === '2' ||
      requestedTrack === 'apex' ||
      requestedTrack === 'apex_gp'
    ) {
      switchTrack('apex_gp');
    }
  }
  if(isScreenshotMode && urlParams.has('scene'))events.set(activeTrackId,urlParams.get('scene'));
  if (urlParams.has('sector')) {
    const requestedSector = parseInt(urlParams.get('sector'), 10);
    if (requestedSector >= 1 && requestedSector <= 6) {
      physics.teleportToSector(requestedSector);
    }
  }
  if (urlParams.has('s')) {
    const requestedS = parseFloat(urlParams.get('s'));
    if (!Number.isNaN(requestedS)) {
      physics.state.s = requestedS;
    }
  }
  if (urlParams.has('speed')) {
    const requestedSpeed = parseFloat(urlParams.get('speed'));
    if (!Number.isNaN(requestedSpeed)) {
      physics.state.speed = requestedSpeed;
    }
  }
  if (urlParams.get('boost') === '1') {
    physics.state.boostActive = 1.5;
  }
  if (urlParams.has('laptime')) {
    const requestedLapTime = parseFloat(urlParams.get('laptime'));
    if (!Number.isNaN(requestedLapTime)) {
      physics.state.currentLapTime = requestedLapTime;
      physics.state.totalRaceTime = requestedLapTime;
    }
  }
  if (urlParams.get('finish') === '1') {
    physics.state.raceFinished = true;
    physics.state.finishTotalTime = 64.28;
    physics.state.totalRaceTime = 64.28;
    physics.state.bestLapTime = 20.84;
    physics.state.lapCount = 3;
    showFinishOverlay(64.28, 20.84, false);
  }
  if (urlParams.has('f1step')) {
    const f1Step = parseInt(urlParams.get('f1step'), 10);
    if (f1Step >= 1 && f1Step <= 5) {
      startF1StartCountdown();
      f1CountdownState.elapsed = (f1Step - 1) * f1CountdownState.stepDuration;
      f1CountdownState.lastStepIndex = -1;
      stepF1StartCountdown(0.0);
    }
  }
  setCameraMode(urlParams.has('cam') ? (urlParams.get('cam') === '2' ? 2 : 1) : options.view);
  if (urlParams.get('sparks') === '1') {
    physics.setAutopilot(true);
    physics.state.speed = 0.12;
    physics.state.isDrifting = true;
    physics.state.boostActive = 1.2;
    for (let step = 0; step < 26; step++) {
      const preSt = physics.stepPhysics(1 / 60);
      microKart.kartRoot.position.copy(preSt.position);
      microKart.kartRoot.quaternion.copy(preSt.quaternion);
      microKart.updateKartVisuals(1 / 60, preSt);
    }
  }
  if (urlParams.has('dof')) {
    const requestedDof = parseFloat(urlParams.get('dof'));
    if (!Number.isNaN(requestedDof)) {
      settings.dofStrength = requestedDof;
      if (sliderDof) sliderDof.value = String(requestedDof);
      if (valDof) valDof.textContent = `${requestedDof.toFixed(2)}x`;
    }
  }
  const requestedTimeOffset = urlParams.has('t') ? parseFloat(urlParams.get('t')) || 0.0 : 0.0;
  const appInitTimestamp = performance.now();
  let screenshotFrameCounter = 0;

  // -------------------------------------------------------------------------
  // 7. WINDOW RESIZE & 60FPS ANIMATION LOOP
  // -------------------------------------------------------------------------
  const fitToWindow = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const newDrawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
    fxaaPass.material.uniforms['resolution'].value.set(
      1.0 / newDrawSize.x,
      1.0 / newDrawSize.y
    );
  };
  window.addEventListener('resize', fitToWindow);
  fitToWindow(); // the window may have changed size while loading

  let currentFocusDistance = 0.12;

  // Pre-allocated vectors & 3D probe points for zero-GC exact view-space DOF
  // autofocus
  const _dofCamDir = new THREE.Vector3();
  const _dofVec = new THREE.Vector3();
  const _dofKartPos = new THREE.Vector3();
  const _dofNdc = new THREE.Vector3();
  const deskDofProbePoints = [
    new THREE.Vector3(-0.16, 0.024, 0.23),     // G915 Keyboard front-center
    new THREE.Vector3(-0.28, 0.024, 0.23),     // G915 Keyboard front-left
    new THREE.Vector3(-0.02, 0.024, 0.23),     // G915 Keyboard front-right
    new THREE.Vector3(-0.16, 0.028, 0.15),     // G915 Keyboard rear
    new THREE.Vector3(0.325, 0.032, 0.135),    // Gaming Mouse top
    new THREE.Vector3(0.24, 0.004, 0.24),      // Mousepad front-left corner
    new THREE.Vector3(0.42, 0.004, 0.24),      // Mousepad front-right corner
    catFocus,  // Ginger Cat figurine
    new THREE.Vector3(-0.025, 0.105, -0.045),  // Fifine AM8 Microphone head
    new THREE.Vector3(0.355, 0.125, -0.098),   // White Key-Light Lamp column
    new THREE.Vector3(-0.34, 0.145, -0.045),   // BoYata Laptop Stand
    new THREE.Vector3(-0.42, 0.045, 0.12),     // Stacked Art Books
  ];

  function computeExactViewDepth(worldPt) {
    return _dofVec.subVectors(worldPt, camera.position).dot(_dofCamDir);
  }

  function computeNearestVisibleObjectDepth(kartWorldPt) {
    camera.updateMatrixWorld();
    const minValidZ = camera.near + 0.003;
    let bestZ = Infinity;

    const testCandidate = (pt) => {
      const vz = _dofVec.subVectors(pt, camera.position).dot(_dofCamDir);
      if (vz <= minValidZ || vz >= bestZ) return;
      _dofNdc.copy(pt).project(camera);
      if (Math.abs(_dofNdc.x) <= 0.88 && Math.abs(_dofNdc.y) <= 0.88) {
        bestZ = vz;
      }
    };

    // 1. Test the kart itself
    testCandidate(kartWorldPt);

    // 2. Test 360 points along the active 3D coaster track spline
    const samples = activeSplineData.samples;
    for (let i = 0; i < samples.length; i += 2) {
      const p = samples[i].position;
      _dofKartPos.set(p[0], p[1], p[2]);
      testCandidate(_dofKartPos);
    }

    // 3. Test key surface points on the desk monuments
    for (let i = 0; i < deskDofProbePoints.length; i++) {
      testCandidate(deskDofProbePoints[i]);
    }

    return bestZ < Infinity ? bestZ : computeExactViewDepth(kartWorldPt);
  }

  const moveWorld=elapsedTime=>{
    if(activeTrackId==='coaster')deskLife.update(elapsedTime);
    if(activeTrackId==='suzuka_gp')rainCity.update(elapsedTime,camera);
    if(activeTrackId==='shadow')gulfCity.update(elapsedTime,camera);
    if(activeTrackId==='apex_gp')snowPeaks.update(elapsedTime,camera);
    if(activeTrackId==='winter')winterCity.update(elapsedTime,camera,renderer);
  };
  // 05 has a noon and a night. The headlight and the reflections go with them. Returns 0 at noon, 1 at night.
  function winterLight(){
    const k=winterCity.night;
    microKart.kartRoot.getObjectByName('Headlight').intensity=4.5*k;
    scene.environmentIntensity=.34-.12*k;
    return k;
  }
  // Light and glow of the race. The drone flies in the same light.
  function raceLight(elapsedTime){
    if(isCityTrack()){
      const night=activeTrackId==='suzuka_gp';
      const peaks=activeTrackId==='apex_gp';
      const winter=activeTrackId==='winter';
      const dark=winter ? winterLight() : 0;
      renderer.toneMappingExposure=night ? .82 : winter ? .80+.12*dark : peaks ? .92 : .84;
      bloomPass.strength=night ? .145 : winter ? .04+.09*dark : peaks ? .10 : settings.bloomStrength;
      bloomPass.threshold=night ? .79 : winter ? 1.15-.29*dark : peaks ? .98 : 1.12;
    } else {
      atmosphere.updateAtmosphere(elapsedTime, settings, renderer, bloomPass, scene, diorama);
    }
    activeCoaster.updateUnderTrackLed?.(elapsedTime, ledGlow());
  }
  const drone=createDroneView({camera,composer,renderer,scene,bokehPass,preview:on=>events.preview(on),surprised:()=>events.active});
  function renderDrone(elapsedTime){
    microKart.kartRoot.position.copy(grid.position);
    microKart.kartRoot.quaternion.copy(grid.quaternion);
    bike.seat(camera,false);
    microKart.setCockpitRoadOnly?.(false);
    ghost.mesh.visible=false;
    raceLight(elapsedTime);
    drone.render(elapsedTime,grid,activeSplineData,()=>moveWorld(elapsedTime));
    microKart.setCockpitRoadOnly?.(activeCameraMode===2);
  }
  const renderPlace=createHomePlace({renderer,scene,camera,composer,bokehPass,bloomPass,kart:microKart});
  function renderGrid(dt,elapsedTime){
    microKart.kartRoot.position.copy(grid.position);
    microKart.kartRoot.quaternion.copy(grid.quaternion);
    microKart.updateKartVisuals(dt,grid);
    bike.pose(microKart.chassisGroup,dt,{...grid,lean:null,driftAngle:0,hopHeight:0,nitro:physics.state.nitro,drift:null});
    bike.seat(camera,false);
    microKart.setCockpitRoadOnly?.(false); // the cockpit view hides the car
    ghost.mesh.visible=false;
    if(isCityTrack()){
      const night=activeTrackId==='suzuka_gp';
      const peaks=activeTrackId==='apex_gp';
      const winter=activeTrackId==='winter';
      const dark=winter ? winterLight() : 0;
      bloomPass.strength=night?.11:winter?.03+.08*dark:peaks?.05:.02;
      bloomPass.threshold=night?.88:winter?1.15-.27*dark:peaks?1:1.12;
    }else atmosphere.updateAtmosphere(elapsedTime,settings,renderer,bloomPass,scene,diorama);
    activeCoaster.updateUnderTrackLed?.(elapsedTime,ledGlow());
    renderPlace(elapsedTime,grid,activeSplineData,renderWelcome.turn(elapsedTime),physics.state.setup,()=>moveWorld(elapsedTime));
    microKart.setCockpitRoadOnly?.(activeCameraMode===2);
  }

  function animate() {
    const dt = isScreenshotMode ? 1 / 60 : clock.getDelta();
    const elapsedTime =
      (isScreenshotMode ? screenshotFrameCounter / 60 : clock.getElapsedTime()) +
      requestedTimeOffset;

    if (holding) { // the race waits, the page does not
      if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) music.update();
      requestAnimationFrame(animate);
      return;
    }
    if (elWelcomeOverlay && !elWelcomeOverlay.classList.contains('hidden')) {
      music.update();
      if(drone.on) renderDrone(elapsedTime);
      else if(document.documentElement.dataset.homeView==='grid' && !document.querySelector('.showcase-layout').hidden) renderGrid(dt,elapsedTime);
      else renderWelcome(activeTrackId, elapsedTime);
      if (isScreenshotMode && ++screenshotFrameCounter >= 2) {
        document.body.id = 'screenshot-ready';
      } else {
        requestAnimationFrame(animate);
      }
      return;
    }

    // 0. Step Formula 1 5-Light Start Countdown if active
    events.tick(dt);
    stepF1StartCountdown(isScreenshotMode ? 0.0 : dt);

    // 1. Step 60FPS Rapier3D + Banked Coaster Spline Physics
    const st = physics.stepPhysics(dt);

    // 2. Sync 1:87 Micro-Kart Transform, Wheels, Helmeted Driver & Drift Sparks
    microKart.kartRoot.position.copy(st.position);
    microKart.kartRoot.quaternion.copy(st.quaternion);
    microKart.updateKartVisuals(dt, st);
    bike.pose(microKart.chassisGroup, dt, st);
    microKart.kartRoot.updateMatrixWorld(true);
    bike.road(dt, st, !st.autopilot);
    ghost.update(st);
    testLog.update(st); // test log
    nitroHUD(st);

    // 3. Update Warm Night-Time Lamp Key Lighting, Under-Track LEDs & #1E6BFF Mic Aura
    raceLight(elapsedTime);

    // 4. Update the chase or cockpit camera.
    updateCamera(dt, elapsedTime, st);
    bike.seat(camera, activeCameraMode === 2, bikeView.pull + bikeView.kick, bikeView.shake);
    if(activeTrackId==='coaster')deskLife.update(elapsedTime);
    if(activeTrackId==='suzuka_gp'){
      if(isScreenshotMode && urlParams.has('district')){
        const [from,to]={tanker:[[.262,.050,.028],[.308,.010,-.036]],tanker2:[[.10,.055,.16],[.043,.010,.113]],heap:[[-.09,.07,.14],[-.142,.02,.086]]}[urlParams.get('district')]??[[.014,.291,-.214],[.07,.085,.136]];
        camera.position.set(...from);camera.up.set(0,1,0);camera.lookAt(...to);
      }
      rainCity.update(elapsedTime,camera);
    }
    if(activeTrackId==='winter'){
      if(isScreenshotMode && urlParams.has('district')){
        const [from,to]={hit:[[.108,.20,-.02],[.108,.12,-.45]],side:[[.62,.19,-.12],[.30,.08,-.46]],gate:[[.108,.075,-.27],[.108,.115,-.46]],square:[[.12,.22,.33],[.35,.09,.13]],mother:[[.45,.12,-.2],[.83,.20,-.255]],cinema:[[.108,.13,.20],[.108,.09,.44]],circus:[[-.25,.13,.22],[-.33,.06,.45]],
          airport:[[.40,.15,.26],[.505,.10,.474]],druzhba:[[.52,.14,.06],[.79,.12,.095]],saucer:[[-.42,.14,-.05],[-.79,.15,-.06]],ministry:[[-.42,.14,-.28],[-.69,.13,-.455]],plume:[[.24,.12,.16],[.118,.17,.096]],workers:[[-.24,.13,.21],[-.291,.12,.118]],above:[[-.1,1.35,1.35],[.06,0,-.02]],town:[[.9,.75,1.2],[0,.05,-.05]]}[urlParams.get('district')]??[[0,.3,.9],[0,.1,0]];
        camera.position.set(...from);camera.up.set(0,1,0);camera.lookAt(...to);
      }
      winterCity.update(elapsedTime,camera,renderer);
    }
    if(activeTrackId==='apex_gp'){
      if(isScreenshotMode && urlParams.has('district')){
        const [from,to]={stupa:[[-.02,.13,.36],[-.30,.13,.02]],range:[[-.30,.30,.62],[-.42,.24,-1]],above:[[.62,.86,1.02],[-.10,.04,0]],plan:[[.15,1.75,1.75],[.08,0,.02]],lake:[[.12,.20,.30],[-.25,-.02,.62]],pass:[[-.58,.16,.12],[-.95,.06,-.09]],pasture:[[-.40,.14,-.30],[-.48,.03,-.52]],slope:[[.30,.17,-.16],[.60,.10,-.69]],abbey:[[.60,.15,.30],[1.05,.13,.43]],way:[[.20,.11,.16],[-.285,.08,.052]]}[urlParams.get('district')]??[[0,.3,.9],[0,.1,0]];
        camera.position.set(...from);camera.up.set(0,1,0);camera.lookAt(...to);
      }
      snowPeaks.update(elapsedTime,camera);
    }
    if(activeTrackId==='shadow'){
      if(isScreenshotMode && urlParams.has('district')){
        const west=urlParams.get('district')==='west';
        camera.position.set(west ? .045 : -.84,west ? .36 : .58,west ? .12 : 1.11);
        camera.up.set(0,1,0);
        camera.lookAt(west ? -.53 : 0,.105,west ? .28 : 0);
      }
      gulfCity.update(elapsedTime,camera);
      activeCoaster.setLedGlow(ledGlow());
    }

    // 4b. Dynamically Autofocus Depth of Field (BokehPass)
    // Uses exact view-space Z projection ((P - camera.position) ·
    // cameraForward) so BokehPass's `rawFactor = focus + viewZ` is 0.0000 on
    // the focused target even when off-center in the frame! By default
    // (`!settings.dofFocusNearest`), Mode 3 and all racing/panoramic views lock
    // focus directly onto the car; when `#chk-dof-nearest` is checked, locks
    // onto whichever visible object in the frame is closest to the camera.
    camera.getWorldDirection(_dofCamDir);
    _dofKartPos.copy(st.position).addScaledVector(st.normal, 0.0030);
    const kartViewDepth = computeExactViewDepth(_dofKartPos);
    const safeKartDepth = THREE.MathUtils.clamp(
        kartViewDepth > camera.near + 0.002 ?
            kartViewDepth :
            camera.position.distanceTo(_dofKartPos),
        0.003, 2.2);

    let targetFocusDist;
    if (settings.dofFocusNearest) {
      targetFocusDist = THREE.MathUtils.clamp(
          computeNearestVisibleObjectDepth(_dofKartPos), 0.003, 2.2);
    } else if (activeCameraMode === 2) {
      targetFocusDist = 0.042;
    } else {
      // Focus the chase camera on the kart's view-space depth.
      targetFocusDist = safeKartDepth;
    }
    currentFocusDistance = isScreenshotMode ?
        targetFocusDist :
        THREE.MathUtils.lerp(currentFocusDistance, targetFocusDist, 0.38);

    const urlDofParam = urlParams.get('dof');
    const dofScale =
      urlDofParam !== null ? parseFloat(urlDofParam) : (settings.dofStrength ?? 0.35);
    const activeDofScale = dofScale > 0.01 ? dofScale : 0.0;
    bokehPass.enabled = true;
    if (bokehPass.uniforms) {
      bokehPass.uniforms['focus'].value = currentFocusDistance;
      bokehPass.uniforms['aperture'].value = 0.0042 * activeDofScale;
      bokehPass.uniforms['maxblur'].value = 0.0032 * Math.min(1.5, activeDofScale);
    }

    // 5. Update WebAudio Synth & HUD
    audioSynth.update(st);
    music.update(st);
    updateHUD(st);

    if (isScreenshotMode) {
      if (window.__goWhispeFontsReady === undefined) {
        window.__goWhispeFontsReady = false;
        if (document.fonts && document.fonts.ready) {
          Promise
              .all([
                document.fonts.load('italic 900 48px "Orbitron"'),
                document.fonts.load('italic 900 84px "Orbitron"'),
                document.fonts.load('44px "Press Start 2P"'),
                document.fonts.load('38px "Press Start 2P"'),
                document.fonts.ready,
              ])
              .then(() => {
                window.__goWhispeFontsReady = true;
              })
              .catch(() => {
                window.__goWhispeFontsReady = true;
              });
        } else {
          window.__goWhispeFontsReady = true;
        }
      }
      const allGlbsLoaded =
        loadedGlbStatus.desk &&
        loadedGlbStatus.room;
      const elapsedMs = performance.now() - appInitTimestamp;

      // In headless screenshot mode, let the optional GLBs and web fonts finish
      // loading before running heavy WebGL renders
      if ((!isStandalone && !allGlbsLoaded && elapsedMs < 15000) ||
          (!window.__goWhispeFontsReady && elapsedMs < 3500)) {
        requestAnimationFrame(animate);
        return;
      }

      renderer.info.autoReset = false;
      renderer.info.reset();
      composer.render();
      window.__goWhispeStats = {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
      screenshotFrameCounter++;
      if (screenshotFrameCounter >= 2 || elapsedMs >= 20000) {
        document.body.id = 'screenshot-ready';
        return;
      }
      requestAnimationFrame(animate);
      return;
    }

    // 6. Render with ACES Filmic Tone Mapping + Zero-Geometry-Pass BokehPass + UnrealBloomPass
    renderer.info.autoReset = false;
    renderer.info.reset();
    composer.render();
    window.__goWhispeStats = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    };

    requestAnimationFrame(animate);
  }

  if (isStandalone && !isCircuitReady) {
    warmUpSceneOnGpu();
    isCircuitReady = true;
    updateWelcomeWarmupUI();
  }
  animate();
  if (!isScreenshotMode) setTimeout(ahead, 1500);
}

initApp().catch((err) => {
  console.error('Failed to initialize GoWhispe:', err);
});
