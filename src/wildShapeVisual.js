// Wild Shape's clips (INT-25): which ones, and how wide, from the form on the pill. Pure.
// look: the roots of a Medium form or of a larger one; for the elementals, their own matter. span: the squares they close on,
// the wider of the two bodies, so that neither is seen before the swap.
import { ID } from "./constants.js";
import { MONSTER_TOKEN_SIZES, TRANSFORMATION_TOKEN_BEFORE_FIELD, tokenCells, tokenCentreSnap } from "./tokenCellsCore.js";

export const WILD_SHAPE_FEATURE_ID = "druido-forma-selvatica";
export const ELEMENTAL_WILD_SHAPE_FEATURE_ID = "druido-circolo-della-luna-forma-selvatica-elementale";
const FEATURES = new Set([WILD_SHAPE_FEATURE_ID, ELEMENTAL_WILD_SHAPE_FEATURE_ID]);
export const isWildShapeFeature = (featureId) => FEATURES.has(featureId);
const MATTERS = [["earth", /\b(earth|terra)\b/], ["fire", /\b(fire|fuoco)\b/], ["water", /\b(water|acqua)\b/], ["air", /\b(air|aria)\b/]];

export const formCells = (form) => MONSTER_TOKEN_SIZES[form?.size]?.cells || 0;

// The squares of the body under a form that has already taken the token (transformationTokenSizeCore.js keeps its scale, and
// its image when the form has a portrait): a Large druid comes back Large from a wolf.
export function wornCells(item) {
  const before = item?.metadata?.[`${ID}/meta`]?.[TRANSFORMATION_TOKEN_BEFORE_FIELD];
  return before?.scale ? tokenCells({ ...item, scale: before.scale, ...(before.image && before.grid ? { image: before.image, grid: before.grid } : {}) }) : 0;
}

// The clips stand on the larger body: where the token is, or where it is about to stand when it grows ({ shift }), as the
// GM's background puts it (transformationTokenSize.js).
export async function wildShapeShift(item, cells, grid) {
  if (!cells || !tokenCells(item) || cells <= tokenCells(item)) return {};
  const { useCorners, useCenter } = tokenCentreSnap(cells);
  const next = await Promise.resolve(grid.snapPosition?.(item.position, 1, useCorners, useCenter)).catch(() => null);
  return Number.isFinite(next?.x) && Number.isFinite(next?.y) ? { shift: { x: next.x - item.position.x, y: next.y - item.position.y } } : {};
}

// null when the clips cannot tell: an elemental not chosen yet (activated from the sheet, without the console's form).
export function wildShapeFacts(featureId, form, item) {
  const own = Math.max(1, tokenCells(item), wornCells(item));
  if (featureId === ELEMENTAL_WILD_SHAPE_FEATURE_ID) {
    const name = String(form?.name || "").toLowerCase();
    const matter = MATTERS.find(([, words]) => words.test(name))?.[0];
    return matter ? { element: matter, span: Math.max(2, own, formCells(form)) } : null;
  }
  const span = Math.max(1, own, formCells(form));
  return { element: span > 1 ? "large" : "medium", span };
}

// The form's pills of a token that these clips open and close.
export const wildShapePills = (conditions) => (Array.isArray(conditions) ? conditions : Array.isArray(conditions?.instances) ? conditions.instances : [])
  .filter((pill) => pill?.id && pill.active !== false && isWildShapeFeature(pill.effectId) && pill.mechanics?.transformation);
