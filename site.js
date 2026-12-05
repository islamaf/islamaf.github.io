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
  });
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
setActive();
setVeil();
setNav();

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
