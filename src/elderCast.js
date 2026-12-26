import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { circleOfMortality } from "./clericGrave.js";
import { MORTALITY } from "./clericOptions.js";
import { ELDER, ancientPaladinSpell } from "./paladinAncients.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

export function elderOffer(caster,spell,round=null) {
  const meta=caster?.metadata?.[ID+"/meta"];
  if (spell?.id==="spare-the-dying" && circleOfMortality(meta?.initiativeCard))
    return JSON.stringify([caster.id,MORTALITY,spell.id]);
  if (!meta?.classFeatureState?.instances?.some(i=>i.featureId===ELDER) ||
    !spellCastWithOneAction(spell) || !ancientPaladinSpell(caster,spell.id)) return "";
  const form=activeClassFeatureInstances(meta.classFeatureState,round).find(i=>i.featureId===ELDER);
  return form ? JSON.stringify([caster.id,form.instanceId,spell.id]) : "";
}

// Make the same mutation spend the slot and the bonus action. Recheck both the form and the turn at commit.
export function elderSpend(caster,spell,state,offer) {
  const grave=spell?.id==="spare-the-dying";
  if (!offer || offer!==elderOffer(caster,spell,state?.round))
    throw new Error((grave?"Cerchio di Mortalità":"Campione degli Antichi")+" non disponibile per questo lancio.");
  if (!state?.order?.length) return null;
  const turnKey=currentInitiativeTurnKey(state);
  if (!turnKey || initiativeTurnCreatureId(state)!==caster.id) throw new Error(grave?"Serve il turno del Chierico.":"Serve il turno del Paladino.");
  const meta=caster.metadata[ID+"/meta"];
  const prev=meta.pcAttackState || {};
  const turn=prev.monkTurn?.turnKey===turnKey ? prev.monkTurn : {turnKey,attacks:0};
  if (turn.bonus) throw new Error("Azione bonus già usata.");
  return {
    patch:{id:caster.id,fields:{
      ...(grave?{initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")}}:
        {classFeatureState:{mode:"assert",expected:bossMetadataSnapshot(meta,"classFeatureState")}}),
      pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),
        value:{...prev,version:1,monkTurn:{...turn,bonus:grave?MORTALITY:"elder",elderSpell:spell.id,immediate:false}}},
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
