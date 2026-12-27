import { ID } from "./constants.js";
import { elusive, ELUSIVE_NOTE } from "./rogueDefenses.js";
import { runeActive } from "./runeKnight.js";
import { TRANCE } from "./sorcererOptions.js";

export function inTrance(item) {
  return runeActive(item?.metadata?.[ID+"/meta"],TRANCE);
}

export const TRANCE_ROLL_NOTE="Trance dell’Ordine · puoi trattare 9 o meno sul d20 come 10.";

export function attackAdvantageBlock(target) {
  if (inTrance(target)) return "Trance dell’Ordine · il tiro per colpire non può avere vantaggio.";
  return elusive(target) ? ELUSIVE_NOTE : "";
}
