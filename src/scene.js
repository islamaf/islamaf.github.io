import * as THREE from "three";
import i_nodedotjs from "../icons/nodedotjs.svg";
import i_express from "../icons/express.svg";
import i_react from "../icons/react.svg";
import i_redux from "../icons/redux.svg";
import i_nextdotjs from "../icons/nextdotjs.svg";
import i_postgresql from "../icons/postgresql.svg";
import i_mongodb from "../icons/mongodb.svg";
import i_amazonaws from "../icons/amazonaws.svg";
import i_python from "../icons/python.svg";
import i_fastapi from "../icons/fastapi.svg";
import i_flask from "../icons/flask.svg";
import i_redis from "../icons/redis.svg";
const ICONS = { nodedotjs: i_nodedotjs, express: i_express, react: i_react, redux: i_redux, nextdotjs: i_nextdotjs, postgresql: i_postgresql, mongodb: i_mongodb, amazonaws: i_amazonaws, python: i_python, fastapi: i_fastapi, flask: i_flask, redis: i_redis };

/* A tech-flavoured solar system: a glowing "core" star, textured planets with
   rings, moons and a satellite, an asteroid belt, and faint data-links that tie
   every body back to the core. Drifts and dims as the page scrolls. */

const PALETTE = {
  dark: { bg: "#090a0c", accent: "#e2ff54", ink: "#f3f0e8", muted: "#a8a296" },
  light: { bg: "#f4efe6", accent: "#c2410c", ink: "#1b1814", muted: "#6f675e" },
};

const canvas = document.querySelector("#stage");
if (!canvas) throw new Error("missing stage");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
camera.position.set(0, 0.2, 11);

const system = new THREE.Group(); // positioned / scaled / tilted per scroll
const plane = new THREE.Group(); // the orbital plane
system.add(plane);
scene.add(system);

/* ---------- procedural textures ---------- */
function rand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function paintTexture(seed, draw) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  draw(ctx, rand(seed), c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function banded(colors) {
  return (ctx, r, w, h) => {
    const bands = 26;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = colors[Math.floor(r() * colors.length)];
      const y0 = (i / bands) * h;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y0 + Math.sin(x * 0.03 + i) * 3);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
    }
  };
}

function blotchy(base, colors, count = 220) {
  return (ctx, r, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i += 1) {
      ctx.globalAlpha = 0.18 + r() * 0.3;
      ctx.fillStyle = colors[Math.floor(r() * colors.length)];
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 6 + r() * 38, 4 + r() * 22, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}

/* "circuit" city-lights: a dotted grid overlay for the tech world */
function circuit(base, line) {
  return (ctx, r, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = line;
    ctx.fillStyle = line;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 90; i += 1) {
      let x = Math.round((r() * w) / 16) * 16;
      let y = Math.round((r() * h) / 16) * 16;
      ctx.globalAlpha = 0.35 + r() * 0.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k += 1) {
        if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * 16 * (1 + Math.floor(r() * 3));
        else y += (r() > 0.5 ? 1 : -1) * 16 * (1 + Math.floor(r() * 3));
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  };
}

/* ---------- lights ---------- */
const ambient = new THREE.AmbientLight(0xffffff, 0.42);
const sunLight = new THREE.PointLight(0xffffff, 95, 0, 1.6);
scene.add(ambient, sunLight);

/* ---------- the core star ---------- */
const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;
const VERT = `
  varying vec3 vPos; varying vec3 vN; varying vec3 vV;
  void main() {
    vPos = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const sunUniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uLight: { value: 0 } };
const coreMat = new THREE.ShaderMaterial({
  uniforms: sunUniforms,
  vertexShader: VERT,
  fragmentShader: `
    uniform float uTime; uniform vec3 uColor; uniform float uLight;
    varying vec3 vPos; varying vec3 vN; varying vec3 vV;
    ${NOISE}
    void main() {
      vec3 p = normalize(vPos);
      float cells = fbm(p * 5.0 + vec3(0.0, uTime * 0.12, 0.0));
      float fine = fbm(p * 14.0 - uTime * 0.2);
      float heat = clamp(cells * 0.85 + fine * 0.35, 0.0, 1.0);
      float spots = smoothstep(0.62, 0.78, fbm(p * 2.2 + 4.0 + uTime * 0.02));
      vec3 hot = mix(uColor, vec3(1.0), 0.8);
      vec3 cool = uColor * vec3(0.55, 0.32, 0.2);
      vec3 col = mix(cool, uColor, smoothstep(0.2, 0.6, heat));
      col = mix(col, hot, smoothstep(0.55, 0.9, heat));
      col *= 1.0 - spots * 0.55;
      float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
      col *= mix(0.5, 1.15, pow(mu, 0.55));
      col += uColor * pow(1.0 - mu, 3.0) * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const core = new THREE.Mesh(new THREE.SphereGeometry(0.7, 96, 64), coreMat);

const coronaMat = new THREE.ShaderMaterial({
  uniforms: sunUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.BackSide,
  blending: THREE.AdditiveBlending,
  vertexShader: VERT,
  fragmentShader: `
    uniform float uTime; uniform vec3 uColor; uniform float uLight;
    varying vec3 vPos; varying vec3 vN; varying vec3 vV;
    ${NOISE}
    void main() {
      float mu = abs(dot(normalize(vN), normalize(vV)));
      float f = pow(clamp(mu, 0.0, 1.0), 3.4);
      float rays = 0.55 + 0.9 * fbm(normalize(vPos) * 3.5 + vec3(uTime * 0.08, 0.0, uTime * 0.05));
      float a = clamp(f * rays * 1.6, 0.0, 1.0);
      vec3 c = mix(uColor, vec3(1.0), 0.35);
      gl_FragColor = vec4(c * a, a * mix(1.0, 0.55, uLight));
    }
  `,
});
const corona = new THREE.Mesh(new THREE.SphereGeometry(1.25, 64, 48), coronaMat);
corona.userData.fixed = true;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture();
const haloMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.85 });
const halo = new THREE.Sprite(haloMat);
halo.scale.setScalar(4.4);
plane.add(core, corona, halo);

