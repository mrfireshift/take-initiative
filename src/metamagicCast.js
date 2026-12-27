import { ID } from "./constants.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

import { extendedSpellTurns, getSpellChoiceTiming, getSpellDurationTurns } from "./spells-srd.js";
import { distantRange } from "./metamagicRange.js";
export const DISTANT="stregone-metamagia-incantesimo-distante";
const EXTENDED="stregone-metamagia-incantesimo-esteso";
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
export function metamagicOffers(caster,spell,state,session,targeting) {
  if (!mayUseMetamagic(caster) || !spell?.id || !state || session?.phase==="resolve" ||
      session?.castContext?.readied || session?.castContext?.ritual || session?.readiedRelease ||
      session?.activeActionId || session?.triggerRuntime || session?.monsterActionContext) return [];
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const offers=[];
  for(const feature of getEnabledClassFeatures(card)) {
    const id=feature.sourceFeatureId || feature.id;
    if (id===QUICKENED) {
      if (!spellCastWithOneAction(spell) || !quickenTurn(caster,state)) continue;
    } else if (id===DISTANT) {
      if ((!targeting?.casterRange && !targeting?.areaPoint && !targeting?.stepRange && !["caster-range","primary-and-secondary-range"].includes(targeting?.spatialRules?.mode)) || !distantRange(spell)) continue;
    } else if (id===EXTENDED) {
      const context={...session?.castContext,slotLevel:session?.slotLevel,extendedSpell:false};
      const duration=getSpellChoiceTiming(spell,session?.variant,context)?.defaultTurns ?? getSpellDurationTurns(spell,context);
      if (!extendedSpellTurns(spell,duration,context)) continue;
    } else continue;
    if (!classFeatureResourceStatus(feature,card,meta.classFeatureState).ready) continue;
    const {amount,poolId}=feature.resourceCosts[0];
    offers.push({value:JSON.stringify([caster.id,spell.id,feature.id,currentInitiativeTurnKey(state)]),
      label:(id===EXTENDED?"Esteso · 1 punto":id===DISTANT?"Distante · 1 punto":"Rapido · 2 punti")+(feature.sourceFeatureId?" (Adepto)":""),id,amount,poolId});
  }
  return offers;
}

export function metamagicSpend(caster,spell,state,session,choice,operationId,targeting) {
  const option=metamagicOffers(caster,spell,state,session,targeting).find(o=>o.value===choice);
  if (!option) throw new Error("Metamagia non più disponibile. Verifica turno, azione bonus e punti.");
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const fields={initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")}};
  const checks=["round","current","order"].filter(field=>state[field]!==undefined)
    .map(field=>({key:ID+"/state",field,value:state[field]}));
  const turn=option.id===QUICKENED ? quickenTurn(caster,state) : {};
  if (turn.turnKey) fields.pcAttackState={expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:{...turn,bonus:option.id,elderSpell:spell.id,immediate:false}}};
  const details=option.id===EXTENDED ? {extendedSpell:true,spent:"1 punto · Esteso"}
    : option.id===DISTANT ? {distantSpell:true,spent:"1 punto · Distante"} : {spent:"2 punti · azione bonus"};
  return {patch:{id:caster.id,fields},checks,...details,
    pointCost:{type:"class-feature:adjust-resource",sourceId:caster.id,operationId:operationId+":metamagic",
      pool:getClassFeatureResourcePool(option.poolId),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-option.amount},requireAvailable:true}};
}
