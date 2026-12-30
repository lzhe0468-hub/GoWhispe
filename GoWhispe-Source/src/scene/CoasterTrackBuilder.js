import * as THREE from 'three';
import {
  createAsphaltRoadTexture,
  createCheckeredGantryTexture,
} from './ProceduralTextures.js';

let cachedSplineSamples = null;
let cachedV4TrackTextures = null;

/**
 * Safely loads an image URL into an existing CanvasTexture if the PNG exists on disk
 * (ignoring Vite SPA text/html fallbacks).
 */
function upgradeTextureIfPresent(targetTex, urls, isSRGB = false) {
  if (document.documentElement?.hasAttribute('data-gowhispe-standalone')) return;
  const urlList = Array.isArray(urls) ? urls : [urls];
  (async () => {
    for (const url of urlList) {
      try {
        const head = await fetch(url, { method: 'HEAD' });
        if (!head.ok) continue;
        const ct = head.headers.get('content-type') || '';
        if (ct.includes('text/html')) continue;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = url;
        });
        targetTex.dispose();
        targetTex.image = img;
        if (isSRGB) {
          targetTex.colorSpace = THREE.SRGBColorSpace;
        }
        targetTex.needsUpdate = true;
        return;
      } catch {
        // Fallback to procedural canvas texture already bound
      }
    }
  })();
}

/**
 * Generates (and upgrades with /assets/textures/track_asphalt_v4_*_2k.png if present)
 * the V5.3 100% isotropic crushed-basalt pebble asphalt Albedo, Tangent-Space Normal,
 * and Roughness maps (zero Math.sin waves, zero directional stripes).
 */
