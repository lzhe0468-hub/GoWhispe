import * as THREE from 'three';

/**
 * Shared ultra-smooth C2/C3 closed racing spline builder.
 * - Uniform arc-length resampling from a 4096-point Catmull-Rom lookup table
 * - Multi-pass circular position smoothing to eliminate curvature spikes ("毛刺")
 * - Exact control-point arc-length sector mapping
 * - Smoothstep-flattened Start/Finish straight + 48-pass banking smoothing
 */
function buildSmoothCircuitSpline({
  controlPoints,
  numSamples = 1260,
  smoothPositionPasses = 24,
  smoothBankPasses = 120,
  maxBankDeg = 24.0,
  bankCurvatureGain = 1.50,
  targetStartFinishXZ = [0.0183, 0.255],
}) {
  const numCps = controlPoints.length;
  const cpVecs = controlPoints.map((c) => new THREE.Vector3(c[0], c[1], c[2]));
  const curve = new THREE.CatmullRomCurve3(cpVecs, true, 'centripetal', 0.5);

  // 1. Evaluate a dense 4096-point lookup table for uniform arc-length resampling
  const DENSE_N = 4096;
  const densePts = new Array(DENSE_N);
  const denseArc = new Float32Array(DENSE_N + 1);
  for (let i = 0; i < DENSE_N; i++) {
    densePts[i] = curve.getPoint(i / DENSE_N);
    if (i > 0) {
      denseArc[i] = denseArc[i - 1] + densePts[i].distanceTo(densePts[i - 1]);
    }
  }
  const totalDenseLen = denseArc[DENSE_N - 1] + densePts[0].distanceTo(densePts[DENSE_N - 1]);
  denseArc[DENSE_N] = totalDenseLen;

  // Map each control point to its closest dense index for exact sector boundaries
  const cpDenseIndices = new Int32Array(numCps);
  let searchStart = 0;
  for (let c = 0; c < numCps; c++) {
    const target = cpVecs[c];
    let bestIdx = searchStart % DENSE_N;
    let bestDistSq = Infinity;
    const maxWindow = c === 0 ? DENSE_N : Math.floor(DENSE_N * 0.45);
    for (let step = 0; step < maxWindow; step++) {
      const idx = (searchStart + step) % DENSE_N;
      const dSq = densePts[idx].distanceToSquared(target);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    cpDenseIndices[c] = bestIdx;
    searchStart = bestIdx;
  }

  // Unwrap control-point arc lengths monotonically around the closed loop
  const cpArcs = new Float32Array(numCps + 1);
  for (let c = 0; c < numCps; c++) {
    let a = denseArc[cpDenseIndices[c]];
    if (c > 0 && a < cpArcs[c - 1]) {
      a += totalDenseLen;
    }
    cpArcs[c] = a;
  }
  cpArcs[numCps] = cpArcs[0] + totalDenseLen;

  // 2. Resample N positions at exact uniform arc-length intervals
  const N = numSamples;
  const positions = new Array(N);
  const sampleArcRaw = new Float32Array(N);
  let denseCursor = 0;
  for (let i = 0; i < N; i++) {
    const targetArc = (i / N) * totalDenseLen;
    sampleArcRaw[i] = targetArc;
    while (denseCursor < DENSE_N - 1 && denseArc[denseCursor + 1] < targetArc) {
      denseCursor++;
    }
    const a0 = denseArc[denseCursor];
    const a1 = denseArc[denseCursor + 1];
    const alpha = a1 > a0 ? THREE.MathUtils.clamp((targetArc - a0) / (a1 - a0), 0, 1) : 0;
    const p0 = densePts[denseCursor];
    const p1 = densePts[(denseCursor + 1) % DENSE_N];
    positions[i] = new THREE.Vector3().lerpVectors(p0, p1, alpha);
  }

  // Assign accurate sector ID to each uniform sample from unwrapped cpArcs
  const sectors = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    let a = sampleArcRaw[i];
    if (a < cpArcs[0]) a += totalDenseLen;
    let sec = controlPoints[0][3];
    for (let c = 0; c < numCps; c++) {
      if (a >= cpArcs[c] && a < cpArcs[c + 1]) {
        sec = controlPoints[c][3];
        break;
      }
    }
    sectors[i] = sec;
  }

  // 3. Multi-pass zero-drift circular [0.2, 0.6, 0.2] position smoothing
  for (let pass = 0; pass < smoothPositionPasses; pass++) {
    const next = positions.map((v) => v.clone());
    for (let i = 0; i < N; i++) {
      const pPrev = positions[(i - 1 + N) % N];
      const pCurr = positions[i];
      const pNext = positions[(i + 1) % N];
      next[i]
        .copy(pCurr)
        .multiplyScalar(0.6)
        .addScaledVector(pPrev, 0.2)
        .addScaledVector(pNext, 0.2);
    }
    for (let i = 0; i < N; i++) {
      positions[i].copy(next[i]);
    }
  }

  // 4. Compute smoothed orthonormal tangents and arc-lengths
  const worldUp = new THREE.Vector3(0, 1, 0);
  const tangents = new Array(N);
  const arcLengths = new Float32Array(N);
  let totalLengthM = 0.0;
  for (let i = 0; i < N; i++) {
    if (i > 0) {
      totalLengthM += positions[i].distanceTo(positions[i - 1]);
      arcLengths[i] = totalLengthM;
    }
    const pPrev = positions[(i - 2 + N) % N];
    const pNext = positions[(i + 2) % N];
    tangents[i] = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
  }
  totalLengthM += positions[0].distanceTo(positions[N - 1]);

  // Locate Start/Finish index in Sector 6 closest to targetStartFinishXZ
  let startFinishIdx = 0;
  let minFinishDist = Infinity;
  for (let i = 0; i < N; i++) {
    if (sectors[i] === 6) {
      const d2 =
        (positions[i].x - targetStartFinishXZ[0]) ** 2 +
        (positions[i].z - targetStartFinishXZ[1]) ** 2;
      if (d2 < minFinishDist) {
        minFinishDist = d2;
        startFinishIdx = i;
      }
    }
  }

  // 5. Compute curvature-driven centripetal banking with smoothstep Start/Finish flattening
  const curvWindow = Math.max(5, Math.round((N / 840) * 6));
  const rawBankDeg = new Float32Array(N);
  const tmpDiff = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const sfArc = arcLengths[startFinishIdx];

  for (let i = 0; i < N; i++) {
    const tPrev = tangents[(i - curvWindow + N) % N];
    const tNext = tangents[(i + curvWindow) % N];
    tmpDiff.subVectors(tNext, tPrev);
    tmpRight.crossVectors(tangents[i], worldUp).normalize();
    const signedTurn = tmpDiff.dot(tmpRight);
    let bank = THREE.MathUtils.clamp(
      Math.tanh(signedTurn * bankCurvatureGain) * maxBankDeg,
      -maxBankDeg,
      maxBankDeg
    );

    // Smoothly feather banking flat near the Start/Finish DRS straight (zero step jumps)
    const dArc = Math.min(
      Math.abs(arcLengths[i] - sfArc),
      totalLengthM - Math.abs(arcLengths[i] - sfArc)
    );
    const straightFeather = THREE.MathUtils.smoothstep(dArc, 0.08, 0.24);
    bank *= 0.06 + 0.94 * straightFeather;
    rawBankDeg[i] = bank;
  }

  // 6. Multi-pass 5-tap circular smoothing on banking angle for butter-smooth roll transitions
  const smoothBankDeg = Float32Array.from(rawBankDeg);
  for (let pass = 0; pass < smoothBankPasses; pass++) {
    const nextB = Float32Array.from(smoothBankDeg);
    for (let i = 0; i < N; i++) {
      nextB[i] =
        0.2 * smoothBankDeg[(i - 2 + N) % N] +
        0.2 * smoothBankDeg[(i - 1 + N) % N] +
        0.2 * smoothBankDeg[i] +
        0.2 * smoothBankDeg[(i + 1) % N] +
        0.2 * smoothBankDeg[(i + 2) % N];
    }
    smoothBankDeg.set(nextB);
  }

  // 7. Build final orthonormal (tangent, right, normal) frames
  const samples = new Array(N);
  for (let i = 0; i < N; i++) {
    const pos = positions[i];
    const tan = tangents[i];
    const flatRight = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const flatUp = new THREE.Vector3().crossVectors(flatRight, tan).normalize();

    const bankRad = THREE.MathUtils.degToRad(smoothBankDeg[i]);
    const cosB = Math.cos(bankRad);
    const sinB = Math.sin(bankRad);

    const right = new THREE.Vector3()
      .addScaledVector(flatRight, cosB)
      .addScaledVector(flatUp, -sinB)
      .normalize();
    const normal = new THREE.Vector3().crossVectors(right, tan).normalize();

    samples[i] = {
      index: i,
      t: i / N,
      sector: sectors[i],
      position: [+pos.x.toFixed(5), +pos.y.toFixed(5), +pos.z.toFixed(5)],
      tangent: [+tan.x.toFixed(5), +tan.y.toFixed(5), +tan.z.toFixed(5)],
      right: [+right.x.toFixed(5), +right.y.toFixed(5), +right.z.toFixed(5)],
      normal: [+normal.x.toFixed(5), +normal.y.toFixed(5), +normal.z.toFixed(5)],
      bank_deg: +smoothBankDeg[i].toFixed(2),
      arc_length_m: +arcLengths[i].toFixed(5),
    };
  }

  return {
    samples,
    totalLengthM: +totalLengthM.toFixed(4),
    startFinishIdx,
  };
}

