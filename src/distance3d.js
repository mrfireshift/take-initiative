import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  normalizeElevation,
  gridScaleParts,
  gridFootprintSize,
  gridGeometryFromBounds,
  gridPlanarDistance,
  gridRangeDistance,
  spatialDistance,
} from "./distance3dCore.js";
import { isSpellBoardTokenActor } from "./spellBoardTokenCore.js";
import { floors, onFloorsChange } from "#platform";
import { bindSceneFloors, createFloorHeights } from "./floorHeightCore.js";

export const DISTANCE_3D_POPOVER_ID = `${ID}/distance-3d-popover`;
export const DISTANCE_3D_CHANNEL = `${ID}/distance-3d-events`;
export const TOKEN_META_KEY = `${ID}/meta`;
export const ELEVATION_FIELD = "elevation";
export const CLIMBING_FIELD = "climbing";

// A token with an elevation: a free CHARACTER, or a spell's token that is a creature on the map (Mano arcana).
export function isElevationToken(item) {
  return (item?.layer === "CHARACTER" && !item.attachedTo) || isSpellBoardTokenActor(item);
}

export function readElevation(item) {
  return normalizeElevation(item?.metadata?.[TOKEN_META_KEY]?.[ELEVATION_FIELD]);
}

// MP-3 of the VTT: the height for the distances, the base of the token's floor plus its elevation. The label, the
// elevation window and the landings stay on the elevation, the height above the token's own floor. On Owlbear the base
// is always 0.
const floorHeights = createFloorHeights({ read: floors, listen: onFloorsChange });
bindSceneFloors(floorHeights);

// A transient geometry probe keeps its own ID for collision checks. The
// reference token remains an obstacle. Never write the probe to the scene.
const referenceFloor = Symbol("referenceFloor");
export function projectOnFloor(item, referenceId) {
  return { ...item, [referenceFloor]: referenceId };
}

export function readAbsoluteElevation(item) {
  return normalizeElevation(floorHeights.baseOf(item?.[referenceFloor] ?? item?.id) + readElevation(item));
}

export function readClimbing(item) {
  return item?.metadata?.[TOKEN_META_KEY]?.[CLIMBING_FIELD] === true;
}

export async function writeElevation(itemId, elevation, { isCurrent = () => true } = {}) {
  if (!isCurrent()) return normalizeElevation(elevation);
  const value = normalizeElevation(elevation);
  await OBR.scene.items.updateItems([itemId], (items) => {
    const item = items[0];
    if (!item) return;
    const tokenMeta = { ...(item.metadata?.[TOKEN_META_KEY] || {}) };
    tokenMeta[ELEVATION_FIELD] = value;
    item.metadata = {
      ...(item.metadata || {}),
      [TOKEN_META_KEY]: tokenMeta,
    };
  });
  if (!isCurrent()) return value;
  return value;
}

// elevation null: each token keeps its own (a selection with different heights, the field left empty); climbing not
// a boolean: each keeps its own too (the box left indeterminate).
export async function writeElevationForItems(itemIds, elevation, climbing, { isCurrent = () => true } = {}) {
  const keepElevation = elevation === null || elevation === undefined;
  if (!isCurrent()) return keepElevation ? null : normalizeElevation(elevation);
  const ids = Array.from(new Set((itemIds || []).filter(Boolean)));
  const value = keepElevation ? null : normalizeElevation(elevation);
  if (!ids.length || (keepElevation && typeof climbing !== "boolean")) return value;
  const descents = new Map();
  if (!isCurrent()) return value;
  await OBR.scene.items.updateItems(ids, (items) => {
    for (const item of items) {
      const tokenMeta = { ...(item.metadata?.[TOKEN_META_KEY] || {}) };
      if (!keepElevation && item.layer === "CHARACTER" && !item.attachedTo && readElevation(item) > value) {
        descents.set(item.id, readElevation(item));
      }
      if (!keepElevation) tokenMeta[ELEVATION_FIELD] = value;
      if (typeof climbing === "boolean") tokenMeta[CLIMBING_FIELD] = climbing;
      item.metadata = {
        ...(item.metadata || {}),
        [TOKEN_META_KEY]: tokenMeta,
      };
    }
  });
  if (!isCurrent()) return value;
  if (descents.size) {
    try {
      const { multiplier, unit } = gridScaleParts(await OBR.scene.grid.getScale());
      const { manualFallOperation } = await import("./floorFallCore.js");
      const operations = Array.from(descents, ([id, before]) =>
        manualFallOperation(id, before, value, { perSquare: multiplier || 1.5, unit: unit || "m" })).filter(Boolean);
      if (operations.length && isCurrent()) {
        const { runEffectsMutation, requireAppliedEffectsMutation } = await import("./effectsMutations.js");
        if (!isCurrent()) return value;
        const result = await runEffectsMutation(operations, {
          kind: "manual-fall", label: "Caduta · quota manuale", targetIds: operations.flatMap(op => op.targetIds),
        });
        requireAppliedEffectsMutation(result);
      }
    } catch (error) {
      console.warn("[caduta] quota salvata", error);
      if (isCurrent()) await OBR.notification.show("Quota salvata. Verifica i danni da caduta manualmente.", "WARNING").catch(() => {});
    }
  }
  return value;
}

export async function loadDistanceContext({ isCurrent = () => true } = {}) {
  if (!isCurrent()) return { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
  const [selection, dpi, scale] = await Promise.all([
    OBR.player.getSelection().catch(() => []),
    OBR.scene.grid.getDpi().catch(() => 1),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1, unit: "" } })),
  ]);
  if (!isCurrent()) return { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
  const selectedIds = Array.isArray(selection) ? selection : [];
  const selectedSet = new Set(selectedIds);
  const items = selectedIds.length
    ? await OBR.scene.items.getItems((item) => selectedSet.has(item.id))
    : [];
  if (!isCurrent()) return { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
  const byId = new Map(items.map((item) => [item.id, item]));
  const orderedItems = selectedIds
    .map((id) => byId.get(id))
    .filter(isElevationToken);
  const boundsEntries = await Promise.all(orderedItems.map(async (item) => {
    try {
      return [item.id, await OBR.scene.items.getItemBounds([item.id])];
    } catch {
      return [item.id, null];
    }
  }));
  if (!isCurrent()) return { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
  return {
    items: orderedItems,
    boundsById: new Map(boundsEntries),
    dpi: Math.max(1, Number(dpi) || 1),
    multiplier: Math.max(0, Number(scale?.parsed?.multiplier) || 1),
    unit: String(scale?.parsed?.unit || "").trim(),
    digits: Math.max(0, Math.min(3, Number(scale?.parsed?.digits) || 0)),
  };
}

export function measureItems(origin, target, context) {
  const geometry = (item) => {
    const bounds = context?.boundsById?.get?.(item?.id);
    if (bounds) return gridGeometryFromBounds(bounds, context?.dpi);
    return {
      position: item?.position,
      size: gridFootprintSize(item, context?.dpi),
    };
  };
  const originGeometry = geometry(origin);
  const targetGeometry = geometry(target);
  // context.spellRange: a spell's range is a circle (Counterspell). The ruler keeps counting squares.
  const planar = (context?.spellRange === true ? gridRangeDistance : gridPlanarDistance)(
    originGeometry.position,
    targetGeometry.position,
    context?.dpi,
    context?.multiplier,
    originGeometry.size,
    targetGeometry.size
  );
  return {
    ...spatialDistance(planar.distance, readAbsoluteElevation(origin), readAbsoluteElevation(target)),
    squares: planar.squares,
  };
}
