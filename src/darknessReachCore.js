// The areas of the Darkness spell a light reaches (the Cleric's Radiance of the Dawn): for its clips alone. The spell ends
// from its own panel.
import { ID } from "./constants.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import { EMBERS_ZONE_VISUAL_KEY, translatedVisualPreview } from "./embersVisualRehydrationCore.js";

const SOURCE_KEY = `${ID}/spellSource`;

// The area a zone was drawn from, moved with it.
export function currentZonePreview(item) {
  const visual = item?.metadata?.[EMBERS_ZONE_VISUAL_KEY], origin = visual?.zonePosition || { x: 0, y: 0 };
  return translatedVisualPreview(visual?.preview, {
    x: (item?.position?.x ?? origin.x) - origin.x, y: (item?.position?.y ?? origin.y) - origin.y,
  });
}

// [{ x, y, radius }] in scene pixels: visible, uncovered, with an edge within the light's metres from its centre.
export function visibleDarkness(items = [], center = null, { dpi = 150, scale = null, meters = 9 } = {}) {
  if (!Number.isFinite(center?.x) || !Number.isFinite(center?.y)) return [];
  const multiplier = Number(scale?.multiplier) || 1.5;
  const pixels = (value) => dpi * value / multiplier * (/^m/i.test(scale?.unit || "m") ? 1 : 10 / 3);
  return (Array.isArray(items) ? items : []).flatMap((item) => {
    const zone = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    if (zone?.spellId !== "darkness" || zone.role !== "root" || item.visible === false || item.metadata?.[SOURCE_KEY]?.covered) return [];
    const preview = currentZonePreview(item), start = preview?.start;
    if (!start) return [];
    const radius = preview.radius > 0 ? preview.radius : pixels(4.5);
    return Math.hypot(start.x - center.x, start.y - center.y) - radius < pixels(meters) ? [{ x: start.x, y: start.y, radius }] : [];
  });
}