/**
 * Track 2: "APEX GP CIRCUIT" — Silky-smooth 1260-sample technical Grand Prix circuit.
 * The outer climb and S-chicane pass above the tilted laptop stand.
 */
export function buildApexGpSplineData() {
  const controlPoints = [
    // Sector 6: Main DRS Start/Finish Straight (Z = 0.255, heading -X)
    [ 0.115, 0.035,  0.255, 6],
    [-0.080, 0.035,  0.255, 6],
    [-0.255, 0.035,  0.254, 6],

    // Sector 1: Turn 1 Sweeping Kink -> Hairpin 1 -> BoYata Outer Climb
    [-0.415, 0.038,  0.242, 1],
    [-0.502, 0.052,  0.182, 1],
    [-0.520, 0.084,  0.090, 1],
    [-0.516, 0.164,  0.002, 1],
    [-0.508, 0.225, -0.088, 1],

    // Sector 2: BoYata Flowing "Maggots-Becketts" S-Chicane
    [-0.472, 0.240, -0.158, 2],
    [-0.405, 0.241, -0.152, 2],
    [-0.352, 0.236, -0.125, 2],
    [-0.292, 0.229, -0.154, 2],
    [-0.222, 0.207, -0.180, 2],

    // Sector 3: Ginger Cat Double-Apex Carousel -> Blue Mic Underpass -> Flowing Z-Chicane
    [-0.142, 0.124, -0.176, 3],
    [-0.092, 0.082, -0.120, 3],
    [-0.096, 0.048, -0.058, 3],
    [-0.040, 0.028, -0.026, 3],
    [ 0.044, 0.032, -0.056, 3],
    [ 0.118, 0.058, -0.018, 3],
    [ 0.192, 0.100, -0.075, 3],

    // Sector 4: White Lamp Banked Parabolica -> Figure-8 Elevated Overpass Bridge
    [ 0.275, 0.148, -0.155, 4],
    [ 0.365, 0.168, -0.176, 4],
    [ 0.448, 0.152, -0.115, 4],
    [ 0.422, 0.124, -0.032, 4],
    [ 0.335, 0.098,  0.035, 4],
    [ 0.218, 0.068,  0.072, 4],
    [ 0.174, 0.038,  0.142, 4],

    // Sector 5: Mousepad Hairpin (cleared cleanly past Mouse) + Under-Bridge Loop + Spoon Exit
    [ 0.212, 0.024,  0.210, 5],
    [ 0.312, 0.022,  0.210, 5],
    [ 0.376, 0.024,  0.162, 5],
    [ 0.376, 0.024,  0.088, 5],
    [ 0.388, 0.024,  0.024, 5],
    [ 0.436, 0.024,  0.008, 5],
    [ 0.476, 0.024,  0.052, 5],
    [ 0.480, 0.024,  0.128, 5],
    [ 0.446, 0.026,  0.205, 5],
    [ 0.355, 0.030,  0.252, 5],
    [ 0.235, 0.034,  0.255, 6],
  ];

  const { samples, totalLengthM, startFinishIdx } = buildSmoothCircuitSpline({
    controlPoints,
    numSamples: 1260,
    smoothPositionPasses: 26,
    smoothBankPasses: 120,
    maxBankDeg: 24.0,
    bankCurvatureGain: 1.45,
  });

  return {
    id: 'apex_gp',
    name: 'Apex GP Technical Circuit',
    shortName: 'APEX GP',
    is_closed_periodic_loop: true,
    track_width_m: 0.025,
    curb_width_m: 0.0022,
    rail_height_m: 0.0032,
    total_length_m: totalLengthM,
    scale_equivalent_length_m: +(totalLengthM * 87).toFixed(1),
    num_control_points: controlPoints.length,
    num_samples: samples.length,
    start_finish_index: startFinishIdx,
    racing_profile: {
      manualMaxSpeed: 0.214,
      boostMaxSpeed: 0.312,
      autopilotCruiseSpeed: 0.218,
      manualAccel: 0.232,
      steerResponseRate: 15.0,
      curbGripPenalty: 0.14,
      useLookaheadAutopilot: true,
      ledPalette: 'snow_gp',
    },
    sectors: [
      { id: 1, name: 'Turn 1 Kink & Hairpin Climb' },
      { id: 2, name: 'BoYata Maggots-Becketts S-Chicane' },
      { id: 3, name: 'Cat Carousel & Blue Mic Z-Chicane' },
      { id: 4, name: 'Lamp 24° Parabolica & Figure-8 Overpass' },
      { id: 5, name: 'Mousepad Esses & Spoon Hairpin' },
      { id: 6, name: 'G915 DRS Front Straight (Start/Finish)' },
    ],
    control_points: controlPoints,
    samples,
  };
}

