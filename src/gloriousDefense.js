import { ID } from "./constants.js";
import { GLORIOUS } from "./paladinGlory.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { targetEffectiveArmorClass, targetArmorClassEffects } from "./pcAttackTargetFactsCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { REACTION_USED_CONDITION } from "./reactionTrackerCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const conditions=item=>meta(item).conditions?.instances ?? meta(item).conditions ?? [];
const knowsDefense=item=>getEnabledClassFeatures(meta(item).initiativeCard).some(f=>f.id===GLORIOUS);

export function gloryAC(source,target,attackerId,ignoreCover=false) {
  const modifier=abilityModifier(meta(source).initiativeCard?.abilityModifiers,"cha");
  const bonus=Number.isInteger(modifier)?Math.max(1,modifier):null;
  const m=meta(target);
  const ac=transformationArmorClassView(m.initiativeCard || {},m).armorClass;
  if (!Number.isInteger(ac) || ac<=0) return {bonus};
  const effective=targetEffectiveArmorClass(ac,targetArmorClassEffects(m,ignoreCover,attackerId));
  return effective.uncounted.length?{bonus}:{bonus,ac:effective.armorClass};
}

export function gloryWeapon(action,source,attacker,grid) {
  if (action?.kind!=="attack" || action.spellAttack || action.source || action.save || action.spell || action.cantrip || action.mode) return false;
  const melee=action.range==="melee";
  const feet=melee ? action.reachFeet || 5 : action.rangeFeet?.long || action.rangeFeet?.normal;
  // Old cards may not specify the range of a ranged weapon. The GM verifies it.
  if (!feet) return action.range==="ranged";
  const distance=(melee?grid.melee:grid.range)(source,attacker);
  return Number.isFinite(distance) && distance<=feet*0.3;
}

export function resolveGloryDefense({source,target,attacker,grid,turn,operationId,total=null,ignoreCover=false}) {
  if (!attacker || !target || attacker.id===source.id || attacker.id===target.id || !knowsDefense(source))
    throw new Error("Difesa Gloriosa non disponibile.");
  if (source.id!==target.id) {
    const distance=grid.range(source,target);
    if (!Number.isFinite(distance) || distance>3 || !canSeeForDodge(source))
      throw new Error("Serve una creatura visibile entro 3 m.");
  }
  const {bonus,ac}=gloryAC(source,target,attacker.id,ignoreCover);
  if (!bonus) throw new Error("Indica il modificatore di Carisma del Paladino.");
  if (total!==null && !Number.isInteger(total)) throw new Error("Controlla il totale del tiro per colpire.");
  const known=Number.isFinite(ac) && total!==null;
  const missed=known && total<ac+bonus;
  const action=meta(source).initiativeCard.quickActions?.find(a=>gloryWeapon(a,source,attacker,grid));
  const requestId="glory:"+attacker.id+":"+operationId;
  const message="Difesa Gloriosa · "+(ac?"CA "+ac+" → "+(ac+bonus):"CA +"+bonus)
    +(missed?" · Mancato":known?" · Colpito":" · verifica il colpo al tavolo")
    +(missed?" · puoi attaccare con un’arma in portata.":!known?" · se manca puoi attaccare con un’arma in portata.":"");
  return {message,missed,...(action && (missed || !known)?{counter:{glory:true,sourceId:source.id,
    targetId:attacker.id,protectedId:target.id,turn:currentInitiativeTurnKey(turn),actionId:action.id,requestId}}:{})};
}

// This is the second part of the very same reaction, bound to the condition created on Usa.
export function checkGloryCounter({source,attacker,action,grid,turn,counter,attackInstanceId}) {
  if (!counter || counter.sourceId!==source.id || counter.targetId!==attacker.id ||
    !counter.turn || counter.turn!==currentInitiativeTurnKey(turn) || !knowsDefense(source) ||
    !counter.requestId?.startsWith("glory:"+attacker.id+":") || counter.requestId!==attackInstanceId ||
    !conditions(source).some(c=>c.id===counter.requestId && c.condition===REACTION_USED_CONDITION) ||
    hasEffectiveCondition(conditions(source),"Incapacitato")) throw new Error("Difesa Gloriosa non è più disponibile.");
  if (!gloryWeapon(action,source,attacker,grid)) throw new Error("Serve un’arma in portata per Difesa Gloriosa.");
}

export function offerGloryCounter(status,counter,attack,documentRef,launch) {
  if (!counter || attack.outcome!=="miss" || counter.protectedId!==attack.targetId || counter.targetId!==attack.attackerId || attack.duplicate) return;
  const button=documentRef.createElement("button");
  button.type="button";
  button.textContent="Difesa Gloriosa · attacca";
  button.className="mini-button";
  button.addEventListener("click",async()=>{
    if (button.disabled) return;
    button.disabled=true;
    try {await launch(counter);button.remove();}
    catch {button.disabled=false;button.title="Impossibile aprire Attacchi. Riprova.";}
  });
  status.append(button);
}
