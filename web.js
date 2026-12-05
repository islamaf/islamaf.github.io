/* Skills as an interconnected web: a force-laid-out graph of hubs and skills.
   Hover / tap a node to trace its connections. */

const HUBS = [
  ["js", "JavaScript"],
  ["mobile", "Mobile"],
  ["py", "Python"],
  ["db", "Databases"],
  ["infra", "Infra & Delivery"],
  ["lang", "Foundations"],
  ["ai", "AI Assistants"],
];

const SKILLS = [
  ["node", "NodeJs", "js"], ["express", "ExpressJs", "js"], ["next", "Next.js", "js"], ["ts", "TypeScript", "js"],
  ["jest", "Jest", "js"], ["sio", "SocketIO", "js"], ["ajax", "Ajax", "js"], ["jq", "jQuery", "js"],
  ["rn", "React Native", "mobile"], ["expo", "Expo", "mobile"], ["redux", "Redux", "mobile"],
  ["fastapi", "FastAPI", "py"], ["flask", "Flask", "py"], ["django", "Django", "py"], ["pandas", "Pandas", "py"],
  ["numpy", "Numpy", "py"], ["mpl", "Matplotlib", "py"], ["frappe", "Frappe", "py"],
  ["pg", "PostgreSQL", "db"], ["mongo", "MongoDB", "db"], ["redis", "Redis", "db"], ["orm", "ORMs", "db"], ["meili", "Meilisearch", "db"],
  ["docker", "Docker", "infra"], ["nginx", "NGINX", "infra"], ["git", "Git", "infra"], ["aws", "AWS", "infra"],
  ["ado", "Azure DevOps", "infra"], ["cicd", "CI/CD", "infra"],
  ["csharp", "C#", "lang"], ["java", "Java", "lang"], ["cpp", "C/C++", "lang"], ["html", "HTML/CSS", "lang"],
];

/* how the pieces actually fit together */
const CROSS = [
  ["node", "express"], ["express", "mongo"], ["express", "pg"], ["node", "redis"], ["node", "sio"], ["node", "next"],
  ["node", "jest"], ["node", "meili"], ["ts", "node"], ["ts", "rn"], ["rn", "expo"], ["rn", "redux"], ["rn", "js"],
  ["fastapi", "pg"], ["fastapi", "redis"], ["django", "pg"], ["flask", "orm"], ["orm", "pg"], ["frappe", "flask"],
  ["pandas", "numpy"], ["numpy", "mpl"], ["pandas", "mpl"], ["docker", "nginx"], ["docker", "aws"], ["docker", "cicd"],
  ["git", "cicd"], ["aws", "cicd"], ["ado", "cicd"], ["html", "jq"], ["jq", "ajax"], ["html", "next"],
  ["ai", "js"], ["ai", "py"], ["ai", "mobile"], ["mongo", "pg"],
];

const root = document.querySelector("#web");
const svg = root?.querySelector(".web-lines");