/**
 * Track 3: "SUZUKA F1" — Authentic 1440-sample Suzuka International Racing Course (Japanese Grand Prix).
 * Traces the 18 corners and figure-eight crossover onto the desk:
 *  - Pit Start/Finish Straight (Sector 6) -> Turn 1–2 Double-Apex Sweep
 *  - Turns 3–4–5–6 Rhythmic Esses S-Curves -> Turn 7 Dunlop Uphill Arch
 *  - Turns 8–9 Degner 1 & 2 -> Under Figure-8 Crossover Bridge -> Turn 10–11 Hairpin Climb
 *  - Turn 12 200R Sweep -> Turns 13–14 High-Altitude Spoon Curve Summit (Y = 0.228m)
 *  - High-Speed Back Straight FLYOVER Crossover Bridge (+88mm) -> Turn 15 130R
 *  - Turns 16–17–18 Casio Triangle Final Chicane back onto Start/Finish Straight
 */
export function buildSuzukaGpSplineData() {
  const controlPoints = [
    // Sector 6: Suzuka Pit Start/Finish Straight (>> heading down-right +X, +Z)
    [ 0.245, 0.072, -0.026, 6],
    [ 0.310, 0.064,  0.022, 6],
    [ 0.375, 0.060,  0.074, 6],
    [ 0.440, 0.048,  0.130, 6],

    // Sector 1: Turn 1–2 -> Turns 3–4–5–6 Suzuka Esses -> Turn 7 Dunlop Curve
    [ 0.504, 0.032,  0.198, 1], // T1 fast sweeper
    [ 0.472, 0.026,  0.262, 1], // T2 tighter right
    [ 0.405, 0.028,  0.256, 1], // T3 Esses entry
    [ 0.360, 0.034,  0.208, 1], // T4
    [ 0.282, 0.044,  0.252, 1], // T5
    [ 0.224, 0.052,  0.204, 1], // T6 Esses exit
    [ 0.156, 0.058,  0.224, 1],
    [ 0.128, 0.060,  0.150, 1], // T7 Dunlop uphill entry
    [ 0.098, 0.056,  0.080, 1], // T7 Dunlop apex
    [ 0.030, 0.048,  0.072, 1], // T7 Dunlop exit
    [-0.026, 0.042,  0.124, 1],

    // Sector 2: Degner 1 & 2 (T8–T9) -> Under Crossover Bridge -> Hairpin (T10–T11)
    [-0.058, 0.040,  0.186, 2], // T8 Degner 1
    [-0.132, 0.038,  0.178, 2],
    [-0.178, 0.038,  0.140, 2], // T9 Degner 2
    [-0.186, 0.038,  0.074, 2],
    [-0.184, 0.040,  0.008, 2], // Under Figure-8 Crossover Bridge
    [-0.142, 0.048, -0.042, 2], // T10 approach
    [-0.096, 0.072, -0.105, 2], // Climbing between Cat & Blue Mic
    [-0.094, 0.114, -0.178, 2], // T11 Hairpin entry
    [-0.138, 0.158, -0.194, 2], // T11 Hairpin apex above Cat
    [-0.180, 0.198, -0.164, 2], // T11 Hairpin exit clear above BoYata

    // Sector 3: 200R Sweep (T12) -> Spoon Curve Summit (T13–T14)
    [-0.224, 0.214, -0.108, 3], // T12 200R sweep
    [-0.285, 0.224, -0.134, 3],
    [-0.388, 0.228, -0.178, 3],
    [-0.486, 0.224, -0.174, 3], // T13 Spoon entry
    [-0.518, 0.216, -0.110, 3], // T14 Spoon apex
    [-0.480, 0.208, -0.036, 3], // Spoon exit onto back straight

    // Sector 4: High-Speed Back Straight OVER Crossover Bridge -> 130R (T15)
    [-0.392, 0.208,  0.044, 4], // Flyover clear above BoYata front hooks
    [-0.288, 0.214,  0.098, 4],
    [-0.184, 0.138,  0.042, 4], // Figure-8 Crossover Bridge (+98mm over T9–T10)
    [-0.068, 0.100,  0.046, 4], // T15 130R high-speed kink

    // Sector 5: Casio Triangle Chicane (T16–T17–T18)
    [ 0.042, 0.094,  0.012, 5],
    [ 0.104, 0.088, -0.034, 5], // T16 chicane right
    [ 0.150, 0.084, -0.058, 5], // T17 chicane left apex
    [ 0.196, 0.078, -0.048, 5], // T18 exit onto Main Pit Straight
  ];

  const { samples, totalLengthM, startFinishIdx } = buildSmoothCircuitSpline({
    controlPoints,
    numSamples: 1440,
    smoothPositionPasses: 26,
    smoothBankPasses: 120,
    maxBankDeg: 24.0,
    bankCurvatureGain: 1.50,
    targetStartFinishXZ: [0.342, 0.048],
  });

  return {
    id: 'suzuka_gp',
    name: 'Suzuka F1 International Circuit',
    shortName: 'SUZUKA F1',
    is_closed_periodic_loop: true,
    track_width_m: 0.025,
    curb_width_m: 0.0022,
    rail_height_m: 0.0032,
    total_length_m: totalLengthM,
    scale_equivalent_length_m: +(totalLengthM * 87).toFixed(1),
    num_control_points: controlPoints.length,
    num_samples: samples.length,
    start_finish_index: startFinishIdx,
    racing_profile: {
      manualMaxSpeed: 0.222,
      boostMaxSpeed: 0.322,
      autopilotCruiseSpeed: 0.224,
      manualAccel: 0.244,
      steerResponseRate: 15.5,
      curbGripPenalty: 0.14,
      useLookaheadAutopilot: true,
      ledPalette: 'suzuka_gp',
    },
    sectors: [
      { id: 1, name: 'First Corner & Suzuka Esses (T1–T7)' },
      { id: 2, name: 'Degner Curves & Hairpin (T8–T11)' },
      { id: 3, name: '200R & Spoon Curve Summit (T12–T14)' },
      { id: 4, name: 'Figure-8 Crossover & 130R (T15)' },
      { id: 5, name: 'Casio Triangle Chicane (T16–T18)' },
      { id: 6, name: 'Suzuka Pit Straight (Start/Finish)' },
    ],
    control_points: controlPoints,
    samples,
  };
}