/* ---------- orbits ---------- */
const orbitMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32 });
const tickMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });

function ring(radius, material, segments = 220) {
  const pts = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), material);
}

/* small tick marks around an orbit, like a gauge */
function ticks(radius, n) {
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const inner = radius - (i % 5 === 0 ? 0.09 : 0.04);
    pts.push(new THREE.Vector3(Math.cos(a) * inner, 0, Math.sin(a) * inner));
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), tickMat);
}

/* ---------- planets ---------- */
const specs = [
  { r: 1.75, size: 0.17, speed: 0.55, tilt: 0.06, phase: 0.4, tex: circuit("#10343a", "#7ef0e3"), spin: 0.6 },
  { r: 2.5, size: 0.3, speed: 0.34, tilt: -0.05, phase: 2.2, tex: blotchy("#3b5bdb", ["#7aa2ff", "#1c2f7a", "#b6caff"]), spin: 0.4, moon: { r: 0.5, size: 0.07, speed: 1.6 } },
  { r: 3.55, size: 0.5, speed: 0.2, tilt: 0.08, phase: 4.1, tex: banded(["#d9a066", "#b9743f", "#efd2a4", "#8f5a2e", "#e6b97e"]), spin: 0.3, ring: { inner: 0.74, outer: 1.18, tilt: 0.45 }, satellite: true },
  { r: 4.55, size: 0.26, speed: 0.14, tilt: -0.09, phase: 5.5, tex: blotchy("#b4452f", ["#e07a5f", "#7a2616", "#f4a58a"]), spin: 0.5 },
  { r: 5.5, size: 0.34, speed: 0.1, tilt: 0.04, phase: 1.1, tex: banded(["#9fd8e6", "#6cb7cc", "#d6f1f7", "#4f98b0"]), spin: 0.35, ring: { inner: 0.52, outer: 0.78, tilt: -0.6 }, moon: { r: 0.55, size: 0.06, speed: 1.1 } },
];

const ringTex = (() => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1;
  const ctx = c.getContext("2d");
  const r = rand(77);
  for (let x = 0; x < 256; x += 1) {
    const a = 0.25 + r() * 0.65;
    ctx.fillStyle = `rgba(235,225,205,${a})`;
    ctx.fillRect(x, 0, 1, 1);
  }
  return new THREE.CanvasTexture(c);
})();

function makeRing(inner, outer) {
  const geo = new THREE.RingGeometry(inner, outer, 96, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const d = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (d - inner) / (outer - inner), 0.5);
  }
  const mat = new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

const satBodyMat = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4, metalness: 0.7 });
const satPanelMat = new THREE.MeshBasicMaterial({ color: 0xe2ff54 });

const bodies = [];
const linkPairs = [];

