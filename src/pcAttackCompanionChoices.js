import { MAX_STEALTH,stealthTotal } from "./pcAttackTurnActionCore.js";
import { ID } from "./constants.js";
import { companionFeature,PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { TRAINING,FURY } from "./rangerCompanion.js";
import { companionOrdersFor,autonomousCompanion,companionLinkValid,companionOrderBlock,recallableCompanion,orderCostBlock } from "./rangerCommands.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { choiceForm,selectChoice,totalField,invalid,oneTarget } from "./pcAttackChoiceFields.js";

export function companionChoices(id,state,{item,meta,companionItems=[],turnState,values={}}) {
  if (!companionFeature(id)) return null;
  const primal=id===PRIMAL_BEAST, saved=meta?.rangerCompanion;
  const manage={configureFeatureId:id,targetLabel:"Compagno"};
  const sheet={...manage,kind:"sheet",label:"Configura in scheda",fields:[],
    note:primal?"Scegli forma e nome in scheda per evocare la bestia.":"Seleziona la bestia sulla mappa e conferma il legame in scheda."};
  if (!item) return sheet;
  const current=state.active?.[id]?.[0];
  const beast=companionItems.find(i=>i.id===current?.targetIds?.[0]);
  const expectedTurn=currentInitiativeTurnKey(turnState);
  const expected={featureId:id,companionKey:saved?.key,expectedTurn};
  if (!beast) {
    const found=recallableCompanion(item,companionItems,id);
    if (!found) return current?{...sheet,note:"Compagno non presente. Verifica il legame in scheda."}:sheet;
    return choiceForm("Richiama",[],"Ricollega "+found.name+" già sulla mappa. Nessuna nuova evocazione.",
      (_,actor)=>({fn:"recallCompanion",args:[actor,{...expected,beastId:found.id,previousId:current?.instanceId || ""}],
        done:"Compagno ricollegato."}),manage);
  }
  const bond={...current,featureId:id,sourceId:current.sourceId ?? item.id};
  if (!companionLinkValid(item,beast,bond)) return {...sheet,note:"Legame cambiato. Verifica il compagno in scheda."};
  const pet=beast.metadata[ID+"/meta"],enabled=new Set(state.enabledIds);
  const autonomous=autonomousCompanion(item,primal);
  const multi=enabled.has(FURY) && !!pet.initiativeCard?.monster?.multiattack;
  const options=companionOrdersFor(primal,multi);
  const order=selectChoice("order",autonomous?"Azione autonoma":"Ordine",options);
  order.reset=["orderCost","multiattack","stealth"];
  const fields=[order];
  const [kind,mode]=(values.order || "").split("-");
  const targeted=kind==="help" || kind==="stabilize";
  const costs=autonomous?[["free","Azione autonoma"]]:primal
    ?[["bonus","Azione bonus"],...(kind==="attack"?[["attack","Cedi un attacco"]]:[])]
    :[["action","Azione"],...(kind && kind!=="attack" && enabled.has(TRAINING)?[["bonus","Azione bonus"]]:[])];
  if (costs.length>1) fields.push(selectChoice("orderCost","Costo",costs));
  if (mode==="multi") fields.push(totalField("multiattack","Numero di attacchi",1,Number.MAX_SAFE_INTEGER));
  if (kind==="hide") fields.push({id:"stealth",label:"Furtività (facoltativa)",type:"number",min:0,max:MAX_STEALTH,live:true});
  const cost=costs.length===1?costs[0][0]:values.orderCost;
  const note=[costs.length===1?costs[0][1]+".":"",
    kind==="help"?mode==="attack"?"Seleziona un nemico entro 1,5 m dalla bestia.":"Seleziona un alleato per la prova.":
    kind==="stabilize"?"Seleziona una creatura morente.":kind==="attack" && enabled.has(FURY) && !mode?"Due attacchi.":
    kind==="other"?"Risolvi l’azione al tavolo.":"Senza ordini la bestia Schiva.",
    saved.replacementReady?"Dare un ordine conferma la bestia attuale. Per sostituirla apri la scheda.":""].filter(Boolean).join(" ");
  const blocked=companionOrderBlock(item,beast,turnState,primal);
  return choiceForm(autonomous?"Registra azione":"Dai ordine",fields,note,(v,actor,targets)=>{
    if (v.order!==values.order || (costs.length>1 && cost!==v.orderCost)) return invalid("Ricontrolla ordine e costo.");
    if (targeted && (targets.length!==1 || targets[0]===beast.id)) return invalid(oneTarget);
    return {fn:"commandCompanion",args:[actor,{...expected,beastId:beast.id,instanceId:bond.instanceId,replacementReady:!!saved.replacementReady,
      kind,mode,bonus:cost==="bonus",sacrifice:cost==="attack",
      ...(targeted?{targetId:targets[0]}:{}),...(mode==="multi"?{multiattack:Number(v.multiattack)}:{}),
      ...(kind==="hide"?{stealth:stealthTotal(v.stealth)}:{})}],done:"Ordine registrato · "+beast.name+"."};
  },{...manage,targetLabel:beast.name,activeId:bond.instanceId,selectionTargets:targeted,includeSource:true,
    beastId:beast.id,showAttacks:pet.hp!==0 && pet.initiativeCard?.quickActions?.some(a=>a.kind==="attack" && !a.save && !a.source),
    disabledReason:blocked || (cost && orderCostBlock(item,turnState,id,cost)) ||
      (kind==="hide" && Number.isNaN(stealthTotal(values.stealth))?"Indica un totale intero da 0 a "+MAX_STEALTH+".":""),
    resetOnTurn:["order","orderCost","multiattack","stealth"]});
}
