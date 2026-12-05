import * as THREE from "three";

const PALETTE = {
  dark: { bg: "#090a0c", accent: "#e2ff54", ink: "#f3f0e8", muted: "#a8a296" },
  light: { bg: "#f4efe6", accent: "#c2410c", ink: "#1b1814", muted: "#6f675e" },
};

const canvas = document.querySelector("#stage");
if (!canvas) throw new Error("missing stage");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
camera.position.set(0, 0.2, 8.2);

const group = new THREE.Group();
scene.add(group);

const orbitMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
const coreMaterial = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.9 });
const innerMaterial = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.8 });
const satMaterial = new THREE.MeshBasicMaterial({ color: 0xe2ff54 });

function orbit(rx, rz) {
  const curve = new THREE.EllipseCurve(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  const points = curve.getPoints(180).map((p) => new THREE.Vector3(p.x, 0, p.y));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), orbitMaterial);
}

const rigs = [
  { rx: 1.65, rz: 1.65, tiltX: 1.15, tiltZ: 0.15, speed: 0.18, sat: 0.075 },
  { rx: 2.15, rz: 2.4, tiltX: 0.35, tiltZ: 0.95, speed: -0.13, sat: 0.06 },
  { rx: 2.7, rz: 2.15, tiltX: 1.75, tiltZ: 0.45, speed: 0.11, sat: 0 },
].map((spec) => {
  const pivot = new THREE.Object3D();
  pivot.rotation.x = spec.tiltX;
  pivot.rotation.z = spec.tiltZ;
  pivot.add(orbit(spec.rx, spec.rz));
  if (spec.sat) {
    const sat = new THREE.Mesh(new THREE.OctahedronGeometry(spec.sat, 0), satMaterial);
    sat.position.set(spec.rx, 0, 0);
    pivot.add(sat);
  }
  group.add(pivot);
  return { pivot, speed: spec.speed };
});

const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 1), coreMaterial);
const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), innerMaterial);
group.add(core, inner);

const count = window.innerWidth < 800 ? 220 : 520;
const positions = new Float32Array(count * 3);
for (let i = 0; i < count; i += 1) {
  const radius = 3.2 + Math.random() * 4.4;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
  positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.72;
  positions[i * 3 + 2] = radius * Math.cos(phi);
}
const dust = new THREE.Points(
  new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)),
  new THREE.PointsMaterial({ size: 0.028, transparent: true, opacity: 0.75, depthWrite: false })
);
scene.add(dust);

const home = document.body.dataset.page === "home";
const pointer = { x: 0, y: 0 };
const look = { x: 0, y: 0 };
let pulse = 0;
let theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
const current = {
  bg: new THREE.Color(PALETTE[theme].bg),
  accent: new THREE.Color(PALETTE[theme].accent),
  ink: new THREE.Color(PALETTE[theme].ink),
  muted: new THREE.Color(PALETTE[theme].muted),
};
const target = {
  bg: current.bg.clone(),
  accent: current.accent.clone(),
  ink: current.ink.clone(),
  muted: current.muted.clone(),
};

function paint() {
  renderer.setClearColor(current.bg, 1);
  orbitMaterial.color.copy(current.accent);
  coreMaterial.color.copy(current.ink);
  innerMaterial.color.copy(current.accent);
  satMaterial.color.copy(current.accent);
  dust.material.color.copy(current.muted);
}

function place() {
  const narrow = window.innerWidth < 860;
  const scale = home ? (narrow ? 0.82 : 1) : narrow ? 0.62 : 0.74;
  group.position.set(narrow ? 0.15 : home ? 2.15 : 3.05, narrow ? 0.35 : 0.1, 0);
  group.scale.setScalar(scale * (1 + pulse * 0.08));
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  place();
  if (reduced) render();
}

paint();
resize();

window.addEventListener("pointermove", (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
  document.documentElement.style.setProperty("--my", `${event.clientY}px`);
});

window.addEventListener("pointerdown", (event) => {
  if (event.target.closest("a, button")) return;
  pulse = 1;
});

function render() {
  camera.lookAt(group.position);
  renderer.render(scene, camera);
}

window.addEventListener("themechange", (event) => {
  const next = PALETTE[event.detail] ? event.detail : "dark";
  theme = next;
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

let frame = 0;
let last = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const blend = 1 - Math.exp(-dt / 0.28);
  current.bg.lerp(target.bg, blend);
  current.accent.lerp(target.accent, blend);
  current.ink.lerp(target.ink, blend);
  current.muted.lerp(target.muted, blend);
  paint();

  if (!reduced) {
    rigs.forEach((rig) => {
      rig.pivot.rotation.y += rig.speed * dt;
    });
    core.rotation.y += 0.18 * dt;
    core.rotation.x += 0.07 * dt;
    inner.rotation.y -= 0.32 * dt;
    inner.rotation.z += 0.12 * dt;
    const breath = 1 + Math.sin(now * 0.0014) * 0.035;
    core.scale.setScalar(breath);
    inner.scale.setScalar(1.05 + Math.sin(now * 0.0018 + 1) * 0.06);
    dust.rotation.y += 0.015 * dt;
    pulse += (0 - pulse) * Math.min(1, dt * 2.4);
    place();
  }

  look.x += (pointer.y * 0.28 - look.x) * Math.min(1, dt * 2.2);
  look.y += (pointer.x * 0.45 - look.y) * Math.min(1, dt * 2.2);
  camera.position.x = look.y * 0.9;
  camera.position.y = 0.2 - look.x * 0.7;
  render();
  if (!reduced) frame = requestAnimationFrame(tick);
}

frame = requestAnimationFrame(tick);

document.addEventListener("visibilitychange", () => {
  if (reduced) return;
  if (document.hidden) {
    cancelAnimationFrame(frame);
  } else {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
});