specs.forEach((spec) => {
  const pivot = new THREE.Object3D();
  pivot.rotation.x = spec.tilt;
  pivot.rotation.y = spec.phase;
  pivot.add(ring(spec.r, orbitMat), ticks(spec.r, 120));

  const holder = new THREE.Object3D();
  holder.position.set(spec.r, 0, 0);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(spec.size, 48, 32),
    new THREE.MeshStandardMaterial({ map: paintTexture(Math.floor(spec.r * 100) + 7, spec.tex), roughness: 0.85, metalness: 0.05 })
  );
  holder.add(mesh);

  if (spec.ring) {
    const rg = makeRing(spec.size * (spec.ring.inner / 0.5) * 0.75 + 0.06, spec.size * (spec.ring.outer / 0.5) * 0.75 + 0.1);
    rg.rotation.z = spec.ring.tilt;
    holder.add(rg);
  }

  let moonPivot = null;
  if (spec.moon) {
    moonPivot = new THREE.Object3D();
    moonPivot.add(ring(spec.moon.r, orbitMat, 64));
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(spec.moon.size, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xc9c5bc, roughness: 1 })
    );
    moon.position.set(spec.moon.r, 0, 0);
    moonPivot.add(moon);
    moonPivot.rotation.z = 0.4;
    holder.add(moonPivot);
  }

  let sat = null;
  if (spec.satellite) {
    const satOrbit = new THREE.Object3D();
    satOrbit.rotation.z = 1.1;
    satOrbit.add(ring(0.95, orbitMat, 64));
    sat = new THREE.Object3D();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.05), satBodyMat);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.24), satPanelMat);
    body.position.set(0.95, 0, 0);
    wings.position.set(0.95, 0, 0);
    sat.add(body, wings);
    satOrbit.add(sat);
    holder.add(satOrbit);
  }

  pivot.add(holder);
  plane.add(pivot);
  bodies.push({ pivot, holder, mesh, moonPivot, sat, spec });
});

/* ---------- asteroid belt (between planets 3 & 4) ---------- */
const beltMat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
const beltCount = window.innerWidth < 800 ? 180 : 420;
const belt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.035, 0), beltMat, beltCount);
const dummy = new THREE.Object3D();
const br = rand(31337);
for (let i = 0; i < beltCount; i += 1) {
  const a = br() * Math.PI * 2;
  const rad = 4.0 + br() * 0.28;
  dummy.position.set(Math.cos(a) * rad, (br() - 0.5) * 0.12, Math.sin(a) * rad);
  dummy.rotation.set(br() * 3, br() * 3, br() * 3);
  dummy.scale.setScalar(0.5 + br() * 1.6);
  dummy.updateMatrix();
  belt.setMatrixAt(i, dummy.matrix);
}
plane.add(belt);

/* ---------- floating tech icons (stack used across my roles) ---------- */
const STACK = [
  ["Node.js", "nodedotjs"], ["Express", "express"], ["React", "react"], ["Redux", "redux"],
  ["Next.js", "nextdotjs"], ["PostgreSQL", "postgresql"], ["MongoDB", "mongodb"], ["AWS", "amazonaws"],
  ["Python", "python"], ["FastAPI", "fastapi"], ["Flask", "flask"], ["Redis", "redis"],
];
const ICON_RINGS = [2.15, 2.95, 4.85, 5.9];
const labels = [];
const lr = rand(909);

async function loadIcon(slug) {
  const svg = ICONS[slug].replace("<svg", '<svg fill="#fff" width="128" height="128"');
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  return img;
}

STACK.forEach(([name, slug], i) => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.9, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.52, 0.52, 1);
  sprite.name = name;
  sprite.visible = false;
  const pivot = new THREE.Object3D();
  const radius = ICON_RINGS[i % ICON_RINGS.length] + (lr() - 0.5) * 0.3;
  pivot.rotation.x = (lr() - 0.5) * 0.35;
  pivot.rotation.y = (i / STACK.length) * Math.PI * 2 + lr();
  sprite.position.set(radius, (lr() - 0.5) * 0.4, 0);
  pivot.add(sprite);
  plane.add(pivot);
  labels.push({ name, sprite, material, pivot, speed: (0.025 + lr() * 0.04) * (i % 2 ? 1 : -1) });
  loadIcon(slug)
    .then((img) => {
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 14, 14, 100, 100);
      texture.needsUpdate = true;
      sprite.visible = true;
      if (reduced) render();
    })
    .catch(() => {});
});

/* ---------- click an icon → name popover that follows it ---------- */
const tip = document.createElement("div");
tip.className = "tip";
tip.setAttribute("role", "status");
document.body.appendChild(tip);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tipPos = new THREE.Vector3();
let selected = null;

