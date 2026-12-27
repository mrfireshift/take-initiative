import { ID } from "./constants.js";
import { AUTHORITY, graveSide } from "./clericOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { creatureCanReact } from "./reactionCandidatesCore.js";
import { planReactionSpend } from "./reactionTrackerCore.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
function authority(caster) {
  const card=meta(caster).initiativeCard;
  return card?.characterBuild?.some(c=>c.subclassId==="chierico-dominio-dell-ordine") &&
    getEnabledClassFeatures(card).some(f=>f.id===AUTHORITY);
}
export function authorityCast(caster,state,session,cost) {
  if (!(cost?.slotLevel>0) || !cost.operation || !state?.order?.length || session?.phase!=="cast" ||
      session.castContext?.readied || session.readiedRelease || !authority(caster)) return null;
  const ids=[...new Set(session.targetIds || [])].filter(id=>id && id!==caster.id);
  return ids.length ? {casterId:caster.id,ids,turn:currentInitiativeTurnKey(state)} : null;
}

// Re-read the recipients after healing, and again when the DM confirms the ally's reaction.
export function voiceAllies(cast,items,state) {
  if (!cast?.turn || currentInitiativeTurnKey(state)!==cast.turn) return [];
  const source=items.find(i=>i.id===cast.casterId);
  const side=graveSide(meta(source).attitude);
  if (!side || !authority(source) || !canSeeForDodge(source)) return [];
  return items.filter(i=>i.id!==source.id && cast.ids.includes(i.id) && graveSide(meta(i).attitude)===side && creatureCanReact(i));
}

export function voiceReaction(cast,items,state,actorId) {
  const ally=voiceAllies(cast,items,state).find(i=>i.id===actorId);
  if (!ally) throw new Error("Turno cambiato o alleato non disponibile.");
  const spend=planReactionSpend({casterId:ally.id,casterName:ally.name,conditions:meta(ally).conditions,initiativeState:state});
  if (spend.alreadyUsed || !spend.operations.length) throw new Error(spend.message || "Reazione non disponibile.");
  const source=items.find(i=>i.id===cast.casterId);
  const guard=(i,keys)=>({id:i.id,fields:Object.fromEntries(keys.map(k=>[k,{mode:"assert",expected:bossMetadataSnapshot(meta(i),k)}]))});
  return {operations:spend.operations,options:{
    kind:"class-feature",label:"Voce dell’Autorità · reazione di "+ally.name,sourceId:source.id,targetIds:[ally.id],
    sceneMetadataPreconditions:["current","round","order"].map(field=>({key:ID+"/state",field,value:state[field]})),
    metadataPatches:[guard(source,["attitude","conditions","initiativeCard"]),guard(ally,["attitude","conditions","hp"])]
  }};
}
