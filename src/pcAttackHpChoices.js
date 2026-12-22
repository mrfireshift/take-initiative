import { speciesHpTraitAmount } from "./speciesHpTraitCore.js";
import { pcNoOpportunitySpec } from "./pcAttackTurnActionViaCore.js";
import { choiceForm, endForm, spentPool, totalField } from "./pcAttackChoiceFields.js";

export function hpChoices(feature,state,context) {
  const {id,hpTrait:spec}=feature;
  if(!feature.speciesId || !spec) return null;
  const {card,meta}=context;
  const spent=spentPool(state,id);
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
