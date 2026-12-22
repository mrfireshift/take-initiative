import { ID } from "./constants.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { targetArmorClassEffects, targetEffectiveArmorClass } from "./pcAttackTargetFactsCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { foeView } from "./rangerFoe.js";
import { FAVORED, enemyMatch, rangerTrainingView } from "./rangerTraining.js";

const key=ID+"/meta";
const slayer="ranger-sterminatore-di-nemici";

export function slayerView(source,target,state,marking=false) {
  const meta=source?.metadata?.[key],card=meta?.initiativeCard;
  const revised=card?.characterBuild?.some?.(c=>c.classId==="ranger-revised" && c.level>=20);
  if (!revised && !card?.characterBuild?.some?.(c=>c.classId==="ranger" && c.level>=20))
    return {reason:"Sterminatore di Nemici richiede il 20° livello da Ranger."};
  const features=getEnabledClassFeatures(card);
  const marked=revised || marking || foeView(source,target,state).active;
  if (!features.some(f=>f.id===(revised?"ranger-revised-sterminatore-di-nemici":slayer)) || (!marked && !features.some(f=>f.id===FAVORED)))
    return {reason:"Sterminatore di Nemici non disponibile."};
  const turnKey=currentInitiativeTurnKey(state);
  if (!turnKey || initiativeTurnCreatureId(state)!==source.id) return {reason:"Solo nel proprio turno."};
  const prior=meta.pcAttackState?.monkTurn;
  if (prior?.turnKey===turnKey && prior.foeSlayer) return {reason:"Sterminatore di Nemici già usato nel turno."};
  const bonus=abilityModifier(card.abilityModifiers,"wis");
  if (bonus===null) return {reason:"Indica Saggezza in scheda."};
  const match=marked || enemyMatch(rangerTrainingView(card,features),target?.metadata?.[key]);
  if (match===false) return {reason:"Non è un Nemico Prescelto."};
  return {bonus,match,turnKey};
}

export function slayerPlan(choice,source,target,state,outcome,roll,marking=false) {
  if (!choice) return {};
  const view=slayerView(source,target,state,marking && choice.mode==="damage");
  if (view.reason) return view;
  if (!roll || !target || choice.targetId!==target.id) return {reason:"Verifica il bersaglio e il tiro per colpire."};
  if (!view.match && choice.confirmed!==true) return {reason:"Conferma il Nemico Prescelto."};
  const record={mode:choice.mode,bonus:view.bonus,confirmed:!view.match};
  if (choice.mode==="damage") return ["hit","critical"].includes(outcome)
    ? {record,added:view.bonus,turnKey:view.turnKey} : {reason:"Aggiungi Saggezza ai danni solo se colpisci."};
  const total=choice.total;
  if (choice.mode!=="attack" || !Number.isInteger(total) || Math.abs(total)>999)
    return {reason:"Inserisci il totale per colpire senza Sterminatore di Nemici."};
  const meta=target.metadata?.[key] || {};
  const armor=transformationArmorClassView(meta.initiativeCard || {},meta).armorClass;
  const effective=Number.isFinite(armor)?targetEffectiveArmorClass(armor,targetArmorClassEffects(meta,false,source.id)):null;
  const ac=effective && !effective.uncounted.length?effective.armorClass:null;
  const corrected=total+view.bonus;
  const expected=ac===null?"":corrected>=ac?"hit":"miss";
  const reason=outcome && (!["hit","miss"].includes(outcome) || (expected && outcome!==expected))
    ? "Controlla l’esito di Sterminatore di Nemici." : "";
  return {record:{...record,total,corrected,ac},expected,reason,turnKey:view.turnKey};
}
