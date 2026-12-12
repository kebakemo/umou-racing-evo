'use strict';
// ============================================================
// 2. THREE.JS SCENE, LIGHTING & CONTAINER YARD MAP
// ============================================================
let powerMode = 'normal'; // 'normal' | 'eco' | 'ultra' (early-declared to prevent TDZ)
const canvas = document.getElementById('game-canvas');
const wrap = document.getElementById('canvas-wrap');
const renderer = createDrivingRenderer(canvas);
renderer.autoClear = false;
const isMobileLike = (window.innerWidth <= 960) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
function getNormalPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  if (!isMobileLike) return Math.min(dpr, 1.50);
  const maxDim = Math.max(window.innerWidth || 0, window.innerHeight || 0);
  return Math.min(dpr, maxDim >= 900 ? 1.25 : 1.15);
}
renderer.setPixelRatio(getNormalPixelRatio());
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.90;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88b0d8);
scene.fog = new THREE.FogExp2(0x88b0d8, 0.00085);

// ============================================================
// ATMOSPHERIC SKY DOME, DYNAMIC IBL, HEIGHT/AERIAL FOG & DAY/NIGHT
// ============================================================
let timeOfDay = 'day'; // 'day' | 'night'
const sunOffsetVec = new THREE.Vector3(-115, 118, 82);
const sunDirNorm = sunOffsetVec.clone().normalize();
const atmosUniforms = {
  uAtmosSunDir: { value: sunDirNorm.clone() },
  uAtmosScatterColor: { value: new THREE.Color(0x9ec8f0) },
  uAtmosHeightFalloff: { value: 0.011 },
  uAtmosBaseY: { value: -10.0 }
};
const skyUniforms = {
  uSunDir: { value: sunDirNorm.clone() },
  uDusk: {value:0.0}, uNightMix: { value: 0.0 },
  uTime: { value: 0.0 }
};

