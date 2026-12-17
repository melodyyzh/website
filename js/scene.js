// The signature scene: one particle that gains dimensions.
// A polymer-grafted nanoparticle collapses from beads to one site (coarse-graining), its polymer
// shell grows with chain length α (design dimension), copies of it settle into an FCC crystal
// (inverse design), it turns into an anisotropic cube that you can rotate (shape & orientation),
// training points gather around it (training data), and finally the particles become chips on
// a wafer (applied R&D).
//
// One InstancedMesh of "cube-spheres": a vertex shader morphs each instance from a sphere to a
// rounded cube (aMorph.x), tints Janus caps (aMorph.y) and darkens the grafted core (aMorph.z).
// A second InstancedMesh draws the soft polymer shells (additive rim glow), a third the polymer
// beads, and a point cloud the training configurations. No post-processing.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { story, ACCENTS, KEYFRAMES, K, ALPHA_MIN, clamp, smooth, strengthAt, strengthColor } from "./story.js";

const VOID = 0x090b10;
const Y = new THREE.Vector3(0, 1, 0);
const R0 = 0.56; // sphere radius at scale 1 (the cube's half-size is 0.5)
const PAIR_X = 0.85; // half the centre-to-centre distance of the cube pair

// Shell thickness follows the capping-layer ratio L/R reported for these particles
// (0.45 at α = 3 up to 1.33 at α = 8, JCTC 2025 Table 3). Schematic, not to scale.
const lambda = (a) => 0.45 + (a - 3) * 0.176;
const shellR = (a, s = 1) => R0 * s * (1 + lambda(a));
// Pair spacing grows with chain length, as the free-energy minimum moves outward.
const pairD = (a) => 2 * R0 * (1.17 + (0.26 * (a - 3)) / 5);
// Lattice spacing: open lattices for long chains, dense ones for short chains.
const latticeNN = (a) => 1.16 + 0.07 * (a - 3);

// Camera per keyframe. `off` shifts the particles right so text on the left stays clear.
const CAMS = [
  { pos: [0, 0.4, 15], look: [0, 0, 0], off: 1.2, exposure: 0.95 }, // hero
  { pos: [1.1, 1.5, 7.4], look: [0, 0, 0], off: 1.9, exposure: 1.05 }, // coarse-grain
  { pos: [0.5, 0.9, 9.6], look: [0, 0, 0], off: 2.3, exposure: 1.05 }, // design
  { pos: [13, 9.5, 19], look: [0, 0, 0], off: 5.4, exposure: 1.0 }, // inverse design
  { pos: [0.7, 3.6, 7.0], look: [0, 0, 0], off: 1.9, exposure: 1.05 }, // shape
  { pos: [2.8, 3.6, 10.2], look: [0, 0, 0], off: 2.5, exposure: 1.05, nz: 1.2 }, // training data (nz: extra pull-back on phones)
  { pos: [0, 22, 20.5], look: [0, -1, 0], off: 5.2, exposure: 1.0 }, // applied (wafer)
  { pos: [0, 30, 14], look: [0, -1, 0], off: 3, exposure: 0.55 }, // dossier
];

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.5)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sphere ↔ rounded-cube morph, Janus caps and dark grafted core, injected into the standard material.
function morphMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({ color: 0x9ea8b8, metalness: 0.85, roughness: 0.26 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 aMorph;
varying float vPatch;
varying float vCore;`
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec3 mN = normalize(position);
vec3 mA = abs(mN);
float mS = pow(dot(pow(mA, vec3(8.0)), vec3(1.0)), 0.125);
vec3 objectNormal = normalize(mix(mN, normalize(sign(mN) * pow(mA, vec3(7.0))), aMorph.x));
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.xyz);
#endif`
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = mix(mN * ${R0.toFixed(3)}, mN / mS * 0.5, aMorph.x);
vPatch = aMorph.y * smoothstep(0.5, 0.62, abs(mN.y));
vCore = aMorph.z;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec3 uCore;
uniform vec3 uPatch;
varying float vPatch;
varying float vCore;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, uPatch, vPatch);
diffuseColor.rgb = mix(diffuseColor.rgb, uCore, vCore);`
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.15, vPatch * 0.6);
metalnessFactor = mix(metalnessFactor, 0.4, vCore);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.42, vCore);`
      );
  };
  return material;
}

