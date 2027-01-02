import { tune, suspension, bike, tankPush } from './Setup.js';
import { rearTyre, brakeTravel, punch, gripLeft, freshDrift, resetBike, tapDrift, failDrift, driftHold, stepDrift, driftYaw, stepLean } from './Drift.js';
import {performance as carPerformance, cornerSpeed, overLimit, brakeForce, brakingSpeed, brakingDistance, PEDAL} from './Cars.js';
import {stepAxles, freshSlip, combinedGrip, CALM} from './Axles.js';
import { BASIC_FULL, basicCar, basicCurvatures, basicAutoSpeed, basicSpeed, basicExitPush } from './Basic.js';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const TAIL_LENGTH = 0.0042; // from the middle of G or H to the end of the tail, in desk metres

// H only. A reference-speed stop with no other losses returns half a pack.
function brakeEnergy(before,after,brakeDelta,reference) {
  const dv=Math.max(0,Math.min(before-after,brakeDelta));
  return .5*dv*(before+after)/(reference*reference);
}

/**
 * Initializes the @dimforge/rapier3d-compat 3D Physics World with colliders for the
 * oak desk, 8 monuments, and 720-sample coaster trimesh, paired with a 60FPS
 * Spline-Assisted Banked Coaster Surface & Raycast Vehicle Controller.
 */
