import { GHOST_WALK, TRINKETS, soulTrinkets, trinketLimit, ghostPool } from "./phantom.js";
import { initiativeChoice, initiativeFeature } from "./pcAttackInitiativeCore.js";
import { warlockPact } from "./warlockPact.js";
import { PROTECT, INVEST, REBUKE, signed } from "./warlockLinks.js";
import { STROKE, strokeCheck } from "./rogueLuck.js";
import { KNACK, psiBoost, PSI_TELEPORT, psychicDestination, soulDie } from "./soulknife.js";
import { DISPERSE } from "./rangerSwarm.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { ID } from "./constants.js";
import { featPartSave } from "./featCatalog.js";
import { choiceForm, invalid, spentPool, totalField, reactionBlock, selectChoice, oneTarget } from "./pcAttackChoiceFields.js";
import { speciesTeleportInfo, speciesTeleportRuleId } from "./speciesTeleportCore.js";

const destination=feature=>({ruleId:speciesTeleportRuleId(feature),meters:feature.speciesTeleport.rangeFeet*0.3});

export const pactField=id=>id===PROTECT?"protected":id===INVEST?"familiar":id===REBUKE?"wearer":"";

function pactChoice({id},state,context) {
  const {data,limit}=warlockPact(context.card || {});
  const field=pactField(id),links=(data.links || []).filter(l=>l.field===field && signed(data,field,l.id,limit));
  const protect=id===PROTECT,invest=id===INVEST;
  const disabledReason=!links.length?"Collega prima la creatura nella scheda.":
    protect?spentPool(state,id):reactionBlock(context.reaction);
  const fields=protect?[{type:"checkbox",id:"confirm",required:true,label:"Firmatario a 0 PF, ancora vivo"}]:
    invest?[totalField("damage","Danni prima della resistenza",1,9999),
      {type:"checkbox",id:"confirm",required:true,label:"Danni ancora da applicare al famiglio"}]:
    [selectChoice("meters","Spinta dal portatore",[[0,"Nessuna"],[1.5,"1,5 m"],[3,"3 m"]])];
  const note=protect?"Seleziona il firmatario collegato. Torna a 1 PF.":
    invest?"Seleziona il famiglio. Se hai già applicato la resistenza nel colpo, evita di inserire di nuovo il danno.":
    "Seleziona l’attaccante visibile entro 9 m che ha colpito il portatore.";
  return choiceForm(protect?"Usa Dono":invest?"Usa Investitura":"Usa Castigo",fields,note,(v,sourceId,ids)=>{
    if(ids.length!==1) return invalid(oneTarget);
    const targetId=ids[0],linkedId=id===REBUKE?links[0].id:targetId;
    if(!links.some(l=>l.id===linkedId)) return invalid("La creatura selezionata non è collegata.");
    return {fn:"resolvePactIntervention",params:{sourceId,featureId:id,targetId,linkedId,
      ...(invest?{damage:Number(v.damage)}:id===REBUKE?{meters:Number(v.meters)}:{})}};
  },{selectionTargets:true,includeSource:protect,disabledReason,resetOnTurn:fields.map(f=>f.id),resetOnTarget:fields.map(f=>f.id)});
}

