const root = document.documentElement;

function syncTheme(theme) {
  const light = theme === "light";
  const button = document.querySelector(".theme-switch");
  button?.setAttribute("aria-checked", String(light));
  button?.setAttribute("aria-label", light ? "Switch to night mode" : "Switch to day mode");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", light ? "#f4efe6" : "#090a0c");
}

syncTheme(root.dataset.theme === "light" ? "light" : "dark");

requestAnimationFrame(() => {
  requestAnimationFrame(() => root.classList.add("theme-ready"));
});

document.querySelector(".theme-switch")?.addEventListener("click", () => {
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {
    /* private mode */
  }
  syncTheme(next);
  window.dispatchEvent(new CustomEvent("themechange", { detail: next }));
});

/* ---------- navigation ---------- */
const menu = document.querySelector(".menu");
const links = document.querySelector(".nav-links");

function closeMenu() {
  menu?.setAttribute("aria-expanded", "false");
  links?.classList.remove("open");
}

menu?.addEventListener("click", () => {
  const open = menu.getAttribute("aria-expanded") === "true";
  menu.setAttribute("aria-expanded", String(!open));
  links?.classList.toggle("open", !open);
});

document.addEventListener("click", (event) => {
  if (event.target.closest(".nav-links a")) return closeMenu();
  if (event.target.closest(".menu") || event.target.closest(".nav-links")) return;
  closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

/* scroll-spy: highlight the nav link of the section in view */
const navLinks = [...document.querySelectorAll(".nav-links a[href^='#']")];
const sections = navLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

function setActive() {
  const line = window.innerHeight * 0.35;
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= line) active = section;
  }
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atEnd) active = sections[sections.length - 1];
  navLinks.forEach((link) => {
    const on = active && link.getAttribute("href") === `#${active.id}`;
    if (on) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

/* veil: dims the 3D scene behind content as you scroll past the hero */
function setNav() {
  document.querySelector(".nav")?.classList.toggle("scrolled", window.scrollY > 12);
}

function setProgress() {
  const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  root.style.setProperty("--p", Math.min(1, window.scrollY / max).toFixed(4));
}

function setVeil() {
  const v = Math.min(1, window.scrollY / (window.innerHeight * 0.8));
  root.style.setProperty("--veil", v.toFixed(3));
}

let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    setActive();
    setVeil();
    setNav();
    setProgress();
  });
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
setActive();
setVeil();
setNav();
setProgress();

/* ---------- toast + copy ---------- */
const toast = document.querySelector(".toast");
let toastTimer = 0;

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1600);
}

document.querySelectorAll("[data-copy]").forEach((node) => {
  node.addEventListener("click", async () => {
    const text = node.getAttribute("data-copy") || "";
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const field = document.createElement("textarea");
      field.value = text;
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    showToast("Copied to clipboard");
  });
});

/* ---------- reveal on scroll ---------- */
const reveals = document.querySelectorAll(".reveal");
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  reveals.forEach((node) => node.classList.add("in"));
} else if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.14, rootMargin: "0px 0px -8% 0px" }
  );
  reveals.forEach((node, index) => {
    if (!node.style.getPropertyValue("--d")) {
      node.style.setProperty("--d", `${Math.min((index % 5) * 70, 280)}ms`);
    }
    observer.observe(node);
  });
} else {
  reveals.forEach((node) => node.classList.add("in"));
}

/* ---------- live local time ---------- */
const clock = document.querySelector(".clock");
if (clock) {
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo", hour12: false });
  const tick = () => (clock.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 20000);
}

/* ---------- trailing cursor + magnetic buttons (fine pointers only) ---------- */
if (window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const ring = document.querySelector(".cursor");
  const label = ring?.querySelector(".cursor-label");
  const pos = { x: -100, y: -100, tx: -100, ty: -100 };
  let running = false;

  const loop = () => {
    pos.x += (pos.tx - pos.x) * 0.2;
    pos.y += (pos.ty - pos.y) * 0.2;
    ring.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    if (Math.abs(pos.tx - pos.x) + Math.abs(pos.ty - pos.y) > 0.1) requestAnimationFrame(loop);
    else running = false;
  };

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pos.tx = e.clientX;
    pos.ty = e.clientY;
    ring.classList.add("on");
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
    const t = e.target.closest?.("[data-cursor], a, button");
    const text = t?.dataset?.cursor;
    ring.classList.toggle("label", Boolean(text));
    ring.classList.toggle("hover", Boolean(t) && !text);
    if (label) label.textContent = text || "";
  });
  document.addEventListener("pointerleave", () => ring.classList.remove("on"));

  document.querySelectorAll(".magnetic").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.25;
      const y = (e.clientY - (r.top + r.height / 2)) * 0.35;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)";
      el.style.transform = "";
      setTimeout(() => (el.style.transition = ""), 600);
    });
  });
}