export async function createKartPhysicsController(splineData, manifest, roadGeo, bindInput=true) {
  await RAPIER.init();

  const gravity = { x: 0.0, y: -9.81, z: 0.0 };
  const world = new RAPIER.World(gravity);

  // 1. Static Oak Desk Collider (1100 x 25 x 600 mm, top at Y=0)
  const deskBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0.0, -0.0125, 0.0);
  const deskBody = world.createRigidBody(deskBodyDesc);
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.55, 0.0125, 0.3), deskBody);

  // 2. Static Colliders for the Desk Monuments
  if (manifest && Array.isArray(manifest.desk_objects)) {
    for (const obj of manifest.desk_objects) {
      if (obj.id === 'oak_desk_tabletop') continue;
      const c = obj.center_xyz || obj.base_xyz || obj.mat_center_xyz || [0, 0, 0];
      const d =
        obj.dimensions_wdh ||
        obj.panel_dimensions_wdh ||
        obj.head_dimensions_wdh ||
        obj.mat_dimensions_wdh || [0.06, 0.06, 0.06];
      const bDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
        c[0],
        c[1] + d[2] * 0.5,
        c[2]
      );
      const body = world.createRigidBody(bDesc);
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(d[0] * 0.5, d[2] * 0.5, d[1] * 0.5),
        body
      );
    }
  }

  // 3. Coaster Roadbed Trimesh Collider inside Rapier World (hot-swappable via setTrack)
  let trackBody = null;
  let trackCollider = null;

  // 4. Kinematic Position-Based RigidBody for the 1:87 Micro-Kart (18mm x 12mm x 8mm)
  const kartBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
    0.0,
    0.036,
    0.255
  );
  const kartBody = world.createRigidBody(kartBodyDesc);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.006, 0.004, 0.009).setRestitution(0.4),
    kartBody
  );

  // -------------------------------------------------------------------------
  // MUTABLE CIRCUIT DATA & PRECOMPUTED PERIODIC SPLINE TABLE
  // -------------------------------------------------------------------------
  let basic = false; // true = Basic mode, the v2.0 driving. false = Pro.
  let samples = [];
  let N = 0;
  let totalLength = 3.8371;
  let smoothPositions = [];
  let smoothTangents = [];
  let smoothNormals = [];
  let smoothRights = [];
  let smoothBanks = [];
  let smoothCurvatures = new Float32Array(0);
  let feel = { basic: smoothCurvatures, pro: smoothCurvatures }; // steering curvature of each mode
  let racingProfile = null; // Basic only
  let turns = new Float32Array(0); // 1 / radius in metres, positive to the right
  let startFinishIdx = 0;
  let startFinishArc = 0;
  let sectorStartArcs = {};

  let halfTrackW = 0.011;
  let curbStartLat = 0.0078;
  let railLimitLat = 0.0090;
  let railZoneThreshold = 0.0089;
  let curbExitThreshold = 0.0086;
  let apexGlideLat = 0.0085;
  let wallGrazeLat = 0.0084;
  let peelAwayLat = 0.0083;
  let insideApexTargetLat = 0.0058;

  const _tmpDiff = new THREE.Vector3();

  function loadTrackSplineAndCollider(nextSplineData, nextRoadGeo) {
    if (trackCollider) {
      world.removeCollider(trackCollider, false);
      trackCollider = null;
    }
    if (trackBody) {
      world.removeRigidBody(trackBody);
      trackBody = null;
    }
    if (nextRoadGeo && nextRoadGeo.attributes.position && nextRoadGeo.index) {
      const verts = new Float32Array(nextRoadGeo.attributes.position.array);
      const indices = new Uint32Array(nextRoadGeo.index.array);
      trackBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      trackCollider = world.createCollider(RAPIER.ColliderDesc.trimesh(verts, indices), trackBody);
    }

    samples = nextSplineData.samples;
    N = samples.length;
    totalLength = nextSplineData.total_length_m || 3.8371;
    racingProfile = nextSplineData.racing_profile || null;

    halfTrackW = (nextSplineData.track_width_m || 0.022) * 0.5;
    curbStartLat = halfTrackW - 0.0032;
    railLimitLat = halfTrackW - 0.0020;
    railZoneThreshold = railLimitLat - 0.0001;
    curbExitThreshold = railLimitLat - 0.0004;
    apexGlideLat = railLimitLat - 0.0005;
    wallGrazeLat = railLimitLat - 0.0006;
    peelAwayLat = railLimitLat - 0.0007;
    insideApexTargetLat = halfTrackW - 0.0052;

    smoothPositions = samples.map((s) => new THREE.Vector3().fromArray(s.position));
    for (let pass = 0; pass < 2; pass++) {
      const nextP = smoothPositions.map((v) => v.clone());
      for (let i = 0; i < N; i++) {
        const pPrev = smoothPositions[(i - 1 + N) % N];
        const pCurr = smoothPositions[i];
        const pNext = smoothPositions[(i + 1) % N];
        nextP[i]
          .copy(pCurr)
          .multiplyScalar(0.6)
          .addScaledVector(pPrev, 0.2)
          .addScaledVector(pNext, 0.2);
      }
      for (let i = 0; i < N; i++) {
        smoothPositions[i].copy(nextP[i]);
      }
    }

    smoothTangents = samples.map((s) => new THREE.Vector3().fromArray(s.tangent).normalize());
    smoothNormals = samples.map((s) => new THREE.Vector3().fromArray(s.normal).normalize());
    smoothRights = samples.map((s) => new THREE.Vector3().fromArray(s.right).normalize());
    smoothBanks = samples.map((s) => s.bank_deg || 0);

    for (let pass = 0; pass < 4; pass++) {
      const nextT = smoothTangents.map((v) => v.clone());
      const nextN = smoothNormals.map((v) => v.clone());
      const nextB = smoothBanks.slice();
      const weights = [1, 2, 3, 2, 1];
      for (let i = 0; i < N; i++) {
        nextT[i].set(0, 0, 0);
        nextN[i].set(0, 0, 0);
        let bSum = 0;
        for (let k = -2; k <= 2; k++) {
          const idx = (i + k + N) % N;
          const w = weights[k + 2];
          nextT[i].addScaledVector(smoothTangents[idx], w);
          nextN[i].addScaledVector(smoothNormals[idx], w);
          bSum += smoothBanks[idx] * w;
        }
        nextT[i].normalize();
        nextN[i].normalize();
        nextB[i] = bSum / 9.0;
      }
      for (let i = 0; i < N; i++) {
        smoothTangents[i].copy(nextT[i]);
        smoothRights[i].crossVectors(smoothTangents[i], nextN[i]).normalize();
        smoothNormals[i].crossVectors(smoothRights[i], smoothTangents[i]).normalize();
        smoothBanks[i] = nextB[i];
      }
    }

    // True turn rate in plan view: heading change divided by distance, averaged over about 40 mm.
    // It depends on the road only, not on how densely a circuit is sampled.
    const heading = [0];
    for (let i = 1; i <= N; i++) {
      const a = smoothTangents[i - 1], b = smoothTangents[i % N];
      heading.push(heading[i - 1] + Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z));
    }
    // Heading at any distance, continued across the start of the loop.
    const headingAt = (dist) => {
      const loops = Math.floor(dist / totalLength), d = dist - loops * totalLength;
      let lo = 0, hi = N;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].arc_length_m <= d) lo = mid; else hi = mid;
      }
      const from = samples[lo].arc_length_m, to = hi === N ? totalLength : samples[hi].arc_length_m;
      return loops * heading[N] + heading[lo] + (heading[hi] - heading[lo]) * (d - from) / Math.max(1e-9, to - from);
    };
    turns = Float32Array.from(samples, ({ arc_length_m: at }) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += headingAt(at + k * 0.005 + 0.012) - headingAt(at + k * 0.005 - 0.012);
      return sum / (5 * 0.024);
    });
    // Steering feel keeps the units tuned on Desk Coaster, now the same on every circuit.
    feel = { pro: turns.map((turn) => turn * 0.183), basic: basicCurvatures(smoothTangents, smoothRights) };
    smoothCurvatures = basic ? feel.basic : feel.pro;

    sectorStartArcs = {};
    for (let i = 0; i < N; i++) {
      const s = samples[i];
      if (sectorStartArcs[s.sector] === undefined) {
        sectorStartArcs[s.sector] = s.arc_length_m;
      }
    }

    if (typeof nextSplineData.start_finish_index === 'number') {
      startFinishIdx = ((nextSplineData.start_finish_index % N) + N) % N;
    } else {
      startFinishIdx = Math.min(646, N - 1);
      let minFinishDist = Infinity;
      for (let i = 0; i < N; i++) {
        const s = samples[i];
        if (s.sector === 6) {
          const dx = s.position[0] - 0.0183;
          const dz = s.position[2] - 0.255;
          const d2 = dx * dx + dz * dz;
          if (d2 < minFinishDist) {
            minFinishDist = d2;
            startFinishIdx = i;
          }
        }
      }
    }

    startFinishArc = samples[startFinishIdx].arc_length_m;
    sectorStartArcs[6] = (startFinishArc - 0.025 + totalLength) % totalLength;
  }

  loadTrackSplineAndCollider(splineData, roadGeo);

  // Pre-allocated scratch vectors/matrices to avoid GC allocations on every physics step
  const _p1 = new THREE.Vector3();
  const _left = new THREE.Vector3();
  const _tangentDelta = new THREE.Vector3();
  const _rotMat = new THREE.Matrix4();
  const _baseQuat = new THREE.Quaternion();
  const _yawQuat = new THREE.Quaternion();
  const _sampleOut = {
    index: 0,
    sector: 6,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    bankDeg: 0,
    signedCurvature: 0,
    turn: 0,
    slope: 0,
  };
  const _nextSampleOut = {
    index: 0,
    sector: 6,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    bankDeg: 0,
    signedCurvature: 0,
    turn: 0,
    slope: 0,
  };

  function sampleTrackAtArcLength(sVal, out = _sampleOut) {
    const wrappedS = ((sVal % totalLength) + totalLength) % totalLength;

    let lo = 0;
    let hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].arc_length_m <= wrappedS) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }

    const i0 = lo;
    const i1 = (lo + 1) % N;
    const s0 = samples[i0];
    const s1 = samples[i1];

    const arc0 = s0.arc_length_m;
    const arc1 = i1 === 0 ? totalLength : s1.arc_length_m;
    const segLen = Math.max(1e-6, arc1 - arc0);
    const alpha = THREE.MathUtils.clamp((wrappedS - arc0) / segLen, 0, 1);

    out.position.copy(smoothPositions[i0]).lerp(smoothPositions[i1], alpha);
    out.tangent.copy(smoothTangents[i0]).lerp(smoothTangents[i1], alpha).normalize();
    out.right.copy(smoothRights[i0]).lerp(smoothRights[i1], alpha).normalize();
    out.normal.copy(smoothNormals[i0]).lerp(smoothNormals[i1], alpha).normalize();

    const signedCurvature = THREE.MathUtils.lerp(
      smoothCurvatures[i0],
      smoothCurvatures[i1],
      alpha
    );
    const bankDeg = THREE.MathUtils.lerp(smoothBanks[i0], smoothBanks[i1], alpha);

    out.index = i0;
    out.sector = s0.sector;
    out.bankDeg = bankDeg;
    out.signedCurvature = signedCurvature;
    out.turn = THREE.MathUtils.lerp(turns[i0], turns[i1], alpha);
    out.slope = out.tangent.y;
    return out;
  }

  // -------------------------------------------------------------------------
  // VEHICLE STATE & INPUT LISTENERS
  // -------------------------------------------------------------------------
  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
  };
  const kbKeys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
  };
  const touchKeys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
  };

  const state = {
    s: sectorStartArcs[6], // Start on Sector 6 G915 Viaduct approaching Start/Finish gantry
    lateralOffset: 0.0, // -0.0078m to +0.0078m across the 22mm roadbed
    lateralVel: 0.0,
    speed: 0.0, // Stationary (0.0 m/s) in Manual Mode at startup until player presses W/Up or P
    headingYaw: 0.0, // World-differential heading yaw relative to track tangent (clamped to [-1.05, +1.05] = ±60°)
    turnRight: 0.0, // +1 for D/Right, -1 for A/Left
    steerSmooth: 0.0, // Progressive smoothed manual steering input
    steerAngle: 0.0, // Front wheel steering angle in radians (+0.45 Left A, -0.45 Right D)
    setup: tune(), drift: freshDrift(), lean: { angle: 0, rate: 0 }, nitro: 1, tankPush: 1, spraying: false, throttle: 0, pedal: 0,
    pitch:{angle:0,rate:0}, roll:{angle:0,rate:0},
    topSpeedMultiplier: 1.0,
    basic: false, // set through setBasic()
    cornerCleanTimer: 0.0, // Basic only
    topSpeed: 0.235, // flat-out speed of this car and kit, m/s
    slide: 0.0, // 0 = gripping, 1 = fully sliding wide
    slip: freshSlip(), // G and H in Pro: what each axle does, see Axles.js
    tailOut: 0.0, // G and H in Pro. below 0 the front lets go first, above 0 the rear
    recover: 0.0, // seconds of weak drive left after hitting the outer rail
    runWide: 0.0, // outward speed gained while past the limit, m/s
    steerInput: 0.0,
    isDrifting: false,
    driftDir: 0, // -1 left, +1 right
    driftAngle: 0.0,
    driftChargeTimer: 0.0,
    boostCharge: 1.0, // 0.0 to 1.0 (3 tiers)
    boostActive: 0.0, // remaining turbo boost timer
    hopHeight: 0.0,
    hopVel: 0.0,
    curbRumble: 0.0,
    railImpactActive: false,
    railHitCooldown: 0.0,
    downforceG: 1.0,
    autopilot: false, // Starts 100% in Manual Mode at 0.0 m/s!
    victoryCruise: false, // Celebratory AI cruise after completing 3 laps
    raceClockActive: false, // Starts ticking when F1 5-light countdown turns OFF (or when driving begins)
    countdownLocked: false, // Holds kart at starting grid while 5 F1 red lights count down
    wasCountdownLocked: false,
    launchWindowTimer: 0.0,
    lapCount: 1,
    lapEpoch: 0, lapEligible: true, lastLapValid: false, lapDistance: 0,
    currentLapTime: 0.0,
    totalRaceTime: 0.0,
    lapTimes: [],
    raceFinished: false,
    finishTotalTime: null,
    bestLapTime: null,
    lastLapTime: null,
    sector: 6,
    bankDeg: 0.0,
    altitudeMm: 35.0,
    activeKeysStr: 'NONE',
    lastRoadTurnDeg: 0.0,
    lastSteerTurnDeg: 0.0,
    signedCurvature: 0.0,
    distToLeftRailMm: 9.0,
    distToRightRailMm: 9.0,
    railZone: 'TRACK',
    angledIntoRail: false,
    steeringAway: false,
    position: new THREE.Vector3(0, 0.035, 0.255),
    tangent: new THREE.Vector3(-1, 0, 0),
    right: new THREE.Vector3(0, 0, -1),
    normal: new THREE.Vector3(0, 1, 0),
    quaternion: new THREE.Quaternion(),
  };

  let onLapCompleteCallback = null;
  let onModeChangeCallback = null;
  let onRaceFinishCallback = null;
  let onRailImpactCallback = null;

  function computeActiveKeysStr() {
    return (
      [keys.forward && 'W', keys.left && 'A', keys.backward && 'S', keys.right && 'D']
        .filter(Boolean)
        .join('+') || 'NONE'
    );
  }

  function computeRailZone(latOffset) {
    if (latOffset <= -railZoneThreshold) return 'L-RAIL';
    if (latOffset >= railZoneThreshold) return 'R-RAIL';
    if (latOffset <= -curbStartLat) return 'L-CURB';
    if (latOffset >= curbStartLat) return 'R-CURB';
    return 'TRACK';
  }

  /**
   * Updates 3D world position and right-handed basis quaternion (det = +1)
   * from the current spline arc-length `state.s`, `state.lateralOffset`, and `state.headingYaw`.
   */
  function syncPoseFromSpline() {
    const newFrame = sampleTrackAtArcLength(state.s);
    state.sector = newFrame.sector;
    state.bankDeg = newFrame.bankDeg;
    state.slope = newFrame.slope;
    state.curvature = Math.abs(newFrame.signedCurvature);
    state.signedCurvature = newFrame.signedCurvature;
    state.distToLeftRailMm = (state.lateralOffset - -railLimitLat) * 1000;
    state.distToRightRailMm = (railLimitLat - state.lateralOffset) * 1000;
    state.railZone = computeRailZone(state.lateralOffset);
    state.activeKeysStr = computeActiveKeysStr();
    state.tangent.copy(newFrame.tangent);
    state.right.copy(newFrame.right);
    state.normal.copy(newFrame.normal);

    // Compute magnetic/aerodynamic downforce G-load (1.0G + speed^2 banking G)
    state.downforceG =
      1.0 +
      (basic ? state.speed * state.speed / 0.26 : (state.speed / 0.235) ** 2 * 3.8) * (basic ? state.setup.basic : state.setup).load/.48 +
      Math.abs(Math.sin(THREE.MathUtils.degToRad(newFrame.bankDeg))) * 0.65;

    // World 3D position = spline center + right * lateralOffset + normal * surfaceClearance
    const rumbleLift =
      state.curbRumble > 0
        ? Math.abs(Math.sin(state.s * 620.0)) * 0.00028 * state.curbRumble
        : 0.0;

    state.position
      .copy(newFrame.position)
      .addScaledVector(newFrame.right, state.lateralOffset)
      .addScaledVector(newFrame.normal, 0.0003 + rumbleLift);

    state.altitudeMm = Math.max(0, state.position.y * 1000.0);

    // Right-handed orthonormal basis: +X = left = normal x tangent, +Y = normal, +Z = tangent (det = +1)
    _left.crossVectors(newFrame.normal, newFrame.tangent).normalize();
    _rotMat.makeBasis(_left, newFrame.normal, newFrame.tangent);
    _baseQuat.setFromRotationMatrix(_rotMat);
    _yawQuat.setFromAxisAngle(newFrame.normal, state.headingYaw);
    state.quaternion.copy(_yawQuat.multiply(_baseQuat));
  }

  // Initialize exact right-handed pose at the Start/Finish gantry before frame 1
  syncPoseFromSpline();

  function setAutopilot(val) {
    const nextVal = Boolean(val);
    const changed = state.autopilot !== nextVal;
    state.autopilot = nextVal;
    if (nextVal) {
      state.lapEpoch++;
      state.lapEligible = false;
      state.lapDistance = 0;
      state.victoryCruise = false;
      state.raceFinished = false;
      state.raceClockActive = false;
      state.totalRaceTime = 0.0;
      state.currentLapTime = 0.0;
      state.lapCount = 1;
      state.lapTimes = [];
      state.finishTotalTime = null;
      state.cornerCleanTimer = 0.0;
      state.railImpactActive = false;
      state.railHitCooldown = 0.0;
      if (state.speed < 0.10) {
        state.speed = basic ? 0.187 : 0.08;
      }
    }
    if (changed && onModeChangeCallback) {
      onModeChangeCallback(nextVal);
    }
  }

  function teleportToSector(sectorNum) {
    const targetArc = sectorStartArcs[sectorNum] ?? sectorStartArcs[6] ?? 0.0;
    state.lapEpoch++;
    state.lapEligible = false;
    state.lapDistance = 0;
    state.pitch = {angle:0,rate:0};
    state.roll = {angle:0,rate:0};
    state.s = targetArc;
    state.lateralOffset = 0.0;
    state.lateralVel = 0.0;
    state.headingYaw = 0.0;
    state.turnRight = 0.0;
    state.steerSmooth = 0.0;
    state.steerAngle = 0.0;
    state.steerInput = 0.0;
    state.driftAngle = 0.0;
    state.isDrifting = false;
    state.driftDir = 0;
    state.driftChargeTimer = 0.0;
    state.cornerCleanTimer = 0.0;
    state.railImpactActive = false;
    state.railHitCooldown = 0.0;
    state.angledIntoRail = false;
    state.steeringAway = false;
    state.lastRoadTurnDeg = 0.0;
    state.lastSteerTurnDeg = 0.0;
    state.boostActive = 0.0;
    state.speed = state.autopilot || state.victoryCruise ? (basic ? 0.187 : 0.08) : 0.0;
    syncPoseFromSpline();
  }

  function resetToStart() {
    state.victoryCruise = false;
    state.raceFinished = false;
    state.totalRaceTime = 0.0;
    state.currentLapTime = 0.0;
    state.lapCount = 1;
    state.lapTimes = [];
    state.finishTotalTime = null;
    state.raceClockActive = false;
    state.countdownLocked = false;
    state.wasCountdownLocked = false;
    state.launchWindowTimer = 0.0;
    state.railImpactActive = false;
    state.railHitCooldown = 0.0;
    state.angledIntoRail = false;
    state.steeringAway = false;
    resetBike(state);
    // H shares the energy meter and Shift input. Its battery is race-local.
    if(!bike(state.setup.car))state.nitro=state.setup.car===3 ? 0 : 1;
    state.regenerating=false;
    if(state.setup.car===3)state.pedal=0;
    state.slide=0;state.tailOut=0;state.slip=freshSlip();
    state.runWide=0;
    state.recover=0;
    state.spraying=false;
    teleportToSector(6);
    state.lapEligible = !state.autopilot;
    state.bestLapTime = state.lastLapTime = null;
  }

  function notifyLightsOut() {
    state.countdownLocked = false;
    state.wasCountdownLocked = false;
    state.raceClockActive = true;
    state.launchWindowTimer = 0.30;
    if (!state.autopilot && !state.victoryCruise && keys.forward) {
      state.boostActive = Math.max(state.boostActive, 0.75);
      state.launchWindowTimer = 0.0;
    }
  }

  // The right-hand brake key. The page decides when Enter means braking.
  let brakeHeld = false;
  function setBrakeHeld(value) {
    brakeHeld = Boolean(value);
    if (brakeHeld && state.autopilot) setAutopilot(false);
    syncCombinedKeys();
  }

  function syncCombinedKeys() {
    keys.forward = Boolean(kbKeys.forward || touchKeys.forward);
    keys.backward = Boolean(kbKeys.backward || touchKeys.backward || brakeHeld);
    keys.left = Boolean(kbKeys.left || touchKeys.left);
    keys.right = Boolean(kbKeys.right || touchKeys.right);
    state.activeKeysStr = computeActiveKeysStr();
  }

  function setTouchKey(dir, isDown) {
    if (!(dir in touchKeys)) return;
    const nextDown = Boolean(isDown);
    touchKeys[dir] = nextDown;
    if (nextDown && state.autopilot) {
      setAutopilot(false);
    }
    syncCombinedKeys();
  }

  function clearTouchKeys() {
    touchKeys.forward = false;
    touchKeys.backward = false;
    touchKeys.left = false;
    touchKeys.right = false;
    syncCombinedKeys();
  }

  let nitroHeld=false;
  // Pure Grip Racing (W/A/S/D or Arrow Keys only, plus P for Autopilot. The page handles R and Enter)
  if (bindInput && typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('blur',()=>{nitroHeld=false;});
    window.addEventListener('keydown', (e) => {
      if(e.key==='Shift')nitroHeld=true;
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && !e.target.readOnly) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') {
        kbKeys.forward = true;
        if (state.autopilot) setAutopilot(false);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        kbKeys.backward = true;
        if (state.autopilot) setAutopilot(false);
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        kbKeys.left = true;
        if (state.autopilot) setAutopilot(false);
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        kbKeys.right = true;
        if (state.autopilot) setAutopilot(false);
      } else if (code === 'KeyP') {
        setAutopilot(!state.autopilot);
      }
      syncCombinedKeys();
    });

    window.addEventListener('keyup', (e) => {
      if(e.key==='Shift')nitroHeld=false;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') kbKeys.forward = false;
      else if (code === 'KeyS' || code === 'ArrowDown') kbKeys.backward = false;
      else if (code === 'KeyA' || code === 'ArrowLeft') kbKeys.left = false;
      else if (code === 'KeyD' || code === 'ArrowRight') kbKeys.right = false;
      syncCombinedKeys();
    });

    window.addEventListener('blur', () => {
      brakeHeld = false;
      kbKeys.forward = false;
      kbKeys.backward = false;
      kbKeys.left = false;
      kbKeys.right = false;
      clearTouchKeys();
    });
  }

  // Fastest speed right now that still lets this car slow down in time for every bend ahead.
  const _aheadOut = { position: new THREE.Vector3(), tangent: new THREE.Vector3(), right: new THREE.Vector3(), normal: new THREE.Vector3() };
  function safeSpeed(margin = 1, reaction = 0) {
    const car = carPerformance(state.setup, state.topSpeedMultiplier);
    // Match the warning and the simulated rider to the tyre, even outside a drift.
    if (bike(state.setup.car)) margin *= Math.sqrt(rearTyre(state.setup).grip);
    const lead = reaction * Math.abs(state.speed); // distance covered before the driver reacts
    // A hybrid can enter the braking zone above the unassisted top speed.
    const approach = state.setup.car===3 ? Math.max(car.top,state.speed) : car.top;
    const reach = brakingDistance(car, approach) + 0.02 + lead;
    let best = Infinity;
    for (let d = 0; d <= reach; d += 0.008) {
      const at = sampleTrackAtArcLength(state.s + d, _aheadOut);
      const limit = cornerSpeed(car, at.turn, at.bankDeg) * margin;
      best = Math.min(best, brakingSpeed(car, limit, Math.max(0, d - lead - 0.008), 0.8));
    }
    return best;
  }

  // -------------------------------------------------------------------------
  // 60FPS PHYSICS STEP
  // -------------------------------------------------------------------------
  function stepPhysics(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const frame = sampleTrackAtArcLength(state.s);
    state.activeKeysStr = computeActiveKeysStr();
    state.signedCurvature = frame.signedCurvature;

    // Pro: the car sets the speeds and the circuit only supplies its shape. Basic keeps the v2.0 numbers.
    const setup=state.setup;
    const hybrid=setup.car===3;
    const initialSpeed=state.speed;
    const pace=state.topSpeedMultiplier;
    const car=carPerformance(setup,pace);
    const two=bike(setup.car); // T: leans and drifts, on the physical limits in both modes
    // Spraying in a bend takes grip from T. In Basic the car slows for bends by itself, so there it would only brake.
    const hold=two?driftHold(state,setup)*(state.spraying&&!basic?gripLeft(punch(state)):1):1;
    // The tyre slider changes cornering only. Keep the original aero term for braking.
    const tyreGrip=two ? rearTyre(setup).grip : 1;
    if(hold!==1){car.grip*=hold;car.aero*=hold;}
    const brakingCar=tyreGrip!==1
      ? {...car,aero:car.aero/tyreGrip} : car;
    const old=basic&&!two?basicCar(racingProfile,setup,pace):null;
    state.topSpeed=old?BASIC_FULL:car.top;
    const steerResponseRate = old?old.steer:12*setup.response;
    const curbGripPenalty = old?old.curb:0.12*setup.curb;

    let cooldown = Math.max(0, state.railHitCooldown - clampedDt); // a higher value later on means a new hit
    if (state.railHitCooldown > 0) {
      state.railHitCooldown = Math.max(0.0, state.railHitCooldown - clampedDt);
    }

    // Track F1 5-light countdown lights-out transition for F1 Grid Launch Surge (0.30s window)
    if (state.countdownLocked) {
      state.wasCountdownLocked = true;
      state.launchWindowTimer = 0.0;
    } else if (state.wasCountdownLocked) {
      state.wasCountdownLocked = false;
      state.launchWindowTimer = 0.30;
    }

    if (state.launchWindowTimer > 0) {
      if (!state.autopilot && !state.victoryCruise && keys.forward) {
        state.boostActive = Math.max(state.boostActive, 0.75);
        state.launchWindowTimer = 0.0;
      } else {
        state.launchWindowTimer = Math.max(0.0, state.launchWindowTimer - clampedDt);
      }
    }

    const isAiCruise = state.autopilot;
    let throttle = 0.0;
    let turnRight = 0.0;

    if (isAiCruise) {
      throttle = 1.0;
      const apexCap = !old || old.lookahead ? Math.min(0.0026, curbStartLat * 0.28) : 0.0014;
      const apexScale = !old || old.lookahead ? 0.00095 : 0.0005;
      const idealApexOffset = THREE.MathUtils.clamp(
        -frame.signedCurvature * apexScale,
        -apexCap,
        apexCap
      );
      const latError = idealApexOffset - state.lateralOffset;
      turnRight = THREE.MathUtils.clamp(latError * 36.0, -0.35, 0.35);
      state.steerSmooth = turnRight;

      const targetAutoYaw = THREE.MathUtils.clamp(-turnRight * 0.14, -0.14, 0.14);
      const yawAlpha = 1.0 - Math.exp(-10.5 * clampedDt);
      state.headingYaw = THREE.MathUtils.lerp(state.headingYaw, targetAutoYaw, yawAlpha);

      const driftAlpha = 1.0 - Math.exp(-8.0 * clampedDt);
      if (Math.abs(frame.signedCurvature) > 0.52 && state.speed > 0.10) {
        state.isDrifting = true;
        state.driftDir = Math.sign(frame.signedCurvature) || 1;
        state.driftAngle = THREE.MathUtils.lerp(
          state.driftAngle,
          -state.driftDir * 0.20,
          driftAlpha
        );
        state.boostCharge = Math.min(1.0, state.boostCharge + clampedDt * 0.28);
      } else {
        state.isDrifting = false;
        state.driftDir = 0;
        state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, 0.0, driftAlpha);
      }

      if (old && frame.sector === 6 && state.boostCharge > 0.45) {
        state.boostActive = 0.45;
        state.boostCharge = Math.max(0.2, state.boostCharge - clampedDt * 0.35);
      }
    } else if (state.raceFinished) {
      throttle = 0.0;
      turnRight = 0.0;
      state.boostActive = 0.0;
      state.isDrifting = false;
      state.driftDir = 0;
      const stopAlpha = 1.0 - Math.exp(-8.0 * clampedDt);
      state.headingYaw = THREE.MathUtils.lerp(state.headingYaw, 0.0, stopAlpha);
      state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, 0.0, stopAlpha);
    } else {
      if (keys.forward) throttle += 1.0;
      if (keys.backward) throttle -= 1.0;
      // Braking wins over a held W. In Basic, W + S still coasts as in v2.0.
      if (keys.forward && keys.backward && (!old || brakeHeld || hybrid)) throttle = -1.0;
      turnRight = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    }

    if (state.boostActive > 0) {
      state.boostActive = Math.max(0.0, state.boostActive - clampedDt);
    } else if (!state.isDrifting) {
      state.boostCharge = Math.min(1.0, state.boostCharge + clampedDt * 0.06);
    }

    state.throttle = throttle;
    // The brake builds up while the key is held, so a tap only trims the speed. T uses this in both modes.
    const travel = two ? brakeTravel(setup) : PEDAL;
    const previousPedal = state.pedal;
    state.pedal = throttle < 0 ? Math.min(1, state.pedal + clampedDt / travel) : 0;
    state.spraying = nitroHeld && !isAiCruise && !state.countdownLocked && !state.raceFinished &&
      throttle>0 && state.nitro>0 && state.speed>=0;
    state.tankPush = two ? tankPush(state.nitro) : 1; // only T's push follows how full the tank is
    // A nearly empty battery can assist only for the fraction of this step it can pay for.
    if(hybrid && state.spraying && clampedDt>0)
      state.tankPush=Math.min(1,state.nitro*setup.duration/clampedDt);
    if(state.spraying){
      state.nitro = Math.max(0,state.nitro-clampedDt/setup.duration);
      state.boostActive=Math.max(state.boostActive,clampedDt);
    }

    // Longitudinal: traction-limited off the line, then power / speed against air drag.
    const v = Math.abs(state.speed);
    // Basic on T: hold W and it slows for the bends by itself. A slide carries more speed through.
    const assist = two && basic && throttle > 0 && !isAiCruise ? safeSpeed(.97 * Math.sqrt(hold / tyreGrip)) : Infinity;
    const air = car.air * v * v;
    const slopePull = -frame.slope * 0.09 * pace * pace;
    const axled = !!setup.axleHold && !old && !isAiCruise;
    const extra = two
      ? (state.spraying ? .072*setup.thrust*state.tankPush : state.boostActive>0 ? .058 : 0)
      : (state.spraying ? .04*setup.thrust*state.tankPush : state.boostActive>0 ? .04 : 0);
    const requested=(Math.min(car.launch,car.power/Math.max(v,1e-3))+extra*pace*pace)*(state.recover>0 ? .2 : 1);
    const effort=throttle>0 && state.speed>=0 ? requested/car.launch : 0;
    const allocation=axled ? combinedGrip(car,setup,v,frame.turn,frame.bankDeg,state.pedal,effort,throttle===0,state.slip.angle) : null;
    const share=allocation?.scale ?? 1;
    let recovered = 0;
    if (old) {
      state.speed = isAiCruise
        ? basicAutoSpeed(state, frame, old, clampedDt, totalLength, (d) => sampleTrackAtArcLength(state.s + d, _nextSampleOut).signedCurvature)
        : basicSpeed(state, frame, old, throttle, clampedDt);
    } else if (isAiCruise) {
      const safe = safeSpeed(0.9);
      if (v < safe) {
        state.speed = Math.min(safe, state.speed + (Math.min(car.launch, car.power / Math.max(v, 1e-3)) - air + slopePull) * clampedDt);
      } else {
        state.speed = Math.max(safe, state.speed - brakeForce(brakingCar, v) * clampedDt);
      }
    } else if (state.raceFinished) {
      state.speed = Math.sign(state.speed) * Math.max(0, v - 0.12 * clampedDt);
    } else if (throttle > 0 && v > assist) {
      state.speed = Math.max(assist, v - (brakeForce(brakingCar, v) + air) * clampedDt);
    } else if (throttle > 0) {
      const drive = state.speed < -0.005
        ? brakeForce(brakingCar, v)
        : requested*share;
      const next = state.speed + (drive - Math.sign(state.speed) * air + slopePull) * clampedDt;
      state.speed = state.speed >= 0 ? Math.max(0, next) : next; // no rolling back with W held
    } else if (hybrid && throttle < 0 && initialSpeed > .004) {
      // Integrate brake work during the pedal ramp. Keep air, slope and tyre scrub out of the battery.
      const bendsUnderBraking=axled && (Math.abs(frame.turn)>1e-3 || state.slip.angle>0);
      const steps = Math.ceil(240 * clampedDt), h = clampedDt / (steps || 1);
      for (let i=0; i<steps && state.speed>0; i++) {
        const speed = state.speed;
        const pedal = Math.min(1, previousPedal + (i+.5)*h/travel);
        const portion = bendsUnderBraking ? combinedGrip(car,setup,speed,frame.turn,frame.bankDeg,pedal,0,false,state.slip.angle).scale : 1;
        const brake = brakeForce(brakingCar,speed)*pedal*portion;
        state.speed = Math.max(0,speed-(brake+car.air*speed*speed-slopePull)*h);
        recovered += brakeEnergy(speed,state.speed,brake*h,car.base);
      }
    } else if (throttle < 0) {
      // S brakes first, then reverses gently.
      state.speed = state.speed > 0.004
        ? Math.max(0, state.speed - (brakeForce(brakingCar, v) * state.pedal * share + air - slopePull) * clampedDt)
        : Math.max(-0.05 * pace, state.speed - 0.08 * clampedDt);
    } else {
      // Lift: engine braking and air. Never more than the speed left, so the car settles at rest.
      const rolled = Math.sign(state.speed) * Math.max(0, v - (car.engineBrake * (1 + 3 * v / car.base) + air) * clampedDt);
      state.speed = v < 0.002 ? 0 : rolled + (v > 0.02 ? slopePull * clampedDt : 0);
    }

    state.regenerating=false;
    if (hybrid && throttle<0 && !isAiCruise && !state.countdownLocked && !state.raceFinished && state.nitro<1) {
      // Basic's reference is the stock speed for the track, independent of the fitted wings.
      if (old && initialSpeed>.01)
        recovered = brakeEnergy(initialSpeed,Math.max(0,state.speed),1.35*clampedDt,old.top/setup.basic.top);
      state.nitro=Math.min(1,state.nitro+recovered);
      state.regenerating=recovered>0;
    }

    // W + brake stops the car but never reverses it.
    if (keys.forward && throttle < 0 && initialSpeed >= 0) state.speed = Math.max(0, state.speed);
    state.recover = Math.max(0, state.recover - clampedDt);

    // Too fast for the bend: the tyres run wide and scrub speed, more the further past the limit.
    // The limit comes from the real radius, the bank and this car's grip and downforce.
    let over, tail = 0, pulled = 0;
    state.slip.lost=0;
    if (allocation) {
      const slip = state.slip;
      const missing=stepAxles(slip,{v,turn:frame.turn,steer:state.steerSmooth,drive:effort,grip:allocation,dt:clampedDt});
      state.slide = Math.max(slip.front, slip.rear);
      tail = Math.min(1, slip.angle / 0.26);
      // A tail that hangs out turns the nose in, and the car follows it towards the inside as long as it has not gone round.
      pulled = state.speed * Math.sin(Math.min(slip.angle, 0.35)) * 0.30 * (1 - slip.spun) * (1 - .45*slip.rear);
      if (missing > 1e-5) state.runWide = (state.runWide + missing * clampedDt) * (throttle > 0 ? 1 : Math.exp(-CALM * clampedDt)); else state.runWide *= Math.exp(-14 * clampedDt);
      // Apply lateral dissipation once, after service braking and H recovery.
      slip.lost=Math.min(.5*state.speed**2, slip.power*clampedDt);
      if(slip.lost>0) state.speed=Math.sign(state.speed)*Math.sqrt(Math.max(0,state.speed**2-2*slip.lost));
    } else {
      state.slip.power = 0;
      over = isAiCruise || old ? 0 : overLimit(car, state.speed, frame.turn, frame.bankDeg);
      state.slide = THREE.MathUtils.clamp((over - 0.05) / 0.8, 0, 1);
      if (over > 0.05) {
        // The missing grip pushes the car outward. Scrubbing always slows less than the brakes do.
        const missing = state.speed ** 2 * Math.abs(frame.turn) * (1 - 1 / (1 + over));
        state.runWide += missing * clampedDt;
        state.speed -= 0.62 * brakeForce(brakingCar, v) * state.slide * clampedDt;
      } else {
        state.runWide *= Math.exp(-14 * clampedDt);
      }
    }
    state.tailOut = tail;

    if (state.countdownLocked) {
      state.speed = 0.0;
    }

    const apexFactor = isAiCruise
      ? 1.0
      : THREE.MathUtils.clamp(
          1.0 - frame.signedCurvature * state.lateralOffset * 16.0,
          0.88,
          1.14
        );

    if (two) stepDrift(state, { dt: clampedDt, steer: turnRight, turn: frame.turn, top: car.top, setup,
      live: !isAiCruise && !state.raceFinished && !state.countdownLocked });

    // 1. Damped Curvature-Matched Heading Model (Zero Ping-Pong, Active Steering Required in Corners)
    if (!isAiCruise) {
      const prevYaw = state.headingYaw;
      state.steerSmooth = THREE.MathUtils.lerp(
        state.steerSmooth,
        turnRight,
        1.0 - Math.exp(-(turnRight !== 0 ? 16.0 : 20.0) * clampedDt)
      );

      // Speed factor so the kart doesn't spin in place at 35° while accelerating from low speed
      const speedRatio = old
        ? THREE.MathUtils.clamp(Math.abs(state.speed) / old.top, 0.0, 1.15)
        : THREE.MathUtils.clamp(Math.abs(state.speed) / (0.11 * pace), 0.3, 1.15);
      const steerSpeedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / (old ? 0.11 : 0.05 * pace), 0.25, 1.0);
      const { grip } = old ? setup.basic : setup, balance = old ? setup.basic.balance : setup.turnIn;

      // Natural outward drift angle caused by track curvature when NOT steering (W only):
      // Right turn (signedCurvature > 0) -> positive headingYaw (drifts left into outside L-RAIL).
      // Left turn (signedCurvature < 0)  -> negative headingYaw (drifts right into outside R-RAIL).
      // Smoothly saturates via tanh so extreme spiral hairpins (|curv| ~ 5.4) never overpower player steering.
      const roadDriftYaw = Math.tanh(frame.signedCurvature * 0.55) * 0.29 * Math.max(0.25, speedRatio) / (1+(grip-1)*1.18*speedRatio**2);

      // Check if player is steering WITH the corner (D in right turn, A in left turn)
      const isSteeringWithCorner = turnRight !== 0 && turnRight * frame.signedCurvature > 0.20;
      const isWrongWaySteer = turnRight !== 0 && turnRight * frame.signedCurvature < -0.20;

      // Inside-apex racing-line stabilizer: guides onto inside apex line inside the FIA curb
      const insideProgress = turnRight * state.lateralOffset;
      const apexTargetOffset = insideApexTargetLat;

      let targetYaw = 0.0;
      if (turnRight === 0) {
        targetYaw = roadDriftYaw;
      } else if (isSteeringWithCorner) {
        const distToApex = apexTargetOffset - insideProgress;
        const apexSteerFactor = THREE.MathUtils.clamp(distToApex / 0.0045, -0.45, 1.0);
        const inwardCarveYaw = -state.steerSmooth * 0.21 * steerSpeedFactor * apexSteerFactor * (1+balance*speedRatio**2);
        targetYaw = roadDriftYaw * (1.0 - Math.abs(state.steerSmooth)) + inwardCarveYaw;
      } else if (isWrongWaySteer) {
        targetYaw = roadDriftYaw - state.steerSmooth * 0.20 * steerSpeedFactor;
      } else {
        targetYaw = roadDriftYaw - state.steerSmooth * 0.185 * steerSpeedFactor;
      }

      // Sliding tyres answer the wheel less and point the car wide.
      // With axles of their own only a sliding front answers less. How far the car runs wide is already in runWide.
      targetYaw = axled
        ? targetYaw * (1 - 0.70 * state.slip.front) + Math.sign(frame.turn) * 0.05 * state.slip.front
        : targetYaw * (1 - 0.75 * state.slide) + Math.sign(frame.turn) * 0.30 * state.slide;
      targetYaw = THREE.MathUtils.clamp(targetYaw, -0.34, 0.34);
      if (two) targetYaw = driftYaw(state, { steer: turnRight, apex: apexTargetOffset, dt: clampedDt, setup }) ?? targetYaw;

      let yawResponseRate = turnRight !== 0 ? steerResponseRate : Math.max(10.5, steerResponseRate - 1.0);
      // Residual slip affects actual steering recovery only while the rear straightens.
      if (two && !state.drift.on) {
        const tyre = rearTyre(setup);
        yawResponseRate *= 1 + tyre.exitResponse * Math.min(1, Math.abs(state.driftAngle) / tyre.angle);
      }
      const nextYaw = THREE.MathUtils.lerp(
        prevYaw,
        targetYaw,
        1.0 - Math.exp(-yawResponseRate * clampedDt)
      );

      // Decompose per-step road vs steer yaw contribution for live telemetry logging
      const roadOnlyYaw = THREE.MathUtils.lerp(
        prevYaw,
        roadDriftYaw,
        1.0 - Math.exp(-yawResponseRate * clampedDt)
      );
      const roadStepRad = roadOnlyYaw - prevYaw;
      const steerStepRad = nextYaw - roadOnlyYaw;

      state.headingYaw = THREE.MathUtils.clamp(nextYaw, -0.42, 0.42);
      state.lastRoadTurnDeg = (roadStepRad * 180) / Math.PI;
      state.lastSteerTurnDeg = (steerStepRad * 180) / Math.PI;
    } else {
      state.lastRoadTurnDeg = 0.0;
      state.lastSteerTurnDeg = 0.0;
    }

    state.turnRight = turnRight;
    state.steerAngle = -(isAiCruise ? turnRight : state.steerSmooth) * 0.45; // +0.45 rad for Left (A), -0.45 rad for Right (D)
    state.steerInput = THREE.MathUtils.lerp(
      state.steerInput,
      turnRight,
      1.0 - Math.exp(-12.0 * clampedDt)
    );

    if (two) {
      // The angle of the body comes from the drift itself.
      state.isDrifting = state.drift.on;
      state.driftDir = state.drift.on ? state.drift.dir : 0;
    } else if (!isAiCruise) {
      // Slip and sparks. Basic: steering hard into a bend at speed. Pro: only when the tyres are past their limit.
      if (
        old
          ? Math.abs(state.steerInput) > 0.35 && Math.abs(frame.signedCurvature) > 0.30 && state.speed > 0.11
          : (state.slide > 0.08 || tail > 0.15) && state.speed > 0.03
      ) {
        state.isDrifting = true;
        state.driftDir = (old ? Math.sign(turnRight) || Math.sign(state.steerInput) : Math.sign(frame.turn)) || 1;
        state.driftAngle = THREE.MathUtils.lerp(
          state.driftAngle,
          // A tail that steps out points the nose into the bend, a car that pushes hardly turns its body.
          axled ? -state.driftDir * (state.slip.angle + 0.03 * state.slip.front) : -state.driftDir * 0.18,
          1.0 - Math.exp(-10.0 * clampedDt)
        );
        state.boostCharge = Math.min(1.0, state.boostCharge + clampedDt * 0.32);
      } else {
        state.isDrifting = false;
        state.driftDir = 0;
        state.driftAngle = THREE.MathUtils.lerp(
          state.driftAngle,
          0.0,
          1.0 - Math.exp(-11.0 * clampedDt)
        );
      }
      if (old) basicExitPush(state, frame, throttle, clampedDt, railLimitLat - 0.0005, railZoneThreshold);
    }

    // 2. Pure Nose-Driven Lateral Velocity (zero sideways magnet pull)
    let lateralDot = 0.0;
    if (isAiCruise) {
      lateralDot =
        state.speed * (-Math.sin(state.headingYaw)) +
        turnRight * 0.024 * (0.35 + 0.65 * Math.min(1.0, Math.abs(state.speed) / (old ? 0.10 : 0.05)));
    } else {
      lateralDot = state.speed * (-Math.sin(state.headingYaw)) * 0.82 - Math.sign(frame.turn) * state.runWide;
      // Not further in than the inside line.
      if (pulled > 0) lateralDot += Math.sign(frame.turn) * pulled * THREE.MathUtils.clamp((insideApexTargetLat - Math.sign(frame.turn) * state.lateralOffset) / 0.0045, 0, 1);
    }
    state.lateralVel = lateralDot;
    state.lateralOffset += lateralDot * clampedDt;

    // 3. Two-Stage Curb Warning & Outside-Guardrail Impact / Pinning Stop
    state.curbRumble = 0.0;
    const absLat = Math.abs(state.lateralOffset);
    const signLatCurrent = Math.sign(state.lateralOffset) || 1;
    const isInsideApexRail =
      Math.abs(frame.signedCurvature) > 0.35 &&
      signLatCurrent * frame.signedCurvature > 0;
    state.angledIntoRail =
      absLat >= curbStartLat &&
      !isInsideApexRail &&
      ((signLatCurrent > 0 && state.headingYaw < -0.05) ||
        (signLatCurrent < 0 && state.headingYaw > 0.05));
    state.steeringAway =
      absLat >= curbStartLat &&
      ((signLatCurrent > 0 && turnRight < 0) || (signLatCurrent < 0 && turnRight > 0));

    if (absLat < curbExitThreshold) {
      state.railImpactActive = false;
    }

    // The tail hangs out over the middle of the car, so it reaches the outer rail first and is knocked straight.
    const reach = tail > 0.4 && state.slide > 0 && signLatCurrent * frame.turn < 0 ? TAIL_LENGTH * Math.sin(Math.abs(state.driftAngle)) : 0;
    if (reach > 0 && absLat < railLimitLat && absLat + reach >= railLimitLat && state.railHitCooldown <= 0) {
      state.railHitCooldown = 0.3;
      state.driftAngle *= -0.35;
      state.headingYaw = signLatCurrent * 0.05;
      state.runWide = 0; state.slip.angle *= 0.3;
      state.recover = Math.max(state.recover, 0.1 + 0.9 * state.slide + (axled ? 0.55 : 0));
      state.speed = Math.min(state.speed, Math.max(0.025 * pace, cornerSpeed(car, frame.turn, frame.bankDeg) * (0.86 - 0.4 * state.slide)));
      state.hopVel = Math.max(state.hopVel, 0.005);
      if (onRailImpactCallback) onRailImpactCallback(0.3 + 0.6 * state.slide);
    }

    if (absLat >= curbStartLat && absLat < railLimitLat) {
      state.curbRumble = THREE.MathUtils.clamp((absLat - curbStartLat) / 0.0012, 0.0, 1.0);
      if (!isAiCruise && !isInsideApexRail) {
        state.speed *= 1.0 - curbGripPenalty * state.curbRumble * clampedDt;
      }
    } else if (absLat >= railLimitLat) {
      const signLat = Math.sign(state.lateralOffset) || 1;
      state.lateralOffset = signLat * railLimitLat;
      state.lateralVel = 0.0;

      if (!isAiCruise) {
        const insideApexContact =
          Math.abs(frame.signedCurvature) > 0.35 && signLat * frame.signedCurvature > 0;
        const steeringAway =
          (signLat > 0 && turnRight < 0) || (signLat < 0 && turnRight > 0);
        const steeringIntoWall =
          (signLat > 0 && turnRight > 0) || (signLat < 0 && turnRight < 0);

        if (state.slide > 0 && signLat * frame.turn < 0) {
          // Slid into the outer rail. The car leaves slower than if it had braked for the bend.
          state.lateralOffset = signLat * peelAwayLat;
          state.headingYaw = signLat * 0.05;
          state.curbRumble = 1.0;
          state.boostActive = 0.0;
          state.runWide = 0.0;
          if (state.railHitCooldown <= 0.0) {
            state.railHitCooldown = 0.3;
            // Hard hits also cost traction for a moment, so bouncing off the rail never beats braking.
            state.recover = Math.max(state.recover, 0.1 + 1.1 * state.slide + (axled ? 0.55 : 0)); // a slide can be caught now, so hitting costs more
            state.speed = Math.min(state.speed, Math.max(0.025 * pace, cornerSpeed(car, frame.turn, frame.bankDeg) * (0.8 - 0.4 * state.slide)));
            state.hopVel = Math.max(state.hopVel, 0.006 + 0.005 * state.slide);
            if (onRailImpactCallback) onRailImpactCallback(0.35 + 0.65 * state.slide);
          }
        } else if (insideApexContact && !steeringIntoWall) {
          state.lateralOffset = signLat * apexGlideLat;
          state.headingYaw = signLat > 0
            ? Math.max(0.0, state.headingYaw)
            : Math.min(0.0, state.headingYaw);
          state.curbRumble = 0.5;
          state.angledIntoRail = false;
          state.steeringAway = steeringAway;
        } else {
          const wallIncidenceRad = -signLat * state.headingYaw;
          const hardCrashIntoWall =
            wallIncidenceRad >= 0.165 ||
            (steeringIntoWall && Math.abs(frame.signedCurvature) < 0.35);

          if (!hardCrashIntoWall && !steeringAway) {
            state.lateralOffset = signLat * wallGrazeLat;
            state.headingYaw = signLat * 0.065;
            state.curbRumble = 0.85;
            state.isDrifting = true;
            state.driftDir = -signLat;
            state.angledIntoRail = false;
            state.steeringAway = false;
            if (state.railHitCooldown <= 0.0) {
              state.railHitCooldown = 0.22;
              state.speed *= 0.88;
              state.hopVel = Math.max(state.hopVel, 0.005);
              if (onRailImpactCallback) onRailImpactCallback(0.28);
            }
          } else {
            state.boostActive = 0.0;
            state.cornerCleanTimer = 0.0;
            const angledIntoRail = hardCrashIntoWall;
            state.angledIntoRail = angledIntoRail;
            state.steeringAway = steeringAway;

            if (!state.railImpactActive && angledIntoRail && !steeringAway) {
              state.railImpactActive = true;
              state.railHitCooldown = 0.25;
              const impactSeverity = THREE.MathUtils.clamp(
                0.5 +
                  Math.abs(state.headingYaw) * 1.2 +
                  (Math.abs(state.speed) / (old ?? car).top) * 0.4,
                0.4,
                1.0
              );
              state.speed *= 0.42;
              state.hopVel = Math.max(state.hopVel, 0.010);
              if (onRailImpactCallback) onRailImpactCallback(impactSeverity);
            }

            if (angledIntoRail && !steeringAway) {
              state.headingYaw = -signLat * THREE.MathUtils.clamp(Math.abs(state.headingYaw), 0.14, 0.22);
              state.speed = Math.max(0.0, state.speed - (old ? 0.55 : 0.25) * clampedDt);
              state.curbRumble = 1.0;
            } else if (steeringAway) {
              state.railImpactActive = false;
              state.headingYaw = signLat * 0.13;
              state.lateralOffset = signLat * peelAwayLat;
              state.speed = Math.max(state.speed, (old ? 0.085 : 0.04) * pace);
            }
          }
        }
      }
    }

    // Advance arc-length s along periodic loop projected by cos(headingYaw) and inside-apex racing line factor
    if (two && state.railHitCooldown > cooldown) failDrift(state);
    const prevS = state.s;
    const forwardProjection = isAiCruise ? 1.0 : Math.max(0.0, Math.cos(state.headingYaw));
    const ds = (state.speed * forwardProjection * clampedDt) / apexFactor;
    state.s = ((state.s + ds) % totalLength + totalLength) % totalLength;

    // Continuous 3-Lap Total Race Clock & Lap Completion (Manual Mode only; NEVER advances in Autopilot P)
    if (state.autopilot) {
      state.raceClockActive = false;
      state.currentLapTime = 0.0;
      state.totalRaceTime = 0.0;
      state.lapCount = 1;
    } else if (!state.victoryCruise && !state.raceFinished) {
      if (state.currentLapTime > 0 && state.totalRaceTime < state.currentLapTime) {
        state.totalRaceTime = state.currentLapTime;
      }
      if (!state.countdownLocked && Math.abs(state.speed) > 0.005) {
        state.raceClockActive = true;
      }
      if (!state.countdownLocked && state.raceClockActive) {
        state.lapDistance += ds;
        state.currentLapTime += clampedDt;
        state.totalRaceTime += clampedDt;
      }
      if (state.speed > 0 && state.raceClockActive && !state.countdownLocked) {
        const distBefore =
          ((startFinishArc - prevS) % totalLength + totalLength) % totalLength;
        const crossed = distBefore > 0 && distBefore <= ds;
        if (crossed && !state.lapEligible) {
          // Rejoin after a sector jump or AI driving. Start a fresh timed lap.
          state.lapEpoch++;
          state.lapEligible = true;
          state.currentLapTime = 0;
          state.lapDistance = ds - distBefore;
        } else if (crossed && state.lapDistance >= totalLength - 1e-7 && state.currentLapTime > 2.5) {
          state.lastLapValid = true;
          state.lapDistance = ds - distBefore;
          state.lastLapTime = state.currentLapTime;
          if (state.bestLapTime === null || state.lastLapTime < state.bestLapTime) {
            state.bestLapTime = state.lastLapTime;
          }
          state.lapTimes.push(state.lastLapTime);
          state.currentLapTime = 0.0;

          if (state.lapCount < 3) {
            const completedLap = state.lapCount;
            state.lapCount += 1;
            if (onLapCompleteCallback) {
              onLapCompleteCallback(
                state.lastLapTime,
                state.bestLapTime,
                completedLap,
                state.totalRaceTime,
                false
              );
            }
          } else {
            state.finishTotalTime = state.totalRaceTime;
            state.raceFinished = true;
            state.raceClockActive = false;
            state.victoryCruise = false;
            state.boostActive = 0.0;
            if (onLapCompleteCallback) {
              onLapCompleteCallback(
                state.lastLapTime,
                state.bestLapTime,
                3,
                state.finishTotalTime,
                true
              );
            }
            if (onRaceFinishCallback) {
              onRaceFinishCallback(
                state.finishTotalTime,
                state.lapTimes.slice(),
                state.bestLapTime
              );
            }
          }
        }
      }
    }

    const acceleration=(state.speed-initialSpeed)/Math.max(clampedDt,.0001);
    suspension(state.pitch,clampedDt,THREE.MathUtils.clamp(-acceleration*(old?.065:.13),-.034,.034),setup);
    suspension(state.roll,clampedDt,state.steerInput*.046*Math.min(1,Math.abs(state.speed)/(old?.16:.10)),setup);
    if (two) stepLean(state, { dt: clampedDt, steer: turnRight, bank: frame.bankDeg * Math.PI / 180, setup, basic,
      load: state.speed ** 2 * frame.turn / (car.grip + car.aero * state.speed ** 2) });
    // Vertical hop suspension spring
    if (state.hopHeight > 0 || state.hopVel !== 0) {
      state.hopHeight += state.hopVel * clampedDt;
      state.hopVel -= 0.18 * clampedDt;
      if (state.hopHeight <= 0) {
        state.hopHeight = 0;
        state.hopVel = 0;
      }
    }

    // Re-evaluate exact 3D pose & right-handed orientation quaternion on the banked spline
    syncPoseFromSpline();

    return state;
  }

  function setTrack(nextSplineData, nextRoadGeo) {
    loadTrackSplineAndCollider(nextSplineData, nextRoadGeo);
    resetToStart();
  }

  // Swap between the two ways of driving. Both share the car, its setup and the circuit.
  function setBasic(value) {
    state.basic = basic = Boolean(value);
    smoothCurvatures = basic ? feel.basic : feel.pro;
    resetToStart();
  }

  return {
    world,
    state,
    setBasic,
    keys,
    stepPhysics,
    sampleTrackAtArcLength,
    safeSpeed,
    get trackWidth() { return halfTrackW * 2; },
    setTrack,
    teleportToSector,
    resetToStart,
    setAutopilot,
    setTouchKey,
    tapDrift: () => tapDrift(state),
    setNitroHeld: value => { nitroHeld=Boolean(value); },
    setBrakeHeld,
    clearTouchKeys,
    notifyLightsOut,
    onLapComplete: (cb) => {
      onLapCompleteCallback = cb;
    },
    onModeChange: (cb) => {
      onModeChangeCallback = cb;
    },
    onRaceFinish: (cb) => {
      onRaceFinishCallback = cb;
    },
    onRailImpact: (cb) => {
      onRailImpactCallback = cb;
    },
  };
}
