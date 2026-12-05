import "./site.js";
import "./web.js";

/* The 3D scene is the heaviest piece — load it after the page is interactive. */
const boot = () => import("./scene.js");
const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(boot, { timeout: 1200 }) : setTimeout(boot, 200));
if (document.readyState === "complete") idle();
else window.addEventListener("load", idle, { once: true });
