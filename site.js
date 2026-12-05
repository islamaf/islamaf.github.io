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

const page = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll(".nav-links a").forEach((link) => {
  const href = link.getAttribute("href");
  if (href === page || ((page === "" || page === "index.html") && href === "index.html")) {
    link.setAttribute("aria-current", "page");
  }
});

const menu = document.querySelector(".menu");
const links = document.querySelector(".nav-links");
menu?.addEventListener("click", () => {
  const open = menu.getAttribute("aria-expanded") === "true";
  menu.setAttribute("aria-expanded", String(!open));
  links?.classList.toggle("open", !open);
});

document.addEventListener("click", (event) => {
  if (!menu || !links) return;
  if (event.target.closest(".menu") || event.target.closest(".nav-links")) return;
  menu.setAttribute("aria-expanded", "false");
  links.classList.remove("open");
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu || !links) return;
  menu.setAttribute("aria-expanded", "false");
  links.classList.remove("open");
});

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
      node.style.setProperty("--d", `${Math.min(index * 70, 420)}ms`);
    }
    observer.observe(node);
  });
} else {
  reveals.forEach((node) => node.classList.add("in"));
}
