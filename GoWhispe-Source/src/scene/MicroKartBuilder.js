import {fitAero,stock} from '../physics/Setup.js';
import {paintShark} from './ChameleonPaint.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { createRoadFeel } from '../RoadFeel.js';

/**
 * Builds the 1:87 HO Micro-Coaster Racing Go-Kart (18mm x 12mm x 8mm)
 * with 4 steerable/spinning wheels, helmeted driver, steering wheel,
 * twin turbo exhaust flames, headlights, and a 120-particle drift spark emitter.
 */
export function buildMicroKart(formula = null, prototype = null, hybrid = null, shark = null, cocoon = null) {
  const kartRoot = new THREE.Group();
  kartRoot.name = 'Kart1to87Root';

  // Inner suspension/drift yaw-roll body group
  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'KartChassisBody';
  kartRoot.add(chassisGroup);

  const fairingMat = new THREE.MeshPhysicalMaterial({
    clearcoat: 1, clearcoatRoughness: 0.11, color: 0x5532ef,
    roughness: 0.22,
    metalness: 0.35,
  });

  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf7f9fc,
    roughness: 0.25,
    metalness: 0.1,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x181b22,
    roughness: 0.42,
    metalness: 0.45,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4f0,
    roughness: 0.15,
    metalness: 0.92,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xa3bada,
    roughness: 0.25,
    metalness: 0.85,
  });

  const tireRubberMat = new THREE.MeshStandardMaterial({
    color: 0x090a12,
    roughness: 0.82,
    metalness: 0.05,
  });

  // Soft multi-layered local contact-shadow decal directly under the kart chassis & 4 tires
  // Positioned at Y = 0.00072m (0.42mm in 0.58x world space) with polygonOffset -8 so it always
  // renders cleanly above the crowned CoasterRoadwayMesh surface without depth-buffer occlusion.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  sCtx.clearRect(0, 0, 256, 256);

  // 1. Wide soft ambient-occlusion penumbra across the entire kart footprint
  sCtx.save();
  sCtx.translate(128, 128);
  sCtx.scale(0.86, 1.08);
  const penumbraGrad = sCtx.createRadialGradient(0, 0, 14, 0, 0, 112);
  penumbraGrad.addColorStop(0.0, 'rgba(2, 2, 5, 0.92)');
  penumbraGrad.addColorStop(0.48, 'rgba(3, 3, 7, 0.76)');
  penumbraGrad.addColorStop(0.76, 'rgba(5, 5, 10, 0.34)');
  penumbraGrad.addColorStop(1.0, 'rgba(6, 6, 12, 0.0)');
  sCtx.fillStyle = penumbraGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, 112, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.restore();

  // 2. Deep under-chassis floorpan, nose splitter & rear diffuser umbra core
  sCtx.save();
  sCtx.translate(128, 128);
  sCtx.scale(0.58, 0.92);
  const coreGrad = sCtx.createRadialGradient(0, 0, 10, 0, 0, 96);
  coreGrad.addColorStop(0.0, 'rgba(1, 1, 3, 0.96)');
  coreGrad.addColorStop(0.62, 'rgba(2, 2, 5, 0.88)');
  coreGrad.addColorStop(0.88, 'rgba(4, 4, 8, 0.38)');
  coreGrad.addColorStop(1.0, 'rgba(4, 4, 8, 0.0)');
  sCtx.fillStyle = coreGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, 96, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.restore();

  // 3. Four dark elliptical wheel-contact shadow blobs at (±0.32, ±0.28) in UV space
  for (const [wx, wz] of [
    [-0.28, -0.22],
    [+0.28, -0.22],
    [-0.28, +0.23],
    [+0.28, +0.23],
  ]) {
    const cx = 128 + wx * 256;
    const cy = 128 + wz * 256;
    sCtx.save();
    sCtx.translate(cx, cy);
    sCtx.scale(0.82, 1.28);
    const wGrad = sCtx.createRadialGradient(0, 0, 4, 0, 0, 34);
    wGrad.addColorStop(0.0, 'rgba(1, 1, 3, 0.95)');
    wGrad.addColorStop(0.55, 'rgba(2, 2, 5, 0.72)');
    wGrad.addColorStop(1.0, 'rgba(4, 4, 8, 0.0)');
    sCtx.fillStyle = wGrad;
    sCtx.beginPath();
    sCtx.arc(0, 0, 34, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();
  }

  const kartShadowTex = new THREE.CanvasTexture(shadowCanvas);
  const kartShadowQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0175, 0.0240),
    new THREE.MeshBasicMaterial({
      map: kartShadowTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
    })
  );
  kartShadowQuad.name = 'Contact shadow';
  kartShadowQuad.rotation.x = -Math.PI / 2;
  kartShadowQuad.position.set(0, 0.00072, -0.0002);
  kartShadowQuad.castShadow = false;
  kartShadowQuad.receiveShadow = false;
  kartRoot.add(kartShadowQuad);

  // -------------------------------------------------------------------------
  // 1. FLOOR PAN, TUBULAR FRAME, NOSE CONE & SIDE PODS (18mm long x 12mm wide)
  //    Kart local forward is +Z (aligned with spline tangent)
  // -------------------------------------------------------------------------
  let body, seat, torso, driverHead, steeringWheel;
  const frontPivots = [], wheelMeshes = [];
  const road = createRoadFeel(), axles = new Map();
  // T has two wheels, no wings and its own way of moving. See Cocoon.js.
  if(cocoon){cocoon.name='GW-05';cocoon.scale.setScalar(.001);cocoon.visible=false;chassisGroup.add(cocoon);
    for(const n of ['Cowl','Ledge','NitroInner'])cocoon.getObjectByName(n).visible=false; // only seen from inside
    cocoon.traverse(o=>{if(/Rim[12][LR]$/.test(o.name))o.visible=false})}
  if(formula) {
    body=formula;
    driverHead=body.getObjectByName('Helmet');
    for(const model of [formula,prototype,hybrid,shark].filter(Boolean)){
    model.name=model===formula?'GW-01':model===hybrid?'GW-03':model===shark?'GW-04':'GW-02';
    if(model===shark)paintShark(model);
    model.scale.setScalar(.001);
    chassisGroup.add(model);
    model.getObjectByName('RearWing').name='Adjustable wing';
    fitAero(model,stock);
    model.visible=model===formula;
    for(const name of ['FrontL','FrontR','RearL','RearR']){
      const wheel=model.getObjectByName(name);
      wheel.userData.enclosed=model===prototype||model===shark;
      wheel.userData.radius=wheel.position.y*.001;
      wheel.userData.rest=wheel.position.y;
      wheel.userData.place=['FrontL','FrontR','RearL','RearR'].indexOf(name);
      wheel.rotation.order='YXZ';
      wheelMeshes.push(wheel);
      if(name.startsWith('Front'))frontPivots.push(wheel);
    }
    }
  } else {
  function makeBodyPanel(name, outline, top, thickness, bevel, material) {
    const profile = new THREE.Shape();
    outline.forEach(([x, z], index) => {
      if (index === 0) profile.moveTo(x, z);
      else profile.lineTo(x, z);
    });
    profile.closePath();
    const geometry = new THREE.ExtrudeGeometry(profile, {
      depth: thickness,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      steps: 1,
    });
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, top, 0);
    const panel = new THREE.Mesh(geometry, material);
    panel.name = name;
    return panel;
  }

  body = new THREE.Group();
  body.name = 'Kart87Bodywork';
  chassisGroup.add(body);
  body.add(makeBodyPanel('Carbon floor and splitter', [
    [-0.0049,-0.0078], [0.0049,-0.0078], [0.0046,0.0040], [0.0037,0.0081],
    [0.0027,0.0088], [-0.0027,0.0088], [-0.0037,0.0081], [-0.0046,0.0040],
  ], 0.00145, 0.00055, 0.00012, carbonMat));
  body.add(makeBodyPanel('Tapered red nose', [
    [-0.00225,0.0020], [0.00225,0.0020], [0.0032,0.0059], [0.0027,0.0076],
    [0.00175,0.0084], [-0.00175,0.0084], [-0.0027,0.0076], [-0.0032,0.0059],
  ], 0.0028, 0.0012, 0.00032, fairingMat));
  body.add(makeBodyPanel('Ivory nose stripe', [
    [-0.00070,0.0026], [0.00070,0.0026], [0.00105,0.00813], [-0.00105,0.00813],
  ], 0.00313, 0.00006, 0.00003, whiteStripeMat));

  const numberCanvas = document.createElement('canvas');
  numberCanvas.width = 192;
  numberCanvas.height = 128;
  const numberContext = numberCanvas.getContext('2d');
  numberContext.fillStyle = '#0cfafe';
  numberContext.fillRect(0, 0, 192, 128);
  numberContext.fillStyle = '#15181e';
  numberContext.font = 'italic 900 100px Arial';
  numberContext.textAlign = 'center';
  numberContext.textBaseline = 'middle';
  numberContext.fillText('87', 92, 70);
  const numberTexture = new THREE.CanvasTexture(numberCanvas);
  numberTexture.colorSpace = THREE.SRGBColorSpace;
  const numberPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0027, 0.0018),
    new THREE.MeshStandardMaterial({ map: numberTexture, roughness: 0.38 })
  );
  numberPlate.name = 'Kart number 87';
  numberPlate.rotation.x = -Math.PI / 2;
  numberPlate.position.set(0, 0.00319, 0.0053);
  body.add(numberPlate);

  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xdfffff, emissive: 0x28edff, emissiveIntensity: 2.2, roughness: 0.22,
  });
  // Crown the fairing and rake its upper surface toward the splitter.
  const slope = .23;
  for (const panel of body.children.slice(1,3)) {
    const pos = panel.geometry.attributes.position;
    for (let i=0;i<pos.count;i++){
      const z=pos.getZ(i),y=pos.getY(i);
      const lift=(.0076-z)*slope;
      pos.setY(i,y+lift*THREE.MathUtils.smoothstep(y,.00145,.00268));
    }
    panel.geometry.computeVertexNormals();
  }
  numberPlate.rotation.x += Math.atan(slope);
  numberPlate.position.y += slope*.0023;
  numberPlate.material = new THREE.MeshBasicMaterial({map:numberTexture,toneMapped:false});
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.66 });
  for (const side of [-1, 1]) {
    const podOutline = [
      [0.0032,-0.0047], [0.0049,-0.0044], [0.0056,-0.0028],
      [0.0054,0.0016], [0.0047,0.0032], [0.0036,0.0029],
    ];
    body.add(makeBodyPanel('Sculpted sidepod', podOutline.map(([x, z]) => [x * side, z]),
      0.00305, 0.0017, 0.00028, fairingMat));
    body.add(makeBodyPanel('Side intake surround', [
      [0.0039,-0.0033], [0.00515,-0.0033], [0.00505,-0.0004], [0.00405,0.0001],
    ].map(([x, z]) => [x * side, z]), 0.00339, 0.00015, 0.00009, grilleMat));
    for (let slatIndex = 0; slatIndex < 5; slatIndex++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.00088,0.00009,0.00013), carbonMat);
      slat.position.set(0.00456 * side, 0.00346, -0.00308 + slatIndex * 0.00052);
      body.add(slat);
    }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.00024, 0.00035), headlampMat);
    lamp.position.set(0.00203 * side, 0.00291, 0.00782);
    lamp.rotation.y = -side * 0.38;
    body.add(lamp);
  }

  const engineBlock = new THREE.Mesh(new RoundedBoxGeometry(0.0028, 0.0024, 0.0031, 3, 0.0004), carbonMat);
  engineBlock.name = 'Finned rear-mounted engine';
  engineBlock.position.set(0.0023, 0.0030, -0.0046);
  body.add(engineBlock);
  for (let finIndex = 0; finIndex < 5; finIndex++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.0030, 0.00016, 0.0028), chromeMat);
    fin.position.set(0.0023, 0.0032 + finIndex * 0.00024, -0.0046);
    body.add(fin);
  }

  const rearWing = makeBodyPanel('Rear wing', [
    [-0.0049,-0.0083], [0.0049,-0.0083], [0.00455,-0.0061], [-0.00455,-0.0061],
  ], 0.0066, 0.00042, 0.00013, carbonMat);
  const wingPivot = new THREE.Group();
  wingPivot.name = 'Adjustable wing';
  wingPivot.position.set(0,.00642,-.0072);
  body.add(wingPivot);
  function wingPart(part){
    part.position.sub(wingPivot.position);
    wingPivot.add(part);
  }
  wingPart(rearWing);
  for (const side of [-1, 1]) {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.00045, 0.0031, 0.0008), carbonMat);
    mount.position.set(side * 0.0028, 0.00475, -0.0070);
    body.add(mount);
    const endplate = new THREE.Mesh(new RoundedBoxGeometry(0.00042, 0.00155, 0.00245, 3, 0.0002), fairingMat);
    endplate.position.set(side * 0.0049, 0.0063, -0.00722);
    wingPart(endplate);
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.0011, 0.00037, 0.00029),
      new THREE.MeshStandardMaterial({ color: 0xff3928, emissive: 0xe61c11, emissiveIntensity: 0.8 }));
    tailLamp.position.set(side * 0.0032, 0.00225, -0.00755);
    body.add(tailLamp);
  }

  seat = new THREE.Mesh(
    new RoundedBoxGeometry(0.00395, 0.0047, 0.00124, 5, 0.00059),
    carbonMat
  );
  seat.position.set(0, 0.00388, -0.00223);
  seat.rotation.x = -0.22;
  chassisGroup.add(seat);

  // Driver torso in a pearl-white racing suit
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x292558,
    roughness: 0.35,
    metalness: 0.08,
  });
  torso = new THREE.Group();
  const suit = new THREE.Mesh(new THREE.CapsuleGeometry(0.00116, 0.00168, 6, 16), suitMat);
  suit.scale.set(1.42, 1, 0.86);
  suit.position.set(0, 0.0048, -0.0008);
  suit.rotation.x = 0.14;
  torso.add(suit);
  const up = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * 0.00128, 0.00575, -0.0008);
    const glove = new THREE.Vector3(side * 0.00121, 0.00565, 0.00264);
    const length = shoulder.distanceTo(glove);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.00042, length - 0.00084, 4, 10), suitMat);
    sleeve.position.copy(shoulder).lerp(glove, 0.5);
    sleeve.quaternion.setFromUnitVectors(up, glove.clone().sub(shoulder).normalize());
    const gloveMesh = new THREE.Mesh(new THREE.SphereGeometry(0.00043, 12, 10), carbonMat);
    gloveMesh.position.copy(glove);
    torso.add(sleeve, gloveMesh);
  }
  chassisGroup.add(torso);

  // Articulated Driver Helmet Group (tilts into corners!)
  driverHead = new THREE.Group();
  driverHead.position.set(0, 0.0078, -0.0004);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.0022, 48, 36),
    new THREE.MeshStandardMaterial({
      color: 0x4227ce,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  helmetShell.scale.set(0.97, 0.93, 1.1);
  helmetShell.castShadow = false;
  driverHead.add(helmetShell);

  // Iridescent Gold/Blue Visor
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.00229, 44, 22, -1.28, 2.56, 1.09, 0.78).rotateY(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x0fc4fa,
      emissive: new THREE.Color(0x064267),
      emissiveIntensity: 0.18,
      roughness: 0.08,
      metalness: 0.9,
    })
  );
  visor.scale.copy(helmetShell.scale);
  driverHead.add(visor);
  chassisGroup.add(driverHead);

  // Model detail in millimetres. Keep cockpit accessories attached to their moving parents.
  const cyan = new THREE.MeshBasicMaterial({color:0x48ffff,toneMapped:false});
  const pink = new THREE.MeshBasicMaterial({color:0xff2386,toneMapped:false});
  const mm = v => new THREE.Vector3(...v).multiplyScalar(.001);
  function detail(group,geometry,material,position) {
    const part = new THREE.Mesh(geometry,material);
    part.scale.setScalar(.001);
    part.position.copy(mm(position));
    group.add(part);
    return part;
  }
  function pipe(group,material,radius,...path) {
    const curve = new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
    return detail(group,new THREE.TubeGeometry(curve,Math.max(4,path.length*4),radius,8),material,[0,0,0]);
  }
  // Curved visor gasket, luminous brow and hinge hardware.
  for(const angle of [1.085,1.87]){
    const arc = Array.from({length:17},(_,i)=>{
      const a=(i-8)*.16;
      return [2.24*Math.sin(angle)*Math.sin(a),2.14*Math.cos(angle),2.54*Math.sin(angle)*Math.cos(a)];
    });
    pipe(driverHead,carbonMat,.105,...arc);
    if(angle<1.2) pipe(driverHead,cyan,.041,...arc.map(([x,y,z])=>[x,y+.075,z+.065]));
  }
  const crest = detail(driverHead,new THREE.SphereGeometry(2.245,14,44,-.142,.284,.06,2.96),whiteStripeMat,[0,0,0]);
  crest.rotation.y = Math.PI / 2;
  crest.rotation.x = 1.04;
  crest.scale.set(.00097,.00102,.00105);
  detail(driverHead,new THREE.CylinderGeometry(1.82,1.68,.48,40),carbonMat,[0,-1.32,.24]);
  pipe(driverHead,pink,.07,[-1.45,-1,.99],[-1,-1.2,1.81],[0,-1.22,2.03],[1,-1.2,1.81],[1.45,-1,.99]);
  for(const d of [-1,1]){
    for(const [x,r,m] of [[2.12,.48,carbonMat],[2.27,.32,alloyMat],[2.37,.18,cyan]])
      detail(driverHead,new THREE.CylinderGeometry(r,r,.16,24),m,[x*d,.11,.54]).rotation.z=Math.PI/2;
    pipe(torso,suitMat,.58,[d*.81,3.8,-.7],[d*1.14,3.84,.94],[d*1.43,3.1,2.52]);
    pipe(torso,pink,.13,[d*1.12,6.1,-.29],[d*.93,5.83,.11],[d*.62,4.32,.42]);
    pipe(body,carbonMat,.28,[d*1.72,5.56,-2.43],[d*1.92,4.28,-1.56],[d*2.03,3.27,.81],[d*2.12,2.12,1.95]);
    pipe(torso,whiteStripeMat,.105,[1.43*d,6.03,-.9],[1.58*d,6.05,.1],[1.49*d,6.01,1.97]);
    // Double wishbones and diagonal chassis tubes.
    for(const y of [1.48,2.23]){
      pipe(body,chromeMat,.105,[2*d,y,3.15],[4.8*d,y,5.35],[2.85*d,y,6.92]);
    }
    pipe(body,fairingMat,.21,[2.3*d,1.58,4.3],[2.68*d,3.95,2.65],[2.79*d,3.78,-2],[2*d,1.6,-5]);
    pipe(body,cyan,.065,[2.55*d,3.97,2.66],[2.79*d,4.01,2],[2.87*d,3.89,-1.9]);
    // Raised outside vanes and twin planes of the front wing.
    const blade = [[.88,8.12],[4.98,7.65],[6.22,7.62],[6.1,8.51],[2.1,9.36],[.88,9.33]];
    for(const [top,mat] of [[1.08,carbonMat],[1.58,whiteStripeMat]]){
      const wing=makeBodyPanel('Split aerofoil',blade.map(([x,z])=>[d*x*.001,z*.001]),top*.001,.00017,.00007,mat);
      body.add(wing);
    }
    pipe(body,cyan,.064,[1*d,1.48,9.41],[2*d,1.48,9.43],[5.91*d,1.48,8.63]);
    const vane=detail(body,new THREE.BoxGeometry(.24,1.36,1.46),fairingMat,[6.08*d,1.45,8.16]);
    vane.rotation.x=.26;
    pipe(body,cyan,.09,[1.24*d,3.17,7.94],[2.4*d,3.15,7.65],[3*d,3.2,6.95],[3.36*d,3.38,5.92]);
    pipe(body,whiteStripeMat,.145,[5.35*d,3.05,-3.03],[5.71*d,3.06,-2.12],[5.63*d,3.07,1.23],[4.74*d,3.07,3.31]);
    pipe(body,cyan,.076,[5.38*d,1.56,-3.14],[5.85*d,1.52,-1.7],[5.62*d,1.53,1.78],[4.7*d,1.64,3.4]);
    for(let i=0;i<3;i++){
      const gill=detail(body,new THREE.BoxGeometry(.13,1.14,.32),i===0?cyan:carbonMat,[5.8*d,2.33,-1.8+i*.53]);
      gill.rotation.x=-.4;
    }
    const plate=detail(body,new THREE.PlaneGeometry(1.95,1.3),numberPlate.material,[5.76*d,2.35,.72]);
    plate.rotation.y=d*1.64;
    wingPart(detail(body,new THREE.BoxGeometry(.85,.085,2.15),whiteStripeMat,[3.47*d,6.77,-7.21]));
    wingPart(pipe(body,pink,.095,[4.85*d,6.6,-8.49],[3*d,6.57,-8.52],[.04*d,6.45,-8.51]));
    for(let i=0;i<3;i++)detail(body,new THREE.BoxGeometry(.13,.7,1.65),carbonMat,[d*(.66+i*.94),.86,-7.58]).rotation.x=.15;
  }
  detail(body,new RoundedBoxGeometry(3.75,.65,.45,3,.21),carbonMat,[0,2.11,8.63]);
  for(let i=-3;i<=3;i++) detail(body,new THREE.BoxGeometry(.18,.39,.11),cyan,[i*.44,2.11,8.865]).rotation.z=-.36;
  pipe(body,carbonMat,.24,[0,2,4],[0,5.43,2.8]);
  // Steering Column & Rotating Steering Wheel
  steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.0014, 0.00032, 8, 18),
    carbonMat
  );
  steeringWheel.position.set(0, 0.0054, 0.0028);
  steeringWheel.rotation.x = -0.55;
  chassisGroup.add(steeringWheel);
  detail(steeringWheel,new THREE.CylinderGeometry(.48,.48,.36,16),alloyMat,[0,0,0]).rotation.x=Math.PI/2;
  for(let i=0;i<3;i++) {
    const a=(i*2/3-.5)*Math.PI;
    detail(steeringWheel,new THREE.BoxGeometry(1.32,.28,.25),carbonMat,[.74*Math.cos(a),.74*Math.sin(a),0]).rotation.z=a;
  }
  detail(steeringWheel,new THREE.BoxGeometry(.33,.65,.6),cyan,[0,1.4,0]);

  // -------------------------------------------------------------------------
  // 3. 4 RUBBER SLICK WHEELS (Front Steerable Pivots + All 4 Spinning)
  // -------------------------------------------------------------------------


  function createWheelMesh(isRear = false) {
    const wRadius = isRear ? 0.00215 : 0.00185;
    const wWidth = isRear ? 0.0022 : 0.0017;
    const wGroup = new THREE.Group();

    const tireProfile = [
      [wRadius * 0.59, -wWidth * 0.50],
      [wRadius * 0.89, -wWidth * 0.50],
      [wRadius * 0.98, -wWidth * 0.39],
      [wRadius, -wWidth * 0.24],
      [wRadius, wWidth * 0.24],
      [wRadius * 0.98, wWidth * 0.39],
      [wRadius * 0.89, wWidth * 0.50],
      [wRadius * 0.59, wWidth * 0.50],
      [wRadius * 0.59, -wWidth * 0.50],
    ];
    const tire = new THREE.Mesh(
      new THREE.LatheGeometry(tireProfile.map(([radius, width]) => new THREE.Vector2(radius, width)), 28),
      tireRubberMat
    );
    tire.name = 'Rounded slick tire';
    tire.rotation.z = Math.PI / 2;
    wGroup.add(tire);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(wRadius * 0.22, wRadius * 0.22, wWidth * 0.98, 14), chromeMat
    );
    hub.rotation.z = Math.PI / 2;
    wGroup.add(hub);
    const ringGeometry = new THREE.TorusGeometry(wRadius * 0.59, wRadius * 0.062, 8, 28);
    const spokeGeometry = new THREE.BoxGeometry(wWidth * 0.1, wRadius * 0.45, wRadius * 0.10);
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeometry, alloyMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * wWidth * 0.49;
      wGroup.add(ring);
      const spokes = new THREE.Group();
      spokes.name = 'Five-spoke alloy wheel';
      spokes.position.x = ring.position.x;
      for (let index = 0; index < 5; index++) {
        const angle = index * Math.PI * 2 / 5;
        const spoke = new THREE.Mesh(spokeGeometry, alloyMat);
        spoke.position.set(0, Math.cos(angle) * wRadius * 0.38, Math.sin(angle) * wRadius * 0.38);
        spoke.rotation.x = angle;
        spokes.add(spoke);
      }
      wGroup.add(spokes);
    }

    for(const side of [-1,1]){
      const face = side*wWidth*500;
      const r = wRadius*1000;
      detail(wGroup,new THREE.TorusGeometry(r*.79,.035,6,50),cyan,[face+side*.01,0,0]).rotation.y=Math.PI/2;
      detail(wGroup,new THREE.CylinderGeometry(r*.19,r*.19,.28,6),pink,[face,0,0]).rotation.z=Math.PI/2;
      detail(wGroup,new THREE.CylinderGeometry(r*.54,r*.54,.1,32),carbonMat,[face*.74,0,0]).rotation.z=Math.PI/2;
    }
    return wGroup;
  }

  // Front Left & Front Right Steerable Wheels
  for (const sx of [-0.0056, 0.0056]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.00185, 0.0054);
    const wheel = createWheelMesh(false);
    pivot.add(wheel);
    chassisGroup.add(pivot);
    frontPivots.push(pivot);
    wheelMeshes.push(wheel);
  }

  // Rear Left & Rear Right Drive Wheels
  for (const sx of [-0.0059, 0.0059]) {
    const wheel = createWheelMesh(true);
    wheel.position.set(sx, 0.00215, -0.0054);
    chassisGroup.add(wheel);
    wheelMeshes.push(wheel);
  }

  }
  // Twin Rear Exhaust Pipes + Realistic Volumetric Mach-Diamond Afterburner Jet
  // Plumes (Zero FPS impact!)
  function createExhaustFlameMaterial(pipePhase) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: {value: 0.0},
        uIntensity: {value: 1.0},
        uPhase: {value: pipePhase},
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying float vPlumeU;
        varying float vRadialR;
        varying vec3 vLocalPos;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          // Local coordinates: nozzle exit is at z = 0, jet extends backward along -Z to z = -0.0052
          float u = clamp(-position.z / 0.0052, 0.0, 1.0);
          vPlumeU = u;
          vRadialR = clamp(length(position.xy) / 0.00078, 0.0, 1.0);
          vLocalPos = position;

          // High-frequency turbulent jet flutter along the tail (zero displacement at nozzle u=0)
          float flutter = u * u * 0.00022;
          vec3 displaced = position;
          displaced.x += sin(u * 18.0 - uTime * 48.0 + uPhase) * flutter;
          displaced.y += cos(u * 15.0 - uTime * 42.0 + uPhase * 1.7) * flutter * 0.85;

          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          vViewPos = -mvPos.xyz;
          vViewNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        varying float vPlumeU;
        varying float vRadialR;
        varying vec3 vLocalPos;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          float u = clamp(vPlumeU, 0.0, 1.0);

          // Coaxial-safe radial core falloff so the flame stays vivid from 1P Chase Cam directly behind the car
          // while still having a soft Gaussian outer edge with zero hard cone/egg silhouette
          vec3 viewDir = normalize(vViewPos);
          float ndotv = abs(dot(normalize(vViewNormal), viewDir));
          float viewWeight = 0.58 + 0.42 * sqrt(clamp(ndotv, 0.0, 1.0));
          float radialCore = exp(-vRadialR * vRadialR * (2.1 + u * 2.4));
          float radialMask = radialCore * viewWeight;

          // High-frequency advected combustion turbulence & Mach shock diamonds
          float angle = atan(vLocalPos.y, vLocalPos.x);
          float turb1 = sin(u * 22.0 - uTime * 56.0 + angle * 2.0 + uPhase);
          float turb2 = cos(u * 35.0 - uTime * 74.0 - angle * 3.0 + uPhase * 1.3);
          float turbulence = 0.82 + 0.18 * (turb1 * 0.6 + turb2 * 0.4);

          // Crisp internal Mach shock diamond nodes near the nozzle & mid-plume
          float machWave = max(0.0, cos(u * 15.5 - uTime * 34.0 + uPhase * 0.5));
          float machDiamond = pow(machWave, 3.2) * smoothstep(0.85, 0.04, u) * exp(-vRadialR * vRadialR * 3.6);

          // Longitudinal envelope: bright inside the nozzle bore (u=0) with shredded flame tongues at the tip
          float tipCut = clamp(1.0 - u + (turb1 * 0.11 + turb2 * 0.07) * u, 0.0, 1.0);
          float axialEnv = (0.35 + 0.65 * smoothstep(0.0, 0.08, u)) * pow(tipCut, 1.45);

          // Physically inspired motorsport exhaust temperature gradient:
          // 1. Nozzle ring (u = 0..0.22): hot butane-blue plasma + white-yellow Mach core
          // 2. Mid-plume (u = 0.18..0.68): luminous golden-amber afterburner fire
          // 3. Outer sheath & tail (u = 0.48..1.0): rich fiery orange-red
          vec3 butaneBlue = vec3(0.32, 0.76, 1.35);
          vec3 whiteHot = vec3(1.55, 1.38, 0.96);
          vec3 goldenAmber = vec3(1.45, 0.68, 0.12);
          vec3 fieryCrimson = vec3(1.25, 0.22, 0.02);

          vec3 baseCol = mix(butaneBlue, goldenAmber, smoothstep(0.04, 0.34, u));
          baseCol = mix(baseCol, fieryCrimson, smoothstep(0.38, 0.86, u));
          float coreHotness = clamp(radialCore * (1.0 - u * 0.52) + machDiamond * 0.90, 0.0, 1.0);
          vec3 flameRgb = mix(baseCol, whiteHot, pow(coreHotness, 1.35));

          float alpha = clamp(axialEnv * radialMask * turbulence * uIntensity * 1.45, 0.0, 1.0);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(flameRgb * alpha * 1.35, alpha);
        }
      `,
    });
  }

  // Build multi-layered open-ended jet cone + crossed axial flame fins + nozzle
  // bore glow disc
  function buildExhaustJetGeometry() {
    // 1. Outer tapered open-ended cone from z = 0 (r = 0.72mm) to z = -5.2mm (r
    // = 0.22mm)
    const outerCone =
        new THREE.CylinderGeometry(0.00072, 0.00022, 0.0052, 16, 8, true);
    outerCone.rotateX(Math.PI / 2);
    outerCone.translate(0, 0, -0.0026);

    // 2. Inner high-velocity Mach core tube from z = 0 (r = 0.46mm) to z =
    // -4.0mm (r = 0.12mm)
    const innerCore =
        new THREE.CylinderGeometry(0.00046, 0.00012, 0.0040, 14, 6, true);
    innerCore.rotateX(Math.PI / 2);
    innerCore.translate(0, 0, -0.0020);

    // 3. Crossed longitudinal flame fins (+38 deg and -38 deg) so the jet is
    // lush from every angle
    const finA = new THREE.PlaneGeometry(0.00145, 0.0050, 1, 6);
    finA.rotateX(Math.PI / 2);
    finA.rotateZ(0.66);
    finA.translate(0, 0, -0.0025);

    const finB = new THREE.PlaneGeometry(0.00145, 0.0050, 1, 6);
    finB.rotateX(Math.PI / 2);
    finB.rotateZ(-0.66);
    finB.translate(0, 0, -0.0025);

    // 4. Head-on nozzle bore glow disc at z = -0.00025 facing -Z (directly
    // toward 1P Chase Cam!)
    const nozzleDisc = new THREE.CircleGeometry(0.00074, 16);
    nozzleDisc.rotateY(Math.PI);
    nozzleDisc.translate(0, 0, -0.00025);

    return {outerCone, innerCore, finA, finB, nozzleDisc};
  }
  const sharedJetGeos = buildExhaustJetGeometry();

  const flameCones = [];
  for (let i = 0; i < 2; i++) {
    const ex = i === 0 ? -0.00108 : 0.00108;
    if(!formula){
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00056, 0.00062, 0.0032, 16),
      chromeMat
    );
    pipe.rotation.x = Math.PI / 2 + 0.12;
    pipe.position.set(ex, 0.00215, -0.0076);
    body.add(pipe);
    }

    const plumeGroup = new THREE.Group();
    // Anchor right inside the hollow grey/aluminium muffler bore exit and angle
    // slightly upward (+0.18 rad) to match the upswept hot-rod muffler tips so
    // the flames shoot cleanly out of the barrels in 1P Chase Cam
    plumeGroup.position.set(ex, 0.00208, -0.00895);
    plumeGroup.rotation.x = 0.18;
    plumeGroup.visible = false;

    const jetMat = createExhaustFlameMaterial(i * 2.15);
    for (const geo
             of [sharedJetGeos.outerCone,
                 sharedJetGeos.innerCore,
                 sharedJetGeos.finA,
                 sharedJetGeos.finB,
                 sharedJetGeos.nozzleDisc,
    ]) {
      const m = new THREE.Mesh(geo, jetMat);
      m.frustumCulled = false;
      plumeGroup.add(m);
    }

    plumeGroup.userData.jetMat = jetMat;
    plumeGroup.userData.pipeIndex = i;
    chassisGroup.add(plumeGroup);
    flameCones.push(plumeGroup);
  }

  // Soft additive ruby-red tail-light optical glow halo planes (tailGlowL & tailGlowR)
  // Positioned directly in front of the left & right 2x3 tail-light clusters so the rear lamps
  // emit a true ruby-red optical bloom halo instead of looking like flat orange rectangles.
  const tailGlowCanvas = document.createElement('canvas');
  tailGlowCanvas.width = 128;
  tailGlowCanvas.height = 128;
  const tgCtx = tailGlowCanvas.getContext('2d');
  const tgGrad = tgCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  tgGrad.addColorStop(0.0, 'rgba(255, 10, 34, 0.88)');
  tgGrad.addColorStop(0.32, 'rgba(255, 0, 24, 0.56)');
  tgGrad.addColorStop(0.68, 'rgba(220, 0, 18, 0.20)');
  tgGrad.addColorStop(1.0, 'rgba(180, 0, 12, 0.0)');
  tgCtx.fillStyle = tgGrad;
  tgCtx.fillRect(0, 0, 128, 128);
  const tailGlowTex = new THREE.CanvasTexture(tailGlowCanvas);

  const tailGlowGeo = new THREE.PlaneGeometry(0.0038, 0.0024);
  const tailGlowMat = new THREE.MeshBasicMaterial({
    map: tailGlowTex,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const tailLightGlowPlanes = [];
  for (const tx of [-0.00320, 0.00320]) {
    const tailGlowPlane = new THREE.Mesh(tailGlowGeo, tailGlowMat);
    tailGlowPlane.position.set(formula ? Math.sign(tx)*.00444 : tx, formula ? .0042 : .00275, formula ? -.01082 : -.00906);
    tailGlowPlane.name='Tail glow';
    tailGlowPlane.rotation.y = Math.PI;
    tailGlowPlane.castShadow = false;
    tailGlowPlane.receiveShadow = false;
    chassisGroup.add(tailGlowPlane);
    tailLightGlowPlanes.push(tailGlowPlane);
  }

  // Warm flickering fire light under rear exhaust/tires when sparks emit
  // Controlled by the "Fire Downcast Light" slider in Settings (default 0.12x for subtle realism)
  const sparkFireLight = new THREE.PointLight(0xff6818, 0.0, 0.045, 0.0);
  sparkFireLight.position.set(0, 0.0028, -0.009);
  chassisGroup.add(sparkFireLight);

  let fireLightMultiplier = 0.12;
  let fireLightPreviewTimer = 0.0;
  function setFireLightMultiplier(val, triggerPreview = true) {
    fireLightMultiplier = Math.max(0.0, Number(val) || 0.0);
    if (triggerPreview) {
      fireLightPreviewTimer = 0.85;
    }
  }
  // -------------------------------------------------------------------------
  // 4. MICRO-KART HIGH-INTENSITY 3D LED HEADLIGHT BEAM
  // -------------------------------------------------------------------------
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, -0.008, 0.072);
  chassisGroup.add(headlightTarget);

  // Elevated 3D SpotLight origin (y = 0.016, decay = 0.0, intensity = 9.5,
  // distance = 0.22) Using decay = 0.0 prevents d^-1.25 close-range blowout at
  // millimeter scale while casting a bright warm-white xenon cone across curved
  // ramps, spirals, curbs, rails, and desk props!
  const headlight =
      new THREE.SpotLight(0xfff4dc, 9.5, 0.22, Math.PI * 0.34, 0.78, 0.0);
  headlight.position.set(0, 0.016, 0.0085);
  headlight.target = headlightTarget;
  headlight.name = 'Headlight';
  chassisGroup.add(headlight);

  // -------------------------------------------------------------------------
  // 5. REALISTIC GLOWING FIRE SPARKS EMITTER (Zero Lines, Soft Radial Fire Glow!)
  // -------------------------------------------------------------------------
  const sparkCount = 160;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkLifeAttr = new Float32Array(sparkCount); // 1.0 = fresh hot ember, 0.0 = expired
  const sparkSizes = new Float32Array(sparkCount);
  const sparkVelocities = [];
  const sparkAges = new Float32Array(sparkCount);
  const sparkMaxAges = new Float32Array(sparkCount);

  for (let i = 0; i < sparkCount; i++) {
    sparkPositions[i * 3 + 1] = -10; // hidden initially
    sparkVelocities.push(new THREE.Vector3());
    sparkAges[i] = 999;
    sparkMaxAges[i] = 0.30;
    sparkLifeAttr[i] = 0.0;
    sparkSizes[i] = 0.65 + Math.random() * 1.15;
    sparkColors[i * 3 + 0] = 1.0;
    sparkColors[i * 3 + 1] = 0.48;
    sparkColors[i * 3 + 2] = 0.08;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(sparkLifeAttr, 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSizes, 1));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uSparkScale: {value: 0.58},
      tSceneDepth: {value: null},
      uNearClip: {value: 0.0015},
      uFarClip: {value: 12.0},
      uFocus: {value: 0.12},
      uAperture: {value: 0.0},
      uMaxBlur: {value: 0.0},
      uResolution: {value: new THREE.Vector2(1440, 900)},
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uSparkScale;
      uniform float uFocus;
      uniform float uAperture;
      uniform float uMaxBlur;
      uniform vec2 uResolution;
      attribute vec3 color;
      attribute float aLife;
      attribute float aSize;
      varying vec3 vColor;
      varying float vLife;
      varying float vViewZ;
      varying float vDofFactor;
      void main() {
        vColor = color;
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewZ = mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;

        // Smooth ember size curve: blooms quickly then shrinks as the ember cools
        float lifeScale = smoothstep(0.0, 0.12, aLife) * (0.38 + 0.62 * pow(aLife, 0.7));
        float basePointSize = clamp((4.8 * uSparkScale * aSize * lifeScale) / max(0.05, -mvPosition.z), 0.0, 16.0);

        // Evaluate optical Depth of Field from the spark's OWN 3D view-space depth (mvPosition.z)
        // instead of the background wall behind it! Keep a generous 65mm in-focus sweet-spot around uFocus
        // so whenever the car is in focus, the entire trailing spark plume stays 100% tack-sharp.
        float rawFactor = uFocus + mvPosition.z;
        float deadzone = max(0.065, uFocus * 0.28);
        float absDiff = max(0.0, abs(rawFactor) - deadzone);
        float normScale = 1.0 / max(0.22, uFocus * 1.15);
        float cocUv = clamp(absDiff * (0.42 + 0.16 * normScale) * uAperture, 0.0, uMaxBlur);
        float cocPx = cocUv * uResolution.y * 0.50;
        vDofFactor = clamp(cocPx / max(1.0, basePointSize), 0.0, 4.0);

        gl_PointSize = aLife > 0.01 ? clamp(basePointSize + cocPx, 0.0, 26.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      uniform sampler2D tSceneDepth;
      uniform float uNearClip;
      uniform float uFarClip;
      uniform vec2 uResolution;
      varying vec3 vColor;
      varying float vLife;
      varying float vViewZ;
      varying float vDofFactor;
      void main() {
        if (vLife <= 0.01) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Hardware depth occlusion against closer opaque 3D geometry (kart body, track, lamp column)
        vec2 screenUv = gl_FragCoord.xy / max(vec2(1.0), uResolution);
        float rawSceneDepth = texture2D(tSceneDepth, screenUv).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, uNearClip, uFarClip);
        if (sceneViewZ > vViewZ + 0.0015) discard;

        // Soft circular radial fire-ember profile:
        // When in focus (vDofFactor == 0.0), renders a razor-sharp incandescent core + tight ember glow.
        float blurLerp = clamp(vDofFactor * 0.35, 0.0, 1.0);
        float core = exp(-d * d * mix(34.0, 8.0, blurLerp));
        float midFire = exp(-d * d * mix(10.5, 4.5, blurLerp)) * smoothstep(0.5, 0.08, d);
        float outerHalo = pow(max(0.0, 1.0 - d * 2.0), mix(2.2, 1.3, blurLerp)) * 0.65;

        // Temperature color shift as the spark cools over its lifetime (white-yellow -> fiery orange -> deep ember red)
        vec3 deepEmber = vec3(0.92, 0.16, 0.02);
        vec3 midFlame = mix(deepEmber, vColor, clamp(vLife * 1.25, 0.0, 1.0));
        vec3 hotCenter = vec3(1.0, 0.96, 0.82);

        vec3 emberColor = mix(midFlame, hotCenter, clamp(core * 1.2, 0.0, 1.0));
        float energyNorm = 1.0 / (1.0 + vDofFactor * 0.85);
        // HDR intensity > 1.0 at center so UnrealBloomPass gives each spark a soft natural fire glow
        vec3 finalRgb = emberColor * (1.85 * core + 1.15 * midFire + 0.65 * outerHalo) * energyNorm;

        float alpha = clamp((core * 1.1 + midFire * 0.85 + outerHalo * 0.55) * vLife * energyNorm, 0.0, 1.0);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.name = 'KartDriftSparks';

  let nextSparkIdx = 0;
  let sparksDue = 0;
  let lastWheelUpdateTime = -1;
  let hadActiveSparks = false;
  const _worldPos = new THREE.Vector3();
  const _backDir = new THREE.Vector3();
  const _spawnPos = new THREE.Vector3();

  /**
   * Spins all 4 wheels proportional to forward velocity (`speed` in m/s)
   * and steers front wheel pivots to `steerAngle` (`+0.45` for Left `A`, `-0.45` for Right `D`).
   */
  function updateWheels(dt, speed, steerAngle = 0.0) {
    const now = performance.now();
    if (Math.abs(now - lastWheelUpdateTime) < 1e-4) {
      return;
    }
    lastWheelUpdateTime = now;

    const wheelSpinDelta = (speed / 0.002) * dt;
    for (const w of wheelMeshes) {
      w.rotation.x += (formula ? speed*dt/(kartRoot.scale.x*w.userData.radius) : wheelSpinDelta);
    }

    const targetSteerRad = THREE.MathUtils.clamp(steerAngle, -0.52, 0.52);
    for (const p of frontPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, p.userData.enclosed?targetSteerRad*.52:targetSteerRad, Math.min(1, dt * 16));
    }
    if(steeringWheel)steeringWheel.rotation.z = targetSteerRad * 1.6;
    driverHead.rotation.z = -targetSteerRad * 0.45;
    driverHead.rotation.y = targetSteerRad * 0.55;
  }

  function updateKartVisuals(dt, state) {
    const steerAngle =
      state.steerAngle !== undefined
        ? state.steerAngle - (state.driftAngle || 0.0) * 0.35
        : -(state.steerInput || 0.0) * 0.45 - (state.driftAngle || 0.0) * 0.35;

    updateWheels(dt, state.speed, steerAngle);
    const two=!!cocoon?.visible;
    if(two){for(const glow of tailLightGlowPlanes)glow.visible=false}
    else if(prototype){
      const enclosed=prototype.visible,central=!!shark?.visible;
      for(const jet of flameCones){
        // S has one wide outlet in the middle of the tail, so its two jets merge into one broad flame that burns level.
        jet.position.x=Math.sign(jet.position.x)*(central?.0002:enclosed?.00331:.00108);
        jet.position.y=central?.00192:enclosed?.00118:.00208;
        jet.position.z=central?-.01062:enclosed?-.01042:-.00895;
        jet.rotation.x=central?.03:.18;
        jet.userData.wide=central?1.35:1;
        jet.userData.flat=central?.55:1;
        jet.userData.long=central?1.3:1;
      }
      for(const glow of tailLightGlowPlanes){
        // G carries one rain light on the crash structure. H and O light both sides.
        const single=formula.visible;
        glow.position.x=Math.sign(glow.position.x)*(enclosed?.00262:single?.0004:.00444);
        glow.position.y=enclosed?.003:single?.0015:.0042;
        glow.position.z=enclosed?-.01056:single?-.00965:-.01082;
        // The pixel lamps of S must stay crisp, so it goes without the soft halo.
        glow.visible=!central;
        glow.scale.setScalar(single?.5:1);
      }
    }

    // 3. Apply drift slip-angle yaw + suspension roll/hop to chassisGroup
    chassisGroup.rotation.y = THREE.MathUtils.lerp(
      chassisGroup.rotation.y,
      state.driftAngle || 0.0,
      Math.min(1, dt * 14)
    );
    chassisGroup.rotation.x = state.pitch?.angle || 0;
    chassisGroup.rotation.z = state.roll?.angle ?? THREE.MathUtils.lerp(
      chassisGroup.rotation.z,
      (state.steerInput || 0.0) * 0.09,
      Math.min(1, dt * 12)
    );
    const at = state.s || 0;
    chassisGroup.position.y = state.hopHeight || 0.0;
    if (formula && !two) {
      // The wheels follow the road, the body rides on its springs above them, and leaning never lifts a tyre off the ground.
      const model = [formula, prototype, hybrid, shark].find((m) => m?.visible) ?? formula;
      if (!axles.has(model)) axles.set(model, wheelMeshes.filter((w) => model.getObjectById(w.id)).sort((a, b) => a.userData.place - b.userData.place));
      const wheels = axles.get(model);
      if (wheels.length === 4) {
        const where = wheels.map((w) => [w.position.x, w.position.z]);
        road.step(dt, state, where, wheels[0].userData.enclosed ? 0.6 : 1);
        chassisGroup.position.y += road.heave * 0.001;
        chassisGroup.rotation.x += road.pitch;
        chassisGroup.rotation.z += road.roll;
        wheels.forEach((w, i) => { w.position.y = w.userData.rest + road.travel(i, where[i], chassisGroup.rotation.x, chassisGroup.rotation.z, road.heave); });
      }
    }

    // 4. Volumetric Mach-Diamond Exhaust Flames: active during turbo boost with
    // independent left/right combustion crackle and high-frequency afterburner
    // pulsing
    const isBoosting = state.boostActive > 0 && !two && state.setup?.car!==3; // T shows its nitrous as light
    chassisGroup.rotation.order='XYZ';
    kartShadowQuad.scale.setScalar(two?.0001:1); // T has a shadow of its own
    const tSec = performance.now() * 0.001;

    for (const pGroup of flameCones) {
      pGroup.visible = isBoosting;
      if (!pGroup.visible) continue;
      const pIdx = pGroup.userData.pipeIndex || 0;
      const phase = pIdx * 1.85;
      const crackle = 0.82 + 0.18 * Math.sin(tSec * 58.0 + phase) +
          0.12 * Math.cos(tSec * 93.0 - phase * 1.4);
      const rScale = 0.96 + 0.08 * Math.sin(tSec * 44.0 + phase);
      const zScale = Math.max(0.55, 0.88 + 0.28 * crackle);
      pGroup.scale.set(rScale * (pGroup.userData.wide ?? 1), rScale * (pGroup.userData.flat ?? 1), zScale * (pGroup.userData.long ?? 1));
      if (pGroup.userData.jetMat) {
        pGroup.userData.jetMat.uniforms.uTime.value = tSec;
        pGroup.userData.jetMat.uniforms.uIntensity.value =
            Math.min(1.35, 0.92 * crackle);
      }
    }

    // 5. Emit & step realistic glowing fire sparks (scaled to 1:150 N-scale rear wheels!)
    const kScale = kartRoot.scale.x || 0.58;
    sparkMat.uniforms.uSparkScale.value = kScale;

    // Sparks only where metal touches something: a kerb or rail for every car, and for G and H the skid plate under the
    // floor, which downforce presses on to the road close to top speed. That comes in short bursts from the middle of the tail.
    const scraping = state.curbRumble > 0.2 && Math.abs(state.speed) > 0.03;
    const plate = !!formula?.visible || !!hybrid?.visible, bottoming = plate && !scraping && state.speed > 0.205 && Math.sin(at * 41) + 0.7 * Math.sin(at * 97) > 0.95;
    const isEmitting = scraping || bottoming;
    // So many a second, whatever the frame rate.
    sparksDue = isEmitting ? Math.min(12, sparksDue + dt * (scraping ? 300 : 130)) : 0;
    const emitCount = Math.floor(sparksDue);
    sparksDue -= emitCount;

    // Flicker warm orange firelight onto the roadbed/desk when sparks are flying,
    // scaled by the Settings "Fire Downcast Light" slider (fireLightMultiplier, default 0.12x)
    if (fireLightPreviewTimer > 0) {
      fireLightPreviewTimer = Math.max(0.0, fireLightPreviewTimer - dt);
    }
    const showFireLight = isEmitting || fireLightPreviewTimer > 0;
    const baseFireIntensity = 0.35 + Math.random() * 0.20;
    sparkFireLight.intensity = showFireLight
      ? baseFireIntensity * fireLightMultiplier
      : THREE.MathUtils.lerp(sparkFireLight.intensity, 0.0, Math.min(1, dt * 12));

    if (emitCount > 0) {
      kartRoot.getWorldPosition(_worldPos);
      _backDir.copy(state.tangent).multiplyScalar(-1);

      for (let e = 0; e < emitCount; e++) {
        const idx = nextSparkIdx % sparkCount;
        nextSparkIdx++;
        const sideSign = e % 2 === 0 ? -1 : 1;
        _spawnPos
          .copy(_worldPos)
          .addScaledVector(state.right, sideSign * (bottoming ? Math.random() * 0.0016 : 0.0044 + Math.random() * 0.0018) * kScale)
          .addScaledVector(_backDir, (0.0060 + Math.random() * 0.0028) * kScale)
          .addScaledVector(state.normal, (0.0009 + Math.random() * 0.0009) * kScale);

        sparkPositions[idx * 3 + 0] = _spawnPos.x;
        sparkPositions[idx * 3 + 1] = _spawnPos.y;
        sparkPositions[idx * 3 + 2] = _spawnPos.z;

        const vScale = 0.65 + 0.35 * kScale;
        sparkVelocities[idx]
          .copy(_backDir)
          .multiplyScalar((0.12 + Math.random() * 0.22) * vScale)
          .addScaledVector(state.normal, (0.045 + Math.random() * 0.11) * vScale * (bottoming ? 0.45 : 1))
          .addScaledVector(state.right, (Math.random() - 0.5) * 0.12 * vScale * (bottoming ? 0.6 : 1));

        sparkAges[idx] = 0.0;
        sparkMaxAges[idx] = 0.20 + Math.random() * 0.18;
        sparkLifeAttr[idx] = 1.0;
        sparkSizes[idx] = (0.65 + Math.random() * 1.15) * (bottoming ? 0.62 : 1);

        // Warm Fire Spark Palette: incandescent gold-orange (#ffaa22) to fiery amber-red (#ff4e08)
        sparkColors[idx * 3 + 0] = 1.0;
        sparkColors[idx * 3 + 1] = 0.36 + Math.random() * 0.46;
        sparkColors[idx * 3 + 2] = 0.04 + Math.random() * 0.14;
      }
    }

    let activeSparksNow = false;
    if (emitCount > 0 || hadActiveSparks) {
      for (let i = 0; i < sparkCount; i++) {
        const maxAge = sparkMaxAges[i] || 0.28;
        if (sparkAges[i] < maxAge) {
          activeSparksNow = true;
          sparkAges[i] += dt;
          sparkLifeAttr[i] = Math.max(0.0, 1.0 - sparkAges[i] / maxAge);

          sparkPositions[i * 3 + 0] += sparkVelocities[i].x * dt;
          sparkPositions[i * 3 + 1] += sparkVelocities[i].y * dt;
          sparkPositions[i * 3 + 2] += sparkVelocities[i].z * dt;
          // Gentle air drag + micro-gravity + subtle turbulence flutter
          sparkVelocities[i].multiplyScalar(Math.max(0.88, 1.0 - 2.4 * dt));
          sparkVelocities[i].y -= 0.36 * dt;
        } else {
          sparkLifeAttr[i] = 0.0;
          sparkPositions[i * 3 + 1] = -10.0;
        }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.color.needsUpdate = true;
      sparkGeo.attributes.aLife.needsUpdate = true;
      hadActiveSparks = activeSparksNow;
    }
  }

  function setCockpitRoadOnly(isRoadOnly) {
    const visible = !isRoadOnly;
    if(formula){
      chassisGroup.visible=kartShadowQuad.visible=visible;
      return;
    }
    for (const part of [
      kartShadowQuad, body, seat, torso, driverHead, steeringWheel,
      ...frontPivots, ...wheelMeshes, ...tailLightGlowPlanes,
    ]) part.visible = visible;
  }

  return {
    kartRoot,
    chassisGroup,
    sparkPoints,
    sparkFireLight,
    setFireLightMultiplier,
    setCockpitRoadOnly,
    updateKartVisuals,
  };
}
