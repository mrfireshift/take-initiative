import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { POWER, DICE, RECOVER } from "./psiWarrior.js";
import { SOUL_POWER, SOUL_DICE, SOUL_RECOVER, PSYCHIC_WHISPERS, soulDie } from "./soulknife.js";
import { MASTER } from "./warlockOptions.js";
import { choiceForm, invalid, selectChoice, spentPool } from "./pcAttackChoiceFields.js";
import { monkBonusPlan } from "./monkTurn.js";

export const powerClass=id=>id===POWER?"Guerriero":id===SOUL_POWER?"Ladro":"";

export function powerChoices(id,state,{card,resources,spellSlots=[],item,turnState,values={}}) {
  const owner=powerClass(id);
  if(owner) {
    const pools=state.resources?.[id] || [];
    const dice=pools.find(p=>p.poolId===(id===POWER?DICE:SOUL_DICE));
    const recovery=pools.find(p=>p.poolId===(id===POWER?RECOVER:SOUL_RECOVER));
    const bonus=item && turnState?.order?.length ? monkBonusPlan(item,turnState,id)?.reason : "";
    return choiceForm("Recupera un dado",[],owner+" · azione bonus, una volta per riposo breve o lungo.",
      (_,actor)=>({fn:"usePsiPower",args:[actor,id],done:owner+" · recuperato un dado psionico."}),
      {disabledReason:bonus || (!dice || !recovery?"Riserva non disponibile.":!recovery.current?"Recupero già usato.":
        dice.current>=dice.maximum?"Riserva già piena.":"")});
  }
  if(id===MASTER) {
    const slot=spellSlots.find(s=>s.pact);
    return choiceForm("Recupera slot",[{id:"minute",type:"checkbox",required:true,label:"Ho invocato il patrono per un minuto"}],
      slot?"Patto · "+slot.current+"/"+slot.maximum+" slot disponibili.":"Magia del Patto non disponibile.",
      (_,actor)=>({fn:"applyEldritchMaster",args:[actor],done:"Slot del Patto recuperati."}),
      {disabledReason:spentPool(state,id) || (!slot || slot.current>=slot.maximum?"Nessuno slot del Patto da recuperare.":"")});
  }
  if(id!==PSYCHIC_WHISPERS) return null;
  const instance=state.active?.[id]?.[0];
  if(instance) return choiceForm(values.linkAction==="end"?"Termina":"Verifica collegamenti",
    [selectChoice("linkAction","Sussurri attivi",[["check","Controlla le distanze"],["end","Termina i collegamenti"]])],
    "Per comunicare servono una lingua e una distanza entro 1,5 km.",
    ({linkAction},actor)=>linkAction==="end"?{fn:"deactivateClassFeature",args:[actor,instance.instanceId]}
      :{whispers:instance.instanceId},{targetLabel:"Destinatari collegati"});
  const sides=soulDie(card);
  const max=proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild));
  const repeat=resources?.[id+"-usi"]?.current===0;
  const hours=Array.from({length:sides},(_,i)=>[i+1,i?i+1+" ore":"1 ora"]);
  return choiceForm(repeat?"Spendi un dado":"Primo uso gratuito",[selectChoice("value","Durata · 1d"+sides,hours)],
    "Seleziona fino a "+max+" creature visibili. Serve un dado disponibile anche per il primo uso.",
    ({value},actor,targetIds)=>{
      if(!targetIds.length || targetIds.length>max) return invalid("Scegli da 1 a "+max+" destinatari visibili.");
      return {fn:"activateClassFeature",params:{sourceId:actor,featureId:id,value:Number(value),targetIds,requireInactive:true,expectedWhisperCost:repeat?1:0}};
    },{selectionTargets:true,targetLabel:"Destinatari",disabledReason:!sides || resources?.[SOUL_DICE]?.current===0?"Nessun dado psionico disponibile.":""});
}
