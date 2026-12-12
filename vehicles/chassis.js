'use strict';
// ============================================================
// 3. CAR MODELS (CC0 Kenney GLB + Procedural JDM Drift Coupe)
// ============================================================
// Shared Procedural PBR Textures for Realistic Car Parts
const AUTO_PART_TEX = (() => {
  // 1. 2x2 Twill Carbon Fiber Weave
  const cc = document.createElement('canvas'); cc.width = 64; cc.height = 64;
  const cg = cc.getContext('2d');
  cg.fillStyle = '#141820'; cg.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const shift = ((y / 8) % 2) * 4;
      cg.fillStyle = '#252c38'; cg.fillRect((x + shift) % 64, y, 4, 4);
      cg.fillStyle = '#1c222d'; cg.fillRect((x + shift + 4) % 64, y + 4, 4, 4);
    }
  }
  const carbonTex = new THREE.CanvasTexture(cc);
  carbonTex.wrapS = THREE.RepeatWrapping; carbonTex.wrapT = THREE.RepeatWrapping;
  carbonTex.repeat.set(16, 16);

  // 2. Tire Rubber Grain + Subtle Tread Grooves
  const tc = document.createElement('canvas'); tc.width = 128; tc.height = 128;
  const tg = tc.getContext('2d');
  tg.fillStyle = '#16181c'; tg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const v = 16 + Math.floor(Math.random() * 14);
    tg.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    tg.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  tg.fillStyle = '#0d0e11';
  for (let x = 22; x < 108; x += 28) tg.fillRect(x, 0, 4, 128);
  const tireTex = new THREE.CanvasTexture(tc);
  tireTex.wrapS = THREE.RepeatWrapping; tireTex.wrapT = THREE.RepeatWrapping;
  tireTex.repeat.set(1, 6);

  // 3. Cross-Drilled Brushed Iron Brake Rotor
  const rc = document.createElement('canvas'); rc.width = 128; rc.height = 128;
  const rg = rc.getContext('2d');
  rg.fillStyle = '#8b939e'; rg.fillRect(0, 0, 128, 128);
  for (let r = 18; r < 62; r += 3) {
    rg.strokeStyle = r % 6 === 0 ? 'rgba(220,228,238,0.35)' : 'rgba(60,66,74,0.3)';
    rg.lineWidth = 1.2;
    rg.beginPath(); rg.arc(64, 64, r, 0, Math.PI * 2); rg.stroke();
  }
  rg.fillStyle = '#252930';
  for (let a = 0; a < 10; a++) {
    const ang = (a / 10) * Math.PI * 2;
    for (let d = 0; d < 3; d++) {
      const rad = 32 + d * 10;
      rg.beginPath();
      rg.arc(64 + Math.cos(ang + d * 0.14) * rad, 64 + Math.sin(ang + d * 0.14) * rad, 2.2, 0, Math.PI * 2);
      rg.fill();
    }
  }
  const rotorTex = new THREE.CanvasTexture(rc);

  // 4. Heat-Blued Titanium Exhaust Tip
  const ec = document.createElement('canvas'); ec.width = 64; ec.height = 64;
  const eg = ec.getContext('2d');
  const eGrd = eg.createLinearGradient(0, 0, 0, 64);
  eGrd.addColorStop(0.0, '#4f7fd8');
  eGrd.addColorStop(0.28, '#9174c8');
  eGrd.addColorStop(0.55, '#c8a878');
  eGrd.addColorStop(1.0, '#d4dbe4');
  eg.fillStyle = eGrd; eg.fillRect(0, 0, 64, 64);
  const tiTex = new THREE.CanvasTexture(ec);

  // 5. Concentric Fresnel Ruby Taillight Lens (R33 Skyline 4-Round)
  const rlc = document.createElement('canvas'); rlc.width = 128; rlc.height = 128;
  const rlg = rlc.getContext('2d');
  const rlGrd = rlg.createRadialGradient(64, 64, 6, 64, 64, 62);
  rlGrd.addColorStop(0.0, '#c81d25');
  rlGrd.addColorStop(0.45, '#9e1118');
  rlGrd.addColorStop(0.82, '#62090e');
  rlGrd.addColorStop(1.0, '#2a0406');
  rlg.fillStyle = rlGrd; rlg.fillRect(0, 0, 128, 128);
  for (let r = 10; r < 60; r += 5) {
    rlg.strokeStyle = r % 10 === 0 ? 'rgba(255,140,140,0.22)' : 'rgba(20,0,0,0.32)';
    rlg.lineWidth = 1.5;
    rlg.beginPath(); rlg.arc(64, 64, r, 0, Math.PI * 2); rlg.stroke();
  }
  const rubyRoundTex = new THREE.CanvasTexture(rlc);

  // 6. Fluted Polycarbonate Combination Lens (Amber/Reverse/Bar Tail)
  const flc = document.createElement('canvas'); flc.width = 128; flc.height = 64;
  const flg = flc.getContext('2d');
  flg.fillStyle = '#d4d8de'; flg.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 128; x += 6) {
    flg.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.22)';
    flg.fillRect(x, 0, 2, 64);
  }
  for (let y = 0; y < 64; y += 8) {
    flg.fillStyle = 'rgba(0,0,0,0.14)';
    flg.fillRect(0, y, 128, 1.5);
  }
  const flutedLensTex = new THREE.CanvasTexture(flc);

          // 7. Metallic Micro-Flake Normal Map (for basecoat metallic sparkle)
  const fnc = document.createElement('canvas'); fnc.width = 128; fnc.height = 128;
  const fng = fnc.getContext('2d');
  const fnImg = fng.createImageData(128, 128);
  for (let i = 0; i < fnImg.data.length; i += 4) {
    fnImg.data[i]     = 128 + Math.floor((Math.random() - 0.5) * 48);
    fnImg.data[i + 1] = 128 + Math.floor((Math.random() - 0.5) * 48);
    fnImg.data[i + 2] = 248;
    fnImg.data[i + 3] = 255;
  }
  fng.putImageData(fnImg, 0, 0);
  const flakeNormalTex = new THREE.CanvasTexture(fnc);
  flakeNormalTex.wrapS = THREE.RepeatWrapping; flakeNormalTex.wrapT = THREE.RepeatWrapping;
  flakeNormalTex.repeat.set(18, 18);

  // 8. Clearcoat Orange-Peel Normal Map (subtle automotive lacquer waviness)
  const opc = document.createElement('canvas'); opc.width = 128; opc.height = 128;
  const opg = opc.getContext('2d');
  const opImg = opg.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const nx = Math.sin(x * 0.29 + Math.cos(y * 0.24) * 1.4) * 7 + Math.cos((x + y) * 0.45) * 4;
      const ny = Math.cos(y * 0.31 + Math.sin(x * 0.22) * 1.4) * 7 + Math.sin((x - y) * 0.41) * 4;
      opImg.data[idx]     = 128 + Math.round(nx);
      opImg.data[idx + 1] = 128 + Math.round(ny);
      opImg.data[idx + 2] = 254;
      opImg.data[idx + 3] = 255;
    }
  }
  opg.putImageData(opImg, 0, 0);
  const orangePeelNormalTex = new THREE.CanvasTexture(opc);
  orangePeelNormalTex.wrapS = THREE.RepeatWrapping; orangePeelNormalTex.wrapT = THREE.RepeatWrapping;
  orangePeelNormalTex.repeat.set(10, 10);

  return { carbonTex, tireTex, rotorTex, tiTex, rubyRoundTex, flutedLensTex, flakeNormalTex, orangePeelNormalTex };
})();