const skyDomeGeo = new THREE.SphereGeometry(880, 20, 12);
const skyDomeMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uSunDir;
    uniform float uDusk; uniform float uNightMix;
    uniform float uTime;
    varying vec3 vWorldDir;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float noise2(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    void main() {
      vec3 dir = normalize(vWorldDir);
      float y = clamp(dir.y, -0.2, 1.0);
      float up = clamp(dir.y, 0.0, 1.0);
      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);

      // Day Rayleigh + Mie scattering sky (balanced exposure Tokyo Bay daylight)
      vec3 dayZenith = vec3(0.18, 0.32, 0.50);
      vec3 dayMid = vec3(0.39, 0.53, 0.68);
      vec3 dayHorizon = vec3(0.68, 0.73, 0.78);
      vec3 dayCol = mix(dayHorizon, dayMid, pow(up, 0.48));
      dayCol = mix(dayCol, dayZenith, pow(up, 1.18));
      // Subtle warm sun scatter near solar azimuth
      dayCol += vec3(0.95, 0.80, 0.60) * pow(sunDot, 6.0) * 0.24 * (1.0 - up * 0.50);
      // Sun disc + corona
      dayCol += vec3(1.0, 0.94, 0.80) * pow(sunDot, 28.0) * 0.55;
      dayCol += vec3(1.0, 0.98, 0.92) * smoothstep(0.9985, 0.9996, sunDot) * 2.2;
      // Subtle high-altitude clouds
      if (dir.y > 0.03) {
        vec2 cuv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.004, uTime * 0.002);
        float cl = noise2(cuv) * 0.6 + noise2(cuv * 2.3) * 0.4;
        float cMask = smoothstep(0.54, 0.82, cl) * smoothstep(0.03, 0.22, dir.y);
        vec3 cCol = mix(vec3(0.92, 0.95, 0.99), vec3(1.0, 0.93, 0.84), pow(sunDot, 3.0) * 0.6);
        dayCol = mix(dayCol, cCol, cMask * 0.42);
      }
      if (y < 0.0) dayCol = mix(dayHorizon, vec3(0.28, 0.33, 0.38), clamp(-y * 5.0, 0.0, 1.0));

      // Night moonlit starry sky
      vec3 nightZenith = vec3(0.015, 0.028, 0.068);
      vec3 nightHorizon = vec3(0.06, 0.10, 0.17);
      vec3 nightCol = mix(nightHorizon, nightZenith, pow(up, 0.55));
      nightCol += vec3(0.32, 0.45, 0.70) * pow(sunDot, 10.0) * 0.22;
      nightCol += vec3(0.86, 0.92, 1.0) * smoothstep(0.9990, 0.9997, sunDot) * 1.65;
      if (dir.y > 0.05) {
        vec2 suv = floor((dir.xz / (dir.y + 0.35)) * 180.0);
        float st = hash21(suv);
        if (st > 0.993) {
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + st * 90.0);
          nightCol += vec3(0.85, 0.90, 1.0) * twinkle * smoothstep(0.05, 0.28, dir.y) * 0.9;
        }
      }
      if (y < 0.0) nightCol = mix(nightHorizon, vec3(0.02, 0.03, 0.05), clamp(-y * 5.0, 0.0, 1.0));

      if(uDusk>.1){
        vec3 sky = mix(vec3(.94,.40,.185),vec3(.048,.103,.22),pow(up,.42));
        vec2 st = dir.xz / (.11+up) * vec2(1.2,3.9) + vec2(uTime*.005,0.);
        float field=noise2(st)*.5 + noise2(st*2.06)*.28 + noise2(st*4.25)*.15 + noise2(st*8.1)*.07;
        float shade=smoothstep(.44,.71,field)*smoothstep(.0,.22,up);
        sky=mix(sky, mix(vec3(.72,.27,.155),vec3(.105,.094,.165),smoothstep(.41,.69,field)),shade*.87);
        sky+=vec3(1.,.52,.20)*(.42*pow(sunDot,6.)+1.7*pow(sunDot,130.));
        sky+=vec3(4.,2.5,1.5)*smoothstep(.99942,.9997,sunDot);
        dayCol=mix(sky,vec3(.21,.13,.12),smoothstep(.0,.12,-y));
      }
      gl_FragColor = vec4(mix(dayCol, nightCol, uNightMix), 1.0);
    }
  `
});
const skyDomeMesh = new THREE.Mesh(skyDomeGeo, skyDomeMat);
skyDomeMesh.frustumCulled = false;
skyDomeMesh.renderOrder = -10;
scene.add(skyDomeMesh);

let currentEnvTex = null, envTarget=null, dynTarget=null, envKey="";
let dynCubeRT = null, dynCubeCam = null, dynPmrem = null, dynEnvTex = null;
let dynEnvFrame = 0;
try {
  if (!renderer.overhead && typeof THREE.WebGLCubeRenderTarget === 'function' && typeof THREE.CubeCamera === 'function' && typeof THREE.PMREMGenerator === 'function') {
    dynCubeRT = new THREE.WebGLCubeRenderTarget(64, {
      format: THREE.RGBAFormat,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      encoding: THREE.sRGBEncoding
    });
    dynCubeCam = new THREE.CubeCamera(0.5, 1010, dynCubeRT);
    dynPmrem = new THREE.PMREMGenerator(renderer);
    dynPmrem.compileCubemapShader();
  }
} catch (e) { console.warn('DynCubeCam skipped:', e); dynCubeRT = null; dynCubeCam = null; dynPmrem = null; }
function rebuildEnvMap(modeOrBool) {
  try {
    if (renderer.overhead || typeof THREE.PMREMGenerator !== 'function') return;
    const mode = modeOrBool === 'studio' ? 'studio' : (modeOrBool === true || modeOrBool === 'night' ? 'night' : 'day');
    const isNight = mode === 'night';
    const key = mode + timeOfDay;
    if(envKey===key && currentEnvTex){scene.environment=currentEnvTex;return;}
    const ec = document.createElement('canvas');
    ec.width = 512; ec.height = 256;
    const ectx = ec.getContext('2d');
    const skyG = ectx.createLinearGradient(0, 0, 0, 256);
    if (mode === 'studio') {
      // High-contrast automotive studio softbox strips & dark floor for sharp clearcoat body lines
      skyG.addColorStop(0.00, '#1e2632');
      skyG.addColorStop(0.24, '#333e4d');
      skyG.addColorStop(0.47, '#d8dfe8');
      skyG.addColorStop(0.50, '#f4f6f9');
      skyG.addColorStop(0.52, '#222934');
      skyG.addColorStop(1.00, '#0c1016');
      ectx.fillStyle = skyG; ectx.fillRect(0, 0, 512, 256);
      // Crisp overhead & side softbox light strips
      ectx.fillStyle = 'rgba(255,255,255,0.98)';
      ectx.fillRect(42, 24, 175, 22);
      ectx.fillRect(285, 24, 175, 22);
      ectx.fillRect(110, 68, 290, 12);
      ectx.fillStyle = 'rgba(226,238,255,0.85)';
      ectx.fillRect(16, 98, 72, 16);
      ectx.fillRect(420, 98, 72, 16);
    } else if (isNight) {
      skyG.addColorStop(0.00, '#050a18');
      skyG.addColorStop(0.30, '#101e36');
      skyG.addColorStop(0.47, '#223654');
      skyG.addColorStop(0.50, '#334663');
      skyG.addColorStop(0.53, '#0e131b');
      skyG.addColorStop(1.00, '#04060a');
      ectx.fillStyle = skyG; ectx.fillRect(0, 0, 512, 256);
      const moonG = ectx.createRadialGradient(380, 76, 4, 380, 76, 68);
      moonG.addColorStop(0, 'rgba(215,232,255,0.92)'); moonG.addColorStop(0.5, 'rgba(110,150,220,0.28)'); moonG.addColorStop(1, 'rgba(110,150,220,0)');
      ectx.fillStyle = moonG; ectx.fillRect(280, 0, 232, 192);
    } else {
      skyG.addColorStop(0.00, '#0d2547');
      skyG.addColorStop(0.28, '#2b5c8f');
      skyG.addColorStop(0.47, timeOfDay==='sunset'?'#ffa760':'#8ab4d8');
      skyG.addColorStop(0.50, '#b8d2e8');
      skyG.addColorStop(0.52, '#161b22');
      skyG.addColorStop(1.00, '#07090d');
      ectx.fillStyle = skyG; ectx.fillRect(0, 0, 512, 256);
      const sunG = ectx.createRadialGradient(128, 102, 6, 128, 102, 86);
      sunG.addColorStop(0, 'rgba(255,240,205,1.0)'); sunG.addColorStop(0.38, 'rgba(245,165,95,0.50)'); sunG.addColorStop(1, 'rgba(245,165,95,0)');
      ectx.fillStyle = sunG; ectx.fillRect(0, 0, 280, 192);
      ectx.fillStyle = 'rgba(255,250,240,0.45)';
      ectx.fillRect(290, 56, 160, 16);
    }
    const eqTex = new THREE.CanvasTexture(ec);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding) eqTex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const next = pmrem.fromEquirectangular(eqTex);
    if(envTarget)envTarget.dispose();
    envTarget=next; envKey=key;
    const newEnv=next.texture;
    currentEnvTex = newEnv;
    scene.environment = newEnv;
    eqTex.dispose();
    pmrem.dispose();
  } catch (e) { console.warn('EnvMap init skipped:', e); }
}
rebuildEnvMap(false);

// Height-Based Valley Mist & Sun-Directional Aerial Layer (safe across all WebGL1/WebGL2 GPUs)
const valleyMistMat = new THREE.ShaderMaterial({
  uniforms: {
    uSunDir: atmosUniforms.uAtmosSunDir,
    uFogColor: { value: new THREE.Color(0x88b0d8) },
    uScatterColor: atmosUniforms.uAtmosScatterColor,
    uNightMix: { value: 0.0 }
  },
  transparent: true,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
  vertexShader: `
    varying vec3 vWPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;
    uniform vec3 uScatterColor;
    uniform float uDusk; uniform float uNightMix;
    varying vec3 vWPos;
    void main() {
      float dist = length(vWPos.xz - cameraPosition.xz);
      float distMask = smoothstep(55.0, 480.0, dist) * (1.0 - smoothstep(620.0, 880.0, dist));
      vec3 ray = normalize(vWPos - cameraPosition);
      float sunAmt = pow(max(dot(ray, normalize(uSunDir)), 0.0), 5.0);
      vec3 col = mix(uFogColor, uScatterColor, clamp(sunAmt * 0.55, 0.0, 0.55));
      float alpha = distMask * mix(0.14, 0.16, uNightMix);
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const valleyMistMesh = new THREE.Mesh(new THREE.RingGeometry(40, 880, 28, 1), valleyMistMat);
valleyMistMesh.rotation.x = -Math.PI / 2;
valleyMistMesh.position.y = -4.0;
valleyMistMesh.renderOrder = 1;
valleyMistMesh.frustumCulled = false;
scene.add(valleyMistMesh);

function patchSceneMaterialsForAtmos() {
  const isNight = timeOfDay === 'night';
  valleyMistMat.uniforms.uNightMix.value = isNight ? 1.0 : 0.0;
  valleyMistMat.uniforms.uFogColor.value.copy(scene.fog.color);
}

const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 950);
function freezeStaticGroup(grp, skipRootSet) {
  if (!grp) return;
  grp.traverse((obj) => {
    if (skipRootSet && skipRootSet.has(obj)) return;
    if (obj.isMesh || obj.isInstancedMesh) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });
}
const docksWorldGroup = new THREE.Group();
scene.add(docksWorldGroup);
const circuitWorldGroup = new THREE.Group();
circuitWorldGroup.visible = false;
scene.add(circuitWorldGroup);
const tougeWorldGroup = new THREE.Group();
tougeWorldGroup.visible = false;
scene.add(tougeWorldGroup);

