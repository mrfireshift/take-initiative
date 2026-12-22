import { paladinSpells, ancientsSpells } from "./paladinSpellIds.js";
import { ID } from "./constants.js";

export const ANCIENTS="paladino-giuramento-degli-antichi-";
export const ELDER=ANCIENTS+"campione-degli-antichi";
export const VINES=ANCIENTS+"incanalare-divinita-collera-della-natura";
export const SENTINEL=ANCIENTS+"sentinella-imperitura";

export function withAncients(feature) {
  if (feature.id===ELDER) return {...feature,effectPlan:{...feature.effectPlan,
    kind:"aura",radiusMeters:3,
    targetEffect:{conditionName:"Campione degli Antichi · svantaggio ai TS",effectKind:"debuff",
      detail:"Svantaggio contro gli incantesimi da Paladino e Incanalare Divinità della fonte entro 3 m.",
      targeting:{filter:"hostile",includeCaster:false}},
    saveReminder:{timing:"turn-start",actor:"target",mode:"manual-heal",fixedHealing:10}}};
  if (feature.id===VINES) return {...feature,quickActionEligible:false};
  if (feature.id===SENTINEL) return {...feature,hpTrait:{kind:"relentless"}};
  return feature;
}

export function elderSaveNote(target,sourceId) {
  const conditions=target?.metadata?.[ID+"/meta"]?.conditions;
  const list=conditions?.instances ?? conditions;
  return sourceId && Array.isArray(list) && list.some(c=>c?.active!==false && c?.effectId===ELDER+":area" && c.sourceId===sourceId)
    ? "Svantaggio · Campione degli Antichi" : "";
}

export function elderMagicNote(target,source,spellId) {
  if (!spellId || !source?.id) return "";
  const note=elderSaveNote(target,source.id);
  return note && ancientPaladinSpell(source,spellId) ? note : "";
}

export function ancientPaladinSpell(source,spellId) {
  if (ancientsSpells.includes(spellId)) return true;
  const card=source?.metadata?.[ID+"/meta"]?.initiativeCard;
  const origin=card?.spellbook?.classBySpell?.[spellId];
  return (!origin || origin==="paladino") && paladinSpells.includes(spellId);
}
