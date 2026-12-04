// Popovers as tall as their content (lot PU-1 of the VTT's docs/STUDIO_POPUP.md, decision PU-D3 (a), both versions).
// Conditions, Spells and the manual effects console opened 760 px tall whatever they held: their page has one area
// that stretches to fill the window (a flex or grid child with overflow), so the window's height says nothing about
// the content. The page measures what it needs (the window, less that area, plus the area's children stacked) and
// asks the tracker, which owns the popover, on the channel it already listens to ({ type: "resize", id, height }); the
// tracker keeps the height within popoverFitCore.js's limits. The page asks again whenever its content changes.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { neededWindowHeight, stackedHeight } from "./popoverFitCore.js";

const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;

function measureArea(area, view) {
  const px = (value) => Number.parseFloat(value) || 0;
  const style = view.getComputedStyle(area);
  const children = [...area.children].flatMap((child) => {
    const own = view.getComputedStyle(child);
    if (own.display === "none" || own.position === "absolute" || own.position === "fixed") return [];
    return [{ height: child.getBoundingClientRect().height, marginTop: px(own.marginTop), marginBottom: px(own.marginBottom) }];
  });
  return neededWindowHeight({
    windowHeight: view.innerHeight,
    areaHeight: area.getBoundingClientRect().height,
    areaNeeds: stackedHeight({
      children, gap: px(style.rowGap), paddingTop: px(style.paddingTop), paddingBottom: px(style.paddingBottom),
      borderTop: px(style.borderTopWidth), borderBottom: px(style.borderBottomWidth),
    }),
  });
}

// Watches the page and asks the tracker for the height its content needs. `selector` finds the stretching area, which
// the page may draw later; nothing is asked while it is missing.
export function fitPopoverToContent({ id, selector, view = globalThis.window }) {
  if (!view?.document?.body || typeof view.ResizeObserver !== "function" || typeof view.MutationObserver !== "function") return;
  const doc = view.document;
  let last = 0;
  let pending = 0;
  let watched = [];
  const resizes = new view.ResizeObserver(() => schedule());
  function rewatch(area) {
    for (const element of watched) resizes.unobserve(element);
    watched = area ? [area, ...area.children] : [];
    for (const element of watched) resizes.observe(element);
  }
  function measure() {
    pending = 0;
    const area = doc.querySelector(selector);
    rewatch(area);
    if (!area) return;
    const height = measureArea(area, view);
    if (!(height > 0) || Math.abs(height - last) < 2) return;
    last = height;
    void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, { type: "resize", id, height }, { destination: "LOCAL" }).catch(() => {});
  }
  function schedule() {
    if (!pending) pending = view.setTimeout(measure, 60);
  }
  const start = () => {
    new view.MutationObserver(schedule).observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    schedule();
  };
  if (OBR.isReady) start();
  else OBR.onReady(start);
}