const carRoot = new THREE.Group();
scene.add(carRoot);

const chassisGroup = new THREE.Group();
carRoot.add(chassisGroup);

// Item 1: Grounded Underbody & 4-Wheel Contact Shadow / Soft AO
const carContactShadowMesh = (() => {
  const sc = document.createElement('canvas');
  sc.width = 256; sc.height = 256;
  const g = sc.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  // Main chassis soft AO footprint
  g.save();
  g.translate(128, 128);
  g.scale(0.68, 1.0);
  const bodyG = g.createRadialGradient(0, 0, 24, 0, 0, 118);
  bodyG.addColorStop(0.0, 'rgba(3, 5, 8, 0.92)');
  bodyG.addColorStop(0.50, 'rgba(5, 7, 11, 0.56)');
  bodyG.addColorStop(0.78, 'rgba(7, 10, 15, 0.18)');
  bodyG.addColorStop(1.0, 'rgba(7, 10, 15, 0.0)');
  g.fillStyle = bodyG;
  g.beginPath(); g.arc(0, 0, 122, 0, Math.PI * 2); g.fill();
  g.restore();
  // 4-wheel grounded contact patches
  const wheels = [[68, 66], [188, 66], [68, 190], [188, 190]];
  for (const [wx, wy] of wheels) {
    const wg = g.createRadialGradient(wx, wy, 4, wx, wy, 26);
    wg.addColorStop(0.0, 'rgba(0, 0, 0, 0.92)');
    wg.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
    wg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    g.fillStyle = wg;
    g.beginPath(); g.arc(wx, wy, 26, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(sc);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 5.15), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.032;
  mesh.renderOrder = 2;
  return mesh;
})();
carRoot.add(carContactShadowMesh);
// Exhaust Backfire Flame Cone
const exhaustFlameMat = new THREE.MeshBasicMaterial({ color: 0xff7b1a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const exhaustFlameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 10, 1, true), exhaustFlameMat);
exhaustFlameMesh.rotation.x = -Math.PI * 0.5;
exhaustFlameMesh.position.set(-0.52, 0.25, -2.42);
exhaustFlameMesh.visible = false;
chassisGroup.add(exhaustFlameMesh);

// Impact & Bottoming Spark Particles (48 pooled particles)
const MAX_SPARKS = 48;
const sparkPos = new Float32Array(MAX_SPARKS * 3);
const sparkVel = new Float32Array(MAX_SPARKS * 3);
const sparkLife = new Float32Array(MAX_SPARKS);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({ color: 0xffcc44, size: 0.16, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);
let sparkCursor = 0;
function emitSparks(wx, wy, wz, count, baseVx, baseVz) {
  if (typeof powerMode !== 'undefined' && powerMode === 'ultra') return;
  for (let k = 0; k < count; k++) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    sparkPos[idx * 3] = wx + (Math.random() - 0.5) * 0.4;
    sparkPos[idx * 3 + 1] = wy + 0.15 + Math.random() * 0.25;
    sparkPos[idx * 3 + 2] = wz + (Math.random() - 0.5) * 0.4;
    sparkVel[idx * 3] = baseVx * 0.35 + (Math.random() - 0.5) * 9.0;
    sparkVel[idx * 3 + 1] = 1.8 + Math.random() * 4.5;
    sparkVel[idx * 3 + 2] = baseVz * 0.35 + (Math.random() - 0.5) * 9.0;
    sparkLife[idx] = 0.28 + Math.random() * 0.28;
  }
}
function updateSparks(dt) {
  let anyAlive = false;
  for (let i = 0; i < MAX_SPARKS; i++) {
    if (sparkLife[i] > 0) {
      anyAlive = true;
      sparkLife[i] -= dt;
      sparkVel[i * 3 + 1] -= 14.0 * dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -9999;
    } else {
      sparkPos[i * 3 + 1] = -9999;
    }
  }
  sparkPoints.visible = anyAlive;
  if (anyAlive) sparkGeo.attributes.position.needsUpdate = true;
}

// Per-car exact Headlight & Exhaust coordinates (meters in chassisGroup local space)
const CAR_RIG_OFFSETS = {
  r33:           { hl: [0.61, 0.65, 2.28], ex: [ 0.495, 0.31, -2.54] },
  jdm:           { hl: [0.66, 0.54, 2.14], ex: [-0.520, 0.27, -2.38] },
  kei:           { hl: [0.55, 0.66, 1.68], ex: [-0.480, 0.26, -1.88] },
  cc0:           { hl: [0.58, 0.48, 2.15], ex: [ 0.000, 0.26, -2.28] },
  hatch:         { hl: [0.50, 0.64, 1.90], ex: [-0.480, 0.24, -2.18] },
  coupe:         { hl: [0.50, 0.60, 2.06], ex: [ 0.480, 0.21, -2.20] },
  crown:         { hl: [0.58, 0.66, 2.26], ex: [-0.480, 0.24, -2.50] },
  mitsu_i:       { hl: [0.50, 0.61, 1.62], ex: [-0.280, 0.21, -1.72] },
  mitsu_i_cup:   { hl: [0.50, 0.61, 1.62], ex: [ 0.000, 0.24, -1.73] },
  wagonr_custom: { hl: [0.48, 0.69, 1.72], ex: [-0.460, 0.17, -1.84] },
};

// Realistic Night Headlights:
// 1) Dual SpotLights with soft penumbra
// 2) Custom GLSL Fresnel Volumetric Beam Cones (zero hard edges!)
// 3) Asymmetric Left-Hand-Traffic Low-Beam Ground Projection Decal
// 4) Soft Radial Lens Corona Sprites anchored to each car's exact headlight coordinates
const headLightRig = (() => {
  const spots = [];
  const cones = [];
  const flares = [];

  const coneGeo = new THREE.ConeGeometry(3.4, 28, 24, 1, true);
  coneGeo.translate(0, -14, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const volMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0xeef6ff) }, uAlpha: { value: 0.14 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormalV);
        float fresnel = pow(abs(dot(N, V)), 1.65);
        float distFade = pow(clamp(vUv.y, 0.0, 1.0), 1.9);
        float tipFade = smoothstep(1.0, 0.92, vUv.y);
        float a = uAlpha * fresnel * distFade * tipFade;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });

  // Radial corona sprite texture
  const flCvs = document.createElement('canvas');
  flCvs.width = 128; flCvs.height = 128;
  const fctx = flCvs.getContext('2d');
  const fg = fctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  fg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  fg.addColorStop(0.22, 'rgba(224,242,254,0.65)');
  fg.addColorStop(0.55, 'rgba(186,230,253,0.16)');
  fg.addColorStop(1.0, 'rgba(186,230,253,0.0)');
  fctx.fillStyle = fg; fctx.fillRect(0, 0, 128, 128);
  const flareTex = new THREE.CanvasTexture(flCvs);

  // Asymmetric Low-Beam Ground Projection Cookie Texture (Japan left-hand-traffic cut-off)
  const gpCvs = document.createElement('canvas');
  gpCvs.width = 256; gpCvs.height = 256;
  const gctx = gpCvs.getContext('2d');
  gctx.clearRect(0, 0, 256, 256);
  // Left beam reaches slightly farther (road shoulder), right beam has sharp oncoming cut-off
  const drawBeamLobe = (cx, cy, rx, ry, alpha) => {
    const gr = gctx.createRadialGradient(cx, cy, 4, cx, cy, ry);
    gr.addColorStop(0.0, `rgba(240,248,255,${alpha})`);
    gr.addColorStop(0.45, `rgba(219,234,254,${alpha * 0.45})`);
    gr.addColorStop(1.0, 'rgba(219,234,254,0.0)');
    gctx.save();
    gctx.translate(cx, cy);
    gctx.scale(rx / ry, 1.0);
    gctx.fillStyle = gr;
    gctx.beginPath(); gctx.arc(0, 0, ry, 0, Math.PI * 2); gctx.fill();
    gctx.restore();
  };
  drawBeamLobe(94, 108, 62, 118, 0.34);  // Left (+x) shoulder kick-up
  drawBeamLobe(162, 134, 58, 92, 0.30);  // Right (-x) dipped cut-off
  const gpTex = new THREE.CanvasTexture(gpCvs);
  const groundPool = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 34.0),
    new THREE.MeshBasicMaterial({ map: gpTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72 })
  );
  groundPool.rotation.x = -Math.PI * 0.5;
  groundPool.position.set(0, 0.05, 19.0);
  groundPool.visible = false;
  chassisGroup.add(groundPool);

  [-0.56, 0.56].forEach((lx) => {
    const spot = new THREE.SpotLight(0xf3f8ff, 0, 145, 0.48, 0.72, 1.5);
    spot.visible = false;
    spot.position.set(lx, 0.65, 2.28);
    spot.target.position.set(lx * 0.75, -0.45, 26.0);
    chassisGroup.add(spot);
    chassisGroup.add(spot.target);
    spots.push(spot);

    const cone = new THREE.Mesh(coneGeo, volMat);
    cone.position.set(lx, 0.65, 2.28);
    cone.rotation.x = 0.04;
    cone.visible = false;
    chassisGroup.add(cone);
    cones.push(cone);

    const spMat = new THREE.SpriteMaterial({ map: flareTex, color: 0xf0f9ff, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const sp = new THREE.Sprite(spMat);
    sp.position.set(lx, 0.65, 2.30);
    sp.scale.set(0.65, 0.42, 1);
    sp.visible = false;
    chassisGroup.add(sp);
    flares.push(sp);
  });
  return { spots, cones, flares, groundPool };
})();

function syncCarRigOffsets(carId) {
  const cfg = CAR_RIG_OFFSETS[carId] || CAR_RIG_OFFSETS.r33;
  const [hx, hy, hz] = cfg.hl;
  const [ex, ey, ez] = cfg.ex;
  const signs = [1, -1];
  for (let i = 0; i < 2; i++) {
    const lx = hx * signs[i];
    if (headLightRig.spots[i]) {
      headLightRig.spots[i].position.set(lx, hy, hz);
      headLightRig.spots[i].target.position.set(lx * 0.75, -0.45, hz + 24.0);
    }
    if (headLightRig.cones[i]) {
      headLightRig.cones[i].position.set(lx, hy, hz);
    }
    if (headLightRig.flares[i]) {
      headLightRig.flares[i].position.set(lx, hy, hz + 0.03);
    }
  }
  if (headLightRig.groundPool) {
    headLightRig.groundPool.position.set(0, 0.05, hz + 16.5);
  }
  if (typeof exhaustFlameMesh !== 'undefined') {
    exhaustFlameMesh.position.set(ex, ey, ez);
  }
}

// Procedural JDM Drift Coupe (High-detail fallback & selectable)
const jdmGroup = new THREE.Group();
