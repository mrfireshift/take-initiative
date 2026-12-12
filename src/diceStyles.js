// The dice styles of the Online dice tray: the eight of Owlbear Rodeo Dice's materials (public/dice/materials), then
// TD-23 of the VTT's docs/STUDIO_TIRADADI.md: three colour variants of them (red metal, green glass, bone). Kept apart
// from src/diceAssets.json so that the options can check a stored style without loading the dice data.
export const DICE_STYLE_KEYS = Object.freeze(["galaxy", "gemstone", "glass", "iron", "nebula", "sunrise", "sunset", "walnut", "redsteel", "glassgreen", "bone"]);
export const DEFAULT_DICE_STYLE = "iron";

export function normalizeDiceStyle(value) {
  return DICE_STYLE_KEYS.includes(value) ? value : DEFAULT_DICE_STYLE;
}