export function eventChoices(feature,state,context) {
  if (feature.id==="talento-telecinesi-spinta") {
    const save=featPartSave(feature,context.item?.metadata?.[ID+"/meta"]?.initiativeCard || {});
    return choiceForm("Conferma spinta",[selectChoice("outcome",save?.label || "TS Forza",[
      ["straight","Fallito o rinuncia · allontana"],["pull","Fallito o rinuncia · avvicina"],["passed","Superato"],
    ])],"Seleziona una creatura visibile entro 9 m. Spostamento di 1,5 m in linea retta.",(v,sourceId,ids)=>
      ids.length!==1 ? invalid(oneTarget) : {fn:"resolveTelekineticShove",params:{sourceId,targetId:ids[0],outcome:v.outcome}},
      {selectionTargets:true,resetOnTurn:["outcome"],resetOnTarget:["outcome"]});
  }
  if(feature.id===TRINKETS || feature.id===GHOST_WALK) return phantomChoice(feature.id,state,context);
  if(initiativeFeature(feature.id)) return initiativeChoice(feature.id,context.item,context.turnState);
  if(pactField(feature.id)) return pactChoice(feature,state,context);
  if(feature.id===KNACK || feature.id===STROKE) {
    const psi=feature.id===KNACK,max=psi?soulDie(context.card):20;
    const fields=[totalField("total","Totale fallito",-99,999),totalField("dc","CD",0,999),
      totalField("roll",psi?"Dado psionico (d"+max+")":"Valore del d20 già conteggiato",1,max)];
    if(psi) fields.unshift({id:"proficient",label:"Prova con competenza",type:"checkbox",required:true});
    return choiceForm(psi?"Verifica e spendi se riesce":"Sostituisci con 20",fields,psi?
      "Inserisci il totale prima del dado psionico. Se fallisci conservi il dado.":
      "Solo per una prova fallita. Per un attacco scegli Mancato e poi Colpo di Fortuna in Attacchi.",
      (v,sourceId)=>{
        const check={total:Number(v.total),dc:Number(v.dc),roll:Number(v.roll)};
        const params={sourceId,featureId:feature.id};
        try {
          if(psi) {
            params.psiCheck={...check,proficient:v.proficient};
            const result=psiBoost(context.card,params.psiCheck);
            if(!result.success) return invalid("Totale "+result.total+" · fallimento, conserva il dado.");
            return {fn:"activateClassFeature",params,done:"Successo · totale "+result.total};
          }
          params.luckCheck=check;
          return {fn:"activateClassFeature",params,done:"Colpo di Fortuna · totale "+strokeCheck(check)};
        } catch(error) {return invalid(error.message);}
      },{resetOnTurn:fields.map(f=>f.id),disabledReason:spentPool(state,feature.id)});
  }
  if(feature.id===PSI_TELEPORT) {
    const max=soulDie(context.card);
    return choiceForm("Scegli casella",[totalField("value","Dado psionico (d"+max+")",1,max)],
      "Fino a 3 m per punto del dado. Spendi alla conferma della destinazione.",(v,sourceId)=>{
        const value=Number(v.value);
        return {fn:"activateClassFeature",cell:destination({speciesTeleport:psychicDestination(context.card,value)}),
          params:{sourceId,featureId:feature.id,value,targetIds:[]}};
      },{disabledReason:spentPool(state,feature.id)});
  }
  if(feature.id===DISPERSE) {
    const conditions=context.meta?.conditions;
    const pending=(conditions?.instances ?? (Array.isArray(conditions)?conditions:[])).find(c=>c.effectId===DISPERSE && c.active!==false);
    const expired=pending && (pending.appliedAt?.turnKey || "")!==currentInitiativeTurnKey(context.turnState);
    const disabledReason=pending?(expired?"Il turno della reazione è terminato.":""):reactionBlock(context.reaction) || spentPool(state,feature.id);
    return choiceForm(pending?"Completa teletrasporto":"Reagisci e spostati",pending?[]:[
      {type:"checkbox",id:"external",required:true,label:"Danno e resistenza risolti al tavolo"}],
      (pending?"Resistenza e costo già applicati. ":"Per i danni in app, scegli prima la reazione. ")+"Scegli uno spazio libero visibile entro 9 m.",
      (_,sourceId)=>({fn:"placeClassFeatureVisual",cell:destination({speciesTeleport:{rangeFeet:30}}),
        params:{sourceId,featureId:feature.id,externalDispersal:!pending,expectedDispersal:pending?.id || ""}}),{disabledReason});
  }
  if(feature.speciesTeleport) {
    const {spec,text}=speciesTeleportInfo(feature,context.card);
    const fields=feature.speciesTeleport.shadow?[{id:"shadow",type:"checkbox",required:true,
      label:"Penombra o oscurità in entrambi i punti"}]:[];
    return choiceForm("Scegli casella",fields,text,(_,sourceId,ids)=>{
      const targetIds=spec?ids:[];
      if(spec?.minTargets && !ids.length) return invalid(spec.help);
      if(spec?.maxTargets && ids.length>spec.maxTargets) return invalid(spec.help);
      return {fn:"applySpeciesTeleport",cell:destination(feature),params:{sourceId,featureId:feature.id,targetIds}};
    },{selectionTargets:!!spec,disabledReason:spentPool(state,feature.id)});
  }
  return null;
}

function phantomChoice(id,state,{card,meta,values={},reaction}) {
  const tokens=soulTrinkets(meta),options=tokens.map((t,index)=>[t.id,(index+1)+". "+t.spirit+(t.carried?"":" · distante")]);
  if(id===GHOST_WALK) {
    const active=state.active?.[id]?.[0];
    if(active) return choiceForm("Fine Cammino · bonus",[],"Termina il Cammino senza consumare un altro uso.",
      (_,actor)=>({fn:"deactivateClassFeature",args:[actor,active.instanceId,{voluntary:true}]}));
    const paid=meta?.classFeatureState?.resources?.[ghostPool.id]?.current===0 || !!spentPool(state,id);
    return choiceForm(paid?"Distruggi e attiva":"Attiva Cammino",paid?[selectChoice("trinketId","Pegno da distruggere",options)]:[],
      paid?"Azione bonus e un pegno, anche distante.":"Azione bonus e uso gratuito fino al riposo lungo.",
      (v,sourceId)=>({fn:"activateClassFeature",params:{sourceId,featureId:id,requireInactive:true,trinketId:paid?v.trinketId:""}}),
      {disabledReason:paid && !tokens.length?"Nessun pegno disponibile.":"",resetOnTurn:["trinketId"]});
  }
  const ask=values.action?.startsWith("ask:"),limit=trinketLimit(card);
  const fields=[{...selectChoice("action","Evento",[["capture","Crea pegno · reazione"],
    ...options.map(([key,text])=>["ask:"+key,"Interroga · "+text])]),reset:["death"]}];
  if(!ask) fields.push({id:"death",type:"checkbox",required:true,label:"Confermo la morte della creatura visibile entro 9 m"});
  return choiceForm(ask?"Distruggi e interroga":"Crea pegno",fields,
    tokens.length+"/"+limit+" pegni. "+(ask?"Un’azione per rivolgere una domanda allo spirito.":"Seleziona sulla mappa la creatura morta."),
    (v,actor,ids)=>{
      if(ask) return {fn:"changeTrinket",args:[actor,{action:"ask",id:v.action.slice(4)}]};
      if(ids.length!==1) return invalid(oneTarget);
      return {fn:"changeTrinket",args:[actor,{action:"capture",targetId:ids[0]}]};
    },{selectionTargets:!ask,resetOnTurn:["action","death"],resetOnTarget:["death"],
      disabledReason:ask?"":reactionBlock(reaction) || (tokens.length>=limit?"Limite di pegni raggiunto.":"")});
}