export const buildNordschleifeSplineData = buildSuzukaGpSplineData;


// Shadow of Islam. Layout coordinates in desk millimetres (x, z, height).
export function buildShadowSplineData() {
  const controlPoints = [];
  function section(id, points) {
    for (const [x,z,h] of points) controlPoints.push([x/1000,h/1000,z/1000,id]);
  }
  // Trace the supplied 16-turn plan in image coordinates, with +Z down.
  function trace(id,points){
    section(id,points.map(([x,y,h])=>[(x-460)*1.25,(y-300)*1.34,h]));
  }
  trace(6,[[423,235,46],[423,270,46],[423,340,61],[423,418,89]]);
  // Rise continuously through T1-T5, easing into the crest at the tower.
  trace(1,[[423,443,96],[428,457,100],[444,461,104],[506,455,126],
    [534,449,135],[546,439,140],[563,414,151],[586,397,162],[610,389,171],
    [644,392,184],[684,400,200],[725,405,216],[797,406,232],[831,406,239]]);
  trace(2,[[844,403,241],[851,392,243],[848,382,245],[837,375,247],
    [778,350,258],[707,317,267],[665,297,271],[638,285,273]]);
  // Clockwise in plan (+Z down). Three 56 mm drops on a 46 mm radius.
  const start = Math.atan2(216*1.34,448*1.25)+Math.PI/2;
  for(let i=0;i<=72;i++){
    const angle=start+i*Math.PI/12;
    section(2,[[201+46*(Math.cos(angle)-Math.cos(start)),
      -32+46*(Math.sin(angle)-Math.sin(start)),274-56*i/24]]);
  }
  // Echo T12-14: square entry, short transverse leg, then turn back uphill.
  section(3,[[174,-46,103],[153,-54,107],[138,-48,114],[133,-32,124],
    [133,-3,142],[128,13,148],[110,20,154],[85,20,163],[67,14,171],
    [60,-3,179],[60,-25,187],
    // Reverse the steering before the T6 approach.
    [66,-42,193],[83,-57,200],[95,-73,206],[96,-92,212],
    [85,-107,218],[62,-116,224],[20,-128,233],
    [-40,-166,250],[-89,-186,258]]);
  trace(3,[[376,162,255],[370,174,250],[368,188,246],[357,196,241],[322,199,231]]);
  // T8: a late turn off the shelf, then unwind before the long descent.
  section(3,[[-218,-138,226],[-246,-138,224],[-264,-130,223],
    [-275,-114,223],[-280,-90,224],[-292,-73,225]]);
  // T8-9: downhill sweep and a long return up the inside.
  trace(4,[[196,270,223],[146,313,214],[102,368,184],[83,414,145],
    [79,447,126],[82,464,120],[93,475,116],[110,476,117],[123,468,122],[129,452,130],
    [139,430,143],[151,373,188],[164,348,204]]);
  // T10-14: short straight, square drop, then reverse direction.
  trace(5,[[187,322,214],[202,311,217],[220,309,219],[242,309,220],
    [256,313,217],[261,325,212],[261,348,199],[266,360,191],[281,366,183],
    [301,368,167],[316,362,153],[322,347,140],[322,297,102],[323,256,79],
    [330,240,71],[349,229,65],[391,211,56],[408,209,53],[420,216,51]]);
  const {samples,totalLengthM,startFinishIdx}=buildSmoothCircuitSpline({
    controlPoints,numSamples:1784,smoothPositionPasses:9,smoothBankPasses:42,
    maxBankDeg:24,targetStartFinishXZ:[-.04625,-.0402]
  });
  return {
    id:'shadow',name:'Shadow of Islam',shortName:'SHADOW OF ISLAM',
    is_closed_periodic_loop:true,track_width_m:.024,curb_width_m:.0022,rail_height_m:.0032,
    total_length_m:totalLengthM,scale_equivalent_length_m:+(totalLengthM*87).toFixed(1),
    num_control_points:controlPoints.length,num_samples:samples.length,start_finish_index:startFinishIdx,
    // Same manual handling as Desk Coaster. Only scenery and AI differ.
    racing_profile:{autopilotCruiseSpeed:.201,useLookaheadAutopilot:true,ledPalette:'apex_gp'},
    catPosition:[.493,0,-.21],
    sectors:['T1-4 Gate Square','T5 Spiral Descent','Switchback and T6-8','T9 Sunset Hairpin','T10-16 Old Quarter','Start Straight']
      .map((name,i)=>({id:i+1,name})),
    control_points:controlPoints,samples
  };
}

