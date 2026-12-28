import { WHISPER_MANTLE, shadowCount, TERROR, SHADOW_LORE, whisperNote } from "./bardWhispers.js";
import { majestyForm } from "./bardMajesty.js";
import { MAJESTY, PERFORMANCE, performanceNote } from "./bardSongs.js";
import { COLOSSUS, GIANT, STONE, STORM, runeActive } from "./runeKnight.js";
import { SHIELD } from "./monkOptions.js";
import { sunShieldOff } from "./monkDefenseCore.js";
import { monkBonusPlan } from "./monkTurn.js";
import { TIRELESS } from "./rangerOptions.js";
import { TURN_UNDEAD,turningNote } from "./paladinTurning.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { SUMMER_BALM, summerDiceLimit, summerBalmError } from "./druidOptions.js";
import { preserveForm } from "./clericLife.js";
import { NIGHT_EYES, ORDER_DEMAND, orderSave, CHARM_NATURE, natureSave, READ_THOUGHTS, thoughtSave, PRESERVE_LIFE, DESTROY_UNDEAD, INTERVENTION, automaticIntervention } from "./clericOptions.js";
import { CONTAGIOUS, SPEECH, ANIMATE_ITEM, creationMinimum, CREATE_ITEM, creationSlots, creationPayment } from "./bardOptions.js";
import { featureVisualHint } from "./featureScores.js";
import { PRIMEVAL } from "./rangerAwareness.js";
import { HUNTER_SENSE } from "./rangerHunterSense.js";
import { rangerTrainingView, terrains } from "./rangerTraining.js";
import { totalField, choiceForm, endForm, invalid, oneTarget, reactionBlock, selectChoice, spentPool } from "./pcAttackChoiceFields.js";
import { HYPNOTIC_GAZE, INSTINCTIVE_CHARM } from "./wizardEnchantment.js";
import { charmSaveLabel } from "./wizardCharm.js";
import { wizard } from "./wizardScores.js";
import { commandSave } from "./wizardThralls.js";
import { gazeSave } from "./wizardGaze.js";
import { abilitySaveDC, classSpellDC } from "./abilityModifiersCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { TWIST, rangerSpellDC } from "./rangerHunterDefense.js";
import { powerChoices } from "./pcAttackPowerChoices.js";
import { monkChoices } from "./pcAttackMonkChoices.js";

// These IDs also exist in catalogs that predate the Paladin's dedicated controls.
const VINES="paladino-giuramento-degli-antichi-incanalare-divinita-collera-della-natura";
const ABJURE="paladino-giuramento-di-vendetta-incanalare-divinita-abiurare-nemico";

const turning=new Map([
  [TURN_UNDEAD,""],
  ["paladino-giuramento-di-devozione-incanalare-divinita-scacciare-i-sacrileghi","Immondi e non morti che ti vedono o ti sentono."],
  ["paladino-giuramento-degli-antichi-incanalare-divinita-scacciare-gli-infedeli","Folletti e immondi che ti sentono. Rivela la vera forma se celata."],
  ["paladino-giuramento-delle-sentinelle-incanalare-divinita-abiurare-creature-extraplanari","Aberrazioni, celestiali, elementali, folletti e immondi che ti sentono."]
]);

const save=id=>selectChoice(id,"Esito del TS",[["failed","Fallito"],["passed","Superato"]]);

