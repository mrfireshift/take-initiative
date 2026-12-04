// Popovers as tall as their content (lot PU-1 of the VTT's docs/STUDIO_POPUP.md, decision PU-D3 (a), both versions):
// the pure part. popoverFit.js measures the page and asks; the tracker keeps the answer between these limits.

// What the tracker allows each popover it opened, by id suffix: Conditions, Spells and the manual effects console
// open at 760 and now shrink to their content; the card sheet asked up to 760 already; the others up to 560.
const FITTED_SUFFIXES = ["/effects-modal", "/spells-modal", "/quick-hp-modal", "/initiative-card-modal"];
export const FITTED_POPOVER_LIMITS = Object.freeze({ min: 320, max: 760 });
export const OTHER_POPOVER_LIMITS = Object.freeze({ min: 320, max: 560 });

export function trackerPopoverLimits(id) {
  return FITTED_SUFFIXES.some((suffix) => String(id || "").endsWith(suffix)) ? FITTED_POPOVER_LIMITS : OTHER_POPOVER_LIMITS;
}

// The height the tracker gives a popover that asked for `asked`.
export function clampPopoverHeight(asked, limits) {
  return Math.max(limits.min, Math.min(limits.max, Math.round(Number(asked) || 0)));
}

// The height an area needs for its children stacked one under the other: their heights and margins, the gaps between
// them, the area's paddings and borders. `children` are { height, marginTop, marginBottom }; empty ones take no gap.
export function stackedHeight({ children = [], gap = 0, paddingTop = 0, paddingBottom = 0, borderTop = 0, borderBottom = 0 } = {}) {
  const shown = children.filter((child) => child.height > 0);
  const own = shown.reduce((sum, child) => sum + child.height + (child.marginTop || 0) + (child.marginBottom || 0), 0);
  return own + gap * Math.max(0, shown.length - 1) + paddingTop + paddingBottom + borderTop + borderBottom;
}

// The window's height the page needs: the window, less the stretching area as it is now, plus what the area needs.
export function neededWindowHeight({ windowHeight, areaHeight, areaNeeds }) {
  return Math.ceil(windowHeight - areaHeight + areaNeeds);
}
