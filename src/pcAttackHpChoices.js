import { planSpeciesHpTrait, speciesHpTraitAmount, speciesHealDice, speciesReductionRange, speciesReductionHint, reductionBlocker } from "./speciesHpTraitCore.js";
import { rageSavePending } from "./hpConditionRulesCore.js";
import { RELENTLESS_RAGE_FEATURE_ID, rageSaveDC } from "./classFeatureReminderCore.js";
import { pcNoOpportunitySpec } from "./pcAttackTurnActionViaCore.js";
import { choiceForm, endForm, invalid, oneTarget, reactionBlock, selectChoice, spentPool, totalField } from "./pcAttackChoiceFields.js";

export function hpChoices(feature,state,context) {
  const {id,hpTrait:spec}=feature;
  const {card,meta={}}=context;
  if(id===RELENTLESS_RAGE_FEATURE_ID){
    const dc=rageSaveDC(context.item);
    const pills=Array.isArray(meta.conditions)?meta.conditions:meta.conditions?.instances;
    return choiceForm("Conferma",[selectChoice("save","TS Costituzione CD "+dc,[
      ["passed","Superato"],["failed","Fallito"],["decline","Rinuncio al tiro"]])],
      "A 0 PF durante l’Ira. TS Costituzione CD "+dc+". Se riesce resti a 1 PF. Ogni tiro aumenta la CD di 5.",
      (v,actor)=>({fn:"resolveRelentlessRage",args:[actor,v.save,dc],done:"Ira Implacabile risolta."}),
      {hpOffer:feature.name,resetOnTurn:["save"],disabledReason:rageSavePending(meta,pills)?"":"Serve un TS in sospeso a 0 PF durante l’Ira."});
  }
  if(!feature.speciesId || !spec) return null;
  const spent=spentPool(state,id);
  if(spec.kind==="relentless"){
    const plan=planSpeciesHpTrait({feature,card,targetMeta:meta});
    return choiceForm("Resta a 1 PF",[],"Solo quando scendi a 0 PF senza morire sul colpo. Spendi un uso.",
      (_,sourceId)=>({fn:"applySpeciesHpTrait",params:{sourceId,featureId:id},done:"Tenacia applicata."}),
      {hpOffer:feature.name,disabledReason:spent || plan.blocker || ""});
  }
  if(spec.kind==="reduce"){
    const review=context.damagePreview;
    const known=review?.lastDamage;
    const range=speciesReductionRange(spec,card);
    const fixed=known && !known.needsTotal;
    const reason=spent || reactionBlock(context.reaction) || review?.error || reductionBlocker(meta,known)
      || (!review?"Lettura della Cronologia…":review.corrected?"Riduzione già registrata su questo danno.":
        !known && meta.hp===0?"A 0 PF serve il danno in Cronologia.":!range?"Completa la scheda.":"");
    const fields=reason?[]:[...(fixed?[]:[totalField("damage",known?"Danni totali prima del limite a 0 PF":"Danni già subiti al tavolo",known?.amount || 1,9999)]),
      totalField("value","Totale "+speciesReductionHint(spec,card),range.min,range.max)];
    return choiceForm("Riduci danni",fields,
      (known?"Cronologia · "+(fixed?"":"almeno ")+known.amount+" danni. ":reason?"":"Inserisci i danni già sottratti ai PF. ")+
        "Usa la reazione solo se non hai già ridotto il colpo prima di registrarlo.",
      (v,sourceId)=>({fn:"applySpeciesHpTrait",params:{sourceId,featureId:id,damage:fixed?known.amount:Number(v.damage),
        value:Number(v.value),expectedDamage:review.revision},done:"Riduzione registrata."}),
      {disabledReason:reason,resetOnTurn:["damage","value"]});
  }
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