const corkscrewWorldGroup = new THREE.Group();
corkscrewWorldGroup.visible = false;
scene.add(corkscrewWorldGroup);

// Dedicated White Infinity Showcase Studio + Rotating Turntable (for Main Menu & Car Setting)
const showcaseWorldGroup = new THREE.Group();
showcaseWorldGroup.visible = false;
scene.add(showcaseWorldGroup);
const showcaseTurntable = new THREE.Group();
{
  const studioFloorMat = new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.31, metalness: 0.03 });
  const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(32, 48), studioFloorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.y = -0.042;
  studioFloor.receiveShadow = true;
  showcaseWorldGroup.add(studioFloor);

  const coveWallMat = new THREE.MeshStandardMaterial({ color: 0x253147, roughness: 0.66, metalness: 0.02, side: THREE.BackSide });
  const coveWall = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 26, 36, 1, true), coveWallMat);
  coveWall.position.y = 12.5;
  showcaseWorldGroup.add(coveWall);

  // Overhead softbox panels for crisp clearcoat highlights
  const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  [-4.5, 0, 4.5].forEach((sx) => {
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 11), softboxMat);
    sb.rotation.x = Math.PI / 2;
    sb.position.set(sx, 8.8, 0);
    showcaseWorldGroup.add(sb);
  });

  // Rotating Turntable under the car
  const ttTopMat = new THREE.MeshStandardMaterial({ color: 0x333d4e, roughness: 0.22, metalness: 0.14 });
  const ttBase = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.24, 0.042, 48), ttTopMat);
  ttBase.position.y = -0.021;
  ttBase.receiveShadow = true;
  const ttRim = new THREE.Mesh(new THREE.TorusGeometry(3.18, 0.026, 10, 48), new THREE.MeshStandardMaterial({ color: 0xf55527, roughness: 0.20, metalness: 0.85 }));
  ttRim.rotation.x = Math.PI / 2;
  ttRim.position.y = -0.002;
  const ttStripeMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a) => {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.45), ttStripeMat);
    mark.position.set(Math.sin(a) * 2.85, 0.001, Math.cos(a) * 2.85);
    mark.rotation.y = a;
    showcaseTurntable.add(mark);
  });
  showcaseTurntable.add(ttBase, ttRim);
  showcaseWorldGroup.add(showcaseTurntable);
}
let activeWorld = 'docks'; // 'docks' | 'circuit' | 'touge' | 'nring' 

