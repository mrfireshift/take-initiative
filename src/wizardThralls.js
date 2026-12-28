import { classSpellDC } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { THRALLS } from "./wizardOptions.js";

export function commandSave(card) {
  const dc=classSpellDC(card,"int");
  return "TS Carisma"+(dc!=null?" · CD "+dc:"")+" · Non morto visibile entro 18 m. INT 8+ vantaggio, INT 12+ può ripetere il TS ogni ora.";
}

export function thrallMark(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.find(p=>p?.effectId===THRALLS && p.sourceId && p.active!==false);
}

export function thrallDamage(source,attack) {
  if (!attack || attack.spellAttack || attack.cantrip || attack.spell || attack.save ||
      attack.mode || attack.source || attack.breath || attack.area) return 0;
  const bonus=thrallMark(source?.metadata?.[ID+"/meta"])?.mechanics?.thrallBonus;
  return Number.isInteger(bonus) && bonus>=2 && bonus<=6 ? bonus : 0;
}

export function thrallLevel(card) {
  if (card?.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(THRALLS)) return 0;
  const wizard=card?.characterBuild?.find?.(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-negromanzia");
  return wizard?.level>=6 ? wizard.level : 0;
}

// Animate Dead's catalog limit describes creation. Reasserting control is
// a separate use and the existing spell record does not track ownership.
export function thrallTargets(contract,caster,session) {
  if (contract?.spell?.id!=="animate-dead" || session?.phase!=="cast" || session.activeActionId ||
      !thrallLevel(caster?.metadata?.[ID+"/meta"]?.initiativeCard)) return contract;
  const {presentation}=contract;
  const {targeting,inputs}=presentation;
  const limit=targeting?.limit;
  if (!Number.isInteger(limit?.maximum) || limit.baseMaximum!==1) return contract;
  const maximum=limit.maximum+1;
  return {...contract,presentation:{...presentation,
    inputs:{...inputs,targets:{...inputs.targets,maximum}},
    targeting:{...targeting,limit:{...limit,baseMaximum:2,maximum,effectiveMaximum:maximum}}}};
}
