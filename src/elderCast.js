import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { circleOfMortality } from "./clericGrave.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { ORDER_LAW, MORTALITY } from "./clericOptions.js";
import { ELDER, ancientPaladinSpell } from "./paladinAncients.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

function lawAvailable(meta,spell) {
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.subclassId==="chierico-dominio-dell-ordine" && c.level>=6) ||
      !(spell?.level>0) || !["ammaliamento","enchantment"].includes(String(spell.school).toLowerCase()) ||
      !spellCastWithOneAction(spell)) return false;
  const feature=getEnabledClassFeatures(card).find(f=>f.id===ORDER_LAW);
  return !!feature && classFeatureResourceStatus(feature,card,meta.classFeatureState).ready;
}

export function elderOffer(caster,spell,round=null,slot=false) {
  const meta=caster?.metadata?.[ID+"/meta"];
  if (slot && lawAvailable(meta,spell)) return JSON.stringify([caster.id,ORDER_LAW,spell.id]);
  if (spell?.id==="spare-the-dying" && circleOfMortality(meta?.initiativeCard))
    return JSON.stringify([caster.id,MORTALITY,spell.id]);
  if (!meta?.classFeatureState?.instances?.some(i=>i.featureId===ELDER) ||
    !spellCastWithOneAction(spell) || !ancientPaladinSpell(caster,spell.id)) return "";
  const form=activeClassFeatureInstances(meta.classFeatureState,round).find(i=>i.featureId===ELDER);
  return form ? JSON.stringify([caster.id,form.instanceId,spell.id]) : "";
}

// Make the same mutation spend the slot and the bonus action. Recheck both the form and the turn at commit.
export function elderSpend(caster,spell,state,offer,cost=null) {
  const law=!!offer && offer===JSON.stringify([caster?.id,ORDER_LAW,spell?.id]);
  const slot=!!cost?.operation && cost.slotLevel>0;
  const grave=spell?.id==="spare-the-dying";
  if (!offer || offer!==elderOffer(caster,spell,state?.round,slot))
    throw new Error((law?"Incarnazione della Legge":grave?"Cerchio di Mortalità":"Campione degli Antichi")+" non disponibile per questo lancio.");
  const card=caster.metadata[ID+"/meta"].initiativeCard;
  const lawCost=law ? {type:"class-feature:adjust-resource",sourceId:caster.id,
    operationId:cost.operation.operationId+":law",pool:getClassFeatureResourcePool(ORDER_LAW+"-usi"),
    characterBuild:card.characterBuild,abilityModifiers:card.abilityModifiers,adjustment:{delta:-1},requireAvailable:true} : null;
  if (!state?.order?.length) return law ? {lawCost,checks:[],patch:{id:caster.id,fields:{
    initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(caster.metadata[ID+"/meta"],"initiativeCard")}}}} : null;
  const turnKey=currentInitiativeTurnKey(state);
  if (!turnKey || initiativeTurnCreatureId(state)!==caster.id) throw new Error(grave || law?"Serve il turno del Chierico.":"Serve il turno del Paladino.");
  const meta=caster.metadata[ID+"/meta"];
  const prev=meta.pcAttackState || {};
  const turn=prev.monkTurn?.turnKey===turnKey ? prev.monkTurn : {turnKey,attacks:0};
  if (turn.bonus) throw new Error("Azione bonus già usata.");
  return {
    ...(law ? {lawCost} : {}),
    patch:{id:caster.id,fields:{
      ...(grave || law?{initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")}}:
        {classFeatureState:{mode:"assert",expected:bossMetadataSnapshot(meta,"classFeatureState")}}),
      pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),
        value:{...prev,version:1,monkTurn:{...turn,bonus:law?ORDER_LAW:grave?MORTALITY:"elder",elderSpell:spell.id,immediate:false}}},
    }},
    checks:["round","current","order"].map(field=>({key:ID+"/state",field,value:state[field]})),
  };
}

export function elderCastBlock(caster,spell,state) {
  const turn=caster?.metadata?.[ID+"/meta"]?.pcAttackState?.monkTurn;
  if (!turn?.elderSpell || turn.turnKey!==currentInitiativeTurnKey(state) ||
    !spell || (spell.level===0 && spellCastWithOneAction(spell))) return "";
  return "Hai già lanciato una magia come azione bonus. In questo turno puoi lanciare solo trucchetti da un’azione.";
}
