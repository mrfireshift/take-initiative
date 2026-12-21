import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const TRINKETS="ladro-fantasma-pegni-dei-defunti";
export const COMPANION="ladro-fantasma-compagno-della-morte";

export function trinketLimit(card) {
  return proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
}

export function soulTrinkets(meta) {
  return Array.isArray(meta?.phantomTrinkets)
    ? meta.phantomTrinkets.filter(t=>t?.id && typeof t.spirit==="string") : [];
}

export function carryingTrinket(meta) {
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some?.(c=>c.classId==="ladro" && c.subclassId==="ladro-fantasma" && c.level>=9)) return false;
  if (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(TRINKETS)) return false;
  return soulTrinkets(meta).some(t=>t.carried===true);
}

export function updateTrinkets(meta,card,{action,id,spirit}) {
  const tokens=soulTrinkets(meta);
  if (action==="capture") {
    if (tokens.length>=trinketLimit(card)) throw new Error("Hai raggiunto il limite di pegni.");
    if (!spirit?.trim()) throw new Error("Seleziona il defunto o indica il nome dello spirito.");
    return [...tokens,{id,spirit:spirit.trim().slice(0,80),carried:true}];
  }
  const current=tokens.find(t=>t.id===id);
  if (!current) throw new Error("Pegno non più disponibile.");
  if (action==="ask") return tokens.filter(t=>t.id!==id);
  if (action!=="carry" && action!=="leave") throw new Error("Scegli come usare il pegno.");
  return tokens.map(t=>t.id===id?{...t,carried:action==="carry"}:t);
}
