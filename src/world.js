import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);
const ROOT_Y = -1.24;
const WORLD_W = 10.36;
const WORLD_H = 10.6;
const ITEM_IDS = ['star', 'flame', 'heart', 'key', 'bell', 'snowflake', 'gift'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function mergeRigidMeshes(container, skip) {
  container.updateWorldMatrix(true, true);
  const toLocal = new THREE.Matrix4().copy(container.matrixWorld).invert();
  const buckets = new Map();
  const visit = (node) => {
    if (skip && skip.has(node)) return;
    if (node !== container && node.isMesh && !node.isInstancedMesh) {
      const material = node.material;
      if (!material || Array.isArray(material) || node.userData.dynamic) return;
      const attrs = Object.keys(node.geometry.attributes).sort().join(',');
      const key = `${material.uuid}|${node.castShadow ? 1 : 0}${node.receiveShadow ? 1 : 0}|${node.renderOrder}|${attrs}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { material, cast: node.castShadow, receive: node.receiveShadow, order: node.renderOrder, meshes: [] };
        buckets.set(key, bucket);
      }
      bucket.meshes.push(node);
      return;
    }
    for (let i = 0; i < node.children.length; i += 1) visit(node.children[i]);
  };
  visit(container);
  buckets.forEach((bucket) => {
    if (bucket.meshes.length < 2) return;
    const parts = bucket.meshes.map((mesh) => {
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (geo.groups.length) geo.clearGroups();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
      return geo;
    });
    const merged = mergeGeometries(parts, false);
    parts.forEach((geo) => geo.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.renderOrder = bucket.order;
    bucket.meshes.forEach((old) => old.removeFromParent());
    container.add(mesh);
  });
}

function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const f = Math.min(1, r / 4.55);
  let y = 0.06 * (1 - f * f);
  y += 0.46 * Math.exp(-(((x + 2.35) ** 2 + (z + 1.7) ** 2) / 1.55));
  y += 0.3 * Math.exp(-(((x - 2.45) ** 2 + (z + 1.85) ** 2) / 1.35));
  y += 0.026 * Math.sin(x * 2.7 + 0.4) * Math.cos(z * 2.4 - 0.3);
  y -= 0.34 * Math.pow(f, 3.2);
  return y;
}

function makeMesh(parent, geometry, material, x = 0, y = 0, z = 0, opts = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  if (opts.scale !== undefined) mesh.scale.setScalar(opts.scale);
  if (opts.stretch) mesh.scale.set(opts.stretch[0], opts.stretch[1], opts.stretch[2]);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  parent.add(mesh);
  return mesh;
}

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function softTexture(size, stops) {
  const c = canvasOf(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([offset, color]) => g.addColorStop(offset, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodTexture() {
  const c = canvasOf(1024, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(77);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#5a3725');
  g.addColorStop(0.45, '#472a1b');
  g.addColorStop(1, '#3a2016');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);

  for (let i = 0; i < 86; i += 1) {
    const y0 = rand() * 256;
    const amp = 1 + rand() * 7;
    const freq = 1 + Math.floor(rand() * 3);
    const phase = rand() * TAU;
    ctx.beginPath();
    for (let x = 0; x <= 1024; x += 8) {
      const t = (x / 1024) * TAU;
      const y = y0 + Math.sin(t * freq + phase) * amp + Math.sin(t * (freq + 2) + phase * 1.7) * amp * 0.35;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rand() > 0.48 ? `rgba(22, 10, 6, ${0.1 + rand() * 0.24})` : `rgba(160, 108, 70, ${0.06 + rand() * 0.14})`;
    ctx.lineWidth = 0.7 + rand() * 2.2;
    ctx.stroke();
  }

  for (let i = 0; i < 5; i += 1) {
    const kx = rand() * 1024;
    const ky = 40 + rand() * 176;
    for (let r = 1; r <= 4; r += 1) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, 8 * r, 3.2 * r, 0.3, 0, TAU);
      ctx.strokeStyle = `rgba(20, 9, 5, ${0.2 - r * 0.035})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePlaqueCanvas() {
  const c = canvasOf(1024, 240);
  return c;
}

function drawPlaque(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(45, 27, 14, 0.9)';
  ctx.font = 'italic 500 112px "Fraunces Variable", Georgia, serif';
  ctx.fillText('for you, always', 512, 124);

  const star = (cx, cy, r) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.34;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = 'rgba(45, 27, 14, 0.68)';
  star(120, 120, 22);
  star(904, 120, 22);
  ctx.font = '600 34px "Karla Variable", sans-serif';
  ctx.fillStyle = 'rgba(45, 27, 14, 0.46)';
  ctx.fillText('A LITTLE CHRISTMAS', 512, 30);
}

export function createWorld(canvas, handlers = {}) {
  const onPick = handlers.onPick || (() => {});
  const onHover = handlers.onHover || (() => {});
  const onWind = handlers.onWind || (() => {});
  const onWhoosh = handlers.onWhoosh || (() => {});

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pixelCap = coarse ? 1.5 : 1.35;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 160);
  camera.position.set(0, 1.0, 27);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xa9d5df, 0x2a3b34, 0.78);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight(0xd9ebff, 1.95);
  moon.position.set(-7, 11, 8);
  moon.castShadow = true;
  const shadowRes = coarse ? 1024 : 1280;
  moon.shadow.mapSize.set(shadowRes, shadowRes);
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 34;
  moon.shadow.camera.left = -6.8;
  moon.shadow.camera.right = 6.8;
  moon.shadow.camera.top = 7.2;
  moon.shadow.camera.bottom = -5.4;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.03;

  const warmRim = new THREE.DirectionalLight(0xffbf7c, 0.62);
  warmRim.position.set(6, 4.5, -5.5);
  scene.add(warmRim);

  const ambient = new THREE.AmbientLight(0x28423f, 0.32);
  scene.add(ambient);

  const root = new THREE.Group();
  root.position.y = ROOT_Y;
  root.add(moon);
  root.add(moon.target);
  scene.add(root);
  const orbit = new THREE.Group();
  root.add(orbit);

  const glowTexture = softTexture(128, [
    [0, 'rgba(255,255,255,1)'],
    [0.22, 'rgba(255,255,255,0.72)'],
    [0.55, 'rgba(255,255,255,0.2)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const smokeTexture = softTexture(96, [
    [0, 'rgba(255,255,255,0.55)'],
    [0.5, 'rgba(255,255,255,0.22)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const heartTexture = softTexture(128, [
    [0, 'rgba(255,255,255,1)'],
    [0.35, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ]);

  const woodTexture = makeWoodTexture();
  woodTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const plaqueCanvas = makePlaqueCanvas();
  const plaqueTexture = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTexture.colorSpace = THREE.SRGBColorSpace;
  plaqueTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  drawPlaque(plaqueCanvas);
  plaqueTexture.needsUpdate = true;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      drawPlaque(plaqueCanvas);
      plaqueTexture.needsUpdate = true;
    });
  }
  const plaqueFonts = ['italic 500 112px "Fraunces Variable"', '600 34px "Karla Variable"'];
  if (document.fonts && document.fonts.load) {
    Promise.all(plaqueFonts.map((f) => document.fonts.load(f).catch(() => null))).then(() => {
      drawPlaque(plaqueCanvas);
      plaqueTexture.needsUpdate = true;
    });
  }

  const M = {
    snow: new THREE.MeshStandardMaterial({ color: 0xf1ebde, roughness: 0.94, metalness: 0 }),
    snowBright: new THREE.MeshStandardMaterial({ color: 0xf8f4ea, roughness: 0.9, metalness: 0 }),
    snowShade: new THREE.MeshStandardMaterial({ color: 0xdde6e2, roughness: 0.92, metalness: 0 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x3e251a, roughness: 0.78, metalness: 0.02 }),
    woodWarm: new THREE.MeshStandardMaterial({ color: 0x75502f, roughness: 0.8, metalness: 0.02 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4c3222, roughness: 0.95, metalness: 0 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x7d2a28, roughness: 0.86, metalness: 0.02 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xe7dcc6, roughness: 0.9, metalness: 0 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x737a76, roughness: 0.94, metalness: 0.02 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x545d5a, roughness: 0.94, metalness: 0.02 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9ab5f, metalness: 0.88, roughness: 0.26, envMapIntensity: 1.6 }),
    brassDark: new THREE.MeshStandardMaterial({ color: 0x8a693c, metalness: 0.8, roughness: 0.36, envMapIntensity: 1.2 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x1f2c2b, metalness: 0.42, roughness: 0.52 }),
    berry: new THREE.MeshStandardMaterial({ color: 0xa9342e, roughness: 0.5, metalness: 0.04 }),
    ice: new THREE.MeshStandardMaterial({ color: 0x6babb5, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.94, emissive: 0x12373d, emissiveIntensity: 0.28, envMapIntensity: 1.3 }),
    window: new THREE.MeshBasicMaterial({ color: 0xffc46c, toneMapped: false }),
    windowSoft: new THREE.MeshBasicMaterial({ color: 0xffd58f, toneMapped: false }),
    coal: new THREE.MeshStandardMaterial({ color: 0x191d1c, roughness: 0.85, metalness: 0.05 }),
    carrot: new THREE.MeshStandardMaterial({ color: 0xdd7b35, roughness: 0.78, metalness: 0 }),
    pine: [
      new THREE.MeshStandardMaterial({ color: 0x143d31, roughness: 0.92, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x194738, roughness: 0.92, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x1e5140, roughness: 0.92, metalness: 0, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x245a47, roughness: 0.92, metalness: 0, flatShading: true }),
    ],
    snowFlat: new THREE.MeshStandardMaterial({ color: 0xf5f0e5, roughness: 0.95, metalness: 0, flatShading: true }),
    iceSickle: new THREE.MeshStandardMaterial({ color: 0xd3ebec, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86 }),
  };
  M.stone.side = THREE.FrontSide;

  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTexture, transparent: true, toneMapped: false, depthWrite: false });

  const baseProfile = [
    [3.22, -4.02], [3.55, -4.06], [3.76, -3.98], [3.88, -3.82], [4.02, -3.66],
    [4.13, -3.46], [4.12, -3.28], [3.95, -3.1], [3.64, -2.92], [3.46, -2.7],
    [3.45, -2.5], [3.6, -2.28], [3.86, -2.04], [4.12, -1.76], [4.3, -1.46],
    [4.4, -1.16], [4.48, -0.96], [4.6, -0.8], [4.68, -0.72],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const woodBaseMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
  const baseGroup = new THREE.Group();
  orbit.add(baseGroup);

  const baseLathe = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 112), woodBaseMat);
  baseLathe.castShadow = true;
  baseLathe.receiveShadow = true;
  baseGroup.add(baseLathe);

  const bottomCap = new THREE.Mesh(new THREE.CircleGeometry(3.55, 56), M.woodDark);
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.y = -4.055;
  baseGroup.add(bottomCap);

  const ringGeo = (radius, tube) => new THREE.TorusGeometry(radius, tube, 12, 128);
  const addRing = (radius, tube, y) => {
    const ring = new THREE.Mesh(ringGeo(radius, tube), M.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ring.castShadow = true;
    ring.receiveShadow = true;
    baseGroup.add(ring);
    return ring;
  };
  addRing(4.75, 0.105, -0.62);
  addRing(4.31, 0.036, -1.42);
  addRing(3.485, 0.048, -2.62);
  addRing(3.83, 0.062, -3.9);

  const plaqueBack = new THREE.Mesh(
    new THREE.CylinderGeometry(4.465, 4.465, 0.6, 32, 1, true, -0.275, 0.55),
    M.brassDark
  );
  plaqueBack.position.y = -1.08;
  plaqueBack.castShadow = true;
  baseGroup.add(plaqueBack);

  const plaqueFace = new THREE.Mesh(
    new THREE.CylinderGeometry(4.482, 4.482, 0.5, 32, 1, true, -0.238, 0.476),
    M.brass
  );
  plaqueFace.position.y = -1.08;
  baseGroup.add(plaqueFace);

  const plaqueText = new THREE.Mesh(
    new THREE.CylinderGeometry(4.488, 4.488, 0.45, 32, 1, true, -0.238, 0.476),
    plaqueMat
  );
  plaqueText.position.y = -1.08;
  plaqueText.renderOrder = 2;
  baseGroup.add(plaqueText);

  for (const side of [-1, 1]) {
    for (const dy of [-0.2, 0.2]) {
      const theta = side * 0.205;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), M.brass);
      stud.position.set(Math.sin(theta) * 4.495, -1.08 + dy, Math.cos(theta) * 4.495);
      baseGroup.add(stud);
    }
  }

  const rimPoints = [
    new THREE.Vector2(4.77, -0.63),
    new THREE.Vector2(4.71, -0.52),
    new THREE.Vector2(4.635, -0.41),
    new THREE.Vector2(4.56, -0.32),
  ];
  const snowRimMat = M.snow.clone();
  snowRimMat.side = THREE.DoubleSide;
  const snowRim = new THREE.Mesh(new THREE.LatheGeometry(rimPoints, 112), snowRimMat);
  snowRim.receiveShadow = true;
  orbit.add(snowRim);

  const groundRings = 48;
  const groundSegs = 128;
  const groundRadius = 4.56;
  const groundPositions = [0, groundHeight(0, 0), 0];
  const groundIndices = [];
  for (let r = 1; r <= groundRings; r += 1) {
    const rad = (r / groundRings) * groundRadius;
    for (let s = 0; s < groundSegs; s += 1) {
      const a = (s / groundSegs) * TAU;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      groundPositions.push(x, groundHeight(x, z), z);
    }
  }
  for (let s = 0; s < groundSegs; s += 1) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % groundSegs);
    groundIndices.push(0, b, a);
  }
  for (let r = 1; r < groundRings; r += 1) {
    const row = 1 + (r - 1) * groundSegs;
    const next = row + groundSegs;
    for (let s = 0; s < groundSegs; s += 1) {
      const s2 = (s + 1) % groundSegs;
      const a = row + s;
      const b = row + s2;
      const c = next + s;
      const d = next + s2;
      groundIndices.push(a, b, d, a, d, c);
    }
  }
  const groundGeo = new THREE.BufferGeometry();
  groundGeo.setAttribute('position', new THREE.Float32BufferAttribute(groundPositions, 3));
  groundGeo.setIndex(groundIndices);
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, M.snow);
  ground.receiveShadow = true;
  orbit.add(ground);

  const glassGeo = new THREE.SphereGeometry(5.1, 64, 48);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4eee8,
    transparent: true,
    opacity: 0.075,
    roughness: 0.025,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.1,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const glassShell = new THREE.Mesh(glassGeo, glassMat);
  glassShell.position.set(0, 1.4, 0);
  glassShell.renderOrder = 30;
  glassShell.castShadow = false;
  glassShell.receiveShadow = false;
  orbit.add(glassShell);

  const glassRimMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uCool: { value: new THREE.Color(0xbfe9e2) },
      uWarm: { value: new THREE.Color(0xffd79b) },
      uKeyA: { value: new THREE.Vector3(-0.48, 0.43, 0.77).normalize() },
      uKeyB: { value: new THREE.Vector3(0.52, -0.04, 0.85).normalize() },
    },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vW = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uCool;
      uniform vec3 uWarm;
      uniform vec3 uKeyA;
      uniform vec3 uKeyB;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vec3 n = normalize(vN);
        vec3 wn = normalize(vW);
        vec3 v = normalize(vV);
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.1);
        float a1 = pow(max(dot(wn, normalize(uKeyA)), 0.0), 190.0);
        float a2 = pow(max(dot(wn, normalize(uKeyA)), 0.0), 18.0);
        float b1 = pow(max(dot(wn, normalize(uKeyB)), 0.0), 110.0);
        float b2 = pow(max(dot(wn, normalize(uKeyB)), 0.0), 12.0);
        vec3 col = uCool * rim * 0.6 + uWarm * a1 * 1.25 + uWarm * a2 * 0.2 + vec3(1.0, 0.975, 0.94) * b1 * 0.72 + uWarm * b2 * 0.07;
        float alpha = clamp(rim * 0.5 + a1 + a2 * 0.28 + b1 * 0.7 + b2 * 0.12, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const glassRim = new THREE.Mesh(glassGeo, glassRimMat);
  glassRim.position.copy(glassShell.position);
  glassRim.renderOrder = 31;
  orbit.add(glassRim);
  root.updateMatrixWorld(true);

  function addGlow(parent, color, opacity, sx, sy, x, y, z) {
    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(sx, sy, 1);
    sprite.position.set(x, y, z);
    sprite.renderOrder = 4;
    parent.add(sprite);
    return sprite;
  }

  function makeWindowShape(half, straight, arch) {
    const s = new THREE.Shape();
    s.moveTo(-half, 0);
    s.lineTo(half, 0);
    s.lineTo(half, straight);
    s.absarc(0, straight, arch, 0, Math.PI, false);
    s.lineTo(-half, straight);
    s.closePath();
    return s;
  }

  const cabin = new THREE.Group();
  cabin.position.set(-0.95, groundHeight(-0.95, -1.22) + 0.015, -1.22);
  cabin.rotation.y = 0.24;
  orbit.add(cabin);

  const wallTop = 1.14;
  const gableH = 0.82;
  const gableHalf = 0.975;

  makeMesh(cabin, new THREE.BoxGeometry(1.98, 0.24, 1.64), M.stone, 0, 0.07, 0);
  makeMesh(cabin, new THREE.BoxGeometry(1.7, 1.0, 1.38), M.cream, 0, 0.64, 0);

  const doorMat = new THREE.MeshStandardMaterial({ color: 0x21483b, roughness: 0.72, metalness: 0.02 });
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x1b4a37, roughness: 0.9, metalness: 0 });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      makeMesh(cabin, new THREE.BoxGeometry(0.09, 1.04, 0.09), M.woodDark, sx * 0.83, 0.64, sz * 0.68);
    }
  }
  makeMesh(cabin, new THREE.BoxGeometry(1.78, 0.085, 0.085), M.woodDark, 0, 1.13, 0.7);
  makeMesh(cabin, new THREE.BoxGeometry(1.78, 0.085, 0.085), M.woodDark, 0, 1.13, -0.7);
  makeMesh(cabin, new THREE.BoxGeometry(0.085, 0.085, 1.44), M.woodDark, 0.84, 1.13, 0);
  makeMesh(cabin, new THREE.BoxGeometry(0.085, 0.085, 1.44), M.woodDark, -0.84, 1.13, 0);
  makeMesh(cabin, new THREE.BoxGeometry(1.8, 0.08, 0.07), M.woodDark, 0, 0.16, 0.69);
  makeMesh(cabin, new THREE.BoxGeometry(0.07, 0.08, 1.44), M.woodDark, 0.85, 0.16, 0);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-gableHalf, 0);
  gableShape.lineTo(gableHalf, 0);
  gableShape.lineTo(0, gableH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.46, bevelEnabled: false });
  const gable = makeMesh(cabin, gableGeo, M.cream, 0, wallTop, -0.73);
  gable.castShadow = true;

  makeMesh(cabin, new THREE.BoxGeometry(0.07, 0.56, 0.06), M.woodDark, 0, wallTop + 0.34, 0.725);

  const slope = Math.atan2(gableH, gableHalf);
  const slopeLen = Math.hypot(gableH, gableHalf);
  for (const s of [-1, 1]) {
    const nx = s * Math.sin(slope);
    const ny = Math.cos(slope);
    makeMesh(
      cabin,
      new THREE.BoxGeometry(slopeLen + 0.2, 0.11, 1.9),
      M.roof,
      s * (gableHalf / 2) + nx * 0.07,
      wallTop + gableH / 2 + ny * 0.07,
      -0.015,
      { rz: -s * slope }
    );
    makeMesh(
      cabin,
      new THREE.BoxGeometry(slopeLen + 0.12, 0.1, 1.95),
      M.snowBright,
      s * (gableHalf / 2) + nx * 0.155 + s * 0.012,
      wallTop + gableH / 2 + ny * 0.155,
      -0.015,
      { rz: -s * slope }
    );
    makeMesh(
      cabin,
      new THREE.SphereGeometry(0.1, 10, 8),
      M.snowBright,
      s * (gableHalf + 0.08),
      wallTop - 0.01,
      0.65,
      { stretch: [1, 0.7, 2.8], cast: false }
    );
    makeMesh(
      cabin,
      new THREE.SphereGeometry(0.1, 10, 8),
      M.snowBright,
      s * (gableHalf + 0.08),
      wallTop - 0.01,
      -0.68,
      { stretch: [1, 0.7, 2.8], cast: false }
    );
  }

  const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 1.84, 6, 12), M.snowBright);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, wallTop + gableH + 0.12, -0.015);
  ridge.castShadow = true;
  cabin.add(ridge);

  makeMesh(cabin, new THREE.BoxGeometry(0.3, 1.22, 0.3), M.stone, -0.62, 1.84, -0.28);
  makeMesh(cabin, new THREE.BoxGeometry(0.4, 0.09, 0.4), M.stoneDark, -0.62, 2.47, -0.28);
  makeMesh(cabin, new THREE.BoxGeometry(0.43, 0.12, 0.43), M.snowBright, -0.62, 2.56, -0.28);
  makeMesh(cabin, new THREE.SphereGeometry(0.1, 10, 8), M.snowBright, -0.58, 2.64, -0.25, { stretch: [1.7, 0.6, 1.5], cast: false });

  makeMesh(cabin, new THREE.BoxGeometry(0.58, 0.5, 0.09), M.woodDark, -0.36, 0.72, 0.7);
  makeMesh(cabin, new THREE.BoxGeometry(0.46, 0.38, 0.035), M.window, -0.36, 0.72, 0.75, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.04, 0.39, 0.05), M.woodDark, -0.36, 0.72, 0.765, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.47, 0.04, 0.05), M.woodDark, -0.36, 0.72, 0.765, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.68, 0.07, 0.17), M.snowBright, -0.36, 0.455, 0.775);
  makeMesh(cabin, new THREE.SphereGeometry(0.1, 10, 8), M.snowBright, -0.56, 0.5, 0.79, { stretch: [1.4, 0.5, 0.8], cast: false });
  makeMesh(cabin, new THREE.SphereGeometry(0.1, 10, 8), M.snowBright, -0.18, 0.495, 0.79, { stretch: [1.1, 0.42, 0.7], cast: false });
  const winGlowA = addGlow(cabin, 0xffb25f, 0.48, 1.75, 1.45, -0.36, 0.72, 0.9);

  makeMesh(cabin, new THREE.BoxGeometry(0.29, 0.3, 0.07), M.woodDark, 0, 1.49, 0.75);
  makeMesh(cabin, new THREE.BoxGeometry(0.2, 0.22, 0.03), M.windowSoft, 0, 1.49, 0.79, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.028, 0.22, 0.035), M.woodDark, 0, 1.49, 0.8, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.2, 0.028, 0.035), M.woodDark, 0, 1.49, 0.8, { cast: false });
  const winGlowC = addGlow(cabin, 0xffb45f, 0.34, 0.85, 0.85, 0, 1.49, 0.86);

  makeMesh(cabin, new THREE.BoxGeometry(0.07, 0.46, 0.55), M.woodDark, 0.865, 0.72, 0.18);
  makeMesh(cabin, new THREE.BoxGeometry(0.035, 0.35, 0.43), M.window, 0.905, 0.72, 0.18, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.045, 0.36, 0.04), M.woodDark, 0.92, 0.72, 0.18, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.045, 0.04, 0.44), M.woodDark, 0.92, 0.72, 0.18, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.16, 0.06, 0.64), M.snowBright, 0.93, 0.455, 0.18);
  const winGlowB = addGlow(cabin, 0xffb25f, 0.44, 1.2, 1.25, 1.02, 0.72, 0.18);

  const frameShape = makeWindowShape(0.2, 0.5, 0.2);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.06, bevelEnabled: false });
  makeMesh(cabin, frameGeo, M.woodDark, 0.34, 0.14, 0.69);
  const doorShape = makeWindowShape(0.17, 0.48, 0.17);
  const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.055, bevelEnabled: false });
  makeMesh(cabin, doorGeo, doorMat, 0.34, 0.14, 0.735);
  makeMesh(cabin, new THREE.BoxGeometry(0.025, 0.42, 0.02), M.woodDark, 0.34, 0.5, 0.795, { cast: false });
  makeMesh(cabin, new THREE.BoxGeometry(0.24, 0.025, 0.02), M.woodDark, 0.34, 0.36, 0.795, { cast: false });
  makeMesh(cabin, new THREE.SphereGeometry(0.031, 12, 10), M.brass, 0.24, 0.56, 0.815);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.036, 10, 28), wreathMat);
  wreath.position.set(0.34, 0.66, 0.84);
  wreath.castShadow = true;
  cabin.add(wreath);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU + 0.3;
    makeMesh(
      cabin,
      new THREE.SphereGeometry(0.021, 8, 6),
      M.berry,
      0.34 + Math.cos(a) * 0.105,
      0.66 + Math.sin(a) * 0.105,
      0.872 + Math.sin(a * 2) * 0.006,
      { cast: false }
    );
  }
  makeMesh(cabin, new THREE.SphereGeometry(0.05, 10, 8), M.berry, 0.285, 0.565, 0.875, { stretch: [1.3, 0.7, 0.5], cast: false });
  makeMesh(cabin, new THREE.SphereGeometry(0.05, 10, 8), M.berry, 0.395, 0.565, 0.875, { stretch: [1.3, 0.7, 0.5], cast: false });
  makeMesh(cabin, new THREE.SphereGeometry(0.036, 10, 8), M.berry, 0.34, 0.555, 0.895, { cast: false });

  makeMesh(cabin, new THREE.BoxGeometry(0.66, 0.13, 0.4), M.stone, 0.34, 0.03, 1.02);
  makeMesh(cabin, new THREE.BoxGeometry(0.62, 0.045, 0.12), M.cream, 0.34, 0.115, 0.95);
  makeMesh(cabin, new THREE.SphereGeometry(0.1, 12, 8), M.snowBright, 0.0, 0.09, 1.02, { stretch: [1.4, 0.55, 1.3], cast: false });
  makeMesh(cabin, new THREE.SphereGeometry(0.1, 12, 8), M.snowBright, 0.67, 0.085, 1.0, { stretch: [1.2, 0.5, 1.25], cast: false });

  const driftSpots = [
    [-1.0, 0.76, 0.55, 0.2, 0.33], [0.99, 0.77, 0.34, 0.16, 0.25],
    [-0.98, -0.84, 0.45, 0.18, 0.3], [0.98, -0.82, 0.45, 0.19, 0.32],
    [0.55, 0.83, 0.3, 0.12, 0.2],
  ];
  driftSpots.forEach(([x, z, sx, sy, sz]) => {
    makeMesh(cabin, new THREE.SphereGeometry(1, 14, 10), M.snowBright, x, 0.08, z, { stretch: [sx, sy, sz], cast: false });
  });

  const icicleX = [-0.86, -0.68, -0.48, -0.24, 0.02, 0.28, 0.54, 0.76, 0.92];
  icicleX.forEach((x, i) => {
    const h = [0.17, 0.11, 0.23, 0.14, 0.2, 0.12, 0.22, 0.15, 0.1][i];
    const icicle = makeMesh(cabin, new THREE.ConeGeometry(0.027, h, 6), M.iceSickle, x, 1.075 - h / 2, 0.915, { rz: Math.PI, cast: false });
    icicle.renderOrder = 1;
  });

  const windowLight = new THREE.PointLight(0xffb05c, 5.4, 6.5, 2);
  windowLight.position.set(0.12, 0.96, 1.2);
  cabin.add(windowLight);
  const sideLight = new THREE.PointLight(0xffb05c, 2.6, 4.5, 2);
  sideLight.position.set(1.35, 0.8, 0.25);
  cabin.add(sideLight);

  const smokeOriginLocal = new THREE.Vector3(-0.62, 2.72, -0.28);
  const smokeOrigin = smokeOriginLocal.clone().applyEuler(cabin.rotation).add(cabin.position);

  function addTwig(parent, from, to, radius, material) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius, len, 6), material);
    twig.position.copy(a).addScaledVector(dir, 0.5);
    twig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    twig.castShadow = true;
    parent.add(twig);
    return twig;
  }

  function addBlob(parent, material, x, y, z, sx, sy, sz) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material);
    blob.position.set(x, y, z);
    blob.scale.set(sx, sy, sz);
    blob.castShadow = false;
    blob.receiveShadow = true;
    parent.add(blob);
    return blob;
  }

  const giftMat = (hex, rough = 0.66) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.02 });
  const giftRed = giftMat(0xa9342e);
  const giftGreen = giftMat(0x1c493b);
  const giftCream = giftMat(0xe7dcc6);
  const giftGold = giftMat(0xd8a85a, 0.4);

  function makePresent(parent, w, h, d, x, y, z, ry, boxMat, ribbonMat) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    makeMesh(g, new THREE.BoxGeometry(w, h, d), boxMat, 0, h / 2, 0);
    makeMesh(g, new THREE.BoxGeometry(w * 0.19, h + 0.012, d + 0.012), ribbonMat, 0, h / 2, 0, { cast: false });
    makeMesh(g, new THREE.BoxGeometry(w + 0.012, h + 0.012, d * 0.19), ribbonMat, 0, h / 2, 0, { cast: false });
    makeMesh(g, new THREE.SphereGeometry(w * 0.16, 10, 8), ribbonMat, -w * 0.13, h + 0.035, 0, { rz: 0.55, stretch: [1.3, 0.55, 0.8], cast: false });
    makeMesh(g, new THREE.SphereGeometry(w * 0.16, 10, 8), ribbonMat, w * 0.13, h + 0.035, 0, { rz: -0.55, stretch: [1.3, 0.55, 0.8], cast: false });
    makeMesh(g, new THREE.SphereGeometry(w * 0.075, 8, 6), ribbonMat, 0, h + 0.025, 0, { cast: false });
    return g;
  }

  const treeTiers = [
    { y0: 0.55, h: 1.05, r: 1.04, mat: 0 },
    { y0: 1.12, h: 1.0, r: 0.88, mat: 1 },
    { y0: 1.72, h: 0.92, r: 0.73, mat: 2 },
    { y0: 2.28, h: 0.84, r: 0.57, mat: 1 },
    { y0: 2.82, h: 0.76, r: 0.42, mat: 3 },
  ].map((t) => ({ ...t, y1: t.y0 + t.h, yc: t.y0 + t.h / 2 }));

  function treeRadiusAt(y) {
    let r = 0.1;
    treeTiers.forEach((t) => {
      if (y >= t.y0 && y <= t.y1) {
        r = Math.max(r, t.r * (1 - (y - t.y0) / t.h));
      }
    });
    return r;
  }

  const treePos = new THREE.Vector3(1.55, groundHeight(1.55, 0.15) - 0.02, 0.15);
  const tree = new THREE.Group();
  tree.position.copy(treePos);
  orbit.add(tree);

  makeMesh(tree, new THREE.CylinderGeometry(0.16, 0.23, 0.88, 9), M.bark, 0, 0.4, 0);

  treeTiers.forEach((t, i) => {
    makeMesh(tree, new THREE.ConeGeometry(t.r, t.h, 10, 1), M.pine[t.mat], 0, t.yc, 0, { ry: i * 0.31 });
    const snowH = t.h * 0.37;
    makeMesh(
      tree,
      new THREE.ConeGeometry(t.r * 1.018, snowH, 10, 1),
      M.snowFlat,
      0,
      t.yc + (t.h - snowH) / 2 - 0.008,
      0,
      { ry: i * 0.31, cast: false }
    );
    const lumpAngles = [0.5, 2.15, 3.7, 5.2];
    lumpAngles.forEach((a, j) => {
      const ang = a + i * 0.58;
      const rr = t.r * 0.8;
      addBlob(
        tree,
        M.snowFlat,
        Math.cos(ang) * rr,
        t.y0 + 0.12 + (j % 2) * 0.05,
        Math.sin(ang) * rr,
        0.2 - i * 0.02,
        0.075,
        0.18 - i * 0.018
      );
    });
  });

  const lightCount = 76;
  const lightGeo = new THREE.SphereGeometry(0.036, 7, 5);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const treeLights = new THREE.InstancedMesh(lightGeo, lightMat, lightCount);
  treeLights.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const lightPalette = [new THREE.Color(0xffc36a), new THREE.Color(0xffe2a8), new THREE.Color(0xff7b63), new THREE.Color(0xf6c45d)];
  const lightBase = [];
  const lightPhase = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lightCount; i += 1) {
    const t = i / (lightCount - 1);
    const y = 0.74 + t * 2.68;
    const ang = t * TAU * 4.35 + 0.4;
    const rr = treeRadiusAt(y) + 0.045;
    dummy.position.set(Math.cos(ang) * rr, y, Math.sin(ang) * rr);
    dummy.updateMatrix();
    treeLights.setMatrixAt(i, dummy.matrix);
    lightBase.push(lightPalette[i % lightPalette.length].clone());
    lightPhase.push((i * 1.618) % TAU);
    treeLights.setColorAt(i, new THREE.Color(0.1, 0.1, 0.1));
  }
  treeLights.instanceMatrix.needsUpdate = true;
  tree.add(treeLights);

  const baubleGeo = new THREE.SphereGeometry(1, 10, 8);
  const smallBaubleMats = [M.berry, M.brass, M.cream];
  for (let i = 0; i < 12; i += 1) {
    const t = (i + 0.5) / 12;
    const y = 0.88 + t * 1.96;
    const ang = t * TAU * 2.7 + 1.6;
    const rr = treeRadiusAt(y) + 0.065;
    const s = 0.052 + (i % 3) * 0.009;
    const b = makeMesh(tree, baubleGeo, smallBaubleMats[i % 3], Math.cos(ang) * rr, y, Math.sin(ang) * rr, { scale: s, cast: false });
    b.receiveShadow = false;
  }

  const treeGlowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffb45c,
    transparent: true,
    opacity: 0.04,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const treeGlow = new THREE.Sprite(treeGlowMat);
  treeGlow.position.set(0, 1.85, 0.35);
  treeGlow.scale.set(4.6, 4.6, 1);
  treeGlow.renderOrder = 3;
  tree.add(treeGlow);

  const topStarMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffdd99,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const topStarGlow = new THREE.Sprite(topStarMat);
  topStarGlow.position.set(0, 3.98, 0.02);
  topStarGlow.scale.set(2.4, 2.4, 1);
  topStarGlow.renderOrder = 3;
  tree.add(topStarGlow);

  const treeLight = new THREE.PointLight(0xffb35c, 1.1, 7.2, 2);
  treeLight.position.set(0, 1.85, 0.85);
  tree.add(treeLight);

  makePresent(tree, 0.44, 0.3, 0.38, -0.86, 0.01, 0.42, 0.42, giftRed, giftCream);
  makePresent(tree, 0.34, 0.25, 0.32, 0.78, 0.01, 0.6, -0.35, giftGreen, giftGold);
  makePresent(tree, 0.48, 0.38, 0.34, 0.46, 0.01, 0.92, 0.16, giftCream, giftRed);
  makePresent(tree, 0.26, 0.2, 0.24, -0.46, 0.01, 0.96, -0.5, giftGold, giftGreen);
  addBlob(tree, M.snowBright, -0.82, 0.03, 0.44, 0.34, 0.07, 0.28);
  addBlob(tree, M.snowBright, 0.54, 0.03, 0.94, 0.4, 0.08, 0.26);

  const treeSlot = (y, angle, extra = 0.12) => {
    const rr = treeRadiusAt(y) + extra;
    return new THREE.Vector3(treePos.x + Math.sin(angle) * rr, treePos.y + y, treePos.z + Math.cos(angle) * rr);
  };

  const slots = {
    star: new THREE.Vector3(treePos.x, treePos.y + 3.98, treePos.z + 0.02),
    bell: treeSlot(2.2, 0.55, 0.17),
    snowflake: treeSlot(1.92, -0.78, 0.24),
    gift: treeSlot(1.5, 0.82, 0.2),
    heart: treeSlot(1.36, -0.62, 0.2),
    key: treeSlot(1.04, 0.4, 0.18),
    flame: treeSlot(0.92, -0.18, 0.21),
  };

  function makePine(x, z, scale = 1, shade = 0, radial = 9) {
    const gy = groundHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy - 0.03, z);
    g.scale.setScalar(scale);
    orbit.add(g);
    makeMesh(g, new THREE.CylinderGeometry(0.075, 0.13, 0.56, 8), M.bark, 0, 0.28, 0);
    const layers = [
      { y0: 0.3, h: 0.86, r: 0.7 },
      { y0: 0.74, h: 0.78, r: 0.54 },
      { y0: 1.15, h: 0.7, r: 0.4 },
      { y0: 1.54, h: 0.64, r: 0.25 },
    ];
    layers.forEach((l, i) => {
      const yc = l.y0 + l.h / 2;
      makeMesh(g, new THREE.ConeGeometry(l.r, l.h, radial, 1), M.pine[(shade + i) % 4], 0, yc, 0, { ry: i * 0.37 + shade });
      const sh = l.h * 0.34;
      makeMesh(g, new THREE.ConeGeometry(l.r * 1.02, sh, radial, 1), M.snowFlat, 0, yc + (l.h - sh) / 2 + 0.01, 0, { ry: i * 0.37 + shade, cast: false });
      for (let j = 0; j < 2; j += 1) {
        const a = shade + i * 1.3 + j * 2.8 + 0.6;
        addBlob(g, M.snowFlat, Math.cos(a) * l.r * 0.78, l.y0 + 0.1, Math.sin(a) * l.r * 0.78, l.r * 0.32, 0.06, l.r * 0.28);
      }
    });
    addBlob(g, M.snowBright, 0.04, 0.05, 0.05, 0.62, 0.13, 0.55);
    return g;
  }

  [
    [-2.95, -1.65, 1.08, 0], [-3.5, -0.72, 0.88, 2], [-2.2, -2.45, 0.98, 1],
    [0.92, -2.55, 1.02, 3], [2.35, -2.08, 0.92, 0], [3.12, -0.62, 0.78, 2],
    [3.46, 0.2, 0.68, 1], [-3.3, 0.6, 0.76, 1], [-3.46, 1.62, 0.82, 3],
    [3.38, -1.38, 0.66, 0], [0.02, -2.92, 0.7, 2],
  ].forEach(([x, z, s, shade], i) => makePine(x, z, s, shade, i % 2 ? 8 : 9));

  const snowman = new THREE.Group();
  const snowmanPos = new THREE.Vector3(-2.45, groundHeight(-2.45, 1.2), 1.2);
  snowman.position.copy(snowmanPos);
  snowman.rotation.y = 0.18;
  orbit.add(snowman);

  const snowBodyMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.93, metalness: 0 });
  makeMesh(snowman, new THREE.SphereGeometry(0.5, 22, 16), snowBodyMat, 0, 0.47, 0, { stretch: [1, 0.94, 1] });
  makeMesh(snowman, new THREE.SphereGeometry(0.37, 20, 14), snowBodyMat, 0, 1.01, 0, { stretch: [1, 0.96, 1] });
  makeMesh(snowman, new THREE.SphereGeometry(0.275, 18, 14), snowBodyMat, 0, 1.48, 0.01);
  addBlob(snowman, M.snowBright, 0, 0.03, 0.05, 0.7, 0.16, 0.66);

  const coalGeo = new THREE.SphereGeometry(1, 8, 6);
  makeMesh(snowman, coalGeo, M.coal, -0.09, 1.55, 0.252, { scale: 0.028 });
  makeMesh(snowman, coalGeo, M.coal, 0.09, 1.55, 0.252, { scale: 0.028 });
  [0.012, 0.032, 0.016, 0.03, 0.02].forEach((dy, i) => {
    const dx = (i - 2) * 0.036;
    makeMesh(snowman, coalGeo, M.coal, dx, 1.405 + dy, 0.258 - Math.abs(dx) * 0.1, { scale: 0.017, cast: false });
  });
  const carrot = makeMesh(snowman, new THREE.ConeGeometry(0.048, 0.28, 9), M.carrot, 0, 1.48, 0.38, { rx: Math.PI / 2 });
  carrot.receiveShadow = false;
  [0.86, 1.0, 1.14].forEach((y) => {
    const z = Math.sqrt(Math.max(0, 0.37 * 0.37 - (y - 1.01) * (y - 1.01))) + 0.006;
    makeMesh(snowman, coalGeo, M.coal, 0, y, z, { scale: 0.036 });
  });
  const snowHatMat = new THREE.MeshStandardMaterial({ color: 0x1d2625, roughness: 0.8, metalness: 0.06 });
  makeMesh(snowman, new THREE.CylinderGeometry(0.27, 0.28, 0.05, 20), snowHatMat, 0, 1.74, 0.01);
  makeMesh(snowman, new THREE.CylinderGeometry(0.175, 0.2, 0.32, 20), snowHatMat, 0, 1.915, 0.01);
  makeMesh(snowman, new THREE.CylinderGeometry(0.201, 0.205, 0.085, 20), M.berry, 0, 1.79, 0.01, { cast: false });
  makeMesh(snowman, new THREE.TorusGeometry(0.185, 0.025, 8, 20), M.berry, 0, 1.775, 0.01, { rx: Math.PI / 2, cast: false });
  makeMesh(snowman, new THREE.BoxGeometry(0.12, 0.38, 0.055), M.berry, 0.155, 1.09, 0.225, { rz: 0.16, rx: -0.12 });

  addTwig(snowman, [0.3, 1.11, 0.03], [0.62, 1.4, 0.1], 0.028, M.bark);
  addTwig(snowman, [0.45, 1.27, 0.065], [0.52, 1.42, 0.09], 0.017, M.bark);
  addTwig(snowman, [0.53, 1.33, 0.08], [0.69, 1.36, 0.13], 0.017, M.bark);
  addTwig(snowman, [-0.3, 1.07, 0.03], [-0.66, 1.21, 0.12], 0.028, M.bark);
  addTwig(snowman, [-0.5, 1.15, 0.08], [-0.58, 1.29, 0.1], 0.017, M.bark);
  addTwig(snowman, [-0.56, 1.17, 0.1], [-0.73, 1.14, 0.15], 0.017, M.bark);

  const mailbox = new THREE.Group();
  const mailboxPos = new THREE.Vector3(3.05, groundHeight(3.05, 0.65), 0.65);
  mailbox.position.copy(mailboxPos);
  mailbox.rotation.y = -0.28;
  orbit.add(mailbox);
  const mailMat = new THREE.MeshStandardMaterial({ color: 0x9f312c, roughness: 0.58, metalness: 0.08 });
  const mailDark = new THREE.MeshStandardMaterial({ color: 0x772421, roughness: 0.64, metalness: 0.06 });
  makeMesh(mailbox, new THREE.BoxGeometry(0.13, 0.9, 0.13), M.woodDark, 0, 0.45, 0);
  makeMesh(mailbox, new THREE.BoxGeometry(0.44, 0.075, 0.11), M.woodDark, 0, 0.2, 0.0);
  addBlob(mailbox, M.snowBright, 0, 0.03, 0.04, 0.5, 0.15, 0.45);
  const mbShape = new THREE.Shape();
  mbShape.moveTo(-0.21, 0);
  mbShape.lineTo(0.21, 0);
  mbShape.lineTo(0.21, 0.2);
  mbShape.absarc(0, 0.2, 0.21, 0, Math.PI, false);
  mbShape.closePath();
  const mbGeo = new THREE.ExtrudeGeometry(mbShape, { depth: 0.56, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 18 });
  const mbBody = makeMesh(mailbox, mbGeo, mailMat, 0, 0.83, -0.28);
  addBlob(mailbox, M.snowBright, 0, 1.255, 0, 0.165, 0.065, 0.25);
  const mbDoor = makeMesh(mailbox, new THREE.CylinderGeometry(0.158, 0.158, 0.035, 22), mailDark, 0, 1.04, 0.585, { rx: Math.PI / 2 });
  makeMesh(mailbox, new THREE.SphereGeometry(0.028, 10, 8), M.brass, 0, 1.04, 0.615);
  makeMesh(mailbox, new THREE.BoxGeometry(0.032, 0.36, 0.032), M.brass, 0.255, 1.18, 0.06);
  makeMesh(mailbox, new THREE.BoxGeometry(0.15, 0.11, 0.026), M.berry, 0.325, 1.31, 0.06);
  addBlob(mailbox, M.snowBright, 0.24, 1.375, 0.06, 0.07, 0.028, 0.05);
  mbBody.receiveShadow = true;

  const pond = new THREE.Group();
  const pondPos = new THREE.Vector3(-1.35, groundHeight(-1.35, 2.55), 2.55);
  pond.position.copy(pondPos);
  orbit.add(pond);
  const iceMesh = makeMesh(pond, new THREE.CircleGeometry(1, 64), M.ice, 0, 0.045, 0, { rx: -Math.PI / 2, cast: false });
  iceMesh.scale.set(1.05, 0.62, 1);
  const iceRim = makeMesh(pond, new THREE.TorusGeometry(1, 0.05, 9, 80), M.snowBright, 0, 0.025, 0, { rx: Math.PI / 2, cast: false });
  iceRim.scale.set(1.055, 0.625, 1.15);
  const iceLineMat = new THREE.LineBasicMaterial({ color: 0xd9f2ee, transparent: true, opacity: 0.4 });
  const addIceArc = (a, b, t0, t1, ox, oz) => {
    const pts = [];
    for (let i = 0; i <= 26; i += 1) {
      const t = lerp(t0, t1, i / 26);
      pts.push(new THREE.Vector3(ox + Math.cos(t) * a, 0.058, oz + Math.sin(t) * b));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), iceLineMat);
    pond.add(line);
  };
  addIceArc(0.62, 0.32, 0.45, 3.7, 0.08, -0.02);
  addIceArc(0.41, 0.22, 3.5, 6.1, -0.04, 0.05);
  addIceArc(0.58, 0.3, 3.2, 4.9, 0.02, 0.0);
  addBlob(pond, M.snowBright, -0.46, 0.06, -0.12, 0.3, 0.025, 0.17);
  addBlob(pond, M.snowBright, 0.42, 0.06, 0.13, 0.24, 0.022, 0.14);
  addBlob(pond, M.snowBright, 0.16, 0.062, -0.22, 0.18, 0.02, 0.1);

  const bench = new THREE.Group();
  const benchPos = new THREE.Vector3(0.64, groundHeight(0.64, 2.55), 2.55);
  bench.position.copy(benchPos);
  bench.rotation.y = -0.08;
  orbit.add(bench);
  makeMesh(bench, new THREE.BoxGeometry(1.08, 0.075, 0.36), M.woodWarm, 0, 0.395, 0);
  for (const sx of [-1, 1]) {
    makeMesh(bench, new THREE.BoxGeometry(0.075, 0.38, 0.075), M.woodDark, sx * 0.46, 0.19, 0.13);
    makeMesh(bench, new THREE.BoxGeometry(0.075, 0.62, 0.075), M.woodDark, sx * 0.46, 0.36, -0.14, { rx: -0.12 });
    makeMesh(bench, new THREE.BoxGeometry(0.075, 0.045, 0.43), M.woodWarm, sx * 0.52, 0.55, 0.0);
    makeMesh(bench, new THREE.BoxGeometry(0.055, 0.16, 0.055), M.woodDark, sx * 0.52, 0.47, 0.13);
  }
  makeMesh(bench, new THREE.BoxGeometry(1.04, 0.09, 0.055), M.woodWarm, 0, 0.62, -0.175, { rx: -0.12 });
  makeMesh(bench, new THREE.BoxGeometry(1.04, 0.09, 0.055), M.woodWarm, 0, 0.79, -0.196, { rx: -0.12 });
  makeMesh(bench, new THREE.BoxGeometry(1.06, 0.055, 0.095), M.snowBright, 0, 0.852, -0.204, { rx: -0.12, cast: false });
  makeMesh(bench, new THREE.BoxGeometry(0.26, 0.04, 0.26), M.berry, -0.13, 0.452, 0.02, { ry: -0.16 });
  makeMesh(bench, new THREE.BoxGeometry(0.265, 0.012, 0.05), M.cream, -0.13, 0.476, 0.02, { ry: -0.16, cast: false });
  addBlob(bench, M.snowBright, 0.51, 0.585, 0.05, 0.09, 0.045, 0.2);
  addBlob(bench, M.snowBright, -0.52, 0.585, 0.04, 0.085, 0.04, 0.18);
  addBlob(bench, M.snowBright, 0.36, 0.44, 0.08, 0.12, 0.035, 0.13);

  const stumpPos = new THREE.Vector3(-2.75, groundHeight(-2.75, -0.65), -0.65);
  const stump = new THREE.Group();
  stump.position.copy(stumpPos);
  orbit.add(stump);
  makeMesh(stump, new THREE.CylinderGeometry(0.28, 0.35, 0.44, 11), M.bark, 0, 0.22, 0);
  makeMesh(stump, new THREE.CylinderGeometry(0.255, 0.255, 0.022, 16), M.woodWarm, 0, 0.446, 0);
  addBlob(stump, M.snowBright, -0.27, 0.03, 0.06, 0.34, 0.1, 0.3);
  addBlob(stump, M.snowBright, 0.2, 0.46, -0.14, 0.12, 0.032, 0.1);
  addBlob(stump, M.snowBright, -0.2, 0.265, 0.24, 0.07, 0.09, 0.05);
  makePine(-3.28, -1.18, 0.42, 2, 7);
  makePine(-2.42, -1.15, 0.34, 3, 7);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b48f, roughness: 0.84, metalness: 0 });
  const coatA = new THREE.MeshStandardMaterial({ color: 0xa9342e, roughness: 0.78 });
  const coatB = new THREE.MeshStandardMaterial({ color: 0x1e5148, roughness: 0.78 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd6a149, roughness: 0.8 });
  const woolMat = new THREE.MeshStandardMaterial({ color: 0xefe6d5, roughness: 0.92 });
  const pomMat = new THREE.MeshStandardMaterial({ color: 0xf7f0e2, roughness: 0.95 });

  function makeFigure(x, z, coatMat, hatMat, scarfMat, mittenMat, turn) {
    const gy = groundHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = turn;
    orbit.add(g);
    makeMesh(g, new THREE.CylinderGeometry(0.11, 0.185, 0.47, 12), coatMat, 0, 0.295, 0);
    makeMesh(g, new THREE.CylinderGeometry(0.187, 0.187, 0.035, 12), scarfMat, 0, 0.075, 0, { cast: false });
    makeMesh(g, new THREE.SphereGeometry(0.116, 16, 12), skinMat, 0, 0.665, 0.005);
    makeMesh(g, coalGeo, M.coal, -0.042, 0.685, 0.102, { scale: 0.0125, cast: false });
    makeMesh(g, coalGeo, M.coal, 0.042, 0.685, 0.102, { scale: 0.0125, cast: false });
    makeMesh(g, coalGeo, new THREE.MeshStandardMaterial({ color: 0xe6a18b, roughness: 0.9 }), -0.073, 0.648, 0.078, { scale: 0.021, cast: false });
    makeMesh(g, coalGeo, new THREE.MeshStandardMaterial({ color: 0xe6a18b, roughness: 0.9 }), 0.073, 0.648, 0.078, { scale: 0.021, cast: false });
    const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.124, 16, 9, 0, TAU, 0, Math.PI * 0.56), hatMat);
    hatTop.position.set(0, 0.722, 0.002);
    hatTop.castShadow = true;
    g.add(hatTop);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.113, 0.031, 8, 22), hatMat);
    brim.position.set(0, 0.733, 0.002);
    brim.rotation.x = Math.PI / 2;
    brim.castShadow = true;
    g.add(brim);
    makeMesh(g, new THREE.SphereGeometry(0.04, 12, 9), pomMat, 0, 0.872, 0.002);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.043, 9, 22), scarfMat);
    scarf.position.set(0, 0.555, 0.002);
    scarf.rotation.x = Math.PI / 2;
    scarf.castShadow = true;
    g.add(scarf);
    makeMesh(g, new THREE.BoxGeometry(0.085, 0.26, 0.05), scarfMat, 0.068, 0.43, 0.13, { rz: 0.12, rx: -0.1 });
    makeMesh(g, new THREE.BoxGeometry(0.095, 0.045, 0.055), mittenMat, 0.088, 0.295, 0.145, { rz: 0.12, rx: -0.1, cast: false });
    addBlob(g, M.snowBright, 0, 0.02, 0.02, 0.27, 0.07, 0.25);
    return g;
  }

  const figA = new THREE.Vector3(-0.25, groundHeight(-0.25, 0.96), 0.96);
  const figB = new THREE.Vector3(0.09, groundHeight(0.09, 1.0), 1.0);
  makeFigure(figA.x, figA.z, coatA, woolMat, woolMat, coatA, 0.16);
  makeFigure(figB.x, figB.z, coatB, mustardMat, coatB, mustardMat, -0.16);

  addTwig(orbit, [figA.x - 0.1, figA.y + 0.48, figA.z + 0.01], [figA.x - 0.2, figA.y + 0.27, figA.z + 0.08], 0.043, coatA);
  makeMesh(orbit, new THREE.SphereGeometry(0.052, 10, 8), woolMat, figA.x - 0.21, figA.y + 0.25, figA.z + 0.09);
  addTwig(orbit, [figB.x + 0.1, figB.y + 0.48, figB.z + 0.01], [figB.x + 0.2, figB.y + 0.27, figB.z + 0.08], 0.043, coatB);
  makeMesh(orbit, new THREE.SphereGeometry(0.052, 10, 8), mustardMat, figB.x + 0.21, figB.y + 0.25, figB.z + 0.09);
  const handX = (figA.x + figB.x) / 2;
  const handY = (figA.y + figB.y) / 2 + 0.36;
  const handZ = (figA.z + figB.z) / 2 + 0.12;
  addTwig(orbit, [figA.x + 0.095, figA.y + 0.47, figA.z + 0.02], [handX - 0.018, handY, handZ], 0.043, coatA);
  addTwig(orbit, [figB.x - 0.095, figB.y + 0.47, figB.z + 0.02], [handX + 0.018, handY, handZ], 0.043, coatB);
  makeMesh(orbit, new THREE.SphereGeometry(0.05, 10, 8), woolMat, handX - 0.022, handY, handZ + 0.012);
  makeMesh(orbit, new THREE.SphereGeometry(0.05, 10, 8), mustardMat, handX + 0.022, handY, handZ + 0.012);

  const fox = new THREE.Group();
  const foxPos = new THREE.Vector3(2.36, groundHeight(2.36, 1.22) - 0.01, 1.22);
  fox.position.copy(foxPos);
  fox.rotation.y = -0.5;
  orbit.add(fox);
  const foxRust = new THREE.MeshStandardMaterial({ color: 0xc35a34, roughness: 0.86, metalness: 0 });
  const foxCream = new THREE.MeshStandardMaterial({ color: 0xf0e3ce, roughness: 0.9, metalness: 0 });
  const foxDark = new THREE.MeshStandardMaterial({ color: 0x391f17, roughness: 0.82, metalness: 0 });
  const foxBody = new THREE.Group();
  fox.add(foxBody);
  makeMesh(foxBody, new THREE.SphereGeometry(1, 18, 14), foxRust, 0, 0.29, -0.02, { stretch: [0.21, 0.28, 0.25] });
  makeMesh(foxBody, new THREE.SphereGeometry(1, 16, 12), foxRust, -0.14, 0.17, -0.02, { stretch: [0.135, 0.17, 0.19] });
  makeMesh(foxBody, new THREE.SphereGeometry(1, 16, 12), foxRust, 0.14, 0.17, -0.02, { stretch: [0.135, 0.17, 0.19] });
  makeMesh(foxBody, new THREE.SphereGeometry(1, 16, 12), foxCream, 0, 0.32, 0.14, { stretch: [0.13, 0.18, 0.13] });
  [-0.085, 0.085].forEach((off) => {
    makeMesh(foxBody, new THREE.CylinderGeometry(0.043, 0.048, 0.27, 9), foxRust, off, 0.145, 0.165);
    makeMesh(foxBody, new THREE.SphereGeometry(0.052, 10, 8), foxDark, off, 0.035, 0.19, { stretch: [1, 0.65, 1.25] });
  });
  const foxHead = new THREE.Group();
  foxHead.position.set(0, 0.56, 0.075);
  fox.add(foxHead);
  makeMesh(foxHead, new THREE.SphereGeometry(0.172, 18, 14), foxRust, 0, 0, 0, { stretch: [1.06, 0.92, 0.95] });
  makeMesh(foxHead, new THREE.SphereGeometry(0.088, 14, 10), foxCream, 0, -0.045, 0.155, { stretch: [1, 0.86, 1.55] });
  makeMesh(foxHead, new THREE.SphereGeometry(0.034, 10, 8), foxDark, 0, -0.022, 0.3);
  for (const s of [-1, 1]) {
    makeMesh(foxHead, new THREE.ConeGeometry(0.072, 0.19, 4), foxRust, s * 0.098, 0.155, -0.01, { ry: Math.PI / 4, rz: -s * 0.16 });
    makeMesh(foxHead, new THREE.ConeGeometry(0.04, 0.11, 4), foxDark, s * 0.098, 0.14, 0.012, { ry: Math.PI / 4, rz: -s * 0.16, cast: false });
    makeMesh(foxHead, new THREE.SphereGeometry(0.016, 8, 6), foxDark, s * 0.066, 0.038, 0.148, { stretch: [1.25, 0.7, 0.6], cast: false });
    makeMesh(foxHead, new THREE.SphereGeometry(1, 12, 9), foxCream, s * 0.085, -0.055, 0.085, { stretch: [0.07, 0.05, 0.06], cast: false });
  }
  const foxTail = new THREE.Group();
  fox.add(foxTail);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.14, -0.13),
    new THREE.Vector3(0.34, 0.11, -0.13),
    new THREE.Vector3(0.5, 0.16, 0.0),
    new THREE.Vector3(0.47, 0.23, 0.16),
    new THREE.Vector3(0.34, 0.25, 0.25),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 22, 0.082, 8, false);
  const tailMesh = makeMesh(foxTail, tailGeo, foxRust, 0, 0, 0);
  tailMesh.castShadow = true;
  makeMesh(foxTail, new THREE.SphereGeometry(0.086, 12, 9), foxCream, 0.325, 0.253, 0.255, { stretch: [1, 0.95, 1.05] });
  makeMesh(foxTail, new THREE.SphereGeometry(0.088, 12, 9), foxRust, 0.46, 0.2, 0.13);
  addBlob(fox, M.snowBright, 0, 0.02, 0.02, 0.45, 0.1, 0.42);

  const trackMat = new THREE.MeshStandardMaterial({ color: 0xbfd2cf, roughness: 0.95, metalness: 0 });
  const trail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0, -0.12),
    new THREE.Vector3(-0.2, 0, 0.42),
    new THREE.Vector3(0.22, 0, 0.8),
    new THREE.Vector3(0.48, 0, 1.32),
    new THREE.Vector3(0.28, 0, 1.95),
    new THREE.Vector3(-0.28, 0, 2.48),
  ]);
  const trackGeo = new THREE.SphereGeometry(1, 10, 7);
  for (let i = 0; i < 15; i += 1) {
    const t = (i + 0.5) / 15;
    const p = trail.getPoint(t);
    const tan = trail.getTangent(t);
    const side = i % 2 === 0 ? -1 : 1;
    const px = p.x + -tan.z * 0.085 * side;
    const pz = p.z + tan.x * 0.085 * side;
    const print = makeMesh(orbit, trackGeo, trackMat, px, groundHeight(px, pz) + 0.012, pz, {
      ry: Math.atan2(tan.x, tan.z) + side * 0.16,
      cast: false,
    });
    print.scale.set(0.062, 0.014, 0.1);
    print.renderOrder = 0;
  }

  const ITEM_META = {
    star: { color: 0xffd178, glow: 0.5, glowSize: 1.32, hungScale: 1.34, hangRotY: -0.2, spin: 0.55, hit: 0.68, hitY: 0 },
    flame: { color: 0xffae5e, glow: 0.5, glowSize: 1.32, hungScale: 0.96, hangRotY: 0, spin: 0.26, hit: 0.66, hitY: 0.02 },
    heart: { color: 0xff7b70, glow: 0.46, glowSize: 1.24, hungScale: 1.0, hangRotY: 0, spin: 0.44, hit: 0.68, hitY: 0 },
    key: { color: 0xffdd98, glow: 0.44, glowSize: 1.14, hungScale: 1.02, hangRotY: 0.28, spin: 0.5, hit: 0.66, hitY: -0.02 },
    bell: { color: 0xffd074, glow: 0.44, glowSize: 1.2, hungScale: 0.94, hangRotY: 0.1, spin: 0.42, hit: 0.66, hitY: 0 },
    snowflake: { color: 0xcfeff2, glow: 0.52, glowSize: 1.36, hungScale: 1.04, hangRotY: 0.08, spin: 0.5, hit: 0.68, hitY: 0 },
    gift: { color: 0xffd08a, glow: 0.48, glowSize: 1.26, hungScale: 0.98, hangRotY: 0.3, spin: 0.5, hit: 0.68, hitY: 0.03 },
  };

  const starMetal = new THREE.MeshStandardMaterial({
    color: 0xffcc6a,
    metalness: 0.72,
    roughness: 0.26,
    emissive: 0x98580f,
    emissiveIntensity: 0.5,
    envMapIntensity: 1.5,
  });
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xdf4a43,
    metalness: 0.3,
    roughness: 0.3,
    emissive: 0x861d1b,
    emissiveIntensity: 0.55,
    envMapIntensity: 1.2,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xf0c070,
    metalness: 0.82,
    roughness: 0.25,
    emissive: 0x6d450f,
    emissiveIntensity: 0.42,
    envMapIntensity: 1.55,
    side: THREE.DoubleSide,
  });
  const keyMat = new THREE.MeshStandardMaterial({
    color: 0xf3cd82,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x6f4b14,
    emissiveIntensity: 0.4,
    envMapIntensity: 1.55,
  });
  const lanternMetal = new THREE.MeshStandardMaterial({
    color: 0xbf9150,
    metalness: 0.82,
    roughness: 0.3,
    emissive: 0x3d270b,
    emissiveIntensity: 0.34,
    envMapIntensity: 1.4,
  });
  const lanternGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd18b,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xffb455, toneMapped: false });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff2c8, toneMapped: false });
  const snowCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xcdeef2,
    metalness: 0.42,
    roughness: 0.16,
    emissive: 0x3f8f9c,
    emissiveIntensity: 0.62,
    envMapIntensity: 1.5,
  });
  const giftWrapMat = new THREE.MeshStandardMaterial({
    color: 0xead8bd,
    metalness: 0.08,
    roughness: 0.5,
    emissive: 0x573818,
    emissiveIntensity: 0.22,
  });
  const giftRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xb84038,
    metalness: 0.22,
    roughness: 0.34,
    emissive: 0x4a1210,
    emissiveIntensity: 0.35,
  });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  hitMat.colorWrite = false;
  hitMat.depthTest = false;

  const itemFlames = {};

  function createCollectible(id) {
    const meta = ITEM_META[id];
    const g = new THREE.Group();
    g.name = `item-${id}`;

    if (id === 'star') {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? 0.26 : 0.118;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.085, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.024, bevelSegments: 2, curveSegments: 6 });
      geo.center();
      makeMesh(g, geo, starMetal, 0, 0, 0, { cast: false, receive: false });
    } else if (id === 'heart') {
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.2);
      shape.bezierCurveTo(-0.33, 0.02, -0.23, 0.3, 0, 0.12);
      shape.bezierCurveTo(0.23, 0.3, 0.33, 0.02, 0, -0.2);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.022, bevelSegments: 2, curveSegments: 14 });
      geo.center();
      makeMesh(g, geo, heartMat, 0, 0, 0, { cast: false, receive: false });
    } else if (id === 'bell') {
      const profile = [
        [0.002, -0.198], [0.108, -0.198], [0.142, -0.18], [0.13, -0.135], [0.108, -0.03],
        [0.09, 0.06], [0.07, 0.14], [0.045, 0.185], [0.018, 0.208],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const geo = new THREE.LatheGeometry(profile, 22);
      makeMesh(g, geo, bellMat, 0, 0, 0, { cast: false, receive: false });
      makeMesh(g, new THREE.SphereGeometry(0.034, 10, 8), bellMat, 0, -0.222, 0, { cast: false });
      makeMesh(g, new THREE.SphereGeometry(0.03, 10, 8), bellMat, 0, 0.222, 0, { cast: false });
      makeMesh(g, new THREE.TorusGeometry(0.032, 0.011, 8, 16), starMetal, 0, 0.262, 0, { cast: false });
    } else if (id === 'flame') {
      makeMesh(g, new THREE.CylinderGeometry(0.086, 0.098, 0.042, 14), lanternMetal, 0, -0.198, 0, { cast: false });
      makeMesh(g, new THREE.CylinderGeometry(0.078, 0.088, 0.032, 14), lanternMetal, 0, 0.14, 0, { cast: false });
      makeMesh(g, new THREE.CylinderGeometry(0.028, 0.058, 0.062, 12), lanternMetal, 0, 0.185, 0, { cast: false });
      makeMesh(g, new THREE.TorusGeometry(0.028, 0.011, 8, 16), lanternMetal, 0, 0.238, 0, { cast: false });
      const glass = makeMesh(g, new THREE.CylinderGeometry(0.076, 0.08, 0.3, 14, 1, true), lanternGlassMat, 0, -0.026, 0, { cast: false, receive: false });
      glass.renderOrder = 6;
      for (const a of [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4]) {
        makeMesh(g, new THREE.BoxGeometry(0.014, 0.31, 0.014), lanternMetal, Math.cos(a) * 0.074, -0.026, Math.sin(a) * 0.074, { cast: false });
      }
      const flameProfile = [
        [0.002, -0.08], [0.036, -0.055], [0.052, -0.004], [0.04, 0.05], [0.02, 0.092], [0.002, 0.122],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const flameGeo = new THREE.LatheGeometry(flameProfile, 10);
      const outer = makeMesh(g, flameGeo, flameOuterMat, 0, -0.028, 0, { cast: false, receive: false });
      const inner = makeMesh(g, flameGeo, flameInnerMat, 0, -0.045, 0, { cast: false, receive: false, scale: 0.56 });
      outer.renderOrder = 5;
      inner.renderOrder = 5;
      itemFlames[id] = { outer, inner };
    } else if (id === 'key') {
      makeMesh(g, new THREE.TorusGeometry(0.074, 0.027, 10, 24), keyMat, 0, 0.136, 0, { cast: false });
      makeMesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.29, 10), keyMat, 0, -0.073, 0, { cast: false });
      makeMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 0.026, 12), keyMat, 0, 0.052, 0, { cast: false });
      makeMesh(g, new THREE.BoxGeometry(0.078, 0.036, 0.028), keyMat, 0.043, -0.114, 0, { cast: false });
      makeMesh(g, new THREE.BoxGeometry(0.058, 0.032, 0.028), keyMat, 0.033, -0.172, 0, { cast: false });
    } else if (id === 'snowflake') {
      makeMesh(g, new THREE.OctahedronGeometry(0.072, 0), snowCrystalMat, 0, 0, 0, { cast: false, receive: false });
      makeMesh(g, new THREE.TorusGeometry(0.076, 0.01, 6, 24), snowCrystalMat, 0, 0, 0, { cast: false, receive: false });
      for (let k = 0; k < 6; k += 1) {
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI) / 3;
        g.add(arm);
        makeMesh(arm, new THREE.BoxGeometry(0.023, 0.23, 0.023), snowCrystalMat, 0, 0.137, 0, { cast: false, receive: false });
        for (const s of [-1, 1]) {
          makeMesh(arm, new THREE.BoxGeometry(0.018, 0.092, 0.018), snowCrystalMat, s * 0.031, 0.114, 0, { rz: -s * 0.82, cast: false, receive: false });
          makeMesh(arm, new THREE.OctahedronGeometry(0.028, 0), snowCrystalMat, s * 0.04, 0.08, 0, { cast: false, receive: false, scale: 0.9 });
        }
        makeMesh(arm, new THREE.OctahedronGeometry(0.034, 0), snowCrystalMat, 0, 0.266, 0, { cast: false, receive: false });
      }
    } else if (id === 'gift') {
      makeMesh(g, new THREE.BoxGeometry(0.36, 0.27, 0.28), giftWrapMat, 0, -0.01, 0, { cast: false, receive: false });
      makeMesh(g, new THREE.BoxGeometry(0.4, 0.064, 0.315), giftRibbonMat, 0, 0.14, 0, { cast: false, receive: false });
      makeMesh(g, new THREE.BoxGeometry(0.064, 0.276, 0.288), giftRibbonMat, 0, -0.01, 0, { cast: false, receive: false });
      makeMesh(g, new THREE.BoxGeometry(0.366, 0.276, 0.064), giftRibbonMat, 0, -0.01, 0, { cast: false, receive: false });
      for (const s of [-1, 1]) {
        makeMesh(g, new THREE.TorusGeometry(0.064, 0.021, 8, 16), giftRibbonMat, s * 0.066, 0.205, 0, { rz: s * 0.62, cast: false, receive: false, stretch: [1, 0.72, 1] });
      }
      makeMesh(g, new THREE.SphereGeometry(0.036, 10, 8), giftRibbonMat, 0, 0.183, 0.006, { cast: false, receive: false });
    }

    const glow = addGlow(g, meta.color, meta.glow, meta.glowSize, meta.glowSize, 0, meta.hitY || 0, 0);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(meta.hit, 12, 9), hitMat);
    hit.position.y = meta.hitY || 0;
    hit.userData.itemId = id;
    hit.renderOrder = -1;
    g.add(hit);
    return { group: g, glow, hit };
  }

  const itemBases = {
    star: new THREE.Vector3(snowmanPos.x + 0.68, snowmanPos.y + 1.56, snowmanPos.z + 0.24),
    flame: new THREE.Vector3(benchPos.x + 0.36, benchPos.y + 0.88, benchPos.z + 0.04),
    heart: new THREE.Vector3(mailboxPos.x + 0.16, groundHeight(mailboxPos.x + 0.16, mailboxPos.z + 0.55) + 0.84, mailboxPos.z + 0.55),
    key: (() => {
      const local = new THREE.Vector3(0.36, 0.48, 1.14).applyAxisAngle(new THREE.Vector3(0, 1, 0), cabin.rotation.y);
      return new THREE.Vector3(cabin.position.x + local.x, cabin.position.y + local.y, cabin.position.z + local.z);
    })(),
    bell: new THREE.Vector3(stumpPos.x, stumpPos.y + 0.745, stumpPos.z),
    snowflake: new THREE.Vector3(pondPos.x + 0.16, pondPos.y + 1.32, pondPos.z + 0.04),
    gift: new THREE.Vector3(treePos.x - 0.16, groundHeight(treePos.x - 0.16, treePos.z + 1.1) + 0.72, treePos.z + 1.1),
  };

  const items = {};
  ITEM_IDS.forEach((id, i) => {
    const built = createCollectible(id);
    const meta = ITEM_META[id];
    const base = itemBases[id];
    const phase = i * 1.37 + 0.4;
    built.group.position.copy(base);
    built.group.rotation.y = phase;
    orbit.add(built.group);
    items[id] = {
      id,
      meta,
      root: built.group,
      glow: built.glow,
      hit: built.hit,
      base,
      slot: slots[id],
      phase,
      state: 'idle',
      scale: 1,
      hovered: false,
      flight: null,
      promise: null,
      resolveFlight: null,
      hungAt: 0,
    };
  });

  mergeRigidMeshes(foxHead);
  mergeRigidMeshes(foxTail);
  ITEM_IDS.forEach((id) => mergeRigidMeshes(items[id].root));
  mergeRigidMeshes(orbit, new Set([...ITEM_IDS.map((id) => items[id].root), foxHead, foxTail, glassShell, glassRim]));

  const snowCount = coarse ? 340 : 600;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowMin = new Float32Array(snowCount);
  const snowMax = new Float32Array(snowCount);
  const snowPhase = new Float32Array(snowCount);
  const snowSpeed = new Float32Array(snowCount);
  const snowSize = new Float32Array(snowCount);
  const snowAlpha = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    let x = 0;
    let z = 0;
    let half = 0;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const rad = Math.sqrt(Math.random()) * 4.58;
      const ang = Math.random() * TAU;
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad;
      half = Math.sqrt(Math.max(0, 4.8 * 4.8 - (x * x + z * z)));
      if (half > 0.75) break;
    }
    const yMin = Math.max(0.35, 1.4 - half);
    const yMax = Math.min(6.35, 1.4 + half);
    snowPositions[i * 3] = x;
    snowPositions[i * 3 + 1] = yMin + Math.random() * Math.max(0.4, yMax - yMin);
    snowPositions[i * 3 + 2] = z;
    snowMin[i] = yMin;
    snowMax[i] = yMax;
    snowPhase[i] = Math.random() * TAU;
    snowSpeed[i] = 0.16 + Math.random() * 0.34;
    snowSize[i] = 0.9 + Math.random() * 1.5;
    snowAlpha[i] = 0.4 + Math.random() * 0.55;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  snowGeo.setAttribute('aMin', new THREE.BufferAttribute(snowMin, 1));
  snowGeo.setAttribute('aMax', new THREE.BufferAttribute(snowMax, 1));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhase, 1));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeed, 1));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1));
  snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(snowAlpha, 1));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSwirl: { value: 0.1 },
      uShakeAge: { value: 10 },
      uShakeAmp: { value: 1 },
      uSwirlTurn: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSwirl;
      uniform float uPixelRatio;
      uniform float uShakeAge;
      uniform float uShakeAmp;
      uniform float uSwirlTurn;
      attribute float aMin;
      attribute float aMax;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        float span = max(0.4, aMax - aMin);
        float r1 = clamp((aSize - 0.9) / 1.5, 0.0, 1.0);
        float r2 = clamp((aAlpha - 0.4) / 0.55, 0.0, 1.0);
        float age = max(0.0, uShakeAge - (0.02 + 0.1 * r2));
        float riseDur = 0.34 + 0.22 * r2;
        float fallDur = 1.15 + 0.95 * r1;
        float peak = (1.05 + 3.25 * r1) * uShakeAmp;
        float up = clamp(age / riseDur, 0.0, 1.0);
        float rise = peak * (1.0 - (1.0 - up) * (1.0 - up));
        float down = clamp((age - riseDur - 0.12 - 0.34 * r2) / fallDur, 0.0, 1.0);
        float fall = peak * (0.72 * down * down + 0.28 * down * down * down);
        float lift = rise - fall;
        float liftN = clamp(lift / max(peak, 0.001), 0.0, 1.0);
        float fallen = mod((aMax - position.y) + uTime * aSpeed + uSwirl * (0.5 + aPhase * 0.12) - lift, span);
        vec3 p = position;
        p.y = aMax - fallen;
        p.x += sin(uTime * 0.62 + aPhase) * 0.11 + sin(uTime * 0.3 + aPhase * 2.1) * 0.05;
        p.x += sin(uTime * 3.2 + aPhase * 3.0) * uSwirl * 0.38;
        p.z += cos(uTime * 0.54 + aPhase * 1.3) * 0.09;
        p.z += cos(uTime * 2.8 + aPhase * 2.2) * uSwirl * 0.38;
        float turn = uSwirlTurn * liftN;
        float ct = cos(turn);
        float st = sin(turn);
        p.xz = vec2(p.x * ct - p.z * st, p.x * st + p.z * ct);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (128.0 / max(10.0, -mv.z));
        float edge = smoothstep(0.0, 0.3, p.y - aMin) * smoothstep(0.0, 0.32, aMax - p.y);
        float twinkle = 0.75 + 0.25 * sin(uTime * 1.8 + aPhase * 5.0);
        vAlpha = aAlpha * edge * twinkle;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = smoothstep(0.5, 0.1, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(1.0, 0.975, 0.925, a);
      }
    `,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  snow.renderOrder = 8;
  orbit.add(snow);

  const smokePuffs = [];
  for (let i = 0; i < 11; i += 1) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTexture,
      color: 0xd9d5ce,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 7;
    orbit.add(sprite);
    smokePuffs.push({ sprite, mat, age: (i / 11) * 3.6, life: 3.4 + (i % 3) * 0.45, wobble: i * 1.71, drift: (i % 4) * 0.02 });
  }

  const BURST_COUNT = 84;
  const burstPositions = new Float32Array(BURST_COUNT * 3);
  const burstColors = new Float32Array(BURST_COUNT * 3);
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstColors, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.58,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  burstPoints.visible = false;
  burstPoints.renderOrder = 9;
  orbit.add(burstPoints);
  const burstParticles = [];
  for (let i = 0; i < BURST_COUNT; i += 1) {
    burstParticles.push({ active: false, life: 0, max: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 0.8, b: 0.4 });
  }
  let burstCursor = 0;

  function addBurst(position, colorHex, count = 26, power = 1) {
    const base = new THREE.Color(colorHex);
    for (let i = 0; i < count; i += 1) {
      const idx = burstCursor % BURST_COUNT;
      burstCursor += 1;
      const s = burstParticles[idx];
      burstPoints.visible = true;
      const theta = Math.random() * TAU;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (0.55 + Math.random() * 1.45) * power;
      s.active = true;
      s.life = 0;
      s.max = 0.55 + Math.random() * 0.65;
      s.x = position.x + (Math.random() - 0.5) * 0.08;
      s.y = position.y + (Math.random() - 0.5) * 0.08;
      s.z = position.z + (Math.random() - 0.5) * 0.08;
      const sp = Math.sin(phi);
      s.vx = Math.cos(theta) * sp * speed;
      s.vy = Math.cos(phi) * speed * 0.8 + 0.55;
      s.vz = Math.sin(theta) * sp * speed;
      const c = base.clone().offsetHSL((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.35) * 0.18);
      s.r = c.r;
      s.g = c.g;
      s.b = c.b;
    }
  }

  function updateBursts(dt) {
    let any = false;
    for (let i = 0; i < BURST_COUNT; i += 1) {
      const s = burstParticles[i];
      if (!s.active) {
        burstColors[i * 3] = 0;
        burstColors[i * 3 + 1] = 0;
        burstColors[i * 3 + 2] = 0;
        burstPositions[i * 3] = 0;
        burstPositions[i * 3 + 1] = -50;
        burstPositions[i * 3 + 2] = 0;
        continue;
      }
      s.life += dt;
      if (s.life >= s.max) {
        s.active = false;
        burstColors[i * 3] = 0;
        burstColors[i * 3 + 1] = 0;
        burstColors[i * 3 + 2] = 0;
        burstPositions[i * 3 + 1] = -50;
        continue;
      }
      const drag = Math.exp(-1.8 * dt);
      s.vx *= drag;
      s.vz *= drag;
      s.vy = s.vy * drag - 1.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const fade = Math.pow(1 - s.life / s.max, 1.25);
      burstPositions[i * 3] = s.x;
      burstPositions[i * 3 + 1] = s.y;
      burstPositions[i * 3 + 2] = s.z;
      any = true;
      burstColors[i * 3] = s.r * fade;
      burstColors[i * 3 + 1] = s.g * fade;
      burstColors[i * 3 + 2] = s.b * fade;
    }
    burstPoints.visible = any;
    if (!any) return;
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.color.needsUpdate = true;
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let mode = 'landing';
  let noteOpen = false;
  let reduced = false;
  let motionScale = 1;
  let hoverId = null;
  let pointer = null;
  let dragging = false;
  let yaw = 0;
  let yawVel = 0;
  let autoSpin = 0;
  let lastInteract = performance.now();
  let windClock = 0;
  let sentWind = 0;
  let lastWhoosh = 0;
  let shakeEnergy = 0;
  let swirlEnergy = 0;
  let swirlTurn = 0;
  let shakeAge = 10;
  let treeFlash = 0;
  let celebrateLeft = 0;
  let celebrateClock = 0;
  let shownProgress = 0;
  let elapsed = 0;
  let snowTime = 0;
  let target = { D: 32, x: 0, y: ROOT_Y };
  const view = { D: 32, x: 0, y: ROOT_Y };

  function computeTarget() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const compact = h <= 520 && w > h && w <= 950;
    const mobile = !compact && w <= 720;
    let b;
    if (compact) {
      if (mode === 'landing') b = { cx: 0.73, cy: 0.5, aw: 0.46, ah: 0.9 };
      else if (mode === 'finale') b = { cx: 0.24, cy: 0.5, aw: 0.4, ah: 0.86 };
      else if (noteOpen) b = { cx: 0.27, cy: 0.5, aw: 0.38, ah: 0.8 };
      else b = { cx: 0.5, cy: 0.52, aw: 0.56, ah: 0.78 };
    } else if (mobile) {
      if (mode === 'landing') b = { cx: 0.5, cy: 0.675, aw: 0.9, ah: 0.41 };
      else if (mode === 'finale') b = { cx: 0.5, cy: 0.235, aw: 0.72, ah: 0.35 };
      else if (noteOpen) b = { cx: 0.5, cy: 0.235, aw: 0.8, ah: 0.34 };
      else b = { cx: 0.5, cy: 0.45, aw: 0.97, ah: 0.62 };
    } else {
      if (mode === 'landing') b = { cx: 0.71, cy: 0.51, aw: 0.46, ah: 0.86 };
      else if (mode === 'finale') b = { cx: 0.32, cy: 0.5, aw: 0.52, ah: 0.84 };
      else if (noteOpen) b = { cx: 0.345, cy: 0.5, aw: 0.5, ah: 0.72 };
      else b = { cx: 0.5, cy: 0.49, aw: 0.62, ah: 0.74 };
    }
    const aspect = w / h;
    const D = Math.max(WORLD_W / (2 * TAN * aspect * b.aw), WORLD_H / (2 * TAN * b.ah));
    const sx = 2 * b.cx - 1;
    const sy = 1 - 2 * b.cy;
    return { D, x: sx * D * TAN * aspect, y: ROOT_Y + sy * D * TAN };
  }

  function refreshTarget(snap = false) {
    target = computeTarget();
    if (snap) {
      view.D = target.D;
      view.x = target.x;
      view.y = target.y;
    }
  }

  function syncCursor() {
    let cursor = 'default';
    if (mode === 'explore' && !noteOpen) {
      cursor = dragging ? 'grabbing' : hoverId ? 'pointer' : 'grab';
    }
    canvas.style.cursor = cursor;
    document.body.classList.toggle('is-dragging', dragging);
  }

  function clearHover() {
    if (!hoverId) return;
    if (items[hoverId]) items[hoverId].hovered = false;
    hoverId = null;
    onHover(null);
    syncCursor();
  }

  function updateHover(id, clientX, clientY) {
    if (id !== hoverId) {
      if (hoverId && items[hoverId]) items[hoverId].hovered = false;
      if (id && items[id]) items[id].hovered = true;
      hoverId = id;
      if (!id) onHover(null);
    }
    if (id) onHover({ id, x: clientX, y: clientY });
    syncCursor();
  }

  function pickItem(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    let nearest = null;
    let nearestDist = Infinity;
    ITEM_IDS.forEach((id) => {
      const it = items[id];
      if (it.state !== 'idle') return;
      const hits = raycaster.intersectObject(it.hit, false);
      if (hits.length && hits[0].distance < nearestDist) {
        nearest = id;
        nearestDist = hits[0].distance;
      }
    });
    return nearest;
  }

  function onPointerDown(e) {
    if (mode !== 'explore' || noteOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearHover();
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastT: performance.now(), startT: performance.now() };
    dragging = false;
    autoSpin = 0;
    yawVel = 0;
    lastInteract = performance.now();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (error) {
      pointer.captureFailed = true;
    }
  }

  function onPointerMove(e) {
    if (pointer && pointer.id === e.pointerId) {
      const now = performance.now();
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      if (!dragging && Math.hypot(dx, dy) > 5) {
        dragging = true;
        syncCursor();
      }
      if (dragging) {
        const stepX = e.clientX - pointer.lastX;
        const dt = Math.max(8, now - pointer.lastT) / 1000;
        yaw += stepX * 0.0072;
        yawVel = clamp((stepX * 0.0072) / dt, -4.2, 4.2);
        pointer.lastX = e.clientX;
        pointer.lastT = now;
        lastInteract = now;
      }
      return;
    }
    if (e.target === canvas && mode === 'explore' && !noteOpen && e.pointerType !== 'touch') {
      updateHover(pickItem(e.clientX, e.clientY), e.clientX, e.clientY);
    }
  }

  function endPointer(e, allowClick) {
    if (!pointer || pointer.id !== e.pointerId) return;
    const wasDragging = dragging;
    const startX = pointer.x;
    const startY = pointer.y;
    const startT = pointer.startT;
    pointer = null;
    dragging = false;
    try {
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    } catch (error) {
      pointer = null;
    }
    if (!wasDragging && allowClick && mode === 'explore' && !noteOpen) {
      const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (moved < 8 && performance.now() - startT < 800) {
        const id = pickItem(e.clientX, e.clientY);
        if (id) {
          yawVel = 0;
          lastInteract = performance.now();
          onPick(id);
        }
      }
    }
    if (!wasDragging) yawVel = 0;
    if (wasDragging && Math.abs(yawVel) > 1.05) {
      lastWhoosh = performance.now();
      onWhoosh(clamp(Math.abs(yawVel) / 4.2, 0.3, 1));
    }
    lastInteract = performance.now();
    syncCursor();
  }

  function onPointerUp(e) {
    endPointer(e, true);
  }

  function onPointerCancel(e) {
    endPointer(e, false);
  }

  function onPointerLeave(e) {
    if (!pointer && e.target === canvas) clearHover();
  }

  function onWindowBlur() {
    if (!pointer) return;
    pointer = null;
    dragging = false;
    yawVel = 0;
    lastInteract = performance.now();
    syncCursor();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('blur', onWindowBlur);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    snowMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    refreshTarget(false);
  }
  window.addEventListener('resize', onResize);

  function setMode(next) {
    mode = next;
    autoSpin = 0;
    if (mode !== 'explore') {
      pointer = null;
      dragging = false;
      yawVel = 0;
      clearHover();
    } else {
      lastInteract = performance.now() - 600;
    }
    refreshTarget(false);
    syncCursor();
  }

  function setNoteOpen(open) {
    noteOpen = Boolean(open);
    if (noteOpen) {
      yawVel = 0;
      if (!dragging) clearHover();
    } else {
      lastInteract = performance.now();
    }
    refreshTarget(false);
    syncCursor();
  }

  function setState(state = {}) {
    const hungSet = new Set((state.hung || []).filter((id) => ITEM_IDS.includes(id)));
    shownProgress = hungSet.size;
    ITEM_IDS.forEach((id) => {
      const it = items[id];
      if (it.resolveFlight) {
        const resolve = it.resolveFlight;
        it.resolveFlight = null;
        it.promise = null;
        resolve(false);
      }
      it.flight = null;
      it.hovered = false;
      if (hungSet.has(id)) {
        it.state = 'hung';
        it.hungAt = 0;
        it.root.position.copy(it.slot);
        it.root.rotation.set(0, it.meta.hangRotY, id === 'key' ? 0.24 : 0);
        it.scale = it.meta.hungScale;
        it.root.scale.setScalar(it.scale);
        if (id === 'flame') {
          it.root.position.set(it.slot.x, it.slot.y, it.slot.z);
        }
      } else {
        it.state = 'idle';
        it.scale = 1;
        it.root.position.copy(it.base);
        it.root.rotation.set(0, it.phase, 0);
        it.root.scale.setScalar(1);
      }
    });
    clearHover();
  }

  function hangItem(id) {
    const it = items[id];
    if (!it) return Promise.resolve(false);
    if (it.state === 'hung') return Promise.resolve(true);
    if (it.state === 'flying' && it.promise) return it.promise;
    clearHover();
    it.hovered = false;
    const from = it.root.position.clone();
    const to = it.slot.clone();
    const ctrl = from.clone().add(to).multiplyScalar(0.5);
    ctrl.y = Math.max(from.y, to.y) + 1.4;
    ctrl.z += 0.55;
    const startRotY = it.root.rotation.y;
    const endRotY = it.meta.hangRotY + Math.ceil((startRotY - it.meta.hangRotY + 1.2) / TAU) * TAU;
    it.state = 'flying';
    it.flight = { t: 0, dur: 1.05, from, to, ctrl, startRotY, endRotY, startScale: it.root.scale.x };
    const promise = new Promise((resolve) => {
      it.resolveFlight = resolve;
    });
    it.promise = promise;
    syncCursor();
    return promise;
  }

  function setReducedMotion(value) {
    reduced = Boolean(value);
    motionScale = reduced ? 0.4 : 1;
  }

  function triggerShake() {
    shakeEnergy = 1;
    swirlEnergy = 1;
    shakeAge = 0;
    swirlTurn = (Math.random() < 0.5 ? -1 : 1) * (1.55 + Math.random() * 0.75);
    lastInteract = performance.now();
  }

  function celebrate() {
    treeFlash = 1;
    shakeEnergy = Math.max(shakeEnergy, 0.6);
    celebrateLeft = 5;
    celebrateClock = 0;
    const top = slots.star.clone().add(new THREE.Vector3(0, -0.12, 0.35));
    addBurst(top, 0xffe4ad, 34, 1.5);
    addBurst(slots.heart.clone().add(new THREE.Vector3(-0.15, 0.2, 0.55)), 0xff8f80, 20, 1.1);
    addBurst(slots.key.clone().add(new THREE.Vector3(0.25, 0.2, 0.55)), 0xffdb90, 20, 1.1);
    addBurst(slots.snowflake.clone().add(new THREE.Vector3(0, 0.1, 0.55)), 0xcfeff2, 22, 1.15);
    addBurst(slots.gift.clone().add(new THREE.Vector3(0.08, 0.2, 0.5)), 0xffcf8a, 20, 1.1);
  }

  function updateOrbit(dt) {
    const now = performance.now();
    const prevYaw = yaw;
    if (mode === 'landing') {
      yaw += dt * 0.065 * motionScale;
      yawVel = 0;
      autoSpin = 0;
    } else if (mode === 'finale') {
      const hero = -0.12 + Math.round((yaw + 0.12) / TAU) * TAU;
      yaw += (hero - yaw) * (1 - Math.exp(-1.5 * dt * Math.max(0.65, motionScale)));
      yawVel = 0;
      autoSpin = 0;
    } else if (!dragging) {
      let step = 0;
      if (!noteOpen && Math.abs(yawVel) > 0.0005) {
        step += yawVel * dt;
        yawVel *= Math.exp(-2.6 * dt);
        if (Math.abs(yawVel) < 0.015) yawVel = 0;
      } else {
        yawVel = 0;
      }
      const wantAuto = !noteOpen && !reduced && now - lastInteract > 750 ? 1 : 0;
      autoSpin = damp(autoSpin, wantAuto, wantAuto ? 1.7 : 7, dt);
      if (autoSpin > 0.0005) step += dt * 0.062 * autoSpin;
      yaw += step;
    } else {
      autoSpin = 0;
    }
    orbit.rotation.y = yaw;

    const spin = dt > 0.0001 ? (yaw - prevYaw) / dt : 0;
    windClock += dt;
    if (windClock >= 0.06) {
      windClock = 0;
      const raw = mode === 'explore' && !noteOpen ? clamp(Math.abs(spin) / 3, 0, 1) : 0;
      const level = raw < 0.03 ? 0 : raw;
      if (Math.abs(level - sentWind) > 0.025 || (level === 0 && sentWind !== 0)) {
        sentWind = level;
        onWind(level, spin >= 0 ? 1 : -1);
      }
      if (level > 0.3 && Math.abs(spin) > 1.2 && now - lastWhoosh > 620) {
        lastWhoosh = now;
        onWhoosh(clamp(level * 1.1, 0.3, 1));
      }
    }
  }

  function updateView(dt) {
    const rate = mode === 'finale' ? 2.6 : 4.6;
    view.D = damp(view.D, target.D, rate, dt);
    view.x = damp(view.x, target.x, rate, dt);
    view.y = damp(view.y, target.y, rate, dt);
    shakeEnergy *= Math.exp(-2.3 * dt);
    swirlEnergy *= Math.exp(-0.85 * dt);
    treeFlash *= Math.exp(-1.7 * dt);
    root.position.x = view.x + Math.sin(elapsed * 32) * 0.035 * shakeEnergy * motionScale;
    root.position.y = view.y + Math.cos(elapsed * 28) * 0.028 * shakeEnergy * motionScale;
    root.position.z = 0;
    root.rotation.z = Math.sin(elapsed * 35) * 0.011 * shakeEnergy * motionScale;
    root.rotation.x = Math.sin(elapsed * 27 + 1.1) * 0.007 * shakeEnergy * motionScale;
    camera.position.set(0, 0, view.D);
    camera.lookAt(0, 0, 0);
  }

  function updateFlame(t) {
    const fl = itemFlames.flame;
    if (!fl) return;
    fl.outer.scale.set(1, 1 + Math.sin(t * 9.5) * 0.09 + Math.sin(t * 5.3) * 0.05, 1);
    fl.outer.rotation.y = t * 1.2;
    const s = 1 + Math.sin(t * 11.2 + 1.4) * 0.12;
    fl.inner.scale.set(0.56, 0.56 * s, 0.56);
  }

  function updateItems(dt, t) {
    ITEM_IDS.forEach((id) => {
      const it = items[id];
      const m = it.meta;
      if (it.state === 'idle') {
        it.root.position.set(it.base.x, it.base.y + Math.sin(t * 1.55 + it.phase) * 0.06, it.base.z);
        it.root.rotation.set(0, it.phase + t * m.spin, Math.sin(t * 1.1 + it.phase) * 0.07);
        it.scale = damp(it.scale, 1.08 * (it.hovered ? 1.12 : 1), 9, dt);
        it.root.scale.setScalar(it.scale);
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + it.phase);
        it.glow.material.opacity = m.glow * (0.72 + 0.4 * pulse) * (it.hovered ? 1.25 : 1);
        const gs = m.glowSize * (1 + 0.2 * pulse);
        it.glow.scale.set(gs, gs, 1);
        if (id === 'flame') updateFlame(t);
      } else if (it.state === 'hung') {
        const sway = Math.sin(t * 1.25 + it.phase);
        it.root.position.copy(it.slot);
        it.root.position.y += Math.sin(t * 1.4 + it.phase) * 0.006;
        it.root.rotation.set(
          sway * 0.025,
          m.hangRotY + (id === 'star' ? (t - it.hungAt) * 0.34 : 0) + sway * 0.1,
          (id === 'key' ? 0.24 : 0) + sway * 0.055
        );
        it.scale = damp(it.scale, m.hungScale, 7, dt);
        it.root.scale.setScalar(it.scale);
        it.glow.material.opacity = m.glow * 0.92 * (0.9 + 0.1 * Math.sin(t * 2.8 + it.phase)) + (mode === 'finale' ? 0.06 : 0);
        it.glow.scale.set(m.glowSize, m.glowSize, 1);
        if (id === 'flame') updateFlame(t);
      } else if (it.state === 'flying' && it.flight) {
        const f = it.flight;
        f.t += dt;
        const u = clamp(f.t / f.dur, 0, 1);
        const e = easeInOut(u);
        const a = 1 - e;
        it.root.position.set(
          a * a * f.from.x + 2 * a * e * f.ctrl.x + e * e * f.to.x,
          a * a * f.from.y + 2 * a * e * f.ctrl.y + e * e * f.to.y,
          a * a * f.from.z + 2 * a * e * f.ctrl.z + e * e * f.to.z
        );
        it.root.rotation.set(
          Math.sin(u * Math.PI) * 0.3 * (1 - e),
          f.startRotY + (f.endRotY - f.startRotY) * e,
          (id === 'key' ? 0.24 * e : 0) + Math.sin(u * Math.PI) * 0.12
        );
        it.root.scale.setScalar(lerp(f.startScale, m.hungScale, e) * (1 + Math.sin(u * Math.PI) * 0.16));
        it.glow.material.opacity = m.glow + Math.sin(u * Math.PI) * 0.22;
        it.glow.scale.set(m.glowSize, m.glowSize, 1);
        if (id === 'flame') updateFlame(t);
        if (u >= 1) {
          it.state = 'hung';
          it.flight = null;
          it.hungAt = t;
          it.root.position.copy(it.slot);
          it.root.rotation.set(0, m.hangRotY, id === 'key' ? 0.24 : 0);
          it.scale = m.hungScale;
          it.root.scale.setScalar(it.scale);
          addBurst(it.slot, m.color, 26, 1.12);
          if (id === 'star') addBurst(it.slot, 0xffe7b4, 18, 1.4);
          const resolve = it.resolveFlight;
          it.resolveFlight = null;
          it.promise = null;
          if (resolve) resolve(true);
        }
      }
    });
  }

  const treeColorScratch = new THREE.Color();
  function updateTreeColors(t, override = null, flash = 0) {
    const progress = override === null ? shownProgress : override;
    const lvl = 0.28 + progress * 0.72 + (mode === 'finale' ? 0.08 : 0) + flash * 0.2;
    for (let i = 0; i < lightCount; i += 1) {
      const flick = 0.74 + 0.26 * Math.sin(t * (1.1 + (i % 5) * 0.16) + lightPhase[i]) + 0.08 * Math.sin(t * 3.3 + i * 2.17);
      const b = Math.min(1.32, Math.max(0.06, lvl * flick));
      treeColorScratch.setRGB(lightBase[i].r * b, lightBase[i].g * b, lightBase[i].b * b);
      treeLights.setColorAt(i, treeColorScratch);
    }
    if (treeLights.instanceColor) treeLights.instanceColor.needsUpdate = true;
    treeGlowMat.opacity = clamp(0.03 + progress * 0.17 + (mode === 'finale' ? 0.045 : 0) + flash * 0.06, 0, 0.52);
    const starHung = items.star.state === 'hung';
    topStarMat.opacity = starHung ? clamp(0.54 + 0.1 * Math.sin(t * 2.4) + flash * 0.22 + (mode === 'finale' ? 0.14 : 0), 0, 1) : 0;
    const ts = 2.35 + (mode === 'finale' ? 0.35 : 0) + flash * 0.3 + 0.12 * Math.sin(t * 2.1);
    topStarGlow.scale.set(ts, ts, 1);
    treeLight.intensity = (1.0 + progress * 5.8 + (mode === 'finale' ? 1.6 : 0)) * (0.96 + 0.04 * Math.sin(t * 1.9)) + flash * 2.4;
  }

  function updateScene(dt, t) {
    let hungNow = 0;
    ITEM_IDS.forEach((id) => {
      if (items[id].state === 'hung') hungNow += 1;
    });
    shownProgress = damp(shownProgress, hungNow, 2.3, dt);
    updateTreeColors(t, null, treeFlash);

    winGlowA.material.opacity = 0.47 + 0.035 * Math.sin(t * 2.6) + 0.018 * Math.sin(t * 7.1);
    winGlowC.material.opacity = 0.33 + 0.03 * Math.sin(t * 3.1 + 1);
    winGlowB.material.opacity = 0.43 + 0.03 * Math.sin(t * 2.2 + 2);
    windowLight.intensity = 5.3 + 0.25 * Math.sin(t * 2.4) + shownProgress * 0.7;

    foxTail.rotation.y = Math.sin(t * 1.35) * 0.15 + Math.sin(t * 0.7) * 0.05;
    foxTail.rotation.z = Math.sin(t * 1.1 + 1) * 0.035;
    foxHead.rotation.y = Math.sin(t * 0.45 + 0.4) * 0.14 - 0.08;
    foxHead.rotation.z = Math.sin(t * 0.9) * 0.025;
    foxHead.position.y = 0.56 + Math.sin(t * 1.2) * 0.007;

    snowTime += dt * (reduced ? 0.42 : 1) * (1 + shakeEnergy * 1.2);
    if (shakeAge < 10) shakeAge = Math.min(10, shakeAge + dt);
    snowMat.uniforms.uTime.value = snowTime;
    snowMat.uniforms.uSwirl.value = 0.08 + swirlEnergy * 1.05;
    snowMat.uniforms.uShakeAge.value = shakeAge;
    snowMat.uniforms.uShakeAmp.value = motionScale;
    snowMat.uniforms.uSwirlTurn.value = swirlTurn;

    for (let i = 0; i < smokePuffs.length; i += 1) {
      const p = smokePuffs[i];
      p.age += dt * (reduced ? 0.5 : 1) * (1 + shakeEnergy * 0.5);
      if (p.age >= p.life) p.age -= p.life;
      const f = p.age / p.life;
      p.sprite.position.set(
        smokeOrigin.x + Math.sin(f * 5.2 + p.wobble) * 0.1 * f + p.drift * f * 2.2 + f * 0.08,
        smokeOrigin.y + f * 0.95,
        smokeOrigin.z + Math.cos(f * 4.1 + p.wobble) * 0.08 * f
      );
      const s = 0.17 + f * 0.72;
      p.sprite.scale.set(s, s, 1);
      p.mat.opacity = Math.sin(Math.min(1, f * 3.6) * Math.PI * 0.5) * Math.pow(1 - f, 1.35) * 0.5;
    }

    if (celebrateLeft > 0) {
      celebrateClock += dt;
      if (celebrateClock >= 0.27) {
        celebrateClock = 0;
        celebrateLeft -= 1;
        const ang = Math.random() * TAU;
        const rr = 0.35 + Math.random() * 0.75;
        const spot = new THREE.Vector3(
          treePos.x + Math.cos(ang) * rr,
          treePos.y + 0.9 + Math.random() * 2.1,
          treePos.z + Math.sin(ang) * rr * 0.5 + 0.25
        );
        const palette = [0xffd27a, 0xffb45e, 0xff8a74, 0xfff0c8];
        addBurst(spot, palette[celebrateLeft % palette.length], 18, 1.15);
      }
    }
  }

  function snapshot(w = 760, h = 1000) {
    const prevPR = renderer.getPixelRatio();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);
    const prevAspect = camera.aspect;
    const prevCamPos = camera.position.clone();
    const prevRootPos = root.position.clone();
    const prevRootRot = root.rotation.clone();
    const prevOrbit = orbit.rotation.y;
    const prevSwirl = snowMat.uniforms.uSwirl.value;
    let copy = null;
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      snowMat.uniforms.uPixelRatio.value = 1;
      snowMat.uniforms.uSwirl.value = 0.06;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const D = Math.max(WORLD_W / (2 * TAN * (w / h) * 0.96), (WORLD_H / (2 * TAN * 0.98)) * 1.02);
      camera.position.set(0, 0, D);
      camera.lookAt(0, 0, 0);
      root.position.set(0, ROOT_Y, 0);
      root.rotation.set(0, 0, 0);
      orbit.rotation.y = -0.1;
      smokePuffs.forEach((p) => {
        p.mat.opacity = 0.0001;
      });
      updateTreeColors(elapsed, 1, 0.3);
      renderer.clear();
      renderer.render(scene, camera);
      copy = document.createElement('canvas');
      copy.width = w;
      copy.height = h;
      copy.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h);
    } catch (error) {
      copy = null;
    } finally {
      renderer.setPixelRatio(prevPR);
      renderer.setSize(prevSize.x, prevSize.y, false);
      snowMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      snowMat.uniforms.uSwirl.value = prevSwirl;
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      camera.position.copy(prevCamPos);
      camera.lookAt(0, 0, 0);
      root.position.copy(prevRootPos);
      root.rotation.copy(prevRootRot);
      orbit.rotation.y = prevOrbit;
      renderer.render(scene, camera);
    }
    return copy;
  }

  function dispose() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onWindowBlur);
    renderer.dispose();
  }

  const clock = new THREE.Clock();
  let rafId = 0;

  function frame() {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    updateOrbit(dt);
    updateView(dt);
    updateItems(dt, elapsed);
    updateScene(dt, elapsed);
    updateBursts(dt);
    renderer.render(scene, camera);
  }

  onResize();
  refreshTarget(true);
  updateView(0.016);
  updateScene(0.016, 0);
  renderer.render(scene, camera);
  syncCursor();
  clock.start();
  frame();

  return {
    resize: onResize,
    setMode,
    setNoteOpen,
    setState,
    hangItem,
    setReducedMotion,
    triggerShake,
    celebrate,
    snapshot,
    dispose,
  };
}