if (root && svg) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";

  const nodes = [];
  const byId = new Map();
  const edges = [];

  function addNode(id, label, kind, hub) {
    const el = document.createElement("div");
    el.className = `node ${kind}`;
    el.textContent = label;
    el.tabIndex = 0;
    root.appendChild(el);
    const node = { id, kind, hub, el, x: 0, y: 0, w: 0, h: 0, phase: Math.random() * 6.28, amp: kind === "skill" ? 3 + Math.random() * 3 : 2, sp: 0.6 + Math.random() * 0.6, adj: new Set() };
    nodes.push(node);
    byId.set(id, node);
    return node;
  }

  function addEdge(a, b, type) {
    const line = document.createElementNS(NS, "line");
    line.setAttribute("class", `edge ${type}`);
    svg.appendChild(line);
    const ea = byId.get(a);
    const eb = byId.get(b);
    ea.adj.add(eb);
    eb.adj.add(ea);
    edges.push({ a: ea, b: eb, type, line });
  }

  addNode("center", "Full-stack", "center");
  HUBS.forEach(([id, label]) => addNode(id, label, "hub"));
  SKILLS.forEach(([id, label, hub]) => addNode(id, label, "skill", hub));
  HUBS.forEach(([id]) => addEdge("center", id, "core"));
  SKILLS.forEach(([id, , hub]) => addEdge(hub, id, "member"));
  CROSS.forEach(([a, b]) => addEdge(a, b, "cross"));

  /* ---------- deterministic force layout ---------- */
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  let W = 0;
  let H = 0;

  function layout() {
    W = root.clientWidth;
    const narrow = W < 640;
    H = narrow ? 980 : Math.max(560, Math.min(700, W * 0.6));
    root.style.setProperty("--web-h", `${H}px`);
    seed = 1337;

    nodes.forEach((n) => {
      n.w = n.el.offsetWidth;
      n.h = n.el.offsetHeight;
    });

    const cx = W / 2;
    const cy = H / 2;
    const center = byId.get("center");
    center.x = cx;
    center.y = cy;

    const rx = W * (narrow ? 0.3 : 0.3);
    const ry = H * 0.3;
    HUBS.forEach(([id], i) => {
      const a = (i / HUBS.length) * Math.PI * 2 - Math.PI / 2;
      const hub = byId.get(id);
      hub.x = cx + Math.cos(a) * rx;
      hub.y = cy + Math.sin(a) * ry;
    });
    SKILLS.forEach(([id, , hubId]) => {
      const hub = byId.get(hubId);
      const n = byId.get(id);
      const a = rnd() * Math.PI * 2;
      const r = 70 + rnd() * 70;
      n.x = hub.x + Math.cos(a) * r;
      n.y = hub.y + Math.sin(a) * r;
    });

    const rest = {
      core: Math.min(W * 0.28, H * 0.32),
      member: narrow ? 78 : 112,
      cross: narrow ? 120 : 170,
    };
    const strength = { core: 0.06, member: 0.09, cross: 0.012 };

    for (let step = 0; step < 520; step += 1) {
      const alpha = 1 - step / 520;
      const k = 0.25 + alpha * 0.75;

      edges.forEach((e) => {
        const dx = e.b.x - e.a.x;
        const dy = e.b.y - e.a.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = ((d - rest[e.type]) / d) * strength[e.type] * k;
        if (e.a !== center) { e.a.x += dx * f; e.a.y += dy * f; }
        if (e.b !== center) { e.b.x -= dx * f; e.b.y -= dy * f; }
      });

      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          const d2 = dx * dx + dy * dy + 0.01;
          const d = Math.sqrt(d2);
          /* soft long-range repulsion */
          const push = (900 / d2) * k;
          dx /= d;
          dy /= d;
          if (a !== center) { a.x -= dx * push; a.y -= dy * push; }
          if (b !== center) { b.x += dx * push; b.y += dy * push; }
          /* hard rectangular separation */
          const pad = narrow ? 8 : 14;
          const ox = (a.w + b.w) / 2 + pad - Math.abs(b.x - a.x);
          const oy = (a.h + b.h) / 2 + pad - Math.abs(b.y - a.y);
          if (ox > 0 && oy > 0) {
            if (ox < oy) {
              const s = Math.sign(b.x - a.x) || 1;
              if (a !== center) a.x -= (s * ox) / 2;
              if (b !== center) b.x += (s * ox) / 2;
            } else {
              const s = Math.sign(b.y - a.y) || 1;
              if (a !== center) a.y -= (s * oy) / 2;
              if (b !== center) b.y += (s * oy) / 2;
            }
          }
        }
      }

      nodes.forEach((n) => {
        if (n === center) return;
        n.x += (cx - n.x) * 0.0025 * k;
        n.y += (cy - n.y) * 0.0025 * k;
        n.x = Math.max(n.w / 2 + 10, Math.min(W - n.w / 2 - 10, n.x));
        n.y = Math.max(n.h / 2 + 10, Math.min(H - n.h / 2 - 10, n.y));
      });
    }

    /* stretch the settled layout to fill the frame */
    const m = 14;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      minX = Math.min(minX, n.x - n.w / 2);
      maxX = Math.max(maxX, n.x + n.w / 2);
      minY = Math.min(minY, n.y - n.h / 2);
      maxY = Math.max(maxY, n.y + n.h / 2);
    });
    const half = (v, lo, hi) => Math.max(Math.abs(lo - v), Math.abs(hi - v));
    const sx = Math.min(1.8, Math.max(1, (W / 2 - m) / half(cx, minX, maxX)));
    const sy = Math.min(1.5, Math.max(1, (H / 2 - m) / half(cy, minY, maxY)));
    nodes.forEach((n) => {
      n.bx = cx + (n.x - cx) * sx;
      n.by = cy + (n.y - cy) * sy;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    draw(0);
  }

  /* ---------- render ---------- */
  function draw(t) {
    nodes.forEach((n) => {
      const s = reduced ? 0 : 1;
      n.x = n.bx + Math.sin(t * 0.0006 * n.sp + n.phase) * n.amp * s;
      n.y = n.by + Math.cos(t * 0.0005 * n.sp + n.phase * 1.3) * n.amp * s;
      n.el.style.transform = `translate3d(${(n.x - n.w / 2).toFixed(1)}px, ${(n.y - n.h / 2).toFixed(1)}px, 0)`;
    });
    edges.forEach((e) => {
      e.line.setAttribute("x1", e.a.x.toFixed(1));
      e.line.setAttribute("y1", e.a.y.toFixed(1));
      e.line.setAttribute("x2", e.b.x.toFixed(1));
      e.line.setAttribute("y2", e.b.y.toFixed(1));
    });
  }

  /* ---------- interaction ---------- */
  let pinned = null;

  function focusNode(node) {
    nodes.forEach((n) => {
      const on = n === node || node.adj.has(n);
      n.el.classList.toggle("on", n === node || (on && n !== node));
      n.el.classList.toggle("dim", !on);
    });
    edges.forEach((e) => {
      const on = e.a === node || e.b === node;
      e.line.classList.toggle("on", on);
      e.line.classList.toggle("dim", !on);
    });
  }

  function clearFocus() {
    nodes.forEach((n) => n.el.classList.remove("on", "dim"));
    edges.forEach((e) => e.line.classList.remove("on", "dim"));
  }

  nodes.forEach((n) => {
    n.el.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType === "mouse" && !pinned) focusNode(n);
    });
    n.el.addEventListener("pointerleave", (ev) => {
      if (ev.pointerType === "mouse" && !pinned) clearFocus();
    });
    n.el.addEventListener("focus", () => focusNode(n));
    n.el.addEventListener("blur", () => {
      if (!pinned) clearFocus();
    });
    n.el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (pinned === n) {
        pinned = null;
        clearFocus();
      } else {
        pinned = n;
        focusNode(n);
      }
    });
  });

  root.addEventListener("click", () => {
    pinned = null;
    clearFocus();
  });

  /* ---------- lifecycle ---------- */
  let visible = true;
  let frame = 0;

  function loop(t) {
    draw(t);
    frame = requestAnimationFrame(loop);
  }

  function start() {
    if (reduced || frame || !visible || document.hidden) return;
    frame = requestAnimationFrame(loop);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else stop();
    },
    { rootMargin: "120px" }
  ).observe(root);

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  let lastW = 0;
  let timer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (root.clientWidth === lastW) return;
      lastW = root.clientWidth;
      layout();
    }, 150);
  });

  const init = () => {
    lastW = root.clientWidth;
    layout();
    start();
  };
  if (document.fonts?.ready) document.fonts.ready.then(init);
  else init();
}
