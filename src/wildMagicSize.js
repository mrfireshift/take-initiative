import { MONSTER_TOKEN_SIZES } from "./tokenCellsCore.js";

export const SURGE_GROWTH = "buff:wild-magic-93-94:growth";
const sizes = Object.keys(MONSTER_TOKEN_SIZES);

// The table gives one size category, not one square. Small and Medium have
// the same footprint and a customised token does not reveal the creature's size.
export function surgeSize(meta, size) {
  const list = meta?.conditions?.instances ?? meta?.conditions;
  if (!Array.isArray(list) || !list.some(c => c.active !== false && c.effectId === SURGE_GROWTH)) return size;
  const index = sizes.indexOf(size);
  return index < 0 ? size : sizes[index + 1] ?? size;
}