// Soft polymer shell: bright at the rim, faint in the middle, fades with distance.
function shellMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x7fdbea) }, uFog: { value: 0.05 } },
    vertexShader: `
attribute float aGlow;
varying float vGlow;
varying vec3 vN;
varying vec3 vV;
varying float vDepth;
void main() {
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalMatrix * mat3(instanceMatrix) * normal;
  vV = -mv.xyz;
  vDepth = -mv.z;
  vGlow = aGlow;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform float uFog;
varying float vGlow;
varying vec3 vN;
varying vec3 vV;
varying float vDepth;
void main() {
  float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float fog = exp(-pow(uFog * vDepth, 2.0));
  float a = (0.1 + 0.9 * pow(rim, 2.5)) * vGlow * fog;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// Training configurations: each point moves from its even-grid spot (position) to its shell
// spot (aShell). aInfo.x = 1 if the grid spot is inside the excluded volume; aInfo.y = stagger.
function samplePointsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x86e3c3) },
      uWaste: { value: new THREE.Color(0x9aa3af) },
      uShow: { value: 0 },
      uMix: { value: 0 },
      uFade: { value: 0 },
      uFog: { value: 0.05 },
      uSize: { value: 0.07 }, // world-space diameter
      uScale: { value: 1000 }, // pixels per world unit at distance 1
    },
    vertexShader: `
attribute vec3 aShell;
attribute vec2 aInfo;
uniform float uShow, uMix, uFade, uFog, uSize, uScale;
varying float vA;
varying float vWaste;
void main() {
  float s = smoothstep(aInfo.y * 0.6, aInfo.y * 0.6 + 0.4, uShow);
  float m = smoothstep(aInfo.y * 0.4, aInfo.y * 0.4 + 0.6, uMix);
  vec4 mv = modelViewMatrix * vec4(mix(position, aShell, m), 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.1);
  gl_PointSize = max(uSize * uScale / depth, 2.5) * s;
  vWaste = aInfo.x * (1.0 - m);
  vA = s * uFade * exp(-pow(uFog * depth, 2.0));
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform vec3 uWaste;
varying float vA;
varying float vWaste;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.3, d) * vA * mix(1.0, 0.55, vWaste);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uWaste, vWaste), a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
  });
}