export function getTrackAsphaltV4Textures() {
  if (cachedV4TrackTextures) {
    return cachedV4TrackTextures;
  }

  const w = 512;
  const h = 512;

  // 1. 100% Isotropic Crushed-Basalt Pebble Albedo
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(w, h);
  const aData = aImg.data;

  // 2. Tangent-Space Normal Map (100% Isotropic 3D Pebble Micro-Relief)
  const normCanvas = document.createElement('canvas');
  normCanvas.width = w;
  normCanvas.height = h;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(w, h);
  const nData = nImg.data;

  // 3. Physically Calibrated Roughness Map (0.94 binder valleys, 0.62 basalt stones)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(w, h);
  const rData = rImg.data;

  // Purely isotropic 2D integer hash + bilinear value noise (zero trigonometric wave interference!)
  function hash2i(ix, iy) {
    let n = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295.0;
  }

  function valueNoise2D(px, py, scale) {
    const sx = px / scale;
    const sy = py / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = sx - ix;
    const fy = sy - iy;
    const ux = fx * fx * (3.0 - 2.0 * fx);
    const uy = fy * fy * (3.0 - 2.0 * fy);
    const x0 = ix & 511;
    const x1 = (ix + 1) & 511;
    const y0 = iy & 511;
    const y1 = (iy + 1) & 511;
    const c00 = hash2i(x0, y0);
    const c10 = hash2i(x1, y0);
    const c01 = hash2i(x0, y1);
    const c11 = hash2i(x1, y1);
    return (c00 * (1 - ux) + c10 * ux) * (1 - uy) + (c01 * (1 - ux) + c11 * ux) * uy;
  }

  function pebbleHeight(px, py) {
    const n1 = valueNoise2D(px, py, 3.2);
    const n2 = valueNoise2D(px + 113, py + 257, 1.7);
    const n3 = hash2i(px & 511, py & 511);
    const pebble = Math.pow(Math.max(0, (n1 - 0.34) * 1.52), 1.28);
    const grit = Math.pow(Math.max(0, (n2 - 0.44) * 1.82), 1.38);
    return THREE.MathUtils.clamp(0.16 + 0.50 * pebble + 0.26 * grit + 0.08 * n3, 0.0, 1.0);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;

      const h0 = pebbleHeight(x, y);
      const hx = pebbleHeight(x + 1, y);
      const hy = pebbleHeight(x, y + 1);

      // High-contrast dark crushed-basalt granular asphalt (#0d0f13 binder -> #545e6e mineral grains)
      const baseVal = 13 + h0 * 64;

      aData[idx + 0] = Math.round(THREE.MathUtils.clamp(baseVal, 10, 94));
      aData[idx + 1] = Math.round(THREE.MathUtils.clamp(baseVal + 2, 11, 97));
      aData[idx + 2] = Math.round(THREE.MathUtils.clamp(baseVal + 4, 13, 104));
      aData[idx + 3] = 255;

      // Crisp isotropic 3D mineral grain slopes
      const stoneDx = (hx - h0) * 3.3;
      const stoneDy = (hy - h0) * 3.3;
      const nx = THREE.MathUtils.clamp(stoneDx * 0.5 + 0.5, 0.10, 0.90);
      const ny = THREE.MathUtils.clamp(stoneDy * 0.5 + 0.5, 0.10, 0.90);

      nData[idx + 0] = Math.round(nx * 255);
      nData[idx + 1] = Math.round(ny * 255);
      nData[idx + 2] = 240;
      nData[idx + 3] = 255;

      const roughVal = THREE.MathUtils.clamp(
        0.94 - 0.34 * (h0 - 0.24),
        0.60,
        0.96
      );
      const rByte = Math.round(roughVal * 255);
      rData[idx + 0] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const trackAsphaltAlbedoTex = new THREE.CanvasTexture(albedoCanvas);
  trackAsphaltAlbedoTex.colorSpace = THREE.SRGBColorSpace;
  trackAsphaltAlbedoTex.wrapS = THREE.RepeatWrapping;
  trackAsphaltAlbedoTex.wrapT = THREE.RepeatWrapping;
  trackAsphaltAlbedoTex.anisotropy = 16;

  const trackAsphaltNormalTex = new THREE.CanvasTexture(normCanvas);
  trackAsphaltNormalTex.wrapS = THREE.RepeatWrapping;
  trackAsphaltNormalTex.wrapT = THREE.RepeatWrapping;
  trackAsphaltNormalTex.anisotropy = 16;

  const trackAsphaltRoughnessTex = new THREE.CanvasTexture(roughCanvas);
  trackAsphaltRoughnessTex.wrapS = THREE.RepeatWrapping;
  trackAsphaltRoughnessTex.wrapT = THREE.RepeatWrapping;
  trackAsphaltRoughnessTex.anisotropy = 16;

  cachedV4TrackTextures = {
    trackAsphaltAlbedoTex,
    trackAsphaltNormalTex,
    trackAsphaltRoughnessTex,
  };

  return cachedV4TrackTextures;
}

/**
 * Ensures a track roadway or curb BufferGeometry has continuous 1:1 isotropic square spline UVs
 * (`v = arc_len / 0.028`).
 */
function ensureContinuousRoadwayUVs(geometry, forceRecompute = false) {
  if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
  const posAttr = geometry.attributes.position;
  const count = posAttr.count;

  const existingUv = geometry.attributes.uv;
  if (!forceRecompute && existingUv && existingUv.count === count) {
    let hasNonZero = false;
    for (let i = 0; i < Math.min(count, 64); i++) {
      if (Math.abs(existingUv.getX(i)) > 1e-4 || Math.abs(existingUv.getY(i)) > 1e-4) {
        hasNonZero = true;
        break;
      }
    }
    if (hasNonZero) return;
  }

  const uvs = new Float32Array(count * 2);
  const samples = cachedSplineSamples;
  const n = samples ? samples.length : 0;

  if (n > 0) {
    const arcLen = new Float32Array(n + 1);
    for (let i = 0; i < n; i++) {
      const p0 = samples[i].position;
      const p1 = samples[(i + 1) % n].position;
      arcLen[i + 1] = arcLen[i] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    }

    let lastBestIdx = 0;
    for (let i = 0; i < count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);

      let bestIdx = lastBestIdx;
      let bestDistSq = Infinity;
      for (let off = -18; off <= 18; off++) {
        const idx = (lastBestIdx + off + n) % n;
        const sp = samples[idx].position;
        const dSq = (vx - sp[0]) ** 2 + (vy - sp[1]) ** 2 + (vz - sp[2]) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq > 0.025 * 0.025) {
        for (let idx = 0; idx < n; idx += 2) {
          const sp = samples[idx].position;
          const dSq = (vx - sp[0]) ** 2 + (vy - sp[1]) ** 2 + (vz - sp[2]) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = idx;
          }
        }
      }
      lastBestIdx = bestIdx;
      const s = samples[bestIdx];
      const dx = vx - s.position[0];
      const dy = vy - s.position[1];
      const dz = vz - s.position[2];
      const uRight = dx * s.right[0] + dy * s.right[1] + dz * s.right[2];
      const uTan = dx * s.tangent[0] + dy * s.tangent[1] + dz * s.tangent[2];
      const exactArc = arcLen[bestIdx] + uTan;

      uvs[i * 2 + 0] = 0.5 + uRight / 0.0058;
      uvs[i * 2 + 1] = exactArc / 0.0058;
    }
  } else {
    for (let i = 0; i < count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      uvs[i * 2 + 0] = vx * 172.0;
      uvs[i * 2 + 1] = vz * 172.0;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.attributes.uv.needsUpdate = true;
}

/**
 * Lowers the vertical profile height (along the local banked spline normal) of the red/white
 * FIA curb bumpers (`CoasterCurbsRed`, `CoasterCurbsWhite`) and side safety guardrails
 * (`CoasterSideRailsAndSpine`) for all vertices above the roadbed surface (`vNorm > 0`),
 * while leaving the underside slab and spine girder (`vNorm <= 0`) 100% untouched.
 */
function lowerTrackBumperAndRailHeight(geometry, heightScale = 0.50, recomputeNormals = false) {
  if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
  if (geometry.userData && geometry.userData._bumperHeightScaled) return;
  geometry.userData = geometry.userData || {};
  geometry.userData._bumperHeightScaled = true;

  const samples = cachedSplineSamples;
  const n = samples ? samples.length : 0;
  if (n === 0) return;

  const posAttr = geometry.attributes.position;
  const count = posAttr.count;
  let lastBestIdx = 0;

  for (let i = 0; i < count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    let bestIdx = lastBestIdx;
    let bestDistSq = Infinity;
    for (let off = -18; off <= 18; off++) {
      const idx = (lastBestIdx + off + n) % n;
      const sp = samples[idx].position;
      const dSq = (vx - sp[0]) ** 2 + (vy - sp[1]) ** 2 + (vz - sp[2]) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 0.025 * 0.025) {
      for (let idx = 0; idx < n; idx++) {
        const sp = samples[idx].position;
        const dSq = (vx - sp[0]) ** 2 + (vy - sp[1]) ** 2 + (vz - sp[2]) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }
    lastBestIdx = bestIdx;

    // Interpolate along the better of the two adjacent spline segments for sub-micron normal accuracy
    let bestPx = samples[bestIdx].position[0];
    let bestPy = samples[bestIdx].position[1];
    let bestPz = samples[bestIdx].position[2];
    let bestNx = samples[bestIdx].normal[0];
    let bestNy = samples[bestIdx].normal[1];
    let bestNz = samples[bestIdx].normal[2];
    let minSegDistSq = Infinity;

    for (const segStart of [(bestIdx - 1 + n) % n, bestIdx]) {
      const segEnd = (segStart + 1) % n;
      const p0 = samples[segStart].position;
      const p1 = samples[segEnd].position;
      const sx = p1[0] - p0[0];
      const sy = p1[1] - p0[1];
      const sz = p1[2] - p0[2];
      const segLenSq = sx * sx + sy * sy + sz * sz;
      const t =
        segLenSq > 1e-12
          ? Math.max(0.0, Math.min(1.0, ((vx - p0[0]) * sx + (vy - p0[1]) * sy + (vz - p0[2]) * sz) / segLenSq))
          : 0.0;
      const px = p0[0] + sx * t;
      const py = p0[1] + sy * t;
      const pz = p0[2] + sz * t;
      const dSq = (vx - px) ** 2 + (vy - py) ** 2 + (vz - pz) ** 2;
      if (dSq < minSegDistSq) {
        minSegDistSq = dSq;
        bestPx = px;
        bestPy = py;
        bestPz = pz;
        const n0 = samples[segStart].normal;
        const n1 = samples[segEnd].normal;
        const nx = n0[0] + (n1[0] - n0[0]) * t;
        const ny = n0[1] + (n1[1] - n0[1]) * t;
        const nz = n0[2] + (n1[2] - n0[2]) * t;
        const nLen = Math.hypot(nx, ny, nz) || 1.0;
        bestNx = nx / nLen;
        bestNy = ny / nLen;
        bestNz = nz / nLen;
      }
    }

    const vNorm = (vx - bestPx) * bestNx + (vy - bestPy) * bestNy + (vz - bestPz) * bestNz;
    if (vNorm > 0.00002) {
      const deltaH = (heightScale - 1.0) * vNorm;
      posAttr.setXYZ(i, vx + bestNx * deltaH, vy + bestNy * deltaH, vz + bestNz * deltaH);
    }
  }

  posAttr.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

/**
 * Losslessly partitions a desk-spanning track BufferGeometry into 6 spatial sector chunks
 * (3 columns along X: [-0.55..-0.14], [-0.14..+0.14], [+0.14..+0.55] x 2 rows along Z: [<0.01, >=0.01])
 * so Three.js frustum culling can cull ~75-85% of off-screen coaster trusses, spine rails, curbs,
 * and roadbed triangles in 1P POV (Views 1 & 2) with 0.0% visual change.
 */
function splitTrackMeshIntoSpatialChunks(mesh) {
  if (!mesh || !mesh.isMesh || !mesh.geometry || mesh.userData._spatialChunked) return;
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  if (!posAttr) return;

  const indexAttr = geo.index;
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
  if (triCount < 2000) return; // Only chunk heavy meshes (trusses, rails, roadbed, curbs)

  mesh.userData._spatialChunked = true;
  const buckets = [[], [], [], [], [], []];

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3 + 0) : t * 3 + 0;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    const cx = (posAttr.getX(i0) + posAttr.getX(i1) + posAttr.getX(i2)) / 3.0;
    const cz = (posAttr.getZ(i0) + posAttr.getZ(i1) + posAttr.getZ(i2)) / 3.0;

    const col = cx < -0.14 ? 0 : cx < 0.14 ? 1 : 2;
    const row = cz < 0.01 ? 0 : 1;
    buckets[row * 3 + col].push(i0, i1, i2);
  }

  const nonEmptyBuckets = buckets.filter((b) => b.length > 0);
  if (nonEmptyBuckets.length <= 1) return;

  const attrNames = Object.keys(geo.attributes);
  const chunkGeos = [];

  for (const triIndices of nonEmptyBuckets) {
    const remap = new Int32Array(posAttr.count).fill(-1);
    const uniqueOrigVerts = [];
    const newIndices = new Uint32Array(triIndices.length);

    for (let k = 0; k < triIndices.length; k++) {
      const origV = triIndices[k];
      let mappedV = remap[origV];
      if (mappedV === -1) {
        mappedV = uniqueOrigVerts.length;
        remap[origV] = mappedV;
        uniqueOrigVerts.push(origV);
      }
      newIndices[k] = mappedV;
    }

    const vCount = uniqueOrigVerts.length;
    const subGeo = new THREE.BufferGeometry();

    for (const name of attrNames) {
      const srcAttr = geo.attributes[name];
      const itemSize = srcAttr.itemSize;
      const ArrayType = srcAttr.array.constructor;
      const dstArr = new ArrayType(vCount * itemSize);
      const srcArr = srcAttr.array;

      for (let v = 0; v < vCount; v++) {
        const srcBase = uniqueOrigVerts[v] * itemSize;
        const dstBase = v * itemSize;
        for (let c = 0; c < itemSize; c++) {
          dstArr[dstBase + c] = srcArr[srcBase + c];
        }
      }
      subGeo.setAttribute(name, new THREE.BufferAttribute(dstArr, itemSize, srcAttr.normalized));
    }

    subGeo.setIndex(
      vCount < 65535
        ? new THREE.Uint16BufferAttribute(new Uint16Array(newIndices), 1)
        : new THREE.Uint32BufferAttribute(newIndices, 1)
    );
    subGeo.computeBoundingBox();
    subGeo.computeBoundingSphere();
    chunkGeos.push(subGeo);
  }

  // Assign first chunk to the existing mesh and add remaining chunks as sibling meshes
  const oldGeo = mesh.geometry;
  mesh.geometry = chunkGeos[0];
  mesh.frustumCulled = true;

  const parent = mesh.parent;
  if (parent) {
    for (let idx = 1; idx < chunkGeos.length; idx++) {
      const sibling = new THREE.Mesh(chunkGeos[idx], mesh.material);
      sibling.name = `${mesh.name}_Chunk${idx}`;
      sibling.position.copy(mesh.position);
      sibling.quaternion.copy(mesh.quaternion);
      sibling.scale.copy(mesh.scale);
      sibling.castShadow = mesh.castShadow;
      sibling.receiveShadow = mesh.receiveShadow;
      sibling.frustumCulled = true;
      sibling.userData._spatialChunked = true;
      parent.add(sibling);
    }
  }
  oldGeo.dispose();
}

/**
 * Calibrates loaded track_coaster.glb meshes (`CoasterRoadwayMesh`, `CoasterCurbsRed`,
 * `CoasterCurbsWhite`, `CoasterSideRailsAndSpine`, `CoasterLatticeTrussColumns`):
 * - Disables directional shadow casting on coaster track ribbon & disables self-shadowing on truss columns
 * - Binds the crisp 512x512 procedural crushed-basalt pebble asphalt PBR maps onto Mat_MicroAsphalt
 *   with 5.8mm isotropic spline UVs and normalScale (0.52, 0.52) so the micro-asphalt texture looks realistic
 * - Lowers the red/white FIA curb bumpers & side safety guardrails (`0.50x` height above roadbed) to match the smaller kart scale
 * - Splits full-desk track meshes into 6 spatial chunks for hardware frustum culling in Views 1 & 2
 */
export function calibrateTrackCoasterGlb(glbScene) {
  if (!glbScene) return;

  const meshesToChunk = [];

  glbScene.traverse((child) => {
    if (!child.isMesh) return;
    child.frustumCulled = true;

    const meshName = child.name || '';
    const isRibbonTrackMesh =
      meshName.includes('CoasterRoadwayMesh') ||
      meshName.includes('CoasterCurbsRed') ||
      meshName.includes('CoasterCurbsWhite') ||
      meshName.includes('CoasterSideRailsAndSpine');
    const isCoasterMesh =
      isRibbonTrackMesh ||
      meshName.includes('CoasterLatticeTrussColumns') ||
      meshName.includes('StartFinishGantry') ||
      meshName.includes('StartFinishTrussGantry');
    if (isRibbonTrackMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    } else if (meshName.includes('CoasterLatticeTrussColumns')) {
      child.castShadow = true;
      child.receiveShadow = false;
    } else if (isCoasterMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
    if (
      meshName.includes('CoasterCurbsRed') ||
      meshName.includes('CoasterCurbsWhite')
    ) {
      lowerTrackBumperAndRailHeight(child.geometry, 0.48, true);
      ensureContinuousRoadwayUVs(child.geometry);
    } else if (meshName.includes('CoasterSideRailsAndSpine')) {
      lowerTrackBumperAndRailHeight(child.geometry, 0.52, false);
    }

    if (
      !child.userData._spatialChunked &&
      (meshName.includes('CoasterLatticeTrussColumns') ||
        meshName.includes('CoasterSideRailsAndSpine') ||
        meshName.includes('CoasterRoadwayMesh') ||
        meshName.includes('CoasterCurbsRed') ||
        meshName.includes('CoasterCurbsWhite'))
    ) {
      meshesToChunk.push(child);
    }

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (!mat) continue;
      const matName = mat.name || '';

      if (matName === 'Mat_MicroAsphalt' || (meshName.includes('CoasterRoadwayMesh') && matName !== 'Mat_LaneStripeWhite')) {
        ensureContinuousRoadwayUVs(child.geometry, true);
        const {
          trackAsphaltAlbedoTex,
          trackAsphaltNormalTex,
          trackAsphaltRoughnessTex,
        } = getTrackAsphaltV4Textures();
        trackAsphaltAlbedoTex.anisotropy = 8;
        trackAsphaltNormalTex.anisotropy = 8;
        trackAsphaltRoughnessTex.anisotropy = 8;
        mat.map = trackAsphaltAlbedoTex;
        mat.normalMap = trackAsphaltNormalTex;
        mat.normalScale = new THREE.Vector2(0.52, 0.52);
        mat.roughnessMap = trackAsphaltRoughnessTex;
        mat.roughness = 0.82;
        mat.metalness = 0.04;
        if (mat.color) mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      } else if (
        matName === 'Mat_LaneStripeWhite' ||
        matName === 'Mat_FIACurbRed' ||
        matName === 'Mat_FIACurbWhite' ||
        meshName.includes('CoasterCurbsRed') ||
        meshName.includes('CoasterCurbsWhite')
      ) {
        mat.roughness = 0.78;
        mat.metalness = 0.0;
        mat.normalMap = null;
        mat.roughnessMap = null;
        mat.needsUpdate = true;
      } else if (
        matName.includes('StartLight') ||
        matName === 'Mat_LightGreen' ||
        matName === 'Mat_LightAmber' ||
        matName === 'Mat_LightRed'
      ) {
        // Formula 1 Start Gantry: all 5 lights start OFF (dark smoked lens); dynamic F1 red light pods handle the countdown
        if (mat.color) mat.color.setHex(0x12151c);
        if (mat.emissive) mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0.0;
        mat.roughness = 0.22;
        mat.metalness = 0.15;
        mat.needsUpdate = true;
      } else if (
        matName === 'Mat_BrushedSilverAluminum' ||
        matName === 'Mat_TrussSilver' ||
        meshName.includes('CoasterSideRailsAndSpine') ||
        meshName.includes('CoasterLatticeTrussColumns')
      ) {
        const isTrussOnly = meshName.includes('CoasterLatticeTrussColumns') || matName === 'Mat_TrussSilver';
        if (mat.color) mat.color.setHex(0x7a8494);
        mat.roughness = 0.38;
        mat.metalness = 0.82;
        mat.envMapIntensity = 0.55;
        if (!mat.userData._hasUnderTrackLedHook) {
          mat.userData._hasUnderTrackLedHook = true;
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTrackLedTime = sharedUnderTrackUniforms.uTime;
            shader.uniforms.uTrackLedIntensity = sharedUnderTrackUniforms.uIntensity;
            shader.uniforms.uTrackGlowFieldTex = sharedUnderTrackUniforms.uGlowFieldTex;
            shader.vertexShader =
              `varying vec3 vTrackLedWorldPos;\nvarying float vTrackLedNormalY;\n` +
              shader.vertexShader.replace(
                '#include <worldpos_vertex>',
                `#include <worldpos_vertex>
                 vTrackLedWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
                 vTrackLedNormalY = normalize(mat3(modelMatrix) * objectNormal).y;`
              );
            shader.fragmentShader =
              `uniform float uTrackLedTime;
               uniform float uTrackLedIntensity;
               uniform sampler2D uTrackGlowFieldTex;
               varying vec3 vTrackLedWorldPos;
               varying float vTrackLedNormalY;
               vec3 evalTrackLedPalette(float sNorm, float timeSec) {
                 float p = fract(sNorm * 2.0 - timeSec * 0.055);
                 float seg = p * 6.0;
                 int idx = int(floor(seg));
                 float f = smoothstep(0.0, 1.0, fract(seg));
                 vec3 c0 = vec3(0.62, 0.06, 1.00);
                 vec3 c1 = vec3(1.00, 0.08, 0.58);
                 vec3 c2 = vec3(0.84, 0.10, 1.00);
                 vec3 c3 = vec3(0.06, 0.46, 1.00);
                 vec3 c4 = vec3(1.00, 0.14, 0.68);
                 vec3 c5 = vec3(0.46, 0.08, 1.00);
                 if (idx == 0) return mix(c0, c1, f);
                 if (idx == 1) return mix(c1, c2, f);
                 if (idx == 2) return mix(c2, c3, f);
                 if (idx == 3) return mix(c3, c4, f);
                 if (idx == 4) return mix(c4, c5, f);
                 return mix(c5, c0, f);
               }\n` +
              shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `vec2 tFieldUv = clamp(vec2((vTrackLedWorldPos.x - (-0.58)) / 1.16, (vTrackLedWorldPos.z - (-0.34)) / 0.68), 0.0, 1.0);
                 vec4 tField = texture2D(uTrackGlowFieldTex, tFieldUv);
                 float sinP = tField.g * 2.0 - 1.0;
                 float cosP = tField.b * 2.0 - 1.0;
                 float sNorm = atan(sinP, cosP) / 6.2831853 + 0.5;
                 vec3 ledCol = evalTrackLedPalette(sNorm, uTrackLedTime);
                 float underMask = ${isTrussOnly ? '0.45' : 'smoothstep(0.35, -0.35, vTrackLedNormalY)'};
                 gl_FragColor.rgb += ledCol * (0.14 * tField.r * underMask * uTrackLedIntensity);
                 #include <dithering_fragment>`
              );
          };
        }
        mat.needsUpdate = true;
      }
    }
  });

  for (const m of meshesToChunk) {
    splitTrackMeshIntoSpatialChunks(m);
  }
}