function handleResize() {
  const w = wrap.clientWidth || window.innerWidth;
  const h = wrap.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  if (typeof resizePostFX === 'function') resizePostFX();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const hudScale = THREE.MathUtils.clamp(Math.min(w / 1280, h / 760), 0.65, 1.18);
  if (document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
    document.documentElement.style.setProperty('--hud-scale', hudScale.toFixed(3));
  }
}
window.addEventListener('resize', handleResize);

// ============================================================
// POST-PROCESSING: HDR BLOOM + TUNNEL EYE ADAPTATION + SPEED BLUR
// ============================================================
let postFxReady = false;
let postFxUseHalfFloat = false;
let sceneRT = null, brightRT = null, blurHRT = null, blurVRT = null;
let postScene = null, postCamera = null, postQuad = null;
let brightMat = null, blurMat = null, compositeMat = null;
let eyeAdaptOffset = 0.0;
const _postDrawSize = new THREE.Vector2();

function initPostFX() {
  try {
    const isWgl2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
    const hasHalfFloat = isWgl2
      ? !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'))
      : !!(renderer.extensions.get('OES_texture_half_float') && renderer.extensions.get('OES_texture_half_float_linear'));
    postFxUseHalfFloat = hasHalfFloat;
    const rtType = hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

    renderer.getDrawingBufferSize(_postDrawSize);
    const bw = Math.max(2, Math.floor(_postDrawSize.x));
    const bh = Math.max(2, Math.floor(_postDrawSize.y));
    const qw = Math.max(2, Math.floor(bw / 4));
    const qh = Math.max(2, Math.floor(bh / 4));

    sceneRT = new THREE.WebGLRenderTarget(bw, bh, {
      type: rtType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    const bloomOpts = {
      type: rtType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false
    };
    brightRT = new THREE.WebGLRenderTarget(qw, qh, bloomOpts);
    blurHRT = new THREE.WebGLRenderTarget(qw, qh, bloomOpts);
    blurVRT = new THREE.WebGLRenderTarget(qw, qh, bloomOpts);

    const postVert = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;
    brightMat = new THREE.ShaderMaterial({
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uThreshold: { value: hasHalfFloat ? 1.12 : 0.88 }
      },
      vertexShader: postVert,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uThreshold;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float soft = smoothstep(uThreshold * 0.75, uThreshold * 1.35, lum);
          vec3 outCol = c * soft * max(0.0, lum - uThreshold * 0.65) / max(lum, 0.0001);
          gl_FragColor = vec4(min(outCol, vec3(6.0)), 1.0);
        }
      `
    });
    blurMat = new THREE.ShaderMaterial({
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uTexelDir: { value: new THREE.Vector2(1.0 / qw, 0.0) }
      },
      vertexShader: postVert,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexelDir;
        varying vec2 vUv;
        void main() {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += texture2D(tDiffuse, vUv + uTexelDir * 1.384615).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv - uTexelDir * 1.384615).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv + uTexelDir * 3.230769).rgb * 0.070270;
          sum += texture2D(tDiffuse, vUv - uTexelDir * 3.230769).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }
      `
    });
    compositeMat = new THREE.ShaderMaterial({
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        uExposure: { value: 1.0 },
        uBloomStrength: { value: 0.42 },
        uSpeedBlur: { value: 0.0 },
        uTexelSize: { value: new THREE.Vector2(1.0 / 1280.0, 1.0 / 720.0) },
        uGradeMix: { value: 1.0 },
        uContrast: { value: 0.25 },
        uSaturation: { value: 0.94 },
        uShadowTint: { value: new THREE.Vector3(-0.002, -0.002, 0.001) },
        uMidTint: { value: new THREE.Vector3(0.002, 0.001, -0.001) },
        uHighlightTint: { value: new THREE.Vector3(0.014, 0.008, -0.004) },
        uVignette: { value: 0.18 },
        uGrain: { value: 0.008 },
        uTime: { value: 0.0 }
      },
      vertexShader: postVert,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform float uExposure;
        uniform float uBloomStrength;
        uniform float uSpeedBlur;
        uniform vec2 uTexelSize;
        uniform float uGradeMix;
        uniform float uContrast;
        uniform float uSaturation;
        uniform vec3 uShadowTint;
        uniform vec3 uMidTint;
        uniform vec3 uHighlightTint;
        uniform float uVignette;
        uniform float uGrain;
        uniform float uTime;
        varying vec2 vUv;
        vec3 acesFilm(vec3 x) {
          float a = 2.51;
          float b = 0.03;
          float c = 2.43;
          float d = 0.59;
          float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }
        void main() {
          vec3 hdr = texture2D(tDiffuse, vUv).rgb;
          // Lightweight FXAA-style edge anti-aliasing on offscreen HDR buffer
          vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-uTexelSize.x, -uTexelSize.y)).rgb;
          vec3 rgbNE = texture2D(tDiffuse, vUv + vec2( uTexelSize.x, -uTexelSize.y)).rgb;
          vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-uTexelSize.x,  uTexelSize.y)).rgb;
          vec3 rgbSW2 = texture2D(tDiffuse, vUv + vec2( uTexelSize.x,  uTexelSize.y)).rgb;
          const vec3 lumaW = vec3(0.299, 0.587, 0.114);
          float lumaM  = dot(hdr, lumaW);
          float lumaNW = dot(rgbNW, lumaW);
          float lumaNE = dot(rgbNE, lumaW);
          float lumaSW = dot(rgbSW, lumaW);
          float lumaSE = dot(rgbSW2, lumaW);
          float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
          float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
          if ((lumaMax - lumaMin) > max(0.04, lumaMax * 0.10)) {
            vec2 dir = vec2(-((lumaNW + lumaNE) - (lumaSW + lumaSE)), ((lumaNW + lumaSW) - (lumaNE + lumaSE)));
            float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
            float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
            dir = clamp(dir * rcpDirMin, vec2(-3.5), vec2(3.5)) * uTexelSize;
            vec3 rgbA = 0.5 * (texture2D(tDiffuse, vUv + dir * -0.1667).rgb + texture2D(tDiffuse, vUv + dir * 0.1667).rgb);
            vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tDiffuse, vUv + dir * -0.5).rgb + texture2D(tDiffuse, vUv + dir * 0.5).rgb);
            float lumaB = dot(rgbB, lumaW);
            hdr = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
          }
          if (uSpeedBlur > 0.0005) {
            vec2 toCenter = vec2(0.5) - vUv;
            float dist = length(toCenter) * 1.4142;
            float edgeMask = smoothstep(0.32, 0.95, dist);
            vec2 stepUv = toCenter * (uSpeedBlur * edgeMask);
            vec3 blurAcc = hdr;
            blurAcc += texture2D(tDiffuse, vUv + stepUv * 0.25).rgb;
            blurAcc += texture2D(tDiffuse, vUv + stepUv * 0.50).rgb;
            blurAcc += texture2D(tDiffuse, vUv + stepUv * 0.75).rgb;
            blurAcc += texture2D(tDiffuse, vUv + stepUv * 1.00).rgb;
            hdr = mix(hdr, blurAcc * 0.2, edgeMask * 0.72);
          }
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          vec3 col = (hdr + bloom * uBloomStrength) * uExposure;
          vec3 mapped = acesFilm(col);
          if (uGradeMix > 0.001) {
            float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
            float wShadow = pow(1.0 - smoothstep(0.0, 0.55, luma), 1.4);
            float wHigh = pow(smoothstep(0.35, 1.0, luma), 1.4);
            float wMid = clamp(1.0 - wShadow - wHigh, 0.0, 1.0);
            vec3 graded = mapped + uShadowTint * wShadow + uMidTint * wMid + uHighlightTint * wHigh;
            graded = clamp(graded, 0.0, 1.0);
            float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
            graded = mix(vec3(gLuma), graded, uSaturation);
            graded = mix(graded, smoothstep(0.0, 1.0, graded), uContrast);
            float rDist = length(vUv - vec2(0.5)) * 1.4142;
            float vig = 1.0 - smoothstep(0.46, 1.24, rDist) * uVignette;
            graded *= vig;
            if (uGrain > 0.0001) {
              float rnd = fract(sin(dot(vUv * 1024.0 + vec2(uTime * 17.3, uTime * 31.7), vec2(12.9898, 78.233))) * 43758.5453);
              graded += (rnd - 0.5) * uGrain;
            }
            mapped = mix(mapped, clamp(graded, 0.0, 1.0), uGradeMix);
          }
          gl_FragColor = vec4(mapped, 1.0);
        }
      `
    });

    postScene = new THREE.Scene();
    postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postQuad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), compositeMat);
    postQuad.frustumCulled = false;
    postScene.add(postQuad);
    postFxReady = true;
  } catch (err) {
    postFxReady = false;
  }
}
if (!renderer.overhead) initPostFX();
reportBootProgress(14, renderer.overhead ? '2D 軽量表示の準備完了' : 'WebGL / HDRパイプライン構築完了', postFxReady ? (postFxUseHalfFloat ? 'HalfFloat HDR Bloom + 3帯域カラグレ有効' : 'LDR Bloom + 3帯域カラグレ有効') : '標準レンダラーで続行', 'STEP 02/10');

function resizePostFX() {
  if (!postFxReady || !sceneRT) return;
  renderer.getDrawingBufferSize(_postDrawSize);
  const bw = Math.max(2, Math.floor(_postDrawSize.x));
  const bh = Math.max(2, Math.floor(_postDrawSize.y));
  const qw = Math.max(2, Math.floor(bw / 4));
  const qh = Math.max(2, Math.floor(bh / 4));
  sceneRT.setSize(bw, bh);
  brightRT.setSize(qw, qh);
  blurHRT.setSize(qw, qh);
  blurVRT.setSize(qw, qh);
}

handleResize();

// Lighting (Crisp Daytime / Moonlit Night with high-density car-centric shadows)
const hemiLight = new THREE.HemisphereLight(0x9aa9b8, 0x1a1e24, 0.33);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
sunLight.position.copy(sunOffsetVec);
sunLight.castShadow = true;
const SHADOW_RES = isMobileLike ? 1024 : 1536;
sunLight.shadow.mapSize.width = SHADOW_RES;
sunLight.shadow.mapSize.height = SHADOW_RES;
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 290;
const d = isMobileLike ? 56 : 85;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.065;
sunLight.shadow.radius = 1.0;
scene.add(sunLight);
scene.add(sunLight.target);
const _sunUp = new THREE.Vector3(0, 1, 0);
const _sunRight = new THREE.Vector3();
const _sunOrthoUp = new THREE.Vector3();
const _sunFwd = new THREE.Vector3();

// Procedural Asphalt Texture