// Faint glassy boundary of the excluded volume (where the partner cube's centre cannot go).
function exclusionMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x9aa3af) }, uAlpha: { value: 0 } },
    vertexShader: `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal;
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform float uAlpha;
varying vec3 vN;
varying vec3 vV;
void main() {
  float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  gl_FragColor = vec4(uColor, (0.015 + 0.3 * pow(rim, 3.0)) * uAlpha);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// Centre-to-centre distance at contact for two aligned rounded cubes, along unit direction n
// (the cubes are superellipsoids with exponent 8 and half-size 0.5).
const contactDist = (n) => 1.03 / Math.pow(n.x ** 8 + n.y ** 8 + n.z ** 8, 0.125);

export function startScene(canvas) {
  const lowPower = window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
  const N = lowPower ? 64 : 216;

  // ── renderer, scene, camera ────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(VOID, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(VOID, 0.042);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  const world = new THREE.Group();
  scene.add(world);

  // ── lights (tinted by the chapter accent) ──────────────────────────────────
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-5, 7, 6);
  const rim = new THREE.DirectionalLight(0x7fdbea, 3.6);
  rim.position.set(6, 2, -7);
  const fill = new THREE.HemisphereLight(0xa9b8cc, VOID, 0.35);
  scene.add(key, rim, fill);

  // ── particles: cores and shells ────────────────────────────────────────────
  const seg = lowPower ? 8 : 12;
  const geometry = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const morphArr = new Float32Array(N * 3);
  const morphAttr = new THREE.InstancedBufferAttribute(morphArr, 3);
  morphAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aMorph", morphAttr);
  const uniforms = { uCore: { value: new THREE.Color(0x2a2e36) }, uPatch: { value: new THREE.Color(0xff7d6b) } };
  const material = morphMaterial(uniforms);
  const mesh = new THREE.InstancedMesh(geometry, material, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  world.add(mesh);

  const shellGeo = new THREE.SphereGeometry(1, lowPower ? 20 : 28, lowPower ? 14 : 18);
  const glowArr = new Float32Array(N);
  const glowAttr = new THREE.InstancedBufferAttribute(glowArr, 1);
  glowAttr.setUsage(THREE.DynamicDrawUsage);
  shellGeo.setAttribute("aGlow", glowAttr);
  const shellMat = shellMaterial();
  const shells = new THREE.InstancedMesh(shellGeo, shellMat, N);
  shells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shells.frustumCulled = false;
  shells.renderOrder = 1;
  world.add(shells);

  // ── layouts ────────────────────────────────────────────────────────────────
  const rnd = mulberry32(11);
  const gas = [];
  for (let i = 0; i < N; i++) {
    // Desktop: biased right and deep into the fog so the text side stays calm.
    // Phones: centred and taller, to fill a portrait screen.
    const pos = lowPower
      ? new THREE.Vector3((rnd() * 2 - 1) * 6, (rnd() * 2 - 1) * 9, 2 - rnd() * 14)
      : new THREE.Vector3(-9 + 21 * Math.sqrt(rnd()), (rnd() * 2 - 1) * 6.2, 2 - rnd() * 18);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283));
    const axis = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    gas.push({
      pos,
      far: pos.clone().multiplyScalar(1.6).add(new THREE.Vector3(0, 0, -7)),
      quat,
      axis,
      spin: 0.08 + rnd() * 0.22,
      scale: 0.35 + rnd() * 0.5,
      phase: rnd() * Math.PI * 2,
      delay: rnd(),
      // Hero: mostly spheres, a few anisotropic hints. Shape chapter: ellipsoid / cube / Janus.
      heroKind: i % 6 === 3 ? 1 : i % 6 === 5 ? 2 : 0,
      farKind: i % 3,
    });
  }
  // The particle that gets coarse-grained, and its two neighbours, start near the middle.
  gas[0].pos.set(-2.2, 0.6, 0.5);
  gas[1].pos.set(2.6, -0.8, -0.5);
  for (const i of [0, 1, 2]) gas[i].heroKind = 0;

  // Polymer brush for chapter 1, drawn after the JCTC 2025 figure: 300 grafted chains of
  // touching beads on a dark core, spread evenly (Fibonacci sphere) and wandering outward.
  const CHAINS = 300;
  const perChain = lowPower ? 5 : 6;
  const BEAD_R = 0.047;
  const BOND = BEAD_R * 1.8;
  const brush = [];
  {
    const kick = new THREE.Vector3();
    for (let c = 0; c < CHAINS; c++) {
      const y = 1 - (2 * (c + 0.5)) / CHAINS;
      const r = Math.sqrt(1 - y * y);
      const phi = c * 2.399963;
      const dir = new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r);
      const step = dir.clone();
      const cur = dir.clone().multiplyScalar(R0 + BEAD_R * 0.55); // grafted bead sits half in the surface
      for (let j = 0; j < perChain; j++) {
        if (j > 0) {
          kick.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
          step.multiplyScalar(0.55).addScaledVector(dir, 0.3).addScaledVector(kick, 0.95).normalize();
          if (step.dot(dir) < 0.25) step.lerp(dir, 0.5).normalize();
          cur.addScaledVector(step, BOND);
        }
        brush.push({ pos: cur.clone(), inner: dir.clone().multiplyScalar(0.25), j, phase: rnd() * 6.283 });
      }
    }
  }
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xe57a14, roughness: 0.42, metalness: 0.05 });
  const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, lowPower ? 1 : 2), beadMat, brush.length);
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beads.frustumCulled = false;
  beads.visible = false;
  world.add(beads);

  // Training data for chapter 5 (thesis ch. 4). Cube I is fixed at the origin; each point is one
  // spot for the centre of partner cube J. Every sampled direction gets a column of radial points:
  // first evenly spaced in distance, then on shells of constant scaled distance that follow the
  // contact surface, crowded toward contact. Schematic: J keeps I's orientation here.
  const DIRS = lowPower ? 220 : 420;
  const RADII = 8;
  const sampleDirs = [];
  const gridPos = new Float32Array(DIRS * RADII * 3);
  const shellPos = new Float32Array(DIRS * RADII * 3);
  const info = new Float32Array(DIRS * RADII * 2);
  for (let d = 0; d < DIRS; d++) {
    const y = 1 - (2 * (d + 0.5)) / DIRS;
    const r = Math.sqrt(1 - y * y);
    const phi = d * 2.399963 + 0.7;
    const n = new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r);
    sampleDirs.push(n);
    const h = contactDist(n);
    for (let k = 0; k < RADII; k++) {
      const q = k / (RADII - 1);
      const rg = 0.3 + q * 2.1; // even grid
      const rs = h * (1 + 0.65 * q * q); // shells, crowded near contact
      const idx = d * RADII + k;
      gridPos.set([n.x * rg, n.y * rg, n.z * rg], idx * 3);
      shellPos.set([n.x * rs, n.y * rs, n.z * rs], idx * 3);
      info.set([rg < h ? 1 : 0, 0.35 * q + 0.65 * rnd()], idx * 2);
    }
  }
  const sampleGeo = new THREE.BufferGeometry();
  sampleGeo.setAttribute("position", new THREE.BufferAttribute(gridPos, 3));
  sampleGeo.setAttribute("aShell", new THREE.BufferAttribute(shellPos, 3));
  sampleGeo.setAttribute("aInfo", new THREE.BufferAttribute(info, 2));
  const sampleMat = samplePointsMaterial();
  const samplePts = new THREE.Points(sampleGeo, sampleMat);
  samplePts.frustumCulled = false;
  samplePts.renderOrder = 2;
  samplePts.visible = false;
  world.add(samplePts);

  // The excluded volume: a rounded cube whose surface is the contact distance in every direction.
  const exclGeo = new THREE.BoxGeometry(1, 1, 1, 14, 14, 14);
  {
    const pos = exclGeo.attributes.position;
    const n = new THREE.Vector3();
    for (let v = 0; v < pos.count; v++) {
      n.fromBufferAttribute(pos, v).normalize();
      n.multiplyScalar(contactDist(n) * 0.995);
      pos.setXYZ(v, n.x, n.y, n.z);
    }
    exclGeo.computeVertexNormals();
  }
  const exclMat = exclusionMaterial();
  const excl = new THREE.Mesh(exclGeo, exclMat);
  excl.renderOrder = 1;
  excl.visible = false;
  world.add(excl);

  // Partner cube J hops between nearby sampled directions, close to contact.
  const hops = [];
  {
    let cur = sampleDirs[0];
    for (let h = 0; h < 40; h++) {
      let next = cur;
      for (let tries = 0; tries < 400; tries++) {
        const cand = sampleDirs[Math.floor(rnd() * DIRS)];
        const cos = cand.dot(cur);
        if (cos < 0.93 && cos > 0.6) {
          next = cand;
          break;
        }
      }
      hops.push({ n: next, rho: 1.03 + rnd() * 0.2 });
      cur = next;
    }
  }
  const HOP_S = 1.2;
  const partnerP = new THREE.Vector3();
  const hopN = new THREE.Vector3();
  function partnerAt(time) {
    const x = time / HOP_S;
    const seg = Math.max(0, Math.floor(x));
    const a = hops[seg % hops.length];
    const b = hops[(seg + 1) % hops.length];
    const e = smooth(clamp((x - seg - 0.5) / 0.5)); // rest, then move
    hopN.copy(a.n).lerp(b.n, e).normalize();
    partnerP.copy(hopN).multiplyScalar(contactDist(hopN) * (a.rho + (b.rho - a.rho) * e));
  }

  // FCC crystallite for chapter 3 (nearest-neighbour distance 1), most central first, whole shells only.
  const fcc = [];
  {
    const a = Math.SQRT2;
    const basis = [
      [0, 0, 0],
      [0.5, 0.5, 0],
      [0.5, 0, 0.5],
      [0, 0.5, 0.5],
    ];
    for (let x = -4; x <= 4; x++)
      for (let y = -4; y <= 4; y++)
        for (let z = -4; z <= 4; z++) for (const b of basis) fcc.push(new THREE.Vector3((x + b[0]) * a, (y + b[1]) * a, (z + b[2]) * a));
    fcc.sort((u, v) => u.lengthSq() - v.lengthSq() || u.x - v.x || u.y - v.y || u.z - v.z);
    let count = Math.min(N, fcc.length);
    while (count < fcc.length && count > 0 && Math.abs(fcc[count].lengthSq() - fcc[count - 1].lengthSq()) < 1e-6) count--;
    fcc.length = count;
    // Sites 1 and 2: neighbours of the centre and of each other, so the design triangle lands on a lattice triangle.
    const j = fcc.findIndex((v, k) => k > 1 && Math.abs(v.lengthSq() - 1) < 1e-6 && Math.abs(v.distanceTo(fcc[1]) - 1) < 1e-6);
    if (j > 2) [fcc[2], fcc[j]] = [fcc[j], fcc[2]];
  }

  // Round wafer of flat "chips", most central first.
  const pitch = 0.9;
  const cells = [];
  const R = Math.ceil(Math.sqrt(N / Math.PI)) + 2;
  for (let gx = -R; gx <= R; gx++) for (let gz = -R; gz <= R; gz++) cells.push(new THREE.Vector3(gx * pitch, 0, gz * pitch));
  cells.sort((a, b) => a.lengthSq() - b.lengthSq() || a.x - b.x || a.z - b.z);
  // keep whole "rings" so the wafer edge is round, not ragged
  let count = Math.min(N, cells.length);
  while (count < cells.length && count > 0 && Math.abs(cells[count].lengthSq() - cells[count - 1].lengthSq()) < 1e-6) count--;
  const wafer = cells.slice(0, count);

  // A thin dark disc under the chips, so the grid reads as a silicon wafer.
  const waferRadius = Math.sqrt(wafer[wafer.length - 1].lengthSq()) + pitch * 0.9;
  const discMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.9, roughness: 0.28, transparent: true, opacity: 0 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(waferRadius, 96), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.14;
  world.add(disc);

  // ── helpers: ghost outline, centre lines and centre dots ───────────────────
  const ghostMat = new THREE.LineBasicMaterial({ color: 0x7fdbea, transparent: true, opacity: 0, depthTest: false });
  const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.08, 1.08, 1.08)), ghostMat);
  ghost.position.set(PAIR_X, 0, 0);
  ghost.renderOrder = 2;
  world.add(ghost);

  const dotTex = dotTexture();
  function guide(points) {
    const lineMat = new THREE.LineDashedMaterial({ color: 0xeeece6, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0, depthTest: false });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat);
    line.computeLineDistances();
    line.renderOrder = 3;
    const dotMat = new THREE.PointsMaterial({ color: 0xeeece6, size: 0.09, map: dotTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(points.slice(0, Math.min(points.length, 3))), dotMat);
    dots.renderOrder = 3;
    world.add(line, dots);
    return { line, dots, lineMat, dotMat };
  }
  // Chapter 4: the cube pair. Chapter 2: the three-particle cluster (closed loop, so 4 points).
  const pairGuide = guide([new THREE.Vector3(-PAIR_X, 0, 0), new THREE.Vector3(PAIR_X, 0, 0)]);
  const triGuide = guide([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const triPts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  // ── dust motes ─────────────────────────────────────────────────────────────
  const DUST = lowPower ? 350 : 800;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (rnd() * 2 - 1) * 18;
    dustPos[i * 3 + 1] = (rnd() * 2 - 1) * 10;
    dustPos[i * 3 + 2] = 6 - rnd() * 22;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xeeece6,
    size: 0.05,
    map: dotTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // ── poses ──────────────────────────────────────────────────────────────────
  const tmpQ = new THREE.Quaternion();
  const angleQ = new THREE.Quaternion();
  let latticeSpin = 0;

  const makePose = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), shape: 0, patch: 0, dark: 0, glow: 0, shell: 0 });

  function gasShape(o, g, kind, s) {
    if (kind === 1) {
      o.shape = 1;
      o.s.setScalar(s);
    } else if (kind === 2) {
      o.s.set(s * 0.72, s * 1.45, s * 0.72); // ellipsoid
    } else {
      o.s.setScalar(s);
    }
  }

  function farGas(o, g, c, spinRate) {
    o.p.copy(g.far);
    o.q.copy(g.quat);
    if (!c.still) o.q.multiply(tmpQ.setFromAxisAngle(g.axis, c.t * g.spin * spinRate));
  }

  // Background for the anisotropic chapters: ellipsoids, cubes and triblock Janus spheres.
  function anisoField(o, g, c) {
    farGas(o, g, c, 0.5);
    if (g.farKind === 2) {
      o.s.setScalar(g.scale);
      o.patch = 1;
    } else gasShape(o, g, g.farKind === 1 ? 1 : 2, g.scale);
  }

  // Writes particle i's pose for keyframe k into o.
  function pose(k, i, c, o) {
    const g = gas[i];
    o.shape = o.patch = o.dark = o.glow = o.shell = 0;
    o.q.identity();
    const bob = c.still ? 0 : Math.sin(c.t * 0.8 + i * 1.7) * 0.03;

    if (k === K.hero) {
      o.p.copy(g.pos);
      if (!c.still) {
        o.p.x += Math.cos(c.t * 0.21 + g.phase) * 0.35;
        o.p.y += Math.sin(c.t * 0.29 + g.phase) * 0.3;
      }
      o.q.copy(g.quat);
      if (!c.still) o.q.multiply(tmpQ.setFromAxisAngle(g.axis, c.t * g.spin));
      gasShape(o, g, g.heroKind, g.scale);
      if (g.heroKind === 0) {
        o.glow = 0.16;
        o.shell = shellR(5, g.scale);
      }
    } else if (k === K.cg) {
      if (i === 0) {
        // The particle being coarse-grained: a dark core whose shell appears as the beads fall in.
        o.p.set(0, bob, 0);
        o.s.setScalar(1);
        o.dark = 1;
        o.glow = 0.85 * c.collapse;
        o.shell = shellR(perChain);
      } else {
        farGas(o, g, c, 0.5);
        o.s.setScalar(g.scale);
        o.glow = 0.12;
        o.shell = shellR(5, g.scale);
      }
    } else if (k === K.design) {
      if (i < 3) {
        // Three one-site particles: spacing and shells follow polymer length.
        const rc = pairD(c.alpha) / Math.sqrt(3);
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 3;
        o.p.set(Math.cos(a) * rc, Math.sin(a) * rc + bob, 0);
        o.s.setScalar(1);
        o.glow = 0.6 + 0.4 * strengthAt(c.alpha);
        o.shell = shellR(c.alpha);
      } else {
        farGas(o, g, c, 0.5);
        o.s.setScalar(g.scale);
        o.glow = 0.1;
        o.shell = shellR(c.alpha, g.scale);
      }
    } else if (k === K.inverse) {
      const site = fcc[i];
      if (site) {
        o.p.copy(site).multiplyScalar(latticeNN(c.alpha)).applyAxisAngle(Y, latticeSpin);
        o.s.setScalar(0.84);
        o.glow = 0.13;
        o.shell = shellR(c.alpha, 0.84);
      } else {
        o.p.set(0, 0, 0);
        o.s.setScalar(0);
      }
    } else if (k === K.shape) {
      if (i < 2) {
        o.p.set(i === 0 ? -PAIR_X : PAIR_X, bob, 0);
        if (i === 1) o.q.copy(angleQ);
        o.s.setScalar(1);
        o.shape = 1;
      } else anisoField(o, g, c);
    } else if (k === K.sample) {
      if (i < 2) {
        // Cube I fixed at the origin; cube J visits training configurations around it.
        if (i === 0) o.p.set(0, 0, 0);
        else o.p.copy(partnerP);
        o.s.setScalar(1);
        o.shape = 1;
      } else {
        anisoField(o, g, c);
        o.p.multiplyScalar(1.5); // clear the view around the point cloud
      }
    } else {
      const w = wafer[i];
      o.shape = 1;
      if (w) {
        o.p.copy(w);
        if (!c.still) o.p.y += 0.1 * Math.sin(c.t * 0.9 + w.x * 0.45 + w.z * 0.3);
        o.s.set(0.72, 0.18, 0.72);
      } else {
        o.p.set(0, -6, 0);
        o.s.setScalar(0);
      }
    }
  }

  // ── frame loop ─────────────────────────────────────────────────────────────
  const m4 = new THREE.Matrix4();
  const A = makePose(), B = makePose();
  const unitQ = new THREE.Quaternion();
  const shellS = new THREE.Vector3();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), camUp = new THREE.Vector3();
  const accentColor = new THREE.Color(), cA = new THREE.Color(), cB = new THREE.Color();
  const strengthTint = new THREE.Color();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const ctx = { t: 0, still: false, alpha: ALPHA_MIN, collapse: 0 };
  const coreP = new THREE.Vector3();
  let coreS = 1;
  const brushQ = new THREE.Quaternion();
  let brushSpin = 0;

  let smoothP = story.progress;
  let last = performance.now();
  let t = 0;
  let dirty = true;
  let lastKey = "";

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Points are sized in world units: pixels per unit at distance 1.
    sampleMat.uniforms.uScale.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    dirty = true;
  }
  window.addEventListener("resize", resize);
  resize();

  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true }
  );

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); // the first frame's timestamp can precede `last`
    last = now;
    if (document.hidden || !story.sceneVisible) return;

    const still = story.reducedMotion;
    if (!still) t += dt;

    // Progress: eased toward the scroll position, or snapped to the nearest chapter.
    const target = story.progress;
    if (still) smoothP = Math.round(target);
    else smoothP += (target - smoothP) * (1 - Math.exp(-dt * 5));

    const alpha = story.alphaInput ?? story.alpha;
    const deg = story.dialAngle ?? story.angle;
    // Reduced motion: only redraw when something actually changed.
    const stateKey = `${smoothP}|${alpha}|${deg}|${story.collapse}|${story.sample}`;
    if (still && !dirty && stateKey === lastKey) return;

    const p = clamp(smoothP, 0, KEYFRAMES - 1);
    const ka = Math.min(Math.floor(p), KEYFRAMES - 2);
    const kb = ka + 1;
    // Progress is whole during a chapter hold; between chapters it morphs to the next pose.
    const morph = still ? (p >= kb ? 1 : 0) : smooth(clamp(p - ka));
    const weight = (k) => (k === ka ? 1 - morph : k === kb ? morph : 0);

    // Cube rotation: the dial wins once touched; shown modulo 90° (a cube's symmetry).
    let reduced = deg % 90;
    if (reduced > 45) reduced -= 90;
    angleQ.setFromAxisAngle(Y, THREE.MathUtils.degToRad(reduced));
    if (!still) latticeSpin += dt * 0.07;

    ctx.t = t;
    ctx.still = still;
    ctx.alpha = alpha;
    ctx.collapse = story.collapse;
    partnerAt(t);

    // Particles: each one arrives on its own schedule so assembly looks organic.
    for (let i = 0; i < N; i++) {
      pose(ka, i, ctx, A);
      pose(kb, i, ctx, B);
      const d = gas[i].delay * 0.35;
      const f = still ? morph : smooth(clamp((morph - d) / (1 - 0.35)));
      A.p.lerp(B.p, f);
      A.q.slerp(B.q, f);
      A.s.lerp(B.s, f);
      m4.compose(A.p, A.q, A.s);
      mesh.setMatrixAt(i, m4);
      morphArr[i * 3] = A.shape + (B.shape - A.shape) * f;
      morphArr[i * 3 + 1] = A.patch + (B.patch - A.patch) * f;
      morphArr[i * 3 + 2] = A.dark + (B.dark - A.dark) * f;
      glowArr[i] = A.glow + (B.glow - A.glow) * f;
      shellS.setScalar(A.shell + (B.shell - A.shell) * f);
      m4.compose(A.p, unitQ, shellS);
      shells.setMatrixAt(i, m4);
      if (i < 3) triPts[i].copy(A.p);
      if (i === 0) {
        coreP.copy(A.p);
        coreS = A.s.x;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    shells.instanceMatrix.needsUpdate = true;
    morphAttr.needsUpdate = true;
    glowAttr.needsUpdate = true;

    // Polymer brush (chapter 1): chains grow out of the core on the way in, bead by bead,
    // then fall into it, outermost beads first.
    const growth = ka === K.hero && kb === K.cg ? morph : ka === K.cg ? 1 : 0;
    beads.visible = growth > 0.001 && ctx.collapse < 0.999;
    if (beads.visible) {
      if (!still) brushSpin += dt * 0.1;
      brushQ.setFromAxisAngle(Y, brushSpin);
      for (let b = 0; b < brush.length; b++) {
        const bd = brush[b];
        const grown = smooth(clamp(growth * perChain - bd.j));
        const start = (0.45 * (perChain - 1 - bd.j)) / (perChain - 1);
        const f = smooth(clamp((ctx.collapse - start) / 0.55));
        const s = BEAD_R * coreS * grown * (1 - f);
        v1.copy(bd.pos).lerp(bd.inner, f);
        if (!still) {
          // a little thermal motion, more toward the free chain ends
          const w = 0.008 * bd.j;
          v1.x += w * Math.sin(t * 1.1 + bd.phase);
          v1.y += w * Math.sin(t * 0.9 + bd.phase * 1.3);
          v1.z += w * Math.cos(t * 1.0 + bd.phase * 0.7);
        }
        v1.applyQuaternion(brushQ).multiplyScalar(coreS).add(coreP);
        m4.makeScale(s, s, s).setPosition(v1);
        beads.setMatrixAt(b, m4);
      }
      beads.instanceMatrix.needsUpdate = true;
    }

    // Camera and framing.
    const narrow = window.innerWidth < 900;
    const CA = CAMS[ka], CB = CAMS[kb];
    const e = smooth(morph);
    camPos.fromArray(CA.pos).lerp(v1.fromArray(CB.pos), e);
    camLook.fromArray(CA.look).lerp(v2.fromArray(CB.look), e);
    if (narrow) {
      const nz = (CA.nz ?? 1) + ((CB.nz ?? 1) - (CA.nz ?? 1)) * e;
      camPos.sub(camLook).multiplyScalar(Math.max(1.3, 0.8 / camera.aspect) * nz).add(camLook);
    }
    const dist = camPos.distanceTo(camLook);
    const fwd = v1.subVectors(camLook, camPos).normalize();
    const right = v2.crossVectors(fwd, Y).normalize();
    if (narrow) {
      // Phones: lift the subject into the top half; the text panels scroll up beneath it.
      const lift = (k) => (k === 0 ? 0 : 0.13);
      camUp.crossVectors(right, fwd).normalize();
      world.position.copy(camUp).multiplyScalar(dist * (lift(ka) + (lift(kb) - lift(ka)) * e));
    } else {
      // Desktop: shift the particles toward screen-right, clear of the text column.
      world.position.copy(right).multiplyScalar(CA.off + (CB.off - CA.off) * e);
    }
    // Fog scales with distance so the subject stays crisp and the background falls away.
    scene.fog.density = 0.6 / dist;
    shellMat.uniforms.uFog.value = scene.fog.density;
    if (!still) {
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      camPos.x += pointer.x * 0.35;
      camPos.y -= pointer.y * 0.2;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    renderer.toneMappingExposure = CA.exposure + (CB.exposure - CA.exposure) * e;

    // Accent colour drives the lights, the shells and the helper lines.
    cA.set(ACCENTS[ka]);
    cB.set(ACCENTS[kb]);
    accentColor.copy(cA).lerp(cB, e);
    rim.color.copy(accentColor);
    key.color.setRGB(1, 1, 1).lerp(accentColor, 0.18);
    material.emissive.copy(accentColor).multiplyScalar(0.07);
    ghostMat.color.copy(accentColor);
    shellMat.uniforms.uColor.value.copy(accentColor);
    // Chapter 2: shells take the interaction-strength colour (matches the colour bar on the page).
    const designW = weight(K.design);
    if (designW > 0.001) shellMat.uniforms.uColor.value.lerp(strengthTint.setStyle(strengthColor(strengthAt(alpha))), designW);

    const waferW = weight(K.applied) + weight(K.dossier);
    discMat.opacity = 0.95 * smooth(waferW);
    disc.visible = waferW > 0.01;

    // Guides: the three-body cluster (chapter 2) and the cube pair (chapter 4).
    const triW = weight(K.design);
    if (triW > 0.01) {
      const pos = triGuide.line.geometry.attributes.position;
      for (let j = 0; j < 4; j++) pos.setXYZ(j, triPts[j % 3].x, triPts[j % 3].y, triPts[j % 3].z);
      pos.needsUpdate = true;
      triGuide.line.computeLineDistances();
      const dpos = triGuide.dots.geometry.attributes.position;
      for (let j = 0; j < 3; j++) dpos.setXYZ(j, triPts[j].x, triPts[j].y, triPts[j].z);
      dpos.needsUpdate = true;
    }
    triGuide.lineMat.opacity = 0.5 * triW;
    triGuide.dotMat.opacity = 0.9 * triW;
    triGuide.line.visible = triGuide.dots.visible = triW > 0.01;

    const pairW = weight(K.shape);
    pairGuide.lineMat.opacity = 0.55 * pairW;
    pairGuide.dotMat.opacity = 0.9 * pairW;
    pairGuide.line.visible = pairGuide.dots.visible = pairW > 0.01;
    const match = deg % 90 === 0 && deg > 0;
    ghostMat.opacity = pairW * (match ? 1 : 0.7);
    ghost.visible = ghostMat.opacity > 0.01;

    // Training data (chapter 5): grid points fade in, then move onto the shells.
    const sampleW = weight(K.sample);
    const shown = clamp(story.sample);
    sampleMat.uniforms.uShow.value = shown;
    sampleMat.uniforms.uMix.value = clamp(story.sample - 1);
    sampleMat.uniforms.uFade.value = sampleW;
    sampleMat.uniforms.uFog.value = scene.fog.density;
    sampleMat.uniforms.uColor.value.copy(accentColor);
    samplePts.visible = sampleW > 0.01 && shown > 0.001;
    exclMat.uniforms.uAlpha.value = sampleW * shown;
    excl.visible = samplePts.visible;

    dust.rotation.y = t * 0.012;
    dust.position.y = Math.sin(t * 0.07) * 0.4;
    dustMat.opacity = 0.5 * (1 - weight(K.dossier) * 0.6);

    renderer.render(scene, camera);
    lastKey = stateKey;
    dirty = false;
    if (!canvas.classList.contains("is-ready")) canvas.classList.add("is-ready");
  }
  requestAnimationFrame(frame);
}