export const sharedUnderTrackUniforms = {
  uTime: { value: 0.0 },
  uIntensity: { value: 1.0 },
  uGlowFieldTex: { value: null },
};

/**
 * Builds the 720-sample C2-continuous 1:87 HO Micro-Coaster Track Ribbon,
 * Alternating Red/White FIA Curbs, Side Guardrails, Twin Tubular Spine Rails,
 * 72 Silver Lattice Truss Support Columns, Start/Finish Gantry, and
 * Persistent Full-Track Orange / Purple / Blue Under-Track LED Strips + Desk Glow.
 */
export function buildCoasterTrack(splineData, deskRoot) {
  const trackGroup = new THREE.Group();
  trackGroup.name = `CoasterTrackGroup_${splineData.id || 'coaster'}`;

  const isPrimaryCoaster = !splineData.id || splineData.id === 'coaster';
  const isProceduralRacing = !isPrimaryCoaster;
  const ledPaletteMode = splineData.racing_profile?.ledPalette || 'coaster';

  const localUnderTrackUniforms = {
    uTime: { value: 0.0 },
    uIntensity: { value: 1.0 },
    uGlowFieldTex: { value: null },
  };

  const samples = splineData.samples;
  if (isPrimaryCoaster || !cachedSplineSamples) {
    cachedSplineSamples = samples;
  }
  const N = samples.length;
  const halfWidth = (splineData.track_width_m || 0.022) * 0.5;
  const curbWidth = splineData.curb_width_m || 0.0020;
  const railHeight = (splineData.rail_height_m || 0.0020) * 0.58;
  const deckThickness = 0.0020;

  const gantryTex = createCheckeredGantryTexture();
  const {
    trackAsphaltAlbedoTex,
    trackAsphaltNormalTex,
    trackAsphaltRoughnessTex,
  } = getTrackAsphaltV4Textures();

  const arcLen = new Float32Array(N + 1);
  for (let i = 0; i < N; i++) {
    const p0 = samples[i].position;
    const p1 = samples[(i + 1) % N].position;
    arcLen[i + 1] = arcLen[i] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  }
  const totalTrackArcLen = Math.max(1e-4, arcLen[N]);

  // -------------------------------------------------------------------------
  // 1. CONTINUOUS BANKED MICRO-ASPHALT ROADBED RIBBON + UNDER-DECK SLAB
  // -------------------------------------------------------------------------
  const roadPositions = [];
  const roadNormals = [];
  const roadUvs = [];
  const roadIndices = [];

  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    const pos = new THREE.Vector3(...s.position);
    const right = new THREE.Vector3(...s.right);
    const normal = new THREE.Vector3(...s.normal);

    const vCoord = isProceduralRacing ? arcLen[i] / 0.0058 : arcLen[i] / 0.012;
    const uSpan = isProceduralRacing ? (halfWidth * 2.0) / 0.0058 : 1.0;

    // Left & Right top asphalt vertices
    const pLeftTop = pos.clone().addScaledVector(right, -halfWidth);
    const pRightTop = pos.clone().addScaledVector(right, halfWidth);

    // Left & Right bottom slab vertices
    const pLeftBot = pLeftTop.clone().addScaledVector(normal, -deckThickness);
    const pRightBot = pRightTop.clone().addScaledVector(normal, -deckThickness);

    // Push 4 vertices per cross-section: [0: LeftTop, 1: RightTop, 2: RightBot, 3: LeftBot]
    roadPositions.push(
      pLeftTop.x, pLeftTop.y, pLeftTop.z,
      pRightTop.x, pRightTop.y, pRightTop.z,
      pRightBot.x, pRightBot.y, pRightBot.z,
      pLeftBot.x, pLeftBot.y, pLeftBot.z
    );

    roadNormals.push(
      normal.x, normal.y, normal.z,
      normal.x, normal.y, normal.z,
      -normal.x, -normal.y, -normal.z,
      -normal.x, -normal.y, -normal.z
    );

    roadUvs.push(
      0, vCoord,
      uSpan, vCoord,
      uSpan, vCoord,
      0, vCoord
    );

    if (i < N) {
      const base = i * 4;
      const next = (i + 1) * 4;
      // Top asphalt driving surface
      roadIndices.push(base + 0, base + 1, next + 1);
      roadIndices.push(base + 0, next + 1, next + 0);
      // Bottom coaster deck belly
      roadIndices.push(base + 2, base + 3, next + 3);
      roadIndices.push(base + 2, next + 3, next + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const roadMat = new THREE.MeshStandardMaterial({
    map: trackAsphaltAlbedoTex,
    normalMap: trackAsphaltNormalTex,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: trackAsphaltRoughnessTex,
    roughness: 0.82,
    metalness: 0.04,
  });

  if (isProceduralRacing) {
    const invUWidth = 1.0 / Math.max(1e-4, (halfWidth * 2.0) / 0.0058);
    roadMat.customProgramCacheKey = () => 'procedural_racing_asphalt_v2';
    roadMat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        `varying float vApexRoadLatNorm;\n` +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
           vApexRoadLatNorm = uv.x * ${invUWidth.toFixed(6)};`
        );
      shader.fragmentShader =
        `varying float vApexRoadLatNorm;\n` +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           float lat = clamp(vApexRoadLatNorm, 0.0, 1.0);
           float grooveMask = exp(-pow((lat - 0.5) / 0.24, 2.0));
           diffuseColor.rgb *= (1.0 - 0.16 * grooveMask);
           // Crisp anti-aliased FIA white boundary stripes cleanly inside the curb line
           float fw = max(0.002, fwidth(lat));
           float edgeStripeL = smoothstep(0.044 - fw, 0.044 + fw, lat) * (1.0 - smoothstep(0.072 - fw, 0.072 + fw, lat));
           float edgeStripeR = smoothstep(0.928 - fw, 0.928 + fw, lat) * (1.0 - smoothstep(0.956 - fw, 0.956 + fw, lat));
           float stripeMask = max(edgeStripeL, edgeStripeR);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.91, 0.96), stripeMask * 0.85);`
        );
    };
  }

  if(splineData.id==='suzuka_gp'){
    // Break reflected neon into longitudinal bands with asphalt grain.
    roadMat.roughness=.52;
    roadMat.metalness=.19;
    roadMat.normalScale.setScalar(.22);
    roadMat.customProgramCacheKey=()=>'rain_road_v1';
    const stripes=roadMat.onBeforeCompile;
    roadMat.onBeforeCompile=shader=>{
      stripes(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float roadS=vMapUv.y*.0058;
        float grain=texture2D(map,vMapUv*1.7).r;
        float puddle=texture2D(map,vMapUv*vec2(.36,.12)).g;
        float ripple=.013*sin(roadS*3270.+lat*10.)+.38*(grain-.2)+.16*(puddle-.25);
        float band=lat+ripple;
        float neonA=exp(-abs(band-.24-.14*sin(roadS*51.))*14.);
        float neonB=exp(-abs(band-.72-.12*cos(roadS*47.))*18.);
        vec3 wet=vec3(.018,.62,.89)*neonA*(.56+.44*sin(roadS*68.))+
                 vec3(.96,.016,.22)*neonB*(.53+.47*cos(roadS*91.));
        totalEmissiveRadiance+=wet*(.10+grain*.86+puddle*.48)+vec3(.006,.016,.025);
      `);
    };
  }
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.castShadow = true;
  roadMesh.receiveShadow = true;
  roadMesh.name = 'CoasterAsphaltRoadbed';
  trackGroup.add(roadMesh);

  // -------------------------------------------------------------------------
  // 2. SMOOTH VERTEX-WELDED ANTI-ALIASED FIA CURBS + GUARDRAILS + DECK SKIRTS
  //    (Zero flat-normal faceting, zero pebble noise on paint, zero Z-fighting)
  // -------------------------------------------------------------------------
  const curbPositions = [];
  const curbNormals = [];
  const curbUvs = [];
  const curbIndices = [];

  const railPositions = [];
  const railNormals = [];
  const railIndices = [];

  const skirtPositions = [];
  const skirtNormals = [];
  const skirtIndices = [];

  const curbInnerDist = halfWidth - 0.00015;
  const curbCrestDist = halfWidth + curbWidth * 0.52;
  const curbOuterDist = halfWidth + curbWidth;
  const railInnerDist = halfWidth + curbWidth * 0.72;
  const railOuterDist = halfWidth + curbWidth * 1.04;
  const curbBlockLen = 0.026; // 13mm alternating red & white blocks

  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    const p = new THREE.Vector3(...s.position);
    const r = new THREE.Vector3(...s.right);
    const n = new THREE.Vector3(...s.normal);
    const vCurb = arcLen[i] / curbBlockLen;

    for (let sIdxSide = 0; sIdxSide < 2; sIdxSide++) {
      const side = sIdxSide === 0 ? -1 : 1;
      const outN = r.clone().multiplyScalar(side);
      const inN = outN.clone().negate();

      // A. Smooth beveled FIA curb profile (3 welded points across width)
      const c0 = p.clone().addScaledVector(r, side * curbInnerDist).addScaledVector(n, 0.00004);
      const c1 = p.clone().addScaledVector(r, side * curbCrestDist).addScaledVector(n, 0.00028);
      const c2 = p.clone().addScaledVector(r, side * curbOuterDist).addScaledVector(n, 0.00018);

      curbPositions.push(c0.x, c0.y, c0.z, c1.x, c1.y, c1.z, c2.x, c2.y, c2.z);
      curbNormals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      curbUvs.push(0.0, vCurb, 0.5, vCurb, 1.0, vCurb);

      // B. Solid extruded C-profile brushed-aluminum guardrail (inner wall, top cap, outer wall)
      const rInBot = p.clone().addScaledVector(r, side * railInnerDist).addScaledVector(n, 0.00016);
      const rInTop = p.clone().addScaledVector(r, side * railInnerDist).addScaledVector(n, 0.00018 + railHeight);
      const rOutTop = p.clone().addScaledVector(r, side * railOuterDist).addScaledVector(n, 0.00018 + railHeight);
      const rOutBot = p.clone().addScaledVector(r, side * railOuterDist).addScaledVector(n, -deckThickness);

      // 6 vertices per side per ring (duplicated normals at hard 90° edges for crisp metallic highlights)
      railPositions.push(
        rInBot.x, rInBot.y, rInBot.z,
        rInTop.x, rInTop.y, rInTop.z,
        rInTop.x, rInTop.y, rInTop.z,
        rOutTop.x, rOutTop.y, rOutTop.z,
        rOutTop.x, rOutTop.y, rOutTop.z,
        rOutBot.x, rOutBot.y, rOutBot.z
      );
      railNormals.push(
        inN.x, inN.y, inN.z,
        inN.x, inN.y, inN.z,
        n.x, n.y, n.z,
        n.x, n.y, n.z,
        outN.x, outN.y, outN.z,
        outN.x, outN.y, outN.z
      );

      // C. Underside outer bevel connecting slab belly to guardrail outer bottom (closes deck 100%)
      const kTop = p.clone().addScaledVector(r, side * railOuterDist).addScaledVector(n, -deckThickness);
      const kBot = p.clone().addScaledVector(r, side * halfWidth).addScaledVector(n, -deckThickness);
      skirtPositions.push(kTop.x, kTop.y, kTop.z, kBot.x, kBot.y, kBot.z);
      skirtNormals.push(-n.x, -n.y, -n.z, -n.x, -n.y, -n.z);
    }

    if (i < N) {
      const cBase = i * 6;
      const cNext = (i + 1) * 6;
      // Left curb (-1) winding + Right curb (+1) winding (both upward +n)
      for (let q = 0; q < 2; q++) {
        // Left side: c0..c2 at cBase + 0..2 (reverse winding so normal points +n)
        curbIndices.push(cBase + q + 1, cBase + q + 0, cNext + q + 0);
        curbIndices.push(cBase + q + 1, cNext + q + 0, cNext + q + 1);
        // Right side: c0..c2 at cBase + 3..5
        const rb = cBase + 3 + q;
        const rn = cNext + 3 + q;
        curbIndices.push(rb, rb + 1, rn + 1);
        curbIndices.push(rb, rn + 1, rn);
      }

      const rBase = i * 12;
      const rNext = (i + 1) * 12;
      // 3 faces per side: [0-1] inner wall, [2-3] top cap, [4-5] outer wall
      for (const facePair of [0, 2, 4]) {
        // Left side (-1)
        const lb = rBase + facePair;
        const ln = rNext + facePair;
        railIndices.push(lb, lb + 1, ln + 1);
        railIndices.push(lb, ln + 1, ln);
        // Right side (+1)
        const rb = rBase + 6 + facePair;
        const rn = rNext + 6 + facePair;
        railIndices.push(rb + 1, rb, rn);
        railIndices.push(rb + 1, rn, rn + 1);
      }

      const sBase = i * 4;
      const sNext = (i + 1) * 4;
      // Left skirt (-1) & Right skirt (+1) facing -n
      skirtIndices.push(sBase + 0, sBase + 1, sNext + 1, sBase + 0, sNext + 1, sNext + 0);
      skirtIndices.push(sBase + 3, sBase + 2, sNext + 2, sBase + 3, sNext + 2, sNext + 3);
    }
  }

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNormals, 3));
  curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
  curbGeo.setIndex(curbIndices);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.04,
  });
  curbMat.customProgramCacheKey = () => 'fia_smooth_curb_v2';
  curbMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying vec2 vCurbUv;\n` +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
         vCurbUv = uv;`
      );
    shader.fragmentShader =
      `varying vec2 vCurbUv;\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float phase = fract(vCurbUv.y);
         float fw = max(0.008, fwidth(vCurbUv.y) * 1.15);
         // Smooth anti-aliased transition between FIA Crimson Red and Satin White
         float redMask = smoothstep(0.5 - fw, 0.5 + fw, phase) * (1.0 - smoothstep(1.0 - fw, 1.0, phase))
                       + (1.0 - smoothstep(0.0, fw, phase));
         vec3 fiaRed = vec3(0.86, 0.11, 0.08);
         vec3 fiaWhite = vec3(0.94, 0.96, 0.98);
         diffuseColor.rgb = mix(fiaWhite, fiaRed, clamp(redMask, 0.0, 1.0));`
      );
  };

  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  curbMesh.name = 'CoasterSmoothFiaCurbs';
  trackGroup.add(curbMesh);

  const silverSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8691a4,
    roughness: 0.34,
    metalness: 0.84,
  });

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
  railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNormals, 3));
  railGeo.setIndex(railIndices);

  const railMesh = new THREE.Mesh(railGeo, silverSteelMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  railMesh.name = 'CoasterSmoothGuardrails';
  trackGroup.add(railMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(skirtNormals, 3));
  skirtGeo.setIndex(skirtIndices);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x202632,
    roughness: 0.65,
    metalness: 0.45,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.castShadow = false;
  skirtMesh.receiveShadow = true;
  skirtMesh.name = 'CoasterDeckSkirt';
  trackGroup.add(skirtMesh);

  // -------------------------------------------------------------------------
  // 3. FULL-RESOLUTION TWIN STEEL COASTER SPINE TUBES UNDERNEATH THE DECK
  // -------------------------------------------------------------------------
  const spineHalfSpan = isProceduralRacing ? 0.0080 : 0.0065;
  const spinePtsLeft = [];
  const spinePtsRight = [];
  for (let i = 0; i < N; i++) {
    const s = samples[i];
    const p = new THREE.Vector3(...s.position);
    const r = new THREE.Vector3(...s.right);
    const n = new THREE.Vector3(...s.normal);
    spinePtsLeft.push(p.clone().addScaledVector(r, -spineHalfSpan).addScaledVector(n, -0.0032));
    spinePtsRight.push(p.clone().addScaledVector(r, spineHalfSpan).addScaledVector(n, -0.0032));
  }
  const curveLeft = new THREE.CatmullRomCurve3(spinePtsLeft, true);
  const curveRight = new THREE.CatmullRomCurve3(spinePtsRight, true);

  const tubeSegments = Math.max(720, N);
  const tubeLeft = new THREE.Mesh(
    new THREE.TubeGeometry(curveLeft, tubeSegments, 0.0011, 8, true),
    silverSteelMat
  );
  const tubeRight = new THREE.Mesh(
    new THREE.TubeGeometry(curveRight, tubeSegments, 0.0011, 8, true),
    silverSteelMat
  );
  tubeLeft.castShadow = true;
  tubeRight.castShadow = true;
  trackGroup.add(tubeLeft, tubeRight);

  // -------------------------------------------------------------------------
  // 4. SILVER ANODIZED ALUMINUM LATTICE TRUSS SUPPORT COLUMNS
  //    Spaced cleanly with obstacle & Figure-8 overpass clearance checks
  // -------------------------------------------------------------------------
  const columnStep = Math.max(10, Math.round(N / 96));
  const numColumns = Math.floor(N / columnStep);
  const obstacleBounds = [];
  if (deskRoot) {
    deskRoot.updateWorldMatrix(true, true);
    for (const name of [
      'boyata_laptop_stand', 'ginger_cat_figurine', 'lg_ultragear_monitor',
      'boom_arm_blue_mic', 'WhiteKeyLightLamp', 'logitech_g915_keyboard',
      'RazerMatAndGamingMouse',
    ]) {
      deskRoot.getObjectByName(name)?.traverseVisible((object) => {
        if (object.isMesh) {
          obstacleBounds.push(new THREE.Box3().setFromObject(object).expandByScalar(0.002));
        }
      });
    }
  }

  function getUnderlyingSupportElevation(x, z, trackY) {
    if(!isPrimaryCoaster)return -.002;
    // A foot fully inside the lamp disc can rest on its top.
    if (isPrimaryCoaster && trackY > 0.026 && Math.hypot(x - 0.355, z + 0.095) < 0.082) {
      return 0.016;
    }
    // Check if over Razer Mouse Mat (around [0.325, 0.135])
    if (x > 0.155 && x < 0.495 && z > 0.002 && z < 0.268) {
      return 0.003;
    }
    // Default oak desk surface
    return 0.0;
  }

  function crossesLowerTrack(x, z, trackY, selfIdx) {
    // Clear lower roadbed at Figure-8 Elevated Overpass so pillars never pierce the lower track
    const skipIndexWindow = Math.round((N / 840) * 45);
    for (let j = 0; j < N; j += 2) {
      const idxDist = Math.min(Math.abs(j - selfIdx), N - Math.abs(j - selfIdx));
      if (idxDist < skipIndexWindow) continue;
      const other = samples[j].position;
      if (other[1] < trackY - 0.010 && Math.hypot(x - other[0], z - other[2]) < 0.027) {
        return true;
      }
    }
    return false;
  }

  // Build InstancedMesh parts for crisp 4-chord box-truss columns + footpads
  const maxChords = numColumns * 4;
  const chordGeo = new THREE.CylinderGeometry(0.00085, 0.00085, 1.0, 8);
  const chordInstanced = new THREE.InstancedMesh(chordGeo, silverSteelMat, maxChords);
  chordInstanced.castShadow = true;
  chordInstanced.receiveShadow = true;

  const footpadGeo = new THREE.CylinderGeometry(0.0048, 0.0055, 0.0022, 14);
  const footpadMat = new THREE.MeshStandardMaterial({
    color: 0x222630,
    roughness: 0.6,
    metalness: 0.5,
  });
  const footpadInstanced = new THREE.InstancedMesh(footpadGeo, footpadMat, numColumns);
  footpadInstanced.receiveShadow = true;

  // Cross-head saddle bracket directly under the track deck
  const saddleGeo = new THREE.BoxGeometry(isProceduralRacing ? 0.027 : 0.024, 0.0022, 0.0055);
  const saddleInstanced = new THREE.InstancedMesh(saddleGeo, silverSteelMat, numColumns);
  saddleInstanced.castShadow = true;

  // Horizontal lattice rings along column heights
  const ringGeo = new THREE.BoxGeometry(0.0072, 0.001, 0.0072);
  const ringInstanced = new THREE.InstancedMesh(ringGeo, silverSteelMat, numColumns * 6);

  const dummy = new THREE.Object3D();
  const saddleBasis = new THREE.Matrix4();
  const saddleBounds = new THREE.Box3();
  const columnBounds = new THREE.Box3();
  const acceptedSupports = [];
  saddleGeo.computeBoundingBox();
  let chordIdx = 0;
  let footIdx = 0;
  let saddleIdx = 0;
  let ringIdx = 0;

  const trussHalfSpan = 0.0031;
  const chordOffsets = [
    [-trussHalfSpan, -trussHalfSpan],
    [trussHalfSpan, -trussHalfSpan],
    [trussHalfSpan, trussHalfSpan],
    [-trussHalfSpan, trussHalfSpan],
  ];

  for (let c = 0; c < numColumns; c++) {
    const sIdx = c * columnStep;
    const s = samples[sIdx];
    const topPos = new THREE.Vector3(...s.position);
    if (crossesLowerTrack(topPos.x, topPos.z, topPos.y, sIdx)) continue;
    const tangent = new THREE.Vector3(...s.tangent);
    const yaw = Math.atan2(tangent.x, tangent.z);
    const baseY = getUnderlyingSupportElevation(topPos.x, topPos.z, topPos.y);

    // Follow the bank of the deck so the outside ends cannot poke through the asphalt.
    const right = new THREE.Vector3(...s.right);
    const normal = new THREE.Vector3(...s.normal);
    dummy.position.copy(topPos).addScaledVector(normal, -(deckThickness + 0.0011));
    saddleBasis.makeBasis(right, normal, tangent.clone().negate());
    dummy.quaternion.setFromRotationMatrix(saddleBasis);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();

    // Vertical uprights must stop below the low edge of a steep, banked deck.
    const bankClearance = ['suzuka_gp','apex_gp','winter'].includes(splineData.id)
      ? Math.max(0, .0048*(Math.abs(normal.x)+Math.abs(normal.z))/Math.max(.4,normal.y)-.0013) : 0;
    const attachY = dummy.position.y-bankClearance;
    const colHeight = Math.max(0.006, attachY - baseY);
    const midY = baseY + colHeight * 0.5;
    const supportRadius = 0.006;
    const clearanceBase = baseY === 0.016 ? baseY + 0.0021 : baseY;
    columnBounds.min.set(topPos.x - supportRadius, clearanceBase, topPos.z - supportRadius);
    columnBounds.max.set(topPos.x + supportRadius, baseY + colHeight, topPos.z + supportRadius);
    saddleBounds.copy(saddleGeo.boundingBox).applyMatrix4(dummy.matrix);
    if (obstacleBounds.some((bounds) =>
      bounds.intersectsBox(columnBounds) || bounds.intersectsBox(saddleBounds)
    )) continue;

    acceptedSupports.push({ topPos, baseY, colHeight });
    saddleInstanced.setMatrixAt(saddleIdx++, dummy.matrix);

    // Footpad at baseY
    dummy.position.set(topPos.x, baseY + 0.0011, topPos.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    footpadInstanced.setMatrixAt(footIdx++, dummy.matrix);

    // 4 vertical corner chords of the lattice column
    for (const [ox, oz] of chordOffsets) {
      dummy.position.set(topPos.x + ox, midY, topPos.z + oz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, colHeight, 1);
      dummy.updateMatrix();
      chordInstanced.setMatrixAt(chordIdx++, dummy.matrix);
    }

    // Horizontal lattice rings every 24mm down the column
    const numRings = Math.min(6, Math.max(2, Math.floor(colHeight / 0.024)));
    for (let r = 0; r < numRings; r++) {
      const ry = baseY + ((r + 0.5) / numRings) * colHeight;
      dummy.position.set(topPos.x, ry, topPos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ringInstanced.setMatrixAt(ringIdx++, dummy.matrix);
    }
  }

  chordInstanced.count = chordIdx;
  footpadInstanced.count = footIdx;
  saddleInstanced.count = saddleIdx;
  ringInstanced.count = ringIdx;
  chordInstanced.instanceMatrix.needsUpdate = true;
  footpadInstanced.instanceMatrix.needsUpdate = true;
  saddleInstanced.instanceMatrix.needsUpdate = true;
  ringInstanced.instanceMatrix.needsUpdate = true;

  trackGroup.add(chordInstanced, footpadInstanced, saddleInstanced, ringInstanced);

  // Low reflectors sit outside the existing rail. Amber pairs lead into high curvature.
  const stride=Math.max(2,Math.round(N*.026/splineData.total_length_m));
  const reflectors=new THREE.InstancedMesh(new THREE.BoxGeometry(.00041,.00053,.00185),
    new THREE.MeshBasicMaterial(),4*Math.ceil(N/stride));
  const tint=new THREE.Color({coaster:0xffd089,apex_gp:0x84daff,suzuka_gp:0x51efff,
    shadow:0x62dfcb,winter:0xb0daff}[splineData.id]??0xffd089);
  const amber=new THREE.Color(0xff9631);
  let count=0;
  for(let i=0;i<N;i+=stride){
    const p=samples[i],forward=new THREE.Vector3(...p.tangent);
    const turn=forward.dot(new THREE.Vector3(...samples[(i+2*stride)%N].tangent))<.87;
    const up=new THREE.Vector3(...p.normal),right=new THREE.Vector3(...p.right);
    dummy.quaternion.setFromRotationMatrix(saddleBasis.makeBasis(right,up,forward.negate()));
    dummy.scale.set(1,1,1);
    for(const side of [-1,1])for(let k=0;k<(turn?2:1);k++){
      dummy.position.fromArray(p.position).addScaledVector(right,side*(railOuterDist-.00013))
        .addScaledVector(up,railHeight+.00021).addScaledVector(forward,k*.0032);
      dummy.updateMatrix();
      reflectors.setMatrixAt(count,dummy.matrix);
      reflectors.setColorAt(count++,turn?amber:tint);
    }
  }
  reflectors.count=count;
  trackGroup.add(reflectors);

  // -------------------------------------------------------------------------
  // 5. START / FINISH GRAND PRIX PORTAL GANTRY IN SECTOR 6
  // -------------------------------------------------------------------------
  const startFinishIdx =
    typeof splineData.start_finish_index === 'number'
      ? ((splineData.start_finish_index % N) + N) % N
      : Math.min(646, N - 1);
  const gSample = samples[startFinishIdx] || samples[0];
  const gCenter = new THREE.Vector3(...gSample.position);
  const gTanHoriz = new THREE.Vector3(gSample.tangent[0], 0, gSample.tangent[2]).normalize();
  const gRightHoriz = new THREE.Vector3(gSample.right[0], 0, gSample.right[2]).normalize();
  const gUpVec = new THREE.Vector3(0, 1, 0);
  const gBasisX = gTanHoriz.clone().multiplyScalar(-1);
  const gBasisZ = gRightHoriz.clone().multiplyScalar(-1);
  const gBasisMat = new THREE.Matrix4().makeBasis(gBasisX, gUpVec, gBasisZ);
  const gQuat = new THREE.Quaternion().setFromRotationMatrix(gBasisMat);

  const gantryHalfSpan = halfWidth + 0.007;
  const gantryHeight = isProceduralRacing ? 0.023 : 0.028;
  const signCenterY = isProceduralRacing ? 0.0195 : 0.024;
  const f1PodsHeight = isProceduralRacing ? 0.0142 : 0.012775;

  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'StartFinishGantry';
  gantryGroup.position.copy(gCenter);
  gantryGroup.quaternion.copy(gQuat);

  // Overhead gantry truss towers spanning across the roadbed
  for (const gz of [-gantryHalfSpan, gantryHalfSpan]) {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.0040, gantryHeight, 0.0040),
      silverSteelMat
    );
    tower.position.set(0, gantryHeight * 0.5, gz);
    tower.castShadow = true;
    gantryGroup.add(tower);
  }

  // Overhead digital signboard spanning across the track (lowered for 1:150 N-scale)
  const signWidth = gantryHalfSpan * 2.0 + 0.004;
  const signBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.0048, 0.0082, signWidth),
    new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.35, metalness: 0.6 })
  );
  signBox.position.set(0, signCenterY, 0);
  signBox.castShadow = true;
  gantryGroup.add(signBox);

  const signFaceMat = new THREE.MeshStandardMaterial({
    map: gantryTex,
    emissiveMap: gantryTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  for (const [sx, rotY] of [
    [0.0026, Math.PI / 2],
    [-0.0026, -Math.PI / 2],
  ]) {
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signWidth - 0.004, 0.0072), signFaceMat);
    signFace.position.set(sx, signCenterY, 0);
    signFace.rotation.y = rotY;
    gantryGroup.add(signFace);
  }

  // 5 F1 Starting LED Smoked Lens Housings (dark when off; lit by f1StartLightPods during countdown)
  const darkLensMat = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.22,
    metalness: 0.15,
  });
  for (let l = -2; l <= 2; l++) {
    const ledPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.0014, 0.0015, 0.0018),
      darkLensMat
    );
    ledPod.position.set(0.0018, f1PodsHeight, l * 0.0032);
    gantryGroup.add(ledPod);
  }

  // Checkered Start/Finish Line Stripe directly on the Sector 6 roadbed
  const startStripe = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0038, halfWidth * 2.0 - 0.0012),
    new THREE.MeshBasicMaterial({ map: gantryTex })
  );
  startStripe.rotation.x = -Math.PI / 2;
  startStripe.position.set(0, 0.0005, 0);
  gantryGroup.add(startStripe);

  trackGroup.add(gantryGroup);

  // -------------------------------------------------------------------------
  // 6. PERSISTENT FULL-TRACK ORANGE / PURPLE / BLUE UNDER-TRACK LED STRIPS
  //    & 2D GAUSSIAN DESK LIGHT-FIELD QUADS (`underTrackLedGroup`, Zero Dynamic Lights!)
  //    Added directly to `scene` so it remains visible when `track_coaster.glb` hides `trackGroup`.
  // -------------------------------------------------------------------------
  const underTrackLedGroup = new THREE.Group();
  underTrackLedGroup.name = 'UnderTrackLedAndGlowGroup';

  // 6A. Continuous Under-Track LED Light Strips tucked beneath the coaster deck & lower curb edge
  const ledStripPositions = [];
  const ledStripUvs = [];
  const ledStripIndices = [];
  const outerEdgeDist = halfWidth + curbWidth * 1.02; // 13.5mm from centerline (visible along outer lower curb rim!)
  const innerBellyDist = halfWidth * 0.58; // 6.4mm from centerline under belly

  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    const p = new THREE.Vector3(...s.position);
    const r = new THREE.Vector3(...s.right);
    const n = new THREE.Vector3(...s.normal);
    const vNorm = arcLen[i] / totalTrackArcLen;

    const vL0 = p.clone().addScaledVector(r, -outerEdgeDist).addScaledVector(n, 0.0003);
    const vL1 = p.clone().addScaledVector(r, -outerEdgeDist * 0.92).addScaledVector(n, -0.0022);
    const vL2 = p.clone().addScaledVector(r, -innerBellyDist).addScaledVector(n, -0.0026);

    const vR0 = p.clone().addScaledVector(r, innerBellyDist).addScaledVector(n, -0.0026);
    const vR1 = p.clone().addScaledVector(r, outerEdgeDist * 0.92).addScaledVector(n, -0.0022);
    const vR2 = p.clone().addScaledVector(r, outerEdgeDist).addScaledVector(n, 0.0003);

    ledStripPositions.push(
      vL0.x, vL0.y, vL0.z,
      vL1.x, vL1.y, vL1.z,
      vL2.x, vL2.y, vL2.z,
      vR0.x, vR0.y, vR0.z,
      vR1.x, vR1.y, vR1.z,
      vR2.x, vR2.y, vR2.z
    );

    ledStripUvs.push(
      0.0, vNorm,
      0.5, vNorm,
      1.0, vNorm,
      1.0, vNorm,
      0.5, vNorm,
      0.0, vNorm
    );

    if (i < N) {
      const b = i * 6;
      const nx = (i + 1) * 6;
      ledStripIndices.push(b + 0, b + 1, nx + 1, b + 0, nx + 1, nx + 0);
      ledStripIndices.push(b + 1, b + 2, nx + 2, b + 1, nx + 2, nx + 1);
      ledStripIndices.push(b + 3, b + 4, nx + 4, b + 3, nx + 4, nx + 3);
      ledStripIndices.push(b + 4, b + 5, nx + 5, b + 4, nx + 5, nx + 4);
    }
  }

  const ledStripGeo = new THREE.BufferGeometry();
  ledStripGeo.setAttribute('position', new THREE.Float32BufferAttribute(ledStripPositions, 3));
  ledStripGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ledStripUvs, 2));
  ledStripGeo.setIndex(ledStripIndices);
  ledStripGeo.computeBoundingBox();
  ledStripGeo.computeBoundingSphere();

  const paletteGlsl =
    ledPaletteMode === 'suzuka_gp' || ledPaletteMode === 'nordschleife_gp'
      ? `
      vec3 evalTrackLedPalette(float phaseNorm, float timeSec) {
        float p = fract(phaseNorm - timeSec * 0.08 + 0.12);
        float seg = p * 4.0;
        int idx = int(floor(seg));
        float f = smoothstep(0.0, 1.0, fract(seg));
        vec3 cRed    = vec3(1.00, 0.12, 0.24); // Japanese GP Crimson (#ff1f3d)
        vec3 cGold   = vec3(1.00, 0.78, 0.14); // Suzuka Championship Gold (#ffc724)
        vec3 cCyan   = vec3(0.00, 0.84, 1.00); // Racing Telemetry Cyan (#00d6ff)
        vec3 cWhite  = vec3(0.92, 0.96, 1.00); // Crisp Pearl White (#ebf5ff)
        if (idx == 0) return mix(cRed, cGold, f);
        if (idx == 1) return mix(cGold, cCyan, f);
        if (idx == 2) return mix(cCyan, cWhite, f);
        return mix(cWhite, cRed, f);
      }`
      : ledPaletteMode === 'winter'
        ? `
      vec3 evalTrackLedPalette(float phaseNorm, float timeSec) {
        float p = fract(phaseNorm - timeSec * 0.05) * 3.0, f = smoothstep(0.0, 1.0, fract(p));
        vec3 cStar = vec3(1.00, 0.15, 0.08), cLamp = vec3(1.00, 0.62, 0.28), cFrost = vec3(0.62, 0.80, 1.00);
        if (p < 1.0) return mix(cStar, cLamp, f);
        if (p < 2.0) return mix(cLamp, cFrost, f);
        return mix(cFrost, cStar, f);
      }`
      : ledPaletteMode === 'snow_gp'
        ? `
      vec3 evalTrackLedPalette(float phaseNorm, float timeSec) {
        float p = fract(phaseNorm - timeSec * 0.05) * 3.0, f = smoothstep(0.0, 1.0, fract(p));
        vec3 cIce = vec3(0.46, 0.78, 1.00), cTeal = vec3(0.06, 0.72, 0.66), cGilt = vec3(1.00, 0.70, 0.26);
        if (p < 1.0) return mix(cIce, cTeal, f);
        if (p < 2.0) return mix(cTeal, cIce, f);
        return mix(cIce, cGilt, f * (1.0 - f) * 4.0);
      }`
      : ledPaletteMode === 'apex_gp'
        ? `
      vec3 evalTrackLedPalette(float phaseNorm, float timeSec) {
        float p = fract(phaseNorm - timeSec * 0.075 + 0.08);
        float seg = p * 4.0;
        int idx = int(floor(seg));
        float f = smoothstep(0.0, 1.0, fract(seg));
        vec3 cCyan   = vec3(0.00, 0.88, 1.00); // Racing Telemetry Cyan (#00e0ff)
        vec3 cBlue   = vec3(0.10, 0.44, 1.00); // Electric Cobalt (#1a70ff)
        vec3 cViolet = vec3(0.62, 0.14, 1.00); // Hyper Violet (#9e24ff)
        vec3 cAmber  = vec3(1.00, 0.62, 0.08); // Championship Gold (#ff9e14)
        if (idx == 0) return mix(cCyan, cBlue, f);
        if (idx == 1) return mix(cBlue, cViolet, f);
        if (idx == 2) return mix(cViolet, cAmber, f);
        return mix(cAmber, cCyan, f);
      }`
        : `
      vec3 evalTrackLedPalette(float phaseNorm, float timeSec) {
        float p = fract(phaseNorm - timeSec * 0.055 + 0.08);
        float seg = p * 4.0;
        int idx = int(floor(seg));
        float f = smoothstep(0.0, 1.0, fract(seg));
        vec3 cPink   = vec3(1.00, 0.05, 0.55); // Vibrant Hot Pink (#ff0d8c)
        vec3 cPurple = vec3(0.54, 0.03, 1.00); // Deep Electric Purple (#8a08ff)
        vec3 cBlue   = vec3(0.00, 0.54, 1.00); // Pure Electric Blue (#008aff)
        vec3 cViolet = vec3(0.66, 0.05, 1.00); // Royal Violet-Purple (#a80dff)
        if (idx == 0) return mix(cPink, cPurple, f);
        if (idx == 1) return mix(cPurple, cBlue, f);
        if (idx == 2) return mix(cBlue, cViolet, f);
        return mix(cViolet, cPink, f);
      }`;

  const ledStripMat = new THREE.ShaderMaterial({
    uniforms: localUnderTrackUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      ${paletteGlsl}

      void main() {
        if (uIntensity <= 0.001) discard;
        vec3 baseCol = evalTrackLedPalette(vUv.y * 2.0, uTime);
        float core = exp(-pow((vUv.x - 0.5) * 2.2, 2.0));
        vec3 col = mix(baseCol, vec3(1.0, 0.90, 0.98), core * 0.34) * (1.10 + 0.45 * core);
        float alpha = clamp((0.82 + 0.18 * core) * min(1.4, uIntensity), 0.0, 0.98);
        gl_FragColor = vec4(col * min(1.48, 0.80 + 0.52 * uIntensity), alpha);
      }
    `,
  });

  const ledStripMesh = new THREE.Mesh(ledStripGeo, ledStripMat);
  ledStripMesh.name = 'UnderTrackLedRibbonMesh';
  ledStripMesh.castShadow = false;
  ledStripMesh.receiveShadow = false;
  underTrackLedGroup.add(ledStripMesh);
  splitTrackMeshIntoSpatialChunks(ledStripMesh);

  // 6B. 1-Time Baked 2D Gaussian Light-Field DataTexture (`256 x 128`) + 2 Flat Surface Quads (`4 triangles total!`)
  // Eliminates 100% of inner-curve ribbon self-intersection / radial spoke artifacts while casting
  // silky-smooth, physically diffused Purple / Hot Pink / Electric Blue neon pools onto the oak desk & mouse mat!
  const fieldW = 256;
  const fieldH = 128;
  const xMin = -0.58;
  const xSpan = 1.16; // [-0.58, +0.58]
  const zMin = -0.34;
  const zSpan = 0.68; // [-0.34, +0.34]

  const sumWArr = new Float32Array(fieldW * fieldH);
  const sumSinArr = new Float32Array(fieldW * fieldH);
  const sumCosArr = new Float32Array(fieldW * fieldH);

  for (let i = 0; i < N; i++) {
    const smp = samples[i];
    const sx = smp.position[0];
    const sy = smp.position[1];
    const sz = smp.position[2];
    // Encode 2 full color-wheel cycles around the 4.5m coaster loop so Pink, Purple, and Blue
    // segments are distinct and don't cancel out across nearby double-helix passes!
    const phase = (arcLen[i] / totalTrackArcLen) * Math.PI * 2.0 * 2.0;
    const sinP = Math.sin(phase);
    const cosP = Math.cos(phase);

    const h = Math.max(0.0, sy);
    // Wide Gaussian pool for smooth intensity, and tighter phase kernel so colors stay vivid & distinct
    const sigma = h < 0.048 ? 0.032 : 0.046;
    const invTwoSigmaSq = 1.0 / (2.0 * sigma * sigma);
    const invTwoPhaseSigmaSq = 1.0 / (2.0 * 0.019 * 0.019);
    const heightWeight = 1.0 / (1.0 + h * 2.8);
    const radius = sigma * 3.0;

    const ix0 = Math.max(0, Math.floor(((sx - radius - xMin) / xSpan) * fieldW));
    const ix1 = Math.min(fieldW - 1, Math.ceil(((sx + radius - xMin) / xSpan) * fieldW));
    const iz0 = Math.max(0, Math.floor(((sz - radius - zMin) / zSpan) * fieldH));
    const iz1 = Math.min(fieldH - 1, Math.ceil(((sz + radius - zMin) / zSpan) * fieldH));

    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = zMin + ((iz + 0.5) / fieldH) * zSpan;
      const dz = wz - sz;
      const dz2 = dz * dz;
      const rowOffset = iz * fieldW;
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = xMin + ((ix + 0.5) / fieldW) * xSpan;
        const dx = wx - sx;
        const d2 = dx * dx + dz2;
        if (d2 > radius * radius) continue;
        const w = Math.exp(-d2 * invTwoSigmaSq) * heightWeight;
        const wPhase = Math.exp(-d2 * invTwoPhaseSigmaSq) * heightWeight;
        const idx = rowOffset + ix;
        sumWArr[idx] += w;
        sumSinArr[idx] += wPhase * sinP;
        sumCosArr[idx] += wPhase * cosP;
      }
    }
  }

  const fieldBytes = new Uint8Array(fieldW * fieldH * 4);
  for (let idx = 0; idx < fieldW * fieldH; idx++) {
    const wTotal = sumWArr[idx];
    // Smooth saturation curve so double-loop helices blend into a soft pool without hard seams
    const normW = 1.0 - Math.exp(-wTotal * 0.088);
    let sNorm = 0.0;
    let cNorm = 1.0;
    if (wTotal > 1e-5) {
      const mag = Math.hypot(sumSinArr[idx], sumCosArr[idx]) || 1.0;
      sNorm = sumSinArr[idx] / mag;
      cNorm = sumCosArr[idx] / mag;
    }
    const bIdx = idx * 4;
    fieldBytes[bIdx + 0] = Math.min(255, Math.max(0, Math.round(normW * 255)));
    fieldBytes[bIdx + 1] = Math.min(255, Math.max(0, Math.round((sNorm * 0.5 + 0.5) * 255)));
    fieldBytes[bIdx + 2] = Math.min(255, Math.max(0, Math.round((cNorm * 0.5 + 0.5) * 255)));
    fieldBytes[bIdx + 3] = 255;
  }

  const glowFieldTex = new THREE.DataTexture(fieldBytes, fieldW, fieldH, THREE.RGBAFormat);
  glowFieldTex.magFilter = THREE.LinearFilter;
  glowFieldTex.minFilter = THREE.LinearFilter;
  glowFieldTex.wrapS = THREE.ClampToEdgeWrapping;
  glowFieldTex.wrapT = THREE.ClampToEdgeWrapping;
  glowFieldTex.flipY = false;
  glowFieldTex.needsUpdate = true;
  localUnderTrackUniforms.uGlowFieldTex.value = glowFieldTex;
  if (isPrimaryCoaster || !sharedUnderTrackUniforms.uGlowFieldTex.value) {
    sharedUnderTrackUniforms.uGlowFieldTex.value = glowFieldTex;
  }

  // Build 2 non-overlapping surface quads (4 triangles total, 0 floating planes in mid-air!):
  // 1) Main Oak Tabletop Quad (Y = 0.0005, X in [-0.58, +0.54], Z in [-0.34, +0.30])
  // 2) Razer Mouse Mat Quad (Y = 0.0034, X in [0.156, 0.494], Z in [0.003, 0.267])
  const quadVerts = new Float32Array([
    // Quad 0: Oak Desk Surface (Y = 0.0005)
    -0.58, 0.0005, -0.34,
     0.54, 0.0005, -0.34,
     0.54, 0.0005,  0.30,
    -0.58, 0.0005,  0.30,
    // Quad 1: Razer Mouse Mat Surface (Y = 0.0034)
     0.156, 0.0034, 0.003,
     0.494, 0.0034, 0.003,
     0.494, 0.0034, 0.267,
     0.156, 0.0034, 0.267,
  ]);
  const quadSurfaceIds = new Float32Array([
    0, 0, 0, 0,
    1, 1, 1, 1,
  ]);
  const quadIndices = [
    0, 2, 1, 0, 3, 2,
    4, 6, 5, 4, 7, 6,
  ];

  const deskGlowGeo = new THREE.BufferGeometry();
  deskGlowGeo.setAttribute('position', new THREE.BufferAttribute(quadVerts, 3));
  deskGlowGeo.setAttribute('aSurfaceId', new THREE.BufferAttribute(quadSurfaceIds, 1));
  deskGlowGeo.setIndex(quadIndices);
  deskGlowGeo.computeBoundingBox();
  deskGlowGeo.computeBoundingSphere();

  const deskGlowMat = new THREE.ShaderMaterial({
    uniforms: localUnderTrackUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      attribute float aSurfaceId;
      varying vec3 vWorldPos;
      varying float vSurfaceId;
      void main() {
        vSurfaceId = aSurfaceId;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform sampler2D uGlowFieldTex;
      varying vec3 vWorldPos;
      varying float vSurfaceId;
      ${paletteGlsl}

      void main() {
        if (uIntensity <= 0.001) discard;

        // Avoid double-drawing on the oak desk quad directly beneath the 3mm Razer Mouse Mat
        if (vSurfaceId < 0.5) {
          if (vWorldPos.x > 0.155 && vWorldPos.x < 0.495 && vWorldPos.z > 0.0025 && vWorldPos.z < 0.2675) {
            discard;
          }
        }

        vec2 fieldUv = vec2(
          (vWorldPos.x - (-0.58)) / 1.16,
          (vWorldPos.z - (-0.34)) / 0.68
        );
        if (fieldUv.x < 0.0 || fieldUv.x > 1.0 || fieldUv.y < 0.0 || fieldUv.y > 1.0) discard;

        vec4 field = texture2D(uGlowFieldTex, fieldUv);
        float weight = field.r;
        if (weight < 0.01) discard;

        float sinP = field.g * 2.0 - 1.0;
        float cosP = field.b * 2.0 - 1.0;
        float sNorm = atan(sinP, cosP) / 6.2831853 + 0.5;

        // Smoothly feather near tabletop borders
        float edgeMaskX = smoothstep(-0.57, -0.51, vWorldPos.x) * (1.0 - smoothstep(0.49, 0.535, vWorldPos.x));
        float edgeMaskZ = smoothstep(-0.33, -0.28, vWorldPos.z) * (1.0 - smoothstep(0.26, 0.298, vWorldPos.z));

        vec3 col = evalTrackLedPalette(sNorm, uTime);
        float glowStrength = pow(weight, 1.12) * edgeMaskX * edgeMaskZ * ${splineData.id==='suzuka_gp' ? '0.045' : '0.50'} * uIntensity;
        if (glowStrength < 0.003) discard;
        gl_FragColor = vec4(col * glowStrength, 1.0);
      }
    `,
  });

  const deskGlowMesh = new THREE.Mesh(deskGlowGeo, deskGlowMat);
  deskGlowMesh.name = 'UnderTrackDeskGlowMesh';
  deskGlowMesh.castShadow = false;
  deskGlowMesh.receiveShadow = false;
  if (splineData.id !== 'apex_gp' && splineData.id !== 'winter') underTrackLedGroup.add(deskGlowMesh); // 02 stands on snow, not on the desk

  // 6C. 72 Coaster Support Column Shadow-Caster Proxies (colorWrite: false, depthWrite: false)
  // Because the 0.7mm wireframe lattice struts in track_coaster.glb are sub-texel in a SpotLight shadow map,
  // these 3.2mm invisible cylinders bake crisp, solid diagonal support shadows into the 1-time static
  // lampKeyLight shadow map (matching media_1790320193576.png) with zero color-pass pixel cost!
  const shadowProxyGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 1.0, 8);
  const shadowProxyMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  const shadowProxyInstanced = new THREE.InstancedMesh(shadowProxyGeo, shadowProxyMat, numColumns);
  shadowProxyInstanced.name = 'TrussColumnShadowProxies';
  shadowProxyInstanced.castShadow = true;
  shadowProxyInstanced.receiveShadow = false;
  let shadowProxyCount = 0;
  for (const { topPos, baseY, colHeight } of acceptedSupports) {
    const shadowHeight = isProceduralRacing ? colHeight : Math.max(0.006, topPos.y - 0.002 - baseY);
    const midY = baseY + shadowHeight * 0.5;
    dummy.position.set(topPos.x, midY, topPos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, shadowHeight, 1);
    dummy.updateMatrix();
    shadowProxyInstanced.setMatrixAt(shadowProxyCount++, dummy.matrix);
  }
  shadowProxyInstanced.count = shadowProxyCount;
  shadowProxyInstanced.instanceMatrix.needsUpdate = true;
  underTrackLedGroup.add(shadowProxyInstanced);

  // 6D. Formula 1 5-Light Start Gantry Red LED Pods (Right-to-Left: +0.0064 -> -0.0064)
  // All 5 start lights begin OFF. When Enter is pressed,
  // setF1StartLights(1..5) illuminates them one by one from right to left, then setF1StartLights(0) extinguishes all 5!
  const f1GlowCanvas = document.createElement('canvas');
  f1GlowCanvas.width = 64;
  f1GlowCanvas.height = 64;
  const f1GlowCtx = f1GlowCanvas.getContext('2d');
  const f1RadGrad = f1GlowCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  f1RadGrad.addColorStop(0.0, 'rgba(255, 60, 70, 0.95)');
  f1RadGrad.addColorStop(0.35, 'rgba(255, 16, 32, 0.65)');
  f1RadGrad.addColorStop(0.72, 'rgba(220, 0, 18, 0.22)');
  f1RadGrad.addColorStop(1.0, 'rgba(180, 0, 10, 0.0)');
  f1GlowCtx.fillStyle = f1RadGrad;
  f1GlowCtx.fillRect(0, 0, 64, 64);
  const f1GlowTex = new THREE.CanvasTexture(f1GlowCanvas);

  const f1RedLensGeo = new THREE.BoxGeometry(0.00164, 0.00162, 0.00092);
  const f1RedLensMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.45, 0.06, 0.10),
    toneMapped: false,
  });
  const f1HaloSpriteMat = new THREE.SpriteMaterial({
    map: f1GlowTex,
    color: 0xff1a2b,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const f1StartLightPods = [];
  // Ordered strictly from RIGHT (+0.0064) to LEFT (-0.0064) as seen by the driver at the start line
  const f1PodOffsetsRightToLeft = [0.0064, 0.0032, 0.0, -0.0032, -0.0064];
  for (let idx = 0; idx < 5; idx++) {
    const uPod = f1PodOffsetsRightToLeft[idx];
    const podGroup = new THREE.Group();
    podGroup.position
      .copy(gCenter)
      .addScaledVector(gRightHoriz, uPod)
      .addScaledVector(gUpVec, f1PodsHeight);
    if (isProceduralRacing) {
      podGroup.position.addScaledVector(gBasisX, 0.0018);
    }
    podGroup.quaternion.copy(gQuat);

    const lensMesh = new THREE.Mesh(f1RedLensGeo, f1RedLensMat);
    lensMesh.castShadow = false;
    lensMesh.receiveShadow = false;
    podGroup.add(lensMesh);

    const haloSprite = new THREE.Sprite(f1HaloSpriteMat);
    haloSprite.scale.set(0.0054, 0.0054, 1.0);
    haloSprite.position.set(0.00086, 0, 0);
    podGroup.add(haloSprite);

    podGroup.visible = false; // Starts OFF!
    underTrackLedGroup.add(podGroup);
    f1StartLightPods.push(podGroup);
  }

  function setF1StartLights(litCount = 0) {
    const count = Math.max(0, Math.min(5, Math.floor(litCount)));
    for (let i = 0; i < f1StartLightPods.length; i++) {
      f1StartLightPods[i].visible = i < count;
    }
  }

  function activateGlowField() {
    sharedUnderTrackUniforms.uGlowFieldTex.value = glowFieldTex;
  }

  function updateUnderTrackLed(elapsedTime = 0.0, intensity = 1.0) {
    localUnderTrackUniforms.uTime.value = elapsedTime;
    localUnderTrackUniforms.uIntensity.value = intensity;
    sharedUnderTrackUniforms.uTime.value = elapsedTime;
    sharedUnderTrackUniforms.uIntensity.value = intensity;
    sharedUnderTrackUniforms.uGlowFieldTex.value = glowFieldTex;
    underTrackLedGroup.visible = intensity > 0.005;
  }

  // Strength alone: the storm of 04 dims the light while the race runs.
  function setLedGlow(intensity) {
    localUnderTrackUniforms.uIntensity.value = sharedUnderTrackUniforms.uIntensity.value = intensity;
  }

  // -------------------------------------------------------------------------
  // 7. 3D FRENET-SERRET & SPLINE DEBUG OVERLAY GROUP (Toggled via HUD Tweaker)
  // -------------------------------------------------------------------------
  const debugGroup = new THREE.Group();
  debugGroup.name = 'SplineDebugOverlay';
  debugGroup.visible = false;

  const centerLinePoints = samples.map((s) => new THREE.Vector3(...s.position).add(new THREE.Vector3(0, 0.002, 0)));
  centerLinePoints.push(centerLinePoints[0].clone());
  const centerLineGeo = new THREE.BufferGeometry().setFromPoints(centerLinePoints);
  const centerLineMesh = new THREE.Line(
    centerLineGeo,
    new THREE.LineBasicMaterial({ color: 0x4cc2ff })
  );
  debugGroup.add(centerLineMesh);

  // Tangent (Red), Normal (Green), Right (Blue) axes every 12 samples
  for (let i = 0; i < N; i += 12) {
    const s = samples[i];
    const origin = new THREE.Vector3(...s.position).add(new THREE.Vector3(0, 0.0015, 0));
    const tVec = new THREE.Vector3(...s.tangent).multiplyScalar(0.014);
    const nVec = new THREE.Vector3(...s.normal).multiplyScalar(0.012);
    const rVec = new THREE.Vector3(...s.right).multiplyScalar(0.011);

    debugGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([origin, origin.clone().add(tVec)]),
        new THREE.LineBasicMaterial({ color: 0xff3b30 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([origin, origin.clone().add(nVec)]),
        new THREE.LineBasicMaterial({ color: 0x32d74b })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([origin, origin.clone().add(rVec)]),
        new THREE.LineBasicMaterial({ color: 0x1e6bff })
      )
    );
  }
  trackGroup.add(debugGroup);

  return {
    trackGroup,
    underTrackLedGroup,
    updateUnderTrackLed,
    setLedGlow,
    activateGlowField,
    glowFieldTex,
    setF1StartLights,
    roadGeo,
    supportColumns: chordInstanced,
    startFinishSample: gSample,
    debugGroup,
    calibrateTrackCoasterGlb,
  };
}
