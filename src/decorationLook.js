// L6-6 of the VTT's docs/PIANO_FASE_5.md (F5-D29 (b)): how the decorations look, as the GM set it in the Options of the
// VTT version («Aspetto sulla mappa», the room's map.look): each family's size and opacity, the HP bar under or above
// the token. The background keeps it here from the options (background.js); the decorations ask it when they are
// built and are built again when it changes. On Owlbear nobody sets it and the items stay as they are.
import { normalizeDecorationLook } from "./options/optionsNormalize.js";

let look = normalizeDecorationLook({});
const listeners = new Set();

export function decorationLook(family) {
  return look[family];
}

export function setDecorationLook(next) {
  const normalized = normalizeDecorationLook(next);
  if (JSON.stringify(normalized) === JSON.stringify(look)) return false;
  look = normalized;
  for (const listener of listeners) {
    try { listener(); } catch (error) { console.warn("[decoration-look]", error); }
  }
  return true;
}

export function onDecorationLookChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const times = (value, fallback, factor) => Math.round((Number.isFinite(Number(value)) ? Number(value) : fallback) * factor * 1000) / 1000;

// A decoration as the look wants it (pure): its scale times size, around its own position; with scaleOffset, also its
// offset from the token, so that a group (the pills) grows away from the token without overlapping; its opacities
// times opacity (fill, stroke, a label's background, its text's fill and stroke).
export function withDecorationLook(decoration, { size = 1, opacity = 1 } = {}, { scaleOffset = false } = {}) {
  if (!decoration || (size === 1 && opacity === 1)) return decoration;
  const next = { ...decoration };
  if (size !== 1) {
    const scale = decoration.scale && typeof decoration.scale === "object" ? decoration.scale : { x: 1, y: 1 };
    next.scale = { x: times(scale.x, 1, size), y: times(scale.y, 1, size) };
    if (scaleOffset && decoration.offset) next.offset = { x: times(decoration.offset.x, 0, size), y: times(decoration.offset.y, 0, size) };
  }
  if (opacity !== 1) {
    if (decoration.style && typeof decoration.style === "object") {
      const style = { ...decoration.style };
      style.fillOpacity = times(style.fillOpacity, 1, opacity);
      style.strokeOpacity = times(style.strokeOpacity, 1, opacity);
      if (decoration.type === "LABEL") style.backgroundOpacity = times(style.backgroundOpacity, 0.8, opacity);
      next.style = style;
    }
    if (decoration.text && typeof decoration.text === "object") {
      const textStyle = { ...(decoration.text.style || {}) };
      textStyle.fillOpacity = times(textStyle.fillOpacity, 1, opacity);
      textStyle.strokeOpacity = times(textStyle.strokeOpacity, 1, opacity);
      next.text = { ...decoration.text, style: textStyle };
    }
  }
  return next;
}
