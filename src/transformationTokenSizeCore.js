// Trasformazioni, lotto W4b (docs/PIANO_TRASFORMAZIONI.md, decisione G36): the token takes the size of the form a pill
// carries, and gets its own back when the pill is gone (its end, an Undo, a rest). What it had goes in a field of the
// token, transformationTokenBefore, written with the first change and taken away with the last. Only the scale (and the
// image) come back, never the position: the creature may have moved in its form.
// 16/11/2026: the form's portrait too, when chosen (mechanics.transformation.portrait): the token wears it, keeping its
// footprint (setTokenPortrait), and gets its own image back at the end; the field keeps the image and its grid.
// 20/12/2026 (INT-22): the Rune Knight's Giant's Might too: Large while it lasts, where there is room for it, then its own
// size and place back. Whoever lacks the room keeps its size (giantRoom), and does not grow later on.
// 21/12/2026 (INT-25): Wild Shape's size and portrait wait for the frame at which its clips hide the token, both ways.
// Pure: transformationTokenSize.js writes.
import { surgeSize } from "./wildMagicSize.js";
import { MONSTER_TOKEN_SIZES, tokenCells } from "./tokenSizeCore.js";
import { TRANSFORMATION_TOKEN_BEFORE_FIELD } from "./tokenCellsCore.js";
import { activeTransformation, sanitizeTransformationPortrait } from "./transformationFormsCore.js";
import { isWildShapeFeature } from "./wildShapeVisual.js";

export { TRANSFORMATION_TOKEN_BEFORE_FIELD };

export const GIANT_FEATURE_ID = "guerriero-cavaliere-runico-potenza-del-gigante";
const GIANT_CELLS = MONSTER_TOKEN_SIZES.large.cells;
const HUGE_CELLS = MONSTER_TOKEN_SIZES.huge.cells;
// The frames of its clips (30 a second) at which the token changes size (featureScores.js).
export const GIANT_FRAMES = Object.freeze({ grows: 18, ends: 11, shapes: 24, returns: 24 });
// The clips are sent once the command is done, after the pill: the size waits for their event, which gives the instant they
// start on the host's clock (a cue: the moment, grows or ends, shapes or returns, of the token). Without a host clock, or until the event comes,
// the frames count from the pill, with a host clock 350 ms more for the opening clips (PREPARE_MS) and LATE ms for the event.
export const GIANT_LATE_MS = 1500;
const GIANT_CUE_MS = 5000;

export function giantCue(event) {
  const moments = event?.spellId === GIANT_FEATURE_ID ? ["grows", "ends"] : isWildShapeFeature(event?.spellId) ? ["shapes", "returns"] : null;
  if (!moments || !Number.isFinite(event.startAt) || !event.casterId) return null;
  const moment = event.mode === "start" ? moments[0] : event.mode === "end" ? moments[1] : "";
  return moment ? { tokenId: event.casterId, moment, at: event.startAt } : null;
}

// In ms from now (on the host's clock, if any), when the change of size is due; cued: counted from the clips' own instant.
export function giantWait(moment, { now = null, cue = null } = {}) {
  const frames = Math.round(GIANT_FRAMES[moment] * 1000 / 30);
  if (Number.isFinite(now) && Number.isFinite(cue) && now - cue < GIANT_CUE_MS) return { ms: Math.max(0, cue + frames - now), cued: true };
  return { ms: (Number.isFinite(now) ? (moment === "grows" || moment === "shapes" ? 350 : 0) + GIANT_LATE_MS : 0) + frames, cued: false };
}

const activeGiant = (meta) => (Array.isArray(meta.classFeatureState?.instances) ? meta.classFeatureState.instances : [])
  .find((entry) => entry?.featureId === GIANT_FEATURE_ID && entry.instanceId) || null;

const isCreatureToken = (item) => item?.type === "IMAGE" && item.layer === "CHARACTER" && !item.attachedTo;

function savedScale(value) {
  const x = Number(value?.scale?.x);
  const y = Number(value?.scale?.y);
  return Number.isFinite(x) && Number.isFinite(y) && x !== 0 && y !== 0 ? { x, y } : null;
}