export function featureChoices(feature,state,context) {
  const {sourceId,card,turnState,creatures=[],reaction,inspection}=context;
  const id=feature.id;
  const power=powerChoices(id,state,context);
  if(power) return power;
  const monk=monkChoices(id,state,context);
  if(monk) return monk;
  const active=state.active?.[id]?.[0];
  const remaining=spentPool(state,id);
  const dc=ability=>abilitySaveDC(card,ability) ?? "da verificare";
  const activate=(actor,params)=>({fn:"activateClassFeature",params:{sourceId:actor,featureId:id,...params}});
  if(id===SUMMER_BALM) {
    const limit=summerDiceLimit(card || {});
    const max=Math.min(limit,state.resources?.[id]?.[0]?.current ?? limit);
    const bonus=context.item && monkBonusPlan(context.item,turnState,id);
    return choiceForm("Cura",[totalField("dice","Dadi d6",1,max),totalField("value","Totale tirato",1,max*6),
      {id:"visibleTarget",type:"checkbox",required:true,label:"Alleato visibile"}],
      "Un alleato entro 36 m. Ottiene anche 1 PF temporaneo per dado.",
      (v,actor,ids)=>{
        if (ids.length!==1) return invalid(oneTarget);
        const dice=Number(v.dice),value=Number(v.value);
        const error=summerBalmError(card,dice,value);
        return error?invalid(error):activate(actor,{targetIds:ids,value,visibleTarget:v.visibleTarget,
          expectedTurn:currentInitiativeTurnKey(turnState),resourceValues:{[SUMMER_BALM+"-usi"]:dice}});
      },{selectionTargets:true,targetLabel:"Alleato",disabledReason:remaining || bonus?.reason || "",
        resetOnTarget:["visibleTarget"],resetOnTurn:["dice","value","visibleTarget"]});
  }
  if(id===PRESERVE_LIFE) return preserveForm(context,remaining);
  if(id===TIRELESS) return choiceForm("Ottieni PF temporanei",[totalField("value","Risultato di 1d8",1,8)],
    "Inserisci il dado. Il modificatore di Saggezza viene aggiunto automaticamente.",
    (v,actor)=>activate(actor,{value:Number(v.value)}),{disabledReason:remaining});
  if(id===HUNTER_SENSE) return choiceForm("Esamina",[
    {id:"visibleTarget",type:"checkbox",required:true,label:"Confermo di vedere la creatura"},
    {id:"protectedTarget",type:"checkbox",label:"Protetta dalla divinazione"}],
    "Seleziona una creatura visibile entro 18 m. Il responso appare qui.",
    (v,actor,targetIds)=>targetIds.length!==1?invalid(oneTarget)
      :activate(actor,{targetIds,visibleTarget:true,protectedTarget:v.protectedTarget===true}),
    {selectionTargets:true,resetOnTarget:["visibleTarget","protectedTarget"],disabledReason:remaining});
  if(id===INTERVENTION) {
    if (active || remaining) return {kind:"reference",fields:[],label:"",
      note:active?"Attendi sette giorni di gioco.":"Serve un riposo lungo."};
    const automatic=automaticIntervention(card);
    return choiceForm("Intervento",automatic?[]:[selectChoice("result","Esito",[["success","Successo"],["failure","Fallimento"]])],
      automatic?"Successo automatico.":"Successo se il d100 non supera il livello da Chierico.",
      (v,actor)=>activate(actor,{mode:automatic?"success":v.result}));
  }
  if(id===CONTAGIOUS) {
    const dice=active || state.active?.["bardo-ispirazione-bardica"]?.length;
    const blocked=remaining || reactionBlock(reaction) || (!dice && "Serve un dado di Ispirazione già concesso.");
    return blocked ? {kind:"reference",fields:[],label:"",note:blocked} :
      {kind:"sheet",configureFeatureId:id,label:"Apri nella scheda",fields:[],note:"Dopo il successo scegli Trasmetti sul dado usato."};
  }
  if(id===SPEECH || id===NIGHT_EYES) {
    const slots=remaining?creationSlots(context.spellSlots || [],1):[];
    return choiceForm(remaining?"Spendi lo slot":"Usa",remaining?[selectChoice("slot","Slot",slots.map(s=>[s.value,s.label]))]:[],
      id===NIGHT_EYES?"Seleziona creature visibili entro 3 m.":"Seleziona le creature entro 18 m.",
      (v,actor,targetIds)=>!targetIds.length?invalid("Seleziona almeno una creatura."):
        activate(actor,{targetIds,...creationPayment(slots,v.slot)}),
      {selectionTargets:true,includeSource:id===SPEECH,disabledReason:remaining && !slots.length?"Nessuno slot disponibile.":""});
  }
  if(id===CREATE_ITEM || id===ANIMATE_ITEM) {
    const animate=id===ANIMATE_ITEM, minimum=creationMinimum(id);
    const slots=remaining?creationSlots(context.spellSlots || [],minimum):[];
    return choiceForm(remaining?"Spendi lo slot":animate?"Anima":"Crea",remaining?[selectChoice("creationSlot","Slot",slots.map(s=>[s.value,s.label]))]:[],
      animate?"Seleziona un oggetto non magico entro 9 m, al massimo Grande, non indossato né trasportato.":featureVisualHint(id),
      (v,actor,ids)=>animate && ids.length!==1?invalid("Seleziona un solo oggetto."):
        activate(actor,{...(animate?{targetIds:ids}:{}),...(remaining?creationPayment(slots,v.creationSlot):{})}),
      {selectionTargets:animate,disabledReason:remaining && !slots.length?"Nessuno slot disponibile di almeno "+minimum+"° livello.":""});
  }
  if(id===PRIMEVAL) {
    if(active) {
      const training=rangerTrainingView(card,(state.enabledIds || []).map(id=>({id})));
      const regions=[["normal","Normale · 1,5 km"],...training.terrains.map(t=>[t,terrains[t]+" · 9 km"]),["end","Termina effetto"]];
      return choiceForm(context.values?.region==="end"?"Termina":"Cerca presenze",[selectChoice("region","Terreno",regions)],
        "Puoi ripetere la ricerca durante l’effetto senza spendere altri slot.",
        ({region},actor)=>region==="end"?{fn:"deactivateClassFeature",args:[actor,active.instanceId]}
          :{fn:"primevalReport",args:[actor,region==="normal"?"":region]},{activeId:active.instanceId});
    }
    const available=(context.spellSlots || []).filter(s=>!s.pact && s.current>0);
    const slots=available.map(s=>[s.level,s.level+"° · "+s.level+" min · "+s.current+" disponibili"]);
    return choiceForm("Spendi lo slot",[selectChoice("slotLevel","Slot e durata",slots)],
      "Un’azione per percepire le presenze. Dopo l’attivazione scegli il terreno e avvia la ricerca.",
      (v,actor)=>activate(actor,{slotLevel:Number(v.slotLevel),requireInactive:true}),
      {disabledReason:slots.length?"":"Nessuno slot da incantatore disponibile."});
  }
  if(id===GIANT) {
    if(active) return endForm(active);
    const sizes=[["large","Grande"]];
    if(state.enabledIds?.includes(COLOSSUS)) sizes.push(["huge","Enorme"]);
    return choiceForm("Attiva",[selectChoice("choiceId","Taglia",sizes)],"La crescita dipende dallo spazio disponibile.",
      ({choiceId},actor)=>activate(actor,{choiceId}),{disabledReason:remaining});
  }
  if(id===STORM) {
    if(!active && !runeActive(context.meta,id))
      return choiceForm("Attiva la runa",[],"Azione bonus · poi puoi usare Presagio come reazione.",
        (_,actor)=>activate(actor,{}),{disabledReason:remaining});
    const options=[["vantaggio","Vantaggio"],["svantaggio","Svantaggio"]];
    if(active) options.push(["end","Termina la runa"]);
    const end=context.values?.omen==="end";
    const blocked=reactionBlock(reaction) || (reaction?.inCombat===false?"Presagio richiede un combattimento.":"");
    return choiceForm(end?"Termina":"Presagio",[selectChoice("omen","Runa attiva",options)],
      "Seleziona chi tira entro 18 m. Senza selezione agisci su di te.",
      ({omen},actor,ids)=>{
        if(omen==="end") return {fn:"deactivateClassFeature",args:[actor,active.instanceId]};
        if(blocked) return invalid(blocked);
        return ids.length>1 ? invalid(oneTarget) : {fn:"useStormOmen",args:[actor,ids[0] || actor,omen],done:"Presagio · "+omen+"."};
      },{includeSource:true,selfFallback:true,selectionTargets:!end,targetLabel:end?"Su di sé":"Chi tira",disabledReason:end?"":blocked});
  }
  if(id===SHIELD) {
    const off=sunShieldOff(context.item);
    const light=off?"Riaccendi":"Spegni";
    const options=[["light",light+" · azione bonus"]];
    if(!off) options.push(["react","Reagisci a un colpo in mischia"]);
    const react=context.values?.shield==="react";
    const blocked=reactionBlock(reaction) || (reaction?.inCombat===false?"Reazione disponibile solo in combattimento.":"");
    const bonus=context.item && turnState?.order?.length ? monkBonusPlan(context.item,turnState,id)?.reason : "";
    return choiceForm(react?"Usa reazione":light,[selectChoice("shield","Scudo Solare",options)],
      "Luce intensa 9 m e fioca per altri 9 m. Per la reazione seleziona chi ti ha colpito in mischia.",
      ({shield},actor,ids)=>{
        if(shield==="light") return {fn:"toggleSunShield",args:[actor,{expectedOff:!!off}],done:off?"Scudo Solare acceso.":"Scudo Solare spento."};
        if(blocked) return invalid(blocked);
        return ids.length!==1 ? invalid(oneTarget) : {fn:"sunShieldReaction",args:[actor,ids[0]]};
      },{selectionTargets:react,targetLabel:react?"Attaccante":"Su di sé",disabledReason:react?blocked:bonus || ""});
  }
  if(id===MAJESTY && context.item) return majestyForm(state,context);
  if(id===WHISPER_MANTLE && context.item){
    const choices=[];
    if(!remaining && !reactionBlock(reaction)) choices.push(["capture","Cattura ombra · reazione"]);
    if(active) choices.push(["end","Termina · bonus"]);
    else if(shadowCount(context.item)) choices.push(["use","Usa ombra · azione"]);
    if(!choices.length) return {kind:"reference",fields:[],note:remaining || reactionBlock(reaction)};
    const only=choices.length===1;
    return choiceForm(only?choices[0][1]:"Conferma",only?[]:[selectChoice("mode","Manto",choices)],
      "Cattura alla morte di un umanoide entro 9 m. L’ombra resta fino all’uso o al riposo lungo.",
      (v,actor)=>{
        const mode=only?choices[0][0]:v.mode;
        return mode==="end"?{fn:"deactivateClassFeature",args:[actor,active.instanceId,{voluntary:true}]}:activate(actor,{mode});
      });
  }
  if(id===INSTINCTIVE_CHARM) {
    const expectedTurn=currentInitiativeTurnKey(turnState);
    const blocked=reactionBlock(reaction) || (reaction?.blocked || !expectedTurn?"Reazione non disponibile.":"");
    return choiceForm("Conferma TS",[save("mode")],charmSaveLabel(card)+" · Prima del tiro, se vedi l’attaccante entro 9 m e può colpire un’altra creatura.",
      ({mode},actor,ids)=>ids.length!==1 ? invalid(oneTarget) : {fn:"useClassFeatureReaction",
        params:{sourceId:actor,featureId:id,attackerId:ids[0],charmSave:mode,expectedTurn},
        done:mode==="failed"?"Attacco sulla creatura più vicina.":"Attaccante immune fino al riposo lungo."},
      {selectionTargets:true,targetLabel:"Attaccante",resetOnTarget:["mode"],resetOnTurn:["mode"],disabledReason:blocked});
  }
  if(id===HYPNOTIC_GAZE || id===wizard.command) {
    const expectedTurn=currentInitiativeTurnKey(turnState);
    return choiceForm("Conferma TS",[save("mode")],id===wizard.command?commandSave(card):gazeSave(card),
      ({mode},actor,ids)=>ids.length!==1 ? invalid(oneTarget) : activate(actor,{mode,targetIds:ids,expectedTurn}),
      {selectionTargets:true,resetOnTarget:["mode"],resetOnTurn:["mode"],ownTurn:true});
  }
  if(id===READ_THOUGHTS){
    return choiceForm("Conferma TS",[selectChoice("mode","Esito del TS",[
      ["failed","Fallito"],["passed","Superato"]])],thoughtSave(card),
      ({mode},actor,ids)=>ids.length!==1 ? invalid(oneTarget) : activate(actor,{mode,targetIds:ids}),
      {selectionTargets:true,resetOnTarget:["mode"],disabledReason:remaining});
  }
  if([TERROR,SHADOW_LORE].includes(id)){
    if(active) return endForm(active);
    const passed=context.values?.mode==="no-targets";
    return choiceForm("Conferma TS",[selectChoice("mode","Esito del TS",[
      ["failed-targets","Fallito"],["no-targets","Superato o immune"]])],whisperNote(id,card),
      ({mode},actor,ids)=>mode!=="no-targets" && ids.length!==1 ? invalid(oneTarget) :
        activate(actor,{mode,targetIds:mode==="no-targets"?[]:ids}),
      {selectionTargets:!passed,resetOnTarget:["mode"],disabledReason:remaining});
  }
  if(turning.has(id) || id===PERFORMANCE || id===CHARM_NATURE || id===ORDER_DEMAND) {
    const adapter=feature.runtimeSupport?.adapter;
    if(id!==PERFORMANCE && id!==ORDER_DEMAND && id!==CHARM_NATURE && !["turn-creatures","turn-undead"].includes(adapter))
      return {kind:"reference",fields:[],note:"Questa versione del giuramento non gestisce ancora i TS di gruppo."};
    const none=context.values?.mode==="no-targets";
    const review=!none && id===TURN_UNDEAD && getEnabledClassFeatures(card).some(f=>f.id===DESTROY_UNDEAD);
    if (review && inspection?.turnUndead) return choiceForm("Conferma esiti",inspection.choices,inspection.label,
      (values,actor,targetIds)=>activate(actor,{mode:"failed-targets",targetIds,undead:{preview:inspection,values:
        Object.fromEntries(inspection.choices.map(c=>[c.id,values[c.id]===true]))}}),
      {selectionTargets:true,targetLabel:"Fallimenti selezionati",resetOnTarget:["effectPreview"],resetOnTurn:["effectPreview"],disabledReason:remaining});
    return choiceForm(none?"Spendi un uso":review?"Verifica fallimenti":"Marca fallimenti",
      [selectChoice("mode","Esito dei TS",[["failed-targets","Applica ai fallimenti selezionati"],["no-targets","Nessun fallimento"]])],
      id===ORDER_DEMAND?orderSave(card):id===CHARM_NATURE?natureSave(card):id===PERFORMANCE?performanceNote(card):id===TURN_UNDEAD?turningNote(id,card):"TS Saggezza entro 9 m. "+turning.get(id)+" Un uso per l’intero gruppo.",
      ({mode},actor,targetIds)=>{
        if(mode==="no-targets") return {...activate(actor,{mode}),done:"Un uso consumato, nessun fallimento."};
        if(!targetIds.length) return invalid("Seleziona i fallimenti o conferma «Nessun fallimento».");
        if (review) return {fn:"inspectUndead",args:[actor,targetIds],preview:true};
        return activate(actor,{mode,targetIds});
      },{selectionTargets:!none,targetLabel:none?"Nessun bersaglio":"Fallimenti selezionati",disabledReason:remaining});
  }
  if([VINES,ABJURE].includes(id) && active) return endForm(active);
  // A new reaction can affect a different creature while the earlier effect is running.
  const effects=[];
  if(active && [TWIST,STONE].includes(id)) {
    const instances=state.active[id];
    const options=instances.map((instance,i)=>{
      const ids=instance.targetIds || [];
      const names=ids.map(target=>creatures.find(c=>c.id===target)?.name || target);
      return [instance.instanceId,"Termina · "+(names.join(", ") || "effetto "+(i+1))];
    });
    const effect=selectChoice("effect","Azione",[["new","Nuova reazione"],...options]);
    effects.push(effect);
    const chosen=instances.find(i=>i.instanceId===context.values?.effect);
    if(chosen) return choiceForm("Termina",effects,"Termina solo l’effetto selezionato.",
      (_,actor)=>({fn:"deactivateClassFeature",args:[actor,chosen.instanceId]}));
  }
  if(id===STONE) {
    const target=initiativeTurnCreatureId(turnState);
    const name=creatures.find(c=>c.id===target)?.name || target;
    return choiceForm("Usa reazione",[...effects,save("runeSave")],
      "A fine turno della creatura attiva"+(name?" ("+name+")":"")+". Conferma visibilità e TS Saggezza CD "+dc("con")+".",
      ({runeSave},actor)=>activate(actor,{runeSave,targetIds:[target]}),
      {resetOnTurn:["runeSave"],disabledReason:remaining || reactionBlock(reaction) || (!target || target===sourceId ? "Serve il turno di un’altra creatura." : "")});
  }
  if(id===VINES) return choiceForm("Conferma TS",[save("vineSave")],
    "Creatura visibile entro 3 m. TS Forza o Destrezza CD "+(classSpellDC(card,"cha") ?? "da verificare")+". Ripete a fine turno.",
    ({vineSave},actor,targetIds)=>targetIds.length!==1 ? invalid(oneTarget)
      : {...activate(actor,{vineSave,targetIds}),needsVines:true},
    {selectionTargets:true,resetOnTarget:["vineSave"],disabledReason:remaining});
  if(id===TWIST) {
    const subjects=[[sourceId,"Sé"],...(context.twistSubjects || creatures).filter(c=>c.id!==sourceId).map(c=>[c.id,c.name || c.id])];
    return choiceForm("Usa reazione",[...effects,
      {...selectChoice("passedById","Chi ha superato il primo TS",subjects),reset:["twistSave"]},
      {...selectChoice("choiceId","Condizione",[["affascinato","Affascinato"],["spaventato","Spaventato"]]),reset:["twistSave"]},save("twistSave")],
      "Seleziona un’altra creatura per il secondo TS Saggezza CD "+(rangerSpellDC(card) ?? "da verificare")+". Entrambe visibili entro 36 m.",
      ({passedById,choiceId,twistSave},actor,targetIds)=>targetIds.length!==1 ? invalid(oneTarget)
        : targetIds.includes(passedById) ? invalid("Il secondo bersaglio deve essere diverso dal primo.")
        : activate(actor,{passedById,choiceId,twistSave,targetIds}),
      {selectionTargets:true,resetOnTarget:["twistSave"],resetOnTurn:["twistSave"],disabledReason:reactionBlock(reaction)});
  }
  if(id===ABJURE) {
    const choices=inspection?.immune ? [] : [["failed","TS fallito"],["succeeded","TS superato"]];
    choices.push(["immune","Immune · spendi un uso"]);
    return choiceForm(inspection?"Conferma e spendi":"Verifica bersaglio",
      inspection?[selectChoice("choiceId","Esito",choices)]:[],
      inspection ? inspection.label+". Conferma visibilità." : "Seleziona una creatura visibile. La verifica non consuma l’uso.",
      ({choiceId},actor,targetIds)=>{
        if(targetIds.length!==1) return invalid(oneTarget);
        if(!inspection) return {fn:"inspectAbjuration",targetIds};
        if(targetIds[0]!==inspection.id) return invalid("Selezione cambiata. Ripeti la verifica.");
        return {...activate(actor,{choiceId,targetIds}),inspection};
      },{selectionTargets:true,disabledReason:remaining});
  }
  return null;
}
