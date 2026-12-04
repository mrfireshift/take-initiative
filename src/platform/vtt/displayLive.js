// TE-7 of the VTT's docs/STUDIO_TEMA.md: every page of Take Initiative in the VTT follows the window's «Riduci le
// animazioni», live. The VTT build alone adds this module to every page (vite.config.js), before the page's own
// scripts: the animations that ask matchMedia at load already get the window's answer. With a host older than contract
// 1.11 nothing changes: the system's preference, as on Owlbear.
import { findHost, hostContractError } from "./hostContractCore.js";
import { REDUCE_MOTION_ATTRIBUTE, REDUCE_MOTION_CSS, hostReducesMotion, reducedMotionMatchMedia } from "./displayCore.js";

const STYLE_ID = "take-initiative-vtt-reduce-motion";

function followDisplay() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.display !== "function") return;
  let reduces = hostReducesMotion(host);
  const root = document.documentElement;
  const show = () => root.toggleAttribute(REDUCE_MOTION_ATTRIBUTE, reduces);
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = REDUCE_MOTION_CSS;
  document.head.append(style);
  if (typeof window.matchMedia === "function") window.matchMedia = reducedMotionMatchMedia(window.matchMedia.bind(window), () => reduces);
  show();
  if (typeof host.onDisplayChange !== "function") return;
  let stop = () => {};
  try {
    const off = host.onDisplayChange(() => { reduces = hostReducesMotion(host); show(); });
    if (typeof off === "function") stop = off;
  } catch {
    return;
  }
  // The host outlives the page: a closed window stops listening.
  globalThis.addEventListener?.("pagehide", () => stop(), { once: true });
}

if (typeof document !== "undefined") followDisplay();
