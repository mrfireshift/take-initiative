import { ID } from "./constants.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

const QUICKENED="stregone-metamagia-incantesimo-rapido";
export function mayUseMetamagic(caster) {
  const card=caster?.metadata?.[ID+"/meta"]?.initiativeCard;
  return card?.characterBuild?.some(c=>c.classId==="stregone") ||
    card?.feats?.some(f=>f.id==="adepto-di-metamagia");
}
function quickenTurn(caster,state) {
  if (!state?.order?.length) return {};
  const turnKey=currentInitiativeTurnKey(state);
  if (!turnKey || initiativeTurnCreatureId(state)!==caster.id) return null;
  const previous=caster.metadata[ID+"/meta"].pcAttackState?.monkTurn;
  const turn=previous?.turnKey===turnKey ? previous : {turnKey,attacks:0};
  return turn.bonus ? null : turn;
}

// The selection binds the source as well as the spell. A feat and the class can grant the same option.
export function metamagicOffers(caster,spell,state,session) {
  if (!mayUseMetamagic(caster) || !spell?.id || !state || session?.phase==="resolve" ||
      session?.castContext?.readied || session?.castContext?.ritual || session?.readiedRelease ||
      session?.activeActionId || session?.triggerRuntime || session?.monsterActionContext) return [];
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const offers=[];
  for(const feature of getEnabledClassFeatures(card)) {
    const id=feature.sourceFeatureId || feature.id;
    if (id!==QUICKENED || !spellCastWithOneAction(spell) || !quickenTurn(caster,state)) continue;
    if (!classFeatureResourceStatus(feature,card,meta.classFeatureState).ready) continue;
    const {amount,poolId}=feature.resourceCosts[0];
    offers.push({value:JSON.stringify([caster.id,spell.id,feature.id,currentInitiativeTurnKey(state)]),
      label:"Rapido · 2 punti"+(feature.sourceFeatureId?" (Adepto)":""),id,amount,poolId});
  }
  return offers;
}

export function metamagicSpend(caster,spell,state,session,choice,operationId) {
  const option=metamagicOffers(caster,spell,state,session).find(o=>o.value===choice);
  if (!option) throw new Error("Metamagia non più disponibile. Verifica turno, azione bonus e punti.");
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const fields={initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")}};
  const checks=["round","current","order"].filter(field=>state[field]!==undefined)
    .map(field=>({key:ID+"/state",field,value:state[field]}));
  const turn=quickenTurn(caster,state);
  if (turn.turnKey) fields.pcAttackState={expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:{...turn,bonus:option.id,elderSpell:spell.id,immediate:false}}};
  return {patch:{id:caster.id,fields},checks,spent:"2 punti · azione bonus",
    pointCost:{type:"class-feature:adjust-resource",sourceId:caster.id,operationId:operationId+":metamagic",
      pool:getClassFeatureResourcePool(option.poolId),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-option.amount},requireAvailable:true}};
}
