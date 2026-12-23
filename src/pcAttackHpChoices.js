import { ID } from "./constants.js";
import { speciesTargetHitDice, planSpeciesHpTrait, speciesHpTraitAmount, speciesHealDice, speciesReductionRange, speciesReductionHint, reductionBlocker, speciesActionBlocker } from "./speciesHpTraitCore.js";
import { monkBonusPlan } from "./monkTurn.js";
import { rageSavePending } from "./hpConditionRulesCore.js";
import { canDelay, samuraiMarker } from "./samuraiTurn.js";
import { LAST_STAND } from "./classProgression.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { RELENTLESS_RAGE_FEATURE_ID, rageSaveDC } from "./classFeatureReminderCore.js";
import { pcNoOpportunitySpec } from "./pcAttackTurnActionViaCore.js";
import { choiceForm, endForm, invalid, oneTarget, reactionBlock, selectChoice, spentPool, totalField } from "./pcAttackChoiceFields.js";

// The same roll and target as the sheet. The kit and the per-rest limit stay at the table.
function healerForm(feature,{item,meta,card,selectedItems=[],creatures=[],turnState}) {
  const selected=selectedItems[0] || item;
  const target=selected?.id===item?.id?item:creatures.find(i=>i.id===selected?.id) || selected;
  const targetMeta=target?.metadata?.[ID+"/meta"] || {};
  const count=speciesTargetHitDice(targetMeta);
  const dice=speciesHealDice(feature.hpTrait,card);
  const fields=[totalField("value","Risultato del "+dice.label,dice.min,dice.max)];
  if (count===null) fields.push(totalField("hitDice","Dadi Vita massimi del bersaglio",1,40));
  const check=planSpeciesHpTrait({feature,card,targetMeta,targetName:target?.name,value:dice.min,hitDice:1});
  const disabledReason=speciesActionBlocker(meta) || (selectedItems.length>1 || !target || target.layer!=="CHARACTER" || target.attachedTo
    ?oneTarget:check.blocker);
  return choiceForm("Cura",fields,
    dice.label+" + "+feature.hpTrait.plus+" + "+(count===null?"Dadi Vita":count+" Dadi Vita")+
      ". A contatto. Senza selezione curi te stesso. Gestisci al tavolo la borsa e il limite per riposo.",
    (v,actor,ids)=>{
      const targetId=ids[0] || actor;
      if (ids.length>1 || targetId!==target?.id) return invalid("Selezione cambiata. Ricontrolla il bersaglio.");
      return {fn:"applySpeciesHpTrait",params:{sourceId:actor,featureId:feature.id,targetIds:[targetId],
        value:Number(v.value),expectedHitDice:count,expectedTurn:currentInitiativeTurnKey(turnState),
        ...(count===null?{hitDice:Number(v.hitDice)}:{})},done:"Cura applicata."};
    },{selectionTargets:true,includeSource:true,selfFallback:true,targetLabel:"Destinatario",disabledReason,
      resetOnTarget:["value","hitDice"],resetOnTurn:["value","hitDice"]});
}

export function hpChoices(feature,state,context) {
  const {id,hpTrait:spec}=feature;
  const {card,meta={}}=context;
  if(id===LAST_STAND){
    const turnKey=currentInitiativeTurnKey(context.turnState);
    const marker=samuraiMarker(context.item);
    if(marker) return choiceForm("Concludi turno extra",[],
      (meta.hp>0?"Hai recuperato PF. ":"Se resti a 0 PF perderai conoscenza. ")+"L’ordine di iniziativa resta invariato.",
      (_,actor)=>({fn:"finishSamuraiTurn",args:[actor,marker.id,turnKey],done:"Turno extra concluso."}),
      {hpOffer:"Concludi turno extra",finishesTurn:true});
    const hp=meta.hp,tempHp=meta.tempHp??0;
    const min=hp+tempHp;
    return choiceForm("Inizia turno extra",hp>0?[totalField("damage","Danni effettivi da applicare",min,min+meta.hpMax-1)]:[],
      (hp>0?"Indica il danno ancora da applicare che ti porta a 0 PF. ":"Danno già registrato. ")+
        "Spendi la reazione. Al termine dell’extra concludilo da qui.",
      (v,actor)=>({fn:"activateClassFeature",params:{sourceId:actor,featureId:id,expectedSamurai:{turnKey,hp,tempHp},
        ...(hp>0?{damage:Number(v.damage)}:{})},done:"Turno extra iniziato."}),
      {hpOffer:feature.name,resetOnTurn:["damage"],disabledReason:spentPool(state,id) || reactionBlock(context.reaction)
        || (!turnKey?"Serve un turno in corso.":!canDelay(context.item)?"Verifica le condizioni e la reazione del Samurai.":"")});
  }
  if(id===RELENTLESS_RAGE_FEATURE_ID){
    const dc=rageSaveDC(context.item);
    const pills=Array.isArray(meta.conditions)?meta.conditions:meta.conditions?.instances;
    return choiceForm("Conferma",[selectChoice("save","TS Costituzione CD "+dc,[
      ["passed","Superato"],["failed","Fallito"],["decline","Rinuncio al tiro"]])],
      "A 0 PF durante l’Ira. TS Costituzione CD "+dc+". Se riesce resti a 1 PF. Ogni tiro aumenta la CD di 5.",
      (v,actor)=>({fn:"resolveRelentlessRage",args:[actor,v.save,dc],done:"Ira Implacabile risolta."}),
      {hpOffer:feature.name,resetOnTurn:["save"],disabledReason:rageSavePending(meta,pills)?"":"Serve un TS in sospeso a 0 PF durante l’Ira."});
  }
  if(feature.featId==="guaritore" && spec?.kind==="heal" && spec.plusTargetHitDice) return healerForm(feature,context);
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
        disabledReason:spent || speciesActionBlocker(meta) || (!ready?"Completa la scheda.":"")});
  }
  if(spec.kind==="temp" && spec.onHit){
    return choiceForm("Registra morso",[selectChoice("outcome","Morso al tavolo",[["hit","Colpito"],["miss","Mancato"]])],
      "In Attacchi dichiaralo sul Morso. Registra qui solo un morso esterno. Spendi un uso anche se manchi.",
      (v,sourceId)=>({fn:"applySpeciesHpTrait",params:{sourceId,featureId:id,hit:v.outcome==="hit"},done:"Morso registrato."}),
      {disabledReason:spent || speciesActionBlocker(meta) || monkBonusPlan(context.item,context.turnState,id)?.reason,
        resetOnTurn:["outcome"]});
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