function hitIcon(event) {
  if (event.target.closest("a, button, .card, .job, .link-row, .web, .nav, h1, p, li, img")) return null;
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(labels.filter((l) => l.sprite.visible).map((l) => l.sprite), false);
  return hits.length ? labels.find((l) => l.sprite === hits[0].object) : null;
}

function select(label) {
  selected = label;
  if (label) tip.textContent = label.name;
  tip.classList.toggle("show", Boolean(label));
  updateTip();
}

function updateTip() {
  labels.forEach((l) => {
    const on = l === selected;
    l.sprite.scale.setScalar(on ? 0.66 : 0.52);
    l.material.opacity = on ? 1 : 0.9;
  });
  if (!selected) return;
  selected.sprite.getWorldPosition(tipPos).project(camera);
  const x = (tipPos.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-tipPos.y * 0.5 + 0.5) * window.innerHeight;
  tip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, calc(-100% - 26px))`;
}

window.addEventListener("click", (event) => {
  const hit = hitIcon(event);
  select(hit && hit !== selected ? hit : null);
});

window.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return;
  document.body.style.cursor = hitIcon(event) ? "pointer" : "";
});

/* ---------- data links: core ↔ planets ---------- */
const linkMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.16 });
const linkGeo = new THREE.BufferGeometry();
const linkPos = new Float32Array(bodies.length * 2 * 3);
linkGeo.setAttribute("position", new THREE.BufferAttribute(linkPos, 3));
const links = new THREE.LineSegments(linkGeo, linkMat);
links.frustumCulled = false;
plane.add(links);

const tmp = new THREE.Vector3();
function updateLinks() {
  bodies.forEach((b, i) => {
    b.holder.getWorldPosition(tmp);
    plane.worldToLocal(tmp);
    linkPos[i * 6] = 0;
    linkPos[i * 6 + 1] = 0;
    linkPos[i * 6 + 2] = 0;
    linkPos[i * 6 + 3] = tmp.x;
    linkPos[i * 6 + 4] = tmp.y;
    linkPos[i * 6 + 5] = tmp.z;
  });
  linkGeo.attributes.position.needsUpdate = true;
}

/* ---------- starfield ---------- */
const starCount = window.innerWidth < 800 ? 500 : 1100;
const starPos = new Float32Array(starCount * 3);
const sr = rand(2024);
for (let i = 0; i < starCount; i += 1) {
  const radius = 18 + sr() * 38;
  const theta = sr() * Math.PI * 2;
  const phi = Math.acos(2 * sr() - 1);
  starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
  starPos[i * 3 + 2] = radius * Math.cos(phi);
}
const stars = new THREE.Points(
  new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(starPos, 3)),
  new THREE.PointsMaterial({ size: 0.075, transparent: true, opacity: 0.8, depthWrite: false })
);
scene.add(stars);

/* ---------- state ---------- */
const pointer = { x: 0, y: 0 };
const look = { x: 0, y: 0 };
let scrollP = 0; // smoothed scroll progress through the hero (0..1)
let scrollAll = 0; // smoothed progress through the whole page (0..1)
let time = 0;

const current = {
  bg: new THREE.Color(PALETTE.dark.bg),
  accent: new THREE.Color(PALETTE.dark.accent),
  ink: new THREE.Color(PALETTE.dark.ink),
  muted: new THREE.Color(PALETTE.dark.muted),
};
const initial = document.documentElement.dataset.theme === "light" ? "light" : "dark";
const target = {
  bg: new THREE.Color(PALETTE[initial].bg),
  accent: new THREE.Color(PALETTE[initial].accent),
  ink: new THREE.Color(PALETTE[initial].ink),
  muted: new THREE.Color(PALETTE[initial].muted),
};
current.bg.copy(target.bg);
current.accent.copy(target.accent);
current.ink.copy(target.ink);
current.muted.copy(target.muted);
let isLight = initial === "light";

const white = new THREE.Color(0xffffff);
function paint() {
  renderer.setClearColor(current.bg, 1);
  sunUniforms.uColor.value.copy(current.accent);
  sunUniforms.uLight.value = isLight ? 1 : 0;
  coronaMat.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  haloMat.color.copy(current.accent);
  haloMat.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  haloMat.opacity = isLight ? 0.35 : 0.85;
  orbitMat.color.copy(current.ink);
  tickMat.color.copy(current.muted);
  linkMat.color.copy(current.accent);
  linkMat.opacity = isLight ? 0.3 : 0.16;
  satPanelMat.color.copy(current.accent);
  beltMat.color.copy(current.muted);
  stars.material.color.copy(isLight ? current.muted : current.ink);
  stars.material.opacity = isLight ? 0.55 : 0.8;
  labels.forEach((l) => l.material.color.copy(current.ink));
  sunLight.color.copy(current.accent).lerp(white, 0.55);
}

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function place() {
  const narrow = window.innerWidth < 860;
  const s = ease(scrollP);
  const heroX = narrow ? 0 : 2.95;
  const heroY = narrow ? 1.3 : 0.05;
  const heroScale = narrow ? 0.46 : 0.74;
  const farScale = narrow ? 0.62 : 1.2;
  system.position.set(lerp(heroX, narrow ? 0 : -0.4, s), lerp(heroY, 0, s), lerp(0, -1.5, s));
  system.scale.setScalar(lerp(heroScale, farScale, s));
  system.rotation.x = lerp(0.62, 1.05, s) + Math.sin(scrollAll * Math.PI * 2) * 0.12;
  system.rotation.z = lerp(-0.18, 0.1, s);
  system.rotation.y = scrollAll * Math.PI * 1.4;
}

function readScroll() {
  const vh = Math.max(window.innerHeight, 1);
  const max = Math.max(document.documentElement.scrollHeight - vh, 1);
  return { hero: Math.min(1, window.scrollY / (vh * 0.85)), all: Math.min(1, window.scrollY / max) };
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  const sc = readScroll();
  scrollP = sc.hero;
  scrollAll = sc.all;
  place();
  if (reduced) render();
}

function render() {
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}

paint();
resize();
render();
requestAnimationFrame(() => canvas.classList.add("ready"));

window.addEventListener("pointermove", (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
  document.documentElement.style.setProperty("--my", `${event.clientY}px`);
});

window.addEventListener("themechange", (event) => {
  const next = PALETTE[event.detail] ? event.detail : "dark";
  isLight = next === "light";
  target.bg.set(PALETTE[next].bg);
  target.accent.set(PALETTE[next].accent);
  target.ink.set(PALETTE[next].ink);
  target.muted.set(PALETTE[next].muted);
  if (!reduced) return;
  current.bg.copy(target.bg);
  current.accent.copy(target.accent);
  current.ink.copy(target.ink);
  current.muted.copy(target.muted);
  paint();
  render();
});

window.addEventListener("resize", resize);
if (reduced) window.addEventListener("scroll", resize, { passive: true });

let frame = 0;
let last = performance.now();

let skip = false;
function tick(now) {
  if (scrollP > 0.97) {
    skip = !skip;
    if (skip) {
      frame = requestAnimationFrame(tick);
      return;
    }
  }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  const blend = 1 - Math.exp(-dt / 0.28);
  current.bg.lerp(target.bg, blend);
  current.accent.lerp(target.accent, blend);
  current.ink.lerp(target.ink, blend);
  current.muted.lerp(target.muted, blend);
  paint();

  const sc = readScroll();
  const follow = Math.min(1, dt * 4);
  scrollP += (sc.hero - scrollP) * follow;
  scrollAll += (sc.all - scrollAll) * follow;

  bodies.forEach((b) => {
    b.pivot.rotation.y += b.spec.speed * dt * 0.6;
    b.mesh.rotation.y += b.spec.spin * dt;
    if (b.moonPivot) b.moonPivot.rotation.y += b.spec.moon.speed * dt;
    if (b.sat) b.sat.rotation.y += 1.4 * dt;
  });
  sunUniforms.uTime.value = time;
  core.rotation.y += 0.05 * dt;
  const breath = 1 + Math.sin(time * 1.6) * 0.04;
  core.scale.setScalar(breath);
  corona.scale.setScalar(breath);
  halo.scale.setScalar(4.4 * (1 + Math.sin(time * 1.1) * 0.05));
  belt.rotation.y += 0.03 * dt;
  labels.forEach((l) => { l.pivot.rotation.y += l.speed * dt; });
  stars.rotation.y += 0.004 * dt;

  updateLinks();
  place();

  look.x += (pointer.y * 0.28 - look.x) * Math.min(1, dt * 2.2);
  look.y += (pointer.x * 0.45 - look.y) * Math.min(1, dt * 2.2);
  camera.position.x = look.y * 0.9;
  camera.position.y = 0.2 - look.x * 0.7;
  render();
  if (selected && scrollP > 0.6) select(null);
  else updateTip();
  frame = requestAnimationFrame(tick);
}

if (reduced) {
  updateLinks();
  render();
} else {
  frame = requestAnimationFrame(tick);
}

document.addEventListener("visibilitychange", () => {
  if (reduced) return;
  if (document.hidden) {
    cancelAnimationFrame(frame);
  } else {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
});