// Winter Star. The plan follows the Shanghai circuit: the tightening snail of T1-2 and its release to the left, the hairpin,
// the two long fast sweeps, a long banked right onto the back straight and a hairpin at its end. Three switchbacks were
// added between them, for drifting. Points are desk millimetres (x, z, height), +z towards the viewer, driven clockwise.
export function buildWinterSplineData() {
  const controlPoints = [];
  const section = (id, points) => { for (const [x, z, h] of points) controlPoints.push([x/1000, h/1000, z/1000, id]); };
  section(6, [[-170, -236, 62], [-60, -236, 62], [60, -236, 62], [180, -236, 64]]);
  // T1-4: the snail climbs and tightens, then lets go the other way.
  section(1, [[285, -234, 70], [352, -218, 78], [402, -178, 88], [420, -122, 98], [402, -68, 106], [356, -38, 112], [306, -46, 115],
    [280, -86, 116], [268, -128, 115], [232, -156, 112], [190, -142, 106], [172, -98, 98], [176, -44, 90]]);
  // T5-6: a downhill kink into the hairpin.
  section(2, [[192, 14, 80], [226, 62, 70], [282, 88, 60], [340, 96, 52], [392, 112, 47], [418, 150, 45], [402, 192, 46], [356, 208, 49], [302, 200, 53]]);
  // T7-8: the long fast S.
  section(3, [[246, 186, 58], [188, 190, 64], [134, 212, 70], [80, 216, 76], [36, 188, 82], [18, 138, 88], [2, 92, 93], [-40, 68, 97], [-88, 78, 98], [-116, 118, 95]]);
  // T9-12: three switchbacks.
  section(4, [[-122, 168, 89], [-140, 212, 82], [-180, 230, 76], [-216, 208, 72], [-228, 158, 72], [-232, 102, 76], [-248, 54, 82], [-288, 36, 88], [-324, 58, 91],
    [-334, 110, 88], [-338, 164, 81], [-360, 208, 74], [-402, 222, 69], [-440, 196, 68], [-454, 146, 72]]);
  // T13: the long banked right, then the back straight and T14.
  section(5, [[-458, 84, 80], [-454, 22, 90], [-430, -36, 100], [-382, -70, 108], [-322, -74, 113], [-230, -62, 116], [-120, -48, 116], [-20, -38, 113], [50, -38, 109],
    [92, -62, 104], [94, -104, 98], [58, -132, 91], [0, -136, 85], [-110, -136, 77], [-210, -138, 70], [-282, -146, 65], [-322, -176, 62], [-314, -216, 61], [-262, -234, 61]]);
  const { samples, totalLengthM, startFinishIdx } = buildSmoothCircuitSpline({
    controlPoints, numSamples: 1680, smoothPositionPasses: 12, smoothBankPasses: 60, maxBankDeg: 22, targetStartFinishXZ: [.03, -.236],
  });
  return {
    id: 'winter', name: 'Winter Star', shortName: 'WINTER STAR',
    is_closed_periodic_loop: true, track_width_m: .025, curb_width_m: .0022, rail_height_m: .0032,
    total_length_m: totalLengthM, scale_equivalent_length_m: +(totalLengthM*87).toFixed(1),
    num_control_points: controlPoints.length, num_samples: samples.length, start_finish_index: startFinishIdx,
    racing_profile: { autopilotCruiseSpeed: .201, useLookaheadAutopilot: true, ledPalette: 'winter' },
    sectors: ['T1-4 Snail', 'T5-6 Hairpin', 'T7-8 Long S', 'T9-12 Switchbacks', 'T13-14 Back straight', 'Start straight'].map((name, i) => ({ id: i+1, name })),
    control_points: controlPoints, samples,
  };
}

export const TRACK_CATALOG = [
  {
    id: 'coaster',
    code: '01',
    title: 'DESK COASTER',
    subtitle: 'CLASSIC HELICES · 3.73M',
    badge: 'CLASSIC',
  },
  {
    id: 'apex_gp',
    code: '02',
    title: 'APEX GP CIRCUIT',
    subtitle: 'SILKY S-CURVES · 3.72M',
    badge: 'RACING',
  },
  {
    id: 'suzuka_gp',
    code: '03',
    title: 'SUZUKA F1',
    subtitle: 'FIGURE-8 · 18 TURNS · 130R',
    badge: 'GRAND PRIX',
  },
  {id:'shadow',code:'04',title:'SHADOW OF ISLAM',subtitle:'SPIRAL DESCENT',badge:'TECHNICAL'},
  {id:'winter',code:'05',title:'WINTER STAR',subtitle:'SHANGHAI PLAN · SWITCHBACKS',badge:'DRIFT'},
];
