'use strict';
// ============================================================
// 4. TIRE SMOKE & PERSISTENT SKID MARKS
// ============================================================
// Procedural 2x2 fBm + Domain-Warped Wispy Tire Smoke Atlas (4 distinct puffs, 1 draw call)
function createSmokeAtlasTexture() {
  const size = 256;
  const half = 128;
  const data = new Uint8Array(size * size * 4);
  function hash2(ix, iy, seed) {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function vnoise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y, seed) {
    let v = 0, amp = 0.5, freq = 1.0;
    for (let o = 0; o < 4; o++) {
      v += amp * vnoise(x * freq, y * freq, seed + o * 13.37);
      freq *= 2.05;
      amp *= 0.5;
    }
    return v;
  }
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const tileSeed = (ty * 2 + tx) * 19.7 + 3.1;
      for (let py = 0; py < half; py++) {
        for (let px = 0; px < half; px++) {
          const u = (px + 0.5) / half * 2 - 1;
          const v = (py + 0.5) / half * 2 - 1;
          const r = Math.hypot(u, v);
          const wx = fbm(u * 2.2 + 4.1, v * 2.2 + 1.7, tileSeed);
          const wy = fbm(u * 2.2 + 9.3, v * 2.2 + 6.4, tileSeed + 5.2);
          const n = fbm(u * 2.6 + wx * 1.15, v * 2.6 + wy * 1.15, tileSeed + 11.4);
          const radial = Math.max(0, 1 - r * r);
          const radialSoft = radial * radial * (3 - 2 * radial);
          const density = Math.max(0, Math.min(1, radialSoft * (0.38 + n * 0.95) - Math.max(0, r - 0.55) * 0.35));
          const idx = ((ty * half + py) * size + (tx * half + px)) * 4;
          data[idx] = 255;
          data[idx + 1] = 255;
          data[idx + 2] = 255;
          data[idx + 3] = Math.round(density * 255);
        }
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

const MAX_SMOKE = 140;
const smokePool = [];
for (let i = 0; i < MAX_SMOKE; i++) {
  smokePool.push({
    active: false, life: 0, maxLife: 1,
    x: 0, y: -100, z: 0,
    vx: 0, vy: 0, vz: 0,
    scale: 0.4, growth: 1.5, rot: 0, spin: 0,
    baseAlpha: 0.2, seed: Math.random(), groundY: 0
  });
}
let smokeIdx = 0;
let smokeTime = 0;

const smokeBaseQuad = new THREE.PlaneBufferGeometry(1, 1);
const smokeInstGeo = new THREE.InstancedBufferGeometry();
smokeInstGeo.index = smokeBaseQuad.index;
smokeInstGeo.attributes.position = smokeBaseQuad.attributes.position;
smokeInstGeo.attributes.uv = smokeBaseQuad.attributes.uv;

const smOffsets = new Float32Array(MAX_SMOKE * 3);
const smScales = new Float32Array(MAX_SMOKE);
const smRots = new Float32Array(MAX_SMOKE);
const smAlphas = new Float32Array(MAX_SMOKE);
const smAges = new Float32Array(MAX_SMOKE);
const smSeeds = new Float32Array(MAX_SMOKE);
const smGroundYs = new Float32Array(MAX_SMOKE);

const smAttrOffset = new THREE.InstancedBufferAttribute(smOffsets, 3).setUsage(THREE.DynamicDrawUsage);
const smAttrScale = new THREE.InstancedBufferAttribute(smScales, 1).setUsage(THREE.DynamicDrawUsage);
const smAttrRot = new THREE.InstancedBufferAttribute(smRots, 1).setUsage(THREE.DynamicDrawUsage);
const smAttrAlpha = new THREE.InstancedBufferAttribute(smAlphas, 1).setUsage(THREE.DynamicDrawUsage);
const smAttrAge = new THREE.InstancedBufferAttribute(smAges, 1).setUsage(THREE.DynamicDrawUsage);
const smAttrSeed = new THREE.InstancedBufferAttribute(smSeeds, 1).setUsage(THREE.DynamicDrawUsage);
const smAttrGroundY = new THREE.InstancedBufferAttribute(smGroundYs, 1).setUsage(THREE.DynamicDrawUsage);

smokeInstGeo.setAttribute('aOffset', smAttrOffset);
smokeInstGeo.setAttribute('aScale', smAttrScale);
smokeInstGeo.setAttribute('aRot', smAttrRot);
smokeInstGeo.setAttribute('aAlpha', smAttrAlpha);
smokeInstGeo.setAttribute('aAge', smAttrAge);
smokeInstGeo.setAttribute('aSeed', smAttrSeed);
smokeInstGeo.setAttribute('aGroundY', smAttrGroundY);
smokeInstGeo.instanceCount = 0;

const smokeTex = createSmokeAtlasTexture();
const smokeShaderMat = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: smokeTex },
    uSunDir: { value: new THREE.Vector3(110, 140, 80).normalize() }
  },
  vertexShader: `
    attribute vec3 aOffset;
    attribute float aScale;
    attribute float aRot;
    attribute float aAlpha;
    attribute float aAge;
    attribute float aSeed;
    attribute float aGroundY;
    varying vec2 vAtlasUv;
    varying vec2 vLocalUv;
    varying float vAlpha;
    varying float vAge;
    varying float vSeed;
    varying float vWorldY;
    varying float vGroundY;
    void main() {
      vAlpha = aAlpha;
      vAge = aAge;
      vSeed = aSeed;
      vGroundY = aGroundY;
      if (aAlpha <= 0.001 || aScale <= 0.001) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vAtlasUv = vec2(0.0);
        vLocalUv = vec2(0.0);
        vWorldY = 0.0;
        return;
      }
      float c = cos(aRot);
      float s = sin(aRot);
      vec2 local = position.xy;
      vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c) * aScale;
      vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 worldPos = aOffset + camRight * rotated.x + camUp * rotated.y;
      vWorldY = worldPos.y;
      vLocalUv = uv;
      float tileIdx = floor(aSeed * 4.0);
      float tx = mod(tileIdx, 2.0);
      float ty = floor(tileIdx * 0.5);
      vAtlasUv = (uv + vec2(tx, ty)) * 0.5;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform vec3 uSunDir;
    varying vec2 vAtlasUv;
    varying vec2 vLocalUv;
    varying float vAlpha;
    varying float vAge;
    varying float vSeed;
    varying float vWorldY;
    varying float vGroundY;
    void main() {
      if (vAlpha <= 0.001) discard;
      // Subtle internal UV curl/churn as plume ages
      vec2 centered = vLocalUv * 2.0 - 1.0;
      float r2 = dot(centered, centered);
      if (r2 > 1.0) discard;
      vec4 tex = texture2D(uMap, vAtlasUv);
      float erodeThresh = vAge * 0.38;
      float wisp = smoothstep(erodeThresh, erodeThresh + 0.52, tex.a);
      float softGround = smoothstep(vGroundY - 0.05, vGroundY + 0.36, vWorldY);
      float alpha = wisp * vAlpha * softGround;
      if (alpha <= 0.004) discard;
      float sunLit = clamp(0.56 + centered.x * 0.22 + centered.y * 0.32, 0.0, 1.0);
      vec3 shadowCol = vec3(0.48, 0.53, 0.62); // cool twilight self-shadow
      vec3 litCol    = vec3(0.95, 0.94, 0.92); // warm sun-kissed tire smoke
      vec3 col = mix(shadowCol, litCol, smoothstep(0.15, 0.92, sunLit));
      gl_FragColor = vec4(col, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.NormalBlending
});

const smokeMesh = new THREE.Mesh(smokeInstGeo, smokeShaderMat);
smokeMesh.frustumCulled = false;
smokeMesh.renderOrder = 12;
scene.add(smokeMesh);

function spawnSmoke(x, y, z, intensity, vx = 0, vz = 0, groundY = y - 0.14, temp = 75) {
  const p = smokePool[smokeIdx];
  smokeIdx = (smokeIdx + 1) % MAX_SMOKE;
  const safeTemp = Number.isFinite(temp) ? temp : 75;
  const tempFactor = Math.max(0.28, Math.min(1.0, (safeTemp - 36) / 52));
  const power = Math.max(0.15, Math.min(1.35, intensity * (0.45 + 0.65 * tempFactor)));
  p.active = true;
  p.maxLife = 0.85 + Math.random() * 0.55 + power * 0.20;
  p.life = p.maxLife;
  p.x = x + (Math.random() - 0.5) * 0.18;
  p.y = Math.max(groundY + 0.10, y);
  p.z = z + (Math.random() - 0.5) * 0.18;
  p.vx = vx + (Math.random() - 0.5) * 1.1;
  p.vy = 0.55 + Math.random() * 0.70 + power * 0.38;
  p.vz = vz + (Math.random() - 0.5) * 1.1;
  p.scale = 0.40 + power * 0.20;
  p.growth = 1.10 + power * 0.72 + Math.random() * 0.30;
  p.rot = Math.random() * Math.PI * 2;
  p.spin = (Math.random() - 0.5) * 1.4;
  p.baseAlpha = Math.min(0.42, (0.14 + power * 0.22) * (0.7 + 0.3 * Math.random()));
  p.seed = Math.random();
  p.groundY = groundY;
}

const MAX_SKIDS = 2000;
const skidGeo = new THREE.PlaneGeometry(0.28, 0.75);
const skidMat = new THREE.MeshBasicMaterial({ color: 0x090b0f, transparent: true, opacity: 0.55, depthWrite: false });
const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
skidMesh.frustumCulled = false;
skidMesh.count = 0;
const dummy = new THREE.Object3D();
for (let i = 0; i < MAX_SKIDS; i++) {
  dummy.position.set(0, -10, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  skidMesh.setMatrixAt(i, dummy.matrix);
}
scene.add(skidMesh);
let skidIdx = 0;
let skidActiveCount = 0;
const skidPrevPos = [
  { x: 0, y: 0, z: 0, valid: false },
  { x: 0, y: 0, z: 0, valid: false },
  { x: 0, y: 0, z: 0, valid: false },
  { x: 0, y: 0, z: 0, valid: false }
];

const _skidQ = new THREE.Quaternion();
const _skidE = new THREE.Euler();
const _skidFlatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

function addSkidMark(x, y, z, yaw, roadPitch = 0, roadRoll = 0, len = 0.75) {
  dummy.position.set(x, y + 0.035, z);
  _skidE.set(roadPitch, yaw, roadRoll, 'YXZ');
  _skidQ.setFromEuler(_skidE).multiply(_skidFlatQ);
  dummy.quaternion.copy(_skidQ);
  dummy.scale.set(1, Math.max(0.4, len / 0.75), 1);
  dummy.updateMatrix();
  skidMesh.setMatrixAt(skidIdx, dummy.matrix);
  skidMesh.instanceMatrix.needsUpdate = true;
  skidIdx = (skidIdx + 1) % MAX_SKIDS;
  if (skidActiveCount < MAX_SKIDS) {
    skidActiveCount++;
    skidMesh.count = skidActiveCount;
  }
}

function clearTireEffects() {
  for (let i = 0; i < MAX_SKIDS; i++) {
    dummy.position.set(0, -1000, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    skidMesh.setMatrixAt(i, dummy.matrix);
  }
  skidIdx = 0;
  skidActiveCount = 0;
  skidMesh.count = 0;
  for (let w = 0; w < 4; w++) skidPrevPos[w].valid = false;
  for (let i = 0; i < MAX_SMOKE; i++) {
    smokePool[i].active = false;
    smokePool[i].life = 0;
    smAlphas[i] = 0;
    smScales[i] = 0;
  }
  smAttrAlpha.needsUpdate = true;
  smAttrScale.needsUpdate = true;
}

