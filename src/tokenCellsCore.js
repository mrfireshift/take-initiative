// How many squares a token covers. Alone in its file: the renderer's windows load it without the monsters' import.
// Tiny stays on one square: the plugin's geometry counts at least one anyway, and the bars and labels are drawn for it.
export const MONSTER_TOKEN_SIZES = Object.freeze({
  tiny: Object.freeze({ label: "Minuscola", cells: 1 }),
  small: Object.freeze({ label: "Piccola", cells: 1 }),
  medium: Object.freeze({ label: "Media", cells: 1 }),
  large: Object.freeze({ label: "Grande", cells: 2 }),
  huge: Object.freeze({ label: "Enorme", cells: 3 }),
  gargantuan: Object.freeze({ label: "Mastodontica", cells: 4 }),
});

// The squares an image spans at scale 1, across and down; null for anything else.
export function unscaledCells(item) {
  if (!item || item.type !== "IMAGE" || !item.image || !item.grid) return null;
  const width = Number(item.image.width) / Number(item.grid.dpi);
  const height = Number(item.image.height) / Number(item.grid.dpi);
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 ? { width, height } : null;
}

// The squares the token spans on its longer side, at least 1 as the plugin's geometry counts them; 0 if it is no image.
export function tokenCells(item) {
  const cells = unscaledCells(item);
  if (!cells) return 0;
  const across = cells.width * (Math.abs(Number(item.scale?.x)) || 1);
  const down = cells.height * (Math.abs(Number(item.scale?.y)) || 1);
  return Math.max(1, Math.round(Math.max(across, down)));
}

// Where the token's centre belongs: an even size between the squares, on a corner of the grid, an odd one in a square.
export function tokenCentreSnap(cells) {
  const even = Number(cells) % 2 === 0;
  return { useCorners: even, useCenter: !even };
}

// On a character in a form: its token before it (transformationTokenSizeCore.js).
export const TRANSFORMATION_TOKEN_BEFORE_FIELD = "transformationTokenBefore";
