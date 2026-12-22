import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { hasReactionUsed, initiativeTurnCreatureId, reactionBlocked } from "./reactionTrackerCore.js";
import { COORDINATED, STORM_UA, animalLink, beastHas } from "./revisedBond.js";

const key=ID+"/meta";
export const coordinated="ua-coordinated",storm="ua-storm";
export function animalTurn(item,turn,state,attack,mode,targetId,outside) {
  const meta=item.metadata?.[key],link=animalLink(meta);
  if (!link || !state.turnKey || !targetId || targetId===item.id || outside || attack.range!=="melee" ||
    attack.save || attack.mode || attack.source || attack.spellAttack || attack.cantrip || attack.spell)
    return {reason:"Serve un attacco in mischia della bestia in iniziativa."};
  const actor=initiativeTurnCreatureId(turn);
  const pills=meta.conditions?.instances ?? meta.conditions;
  if (["Morto","Incapacitato"].some(name=>hasEffectiveCondition(pills,name)) || meta.hp===0)
    return {reason:"La bestia non può agire."};
  if (mode===coordinated) {
    const conditions={instances:pills};
    if (!beastHas(meta,COORDINATED) || actor!==link.sourceId || reactionBlocked(conditions) ||
      hasReactionUsed(conditions) || hasEffectiveCondition(pills,"Accecato"))
      return {reason:"Serve il turno del Ranger, visuale e una reazione disponibile."};
    return {label:"Attacco Coordinato · reazione della bestia"};
  }
  if (actor!==item.id || !beastHas(meta,STORM_UA) || state.attacks || state.actionFeature && state.actionFeature!==STORM_UA)
    return {reason:"Tempesta richiede l’azione della bestia nel suo turno."};
  const targets=state.animalTargets || [];
  if (targets.includes(targetId)) return {reason:"Bersaglio già attaccato con Tempesta."};
  return {label:"Tempesta di Artigli e Zanne · bersaglio "+(targets.length+1),
    next:{...state,actionFeature:STORM_UA,animalTargets:[...targets,targetId]}};
}

// Validate against the live action and link, also on a miss. Do not spend the
// master's reaction. Keep the two actors' attack budgets separate.
export function checkAnimalStrike(source,target,items,turn,attack,mode,distance) {
  const meters=distance(source,target);
  const limit=mode===storm?1.5:(attack.reachFeet || 5)*0.3;
  if (!Number.isFinite(meters) || meters>limit) throw new Error("Bersaglio fuori portata della bestia.");
  if (mode===storm) return;
  const link=animalLink(source.metadata?.[key]);
  const master=items.find(t=>t.id===link?.sourceId);
  const data=master?.metadata?.[key],record=data?.pcAttackState?.monkTurn;
  if (!record || record.turnKey!==currentInitiativeTurnKey(turn) || !(record.attacks || record.surgeAttacks) ||
    !data.classFeatureState?.instances?.some(i=>i.instanceId===link.parentEffectId && i.targetIds?.includes(source.id)))
    throw new Error("Registra prima l’azione Attacco del Ranger collegato in questo turno.");
  return master;
}
