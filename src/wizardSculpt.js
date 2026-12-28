import { ID } from "./constants.js";
import { magicSchool } from "./barbarianWild.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { castSaveAvailable } from "./metamagicSaves.js";
import { SCULPT } from "./wizardOptions.js";

export function sculptCapacity(spell,slotLevel) {
  if (!spell || magicSchool(spell)!=="Invocazione") return 0;
  const level=spell.level===0 ? 0 : Math.max(spell.level,Number(slotLevel)||0);
  return Number.isInteger(level) && level>=0 && level<=9 ? level+1 : 0;
}

export function sculptLimit(caster,spell,session,presentation) {
  if (!caster || session?.phase!=="cast" || session.triggerRuntime || session.activeActionId ||
      (presentation && !castSaveAvailable(presentation))) return 0;
  const card=caster.metadata?.[ID+"/meta"]?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-invocazione" && c.level>=2) ||
      (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(SCULPT)) || !canSeeForDodge(caster)) return 0;
  return sculptCapacity(spell,session.slotLevel);
}

export function validSculpt(ids,casterId,targetIds,outcomes,limit) {
  return Array.isArray(ids) && ids.length>0 && ids.length<=limit && new Set(ids).size===ids.length &&
    ids.every(id=>id!==casterId && targetIds.includes(id) && outcomes[id]==="passed");
}

// A successful cantrip save still avoids the rider. Only its damage changes.
// A protected target keeps the guaranteed success and takes no damage.
export function evokerFactor(factor,outcome,potent,ids,id) {
  const base=potent && outcome==="passed" ? "half" : factor;
  return sculptFactor(base,ids,id);
}

// Preserve a successful save for conditions. Only a save for half loses its remaining damage.
export const sculptFactor=(factor,ids,id)=>factor==="half" && ids?.includes(id) ? "zero" : factor;
