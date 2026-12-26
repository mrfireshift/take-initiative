import { druidCantrips } from "./rangerOptions.js";
import { clericCantrips } from "./paladinOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

export const ACOLYTE="chierico-dominio-della-natura-accolito-della-natura";

// If a cantrip belongs to both lists, the cleric can still choose a druid-only
// cantrip later. The book already knows the class of each spell.
export function natureCantrip(ids) {
  return ids.find(id=>druidCantrips.includes(id) && !clericCantrips.includes(id))
    || ids.find(id=>druidCantrips.includes(id));
}

export function acolyteCast(card,id) {
  const book=card?.spellbook;
  if (!druidCantrips.includes(id) || !book?.spellIds?.includes(id) ||
    !getEnabledClassFeatures(card).some(f=>f.id===ACOLYTE)) return false;
  const ids=book.spellIds.filter(key=>!book.manualIds?.includes(key) && !book.unpreparedIds?.includes(key) &&
    (book.classBySpell?.[key]==="chierico" || (!book.classBySpell?.[key] && card.characterBuild?.length===1)));
  return natureCantrip(ids)===id;
}
