import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { physicalChecks } from "./fighterCore.js";

const optional = [
  ["ladro-spadaccino-audacia-del-fanfarone","cha","Car"],
  ["ranger-cacciatore-delle-tenebre-imboscata-terrificante","wis","Sag"],
  ["mago-magia-della-guerra-ingegno-tattico","int","Int"],
];

export function explorerInitiativeTotal(check,first,second) {
  const dice=[Number(first),Number(second)];
  if (!check?.advantage || !Number.isInteger(check.modifier) ||
    !dice.every(n=>Number.isInteger(n) && n>=1 && n<=20)) return null;
  return Math.max(...dice)+check.modifier;
}

// A suggestion for the table. The tracker still takes the rolled total.
export function initiativeCheck(card,features) {
  const ids = new Set(features.map(f=>f.id));
  const advantageSources=[ids.has("ranger-revised-esploratore-nato") && "Esploratore Nato",
    ids.has("barbaro-istinto-ferino") && "Istinto Ferino",
    ids.has("ladro-esploratore-maestro-di-imboscate") && "Maestro di Imboscate"].filter(Boolean);
  const advantage=advantageSources.length>0;
  const alert = ids.has("talento-allerta");
  const hare = ids.has("specie-harengon-grilletto-della-lepre");
  const bonuses = optional.filter(([id])=>ids.has(id));
  if (!advantage && !alert && !hare && !bonuses.length) return null;
  const checks = physicalChecks(card,features);
  const dex = abilityModifier(card.abilityModifiers,"dex");
  const proficiency = hare ? proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild)) : checks?.bonus ?? 0;
  let modifier = dex===null || proficiency===null ? null : dex + proficiency + (alert ? 5 : 0);
  const included = [hare ? "competenza" : checks && "mezza competenza",alert && "Allerta"].filter(Boolean);
  for (const [,key,label] of bonuses) {
    const value = abilityModifier(card.abilityModifiers,key);
    if (value===null) modifier=null;
    if (value>0 && modifier!==null) {
      modifier+=value;
      included.push(label);
    }
  }
  return {advantage, advantageSources, modifier, included, alert};
}