// The token's own image and grid, as they were before the portrait: null when the field has none (a token changed
// before the portraits, or only resized).
function savedImage(value) {
  const image = value?.image;
  const grid = value?.grid;
  const width = Number(image?.width);
  const height = Number(image?.height);
  const dpi = Number(grid?.dpi);
  if (typeof image?.url !== "string" || !image.url || !(width > 0) || !(height > 0) || !(dpi > 0)) return null;
  return {
    image: { url: image.url, mime: String(image.mime || "image/webp"), width, height },
    grid: { dpi, ...(grid.offset && Number.isFinite(Number(grid.offset.x)) && Number.isFinite(Number(grid.offset.y))
      ? { offset: { x: Number(grid.offset.x), y: Number(grid.offset.y) } } : {}) },
  };
}

// What the token is before the form changes it: its scale, its image and the image's grid.
function tokenSnapshot(item) {
  return {
    scale: { x: Number(item.scale?.x) || 1, y: Number(item.scale?.y) || 1 },
    ...(savedImage({ image: item.image, grid: item.grid }) || {}),
  };
}

/**
 * The nearest centre that keeps the original footprint within the enlarged token, free of
 * the other creatures in sight. null without room, or for a token that is that large already. Walls stay the GM's to judge.
 */
export function giantRoom(item, items = [], dpi = 150, wanted = GIANT_CELLS) {
  const cells = isCreatureToken(item) ? tokenCells(item) : 0;
  if (!cells || cells >= wanted || !(dpi > 0)) return null;
  const others = (Array.isArray(items) ? items : []).filter((entry) => isCreatureToken(entry) && entry.id !== item.id && entry.visible !== false);
  const offsets = wanted-cells===2
    ? [[0,0],[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,2],[2,-2],[-2,-2]]
    : [[1,1],[-1,1],[1,-1],[-1,-1]];
  for (const [x, y] of offsets) {
    const at = { x: item.position.x + x * dpi / 2, y: item.position.y + y * dpi / 2 };
    const taken = (other) => {
      const apart = (wanted + (tokenCells(other) || 1)) / 2 * dpi - dpi * 0.1;
      return Math.abs(other.position.x - at.x) < apart && Math.abs(other.position.y - at.y) < apart;
    };
    if (!others.some(taken)) return at;
  }
  return null;
}

/**
 * What the tokens need now:
 * - resize ([{ id, cells, before }]): the form's size;
 * - portrait ([{ id, portrait, before }]): the form's portrait on the token, or ([{ id, image, grid }]) its own image back
 *   while it stays in a form that has none (a new form);
 * - restore ([{ id, scale, image, grid }]): the form is gone, the token as it was; after Giant's Might also { giant, position },
 *   back to the square it grew from, wherever it has gone meanwhile.
 * before is what the field keeps, given with the first change of a token (null when the field has it already, or when
 * another entry of the same token gives it). A token whose geometry is unknown, a boss's (its own images), a token
 * already as the form wants it: nothing. A second pass after the writes finds nothing to do.
 */
