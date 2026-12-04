// TE-7 of the VTT's docs/STUDIO_TEMA.md (TE-D5 (a)): «Riduci le animazioni» of the window, given by the host (contract
// 1.11, display() and onDisplayChange), for Take Initiative's pages. The interface's scale needs nothing here: the
// host's page zoom already grows the frames, sharp. Pure.

// The media query every animation of Take Initiative asks (motionPreference.js, the stylesheets' @media rules).
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
export const REDUCE_MOTION_ATTRIBUTE = "data-reduce-motion";

// The stylesheet's rule that stills transitions and animations, as the VTT's shell does (its display.css).
export const REDUCE_MOTION_CSS = `:root[${REDUCE_MOTION_ATTRIBUTE}] *, :root[${REDUCE_MOTION_ATTRIBUTE}] *::before, :root[${REDUCE_MOTION_ATTRIBUTE}] *::after {
  animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; animation-delay: 0s !important;
  transition-duration: 0.01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }`;

export const asksReducedMotion = (query) => String(query ?? "").replace(/\s+/g, "").toLowerCase() === "(prefers-reduced-motion:reduce)";

// What the host says of this window; false with a host older than 1.11 or one that does not answer.
export function hostReducesMotion(host) {
  try {
    return typeof host?.display === "function" && host.display()?.reduceMotion === true;
  } catch {
    return false;
  }
}

// window.matchMedia answering the reduced motion query as reduced when the window's own choice says so, whatever the
// system says; every other query, and the system's «reduce», as before.
export function reducedMotionMatchMedia(original, reduces) {
  return function matchMedia(query) {
    const list = original(query);
    if (!asksReducedMotion(query) || !reduces() || list?.matches) return list;
    return new Proxy(list, {
      get(target, key) {
        if (key === "matches") return true;
        const value = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
}
