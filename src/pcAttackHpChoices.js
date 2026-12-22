import { speciesHpTraitAmount, speciesHealDice } from "./speciesHpTraitCore.js";
import { pcNoOpportunitySpec } from "./pcAttackTurnActionViaCore.js";
import { choiceForm, endForm, invalid, oneTarget, selectChoice, spentPool, totalField } from "./pcAttackChoiceFields.js";

export function hpChoices(feature,state,context) {
  const {id,hpTrait:spec}=feature;
  if(!feature.speciesId || !spec) return null;
  const {card,meta}=context;
  const spent=spentPool(state,id);
  if(spec.kind==="heal"){
    const dice=speciesHealDice(spec,card);
    const amount=speciesHpTraitAmount(spec.amount,card);
    const fields=dice?[totalField("value","Totale "+dice.label,dice.min,dice.max)]:[];
    const ready=spec.dice?dice:amount;
    return choiceForm("Cura",fields,
      (ready?(dice?.label || amount)+" PF. ":"")+"Tocca una creatura o lascia vuota la selezione per curarti.",
      (v,sourceId,ids)=>ids.length>1?invalid(oneTarget):{
        fn:"applySpeciesHpTrait",params:{sourceId,featureId:id,targetIds:ids.length?ids:[sourceId],
          ...(dice?{value:Number(v.value)}:{})},done:"Cura applicata."},
      {selectionTargets:true,includeSource:true,selfFallback:true,targetLabel:"Destinatario",
        disabledReason:spent || (!ready?"Completa la scheda.":"")});
  }
  if(spec.kind==="temp" && spec.onHit){
    return choiceForm("Registra morso",[selectChoice("outcome","Morso al tavolo",[["hit","Colpito"],["miss","Mancato"]])],
      "In Attacchi dichiaralo sul Morso. Registra qui solo un morso esterno. Spendi un uso anche se manchi.",
      (v,sourceId)=>({fn:"applySpeciesHpTrait",params:{sourceId,featureId:id,hit:v.outcome==="hit"},done:"Morso registrato."}),
      {disabledReason:spent || (meta?.hp===0?"Servono PF positivi.":"")});
  }
  if(spec.kind==="shift"){
    // While shifted, Swiftstride still offers its movement on the same card.
    if(pcNoOpportunitySpec(id)?.whileActive && state.activeFeatureIds?.includes(id)) return null;
    const active=state.active?.[id]?.[0];
    if(active) return endForm(active);
    const base=speciesHpTraitAmount(spec.amount,card);
    const fields=spec.bonusDie?[totalField("value","Risultato del "+spec.bonusDie,1,6)]:[];
    return choiceForm("Attiva",fields,
      (base==null?"":base+" PF temporanei"+(spec.bonusDie?" + "+spec.bonusDie:"")+". ")+"Mantieni la riserva più alta.",
      (v,sourceId)=>({fn:"activateClassFeature",params:{sourceId,featureId:id,requireInactive:true,
        ...(spec.bonusDie?{value:Number(v.value)}:{})},done:"Mutazione attivata."}),
      {disabledReason:spent || (meta?.hp===0?"Servono PF positivi.":base==null?"Completa la scheda.":"")});
  }
  return null;
}