export function planTransformationTokenSizes(items = [], metaKey = "") {
  const resize = [];
  const restore = [];
  const portrait = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!isCreatureToken(item)) continue;
    const meta = item.metadata?.[metaKey] || {};
    const kept = Object.hasOwn(meta, TRANSFORMATION_TOKEN_BEFORE_FIELD) ? meta[TRANSFORMATION_TOKEN_BEFORE_FIELD] : undefined;
    const active = activeTransformation(meta);
    const baseSize = active ? active.form?.size : meta.initiativeCard?.monster?.tokenSize;
    const size = surgeSize(meta,baseSize);
    const growing = size !== baseSize && !activeGiant(meta) && !kept?.giant && !meta.initiativeCard?.bossActionBinding
      && MONSTER_TOKEN_SIZES[size]?.cells > MONSTER_TOKEN_SIZES[baseSize]?.cells;
    if (active || growing) {
      const cells = MONSTER_TOKEN_SIZES[growing ? size : active.form?.size]?.cells || 0;
      const now = tokenCells(item);
      const wanted = meta.initiativeCard?.bossActionBinding ? null : sanitizeTransformationPortrait(active?.template?.portrait);
      const keptImage = kept === undefined ? null : savedImage(kept);
      const needResize = !!cells && !!now && now !== cells;
      const needPortrait = !!wanted && item.image?.url !== wanted.url && !!item.grid;
      const before = kept === undefined && (needResize || needPortrait) ? tokenSnapshot(item) : null;
      if (needResize) resize.push({ id: item.id, cells, before });
      if (needPortrait) portrait.push({ id: item.id, portrait: wanted, before: needResize ? null : before });
      else if (!wanted && keptImage && item.image?.url !== keptImage.image.url) portrait.push({ id: item.id, ...keptImage });
      continue;
    }
    if (kept?.giant && activeGiant(meta)) {
      // Restore the actual footprint after another form, including the fallback when Huge did not fit.
      const now = tokenCells(item);
      const cells = kept.giant.cells===HUGE_CELLS ? HUGE_CELLS : GIANT_CELLS;
      if (now && now !== cells) resize.push({ id:item.id, cells, before:null });
      continue;
    }
    if (kept !== undefined) {
      const { x, y } = kept?.giant || {};
      restore.push({ id: item.id, scale: savedScale(kept), ...(savedImage(kept) || {}), ...(kept?.shape ? { shape: true } : {}),
        ...(Number.isFinite(x) && Number.isFinite(y) ? { giant: true, position: { x: item.position.x - x, y: item.position.y - y } } : {}) });
    }
  }
  return { resize, restore, portrait };
}

// The tokens whose Giant's Might has just begun ([{ id, instanceId }]). One found already under way when the
// scene opens kept its size for want of room, or by the GM's hand: not again.
const GIANT_FRESH_MS = 10000;
export function startingGiants(items = [], metaKey = "", now = Date.now()) {
  return (Array.isArray(items) ? items : []).flatMap((item) => {
    const meta = item?.metadata?.[metaKey] || {};
    const giant = isCreatureToken(item) && !activeTransformation(meta) && !Object.hasOwn(meta, TRANSFORMATION_TOKEN_BEFORE_FIELD) ? activeGiant(meta) : null;
    const cells = giant ? tokenCells(item) : 0;
    const huge=giant?.choiceId==="huge";
    return cells && cells < (huge?HUGE_CELLS:GIANT_CELLS) && Math.abs(now - Number(giant.createdAt)) < GIANT_FRESH_MS
      ? [{ id:item.id, instanceId:giant.instanceId, ...(huge?{huge}:{}) }] : [];
  });
}

// The tokens in a Wild Shape, by id: starting, the use whose clips are still on their way to the swap ("" when it is not).
// What the token had is kept with shape, so that its return waits for its clips too.
export function wildShapedTokens(items = [], metaKey = "", now = Date.now()) {
  const shaped = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (!isCreatureToken(item)) continue;
    const meta = item.metadata?.[metaKey] || {};
    const pill = activeTransformation(meta)?.instance;
    if (!isWildShapeFeature(pill?.effectId)) continue;
    const use = (Array.isArray(meta.classFeatureState?.instances) ? meta.classFeatureState.instances : []).find((entry) => entry?.instanceId === pill.parentEffectId);
    shaped.set(item.id, use && Math.abs(now - Number(use.createdAt)) < GIANT_FRESH_MS ? use.instanceId : "");
  }
  return shaped;
}

// The size Giant's Might gives, with what the token had: its scale, and how far its centre goes (giant).
export function giantGrowth(item,items,dpi,huge=false) {
  for (const cells of huge ? [HUGE_CELLS,GIANT_CELLS] : [GIANT_CELLS]) {
    const position=giantRoom(item,items,dpi,cells);
    if (position) return giantResize(item,position,cells);
  }
  return null;
}

export function colossusReach(item,meta) {
  return activeGiant(meta)?.choiceId==="huge" && !activeTransformation(meta)
    && tokenCells(item)===HUGE_CELLS ? 1.5 : 0;
}

export function giantResize(item, position, cells=GIANT_CELLS) {
  return { id: item.id, cells, position, before: { scale: { x: Number(item.scale?.x) || 1, y: Number(item.scale?.y) || 1 },
    giant: { ...(cells===HUGE_CELLS?{cells}:{}), x: position.x - item.position.x, y: position.y - item.position.y } } };
}
