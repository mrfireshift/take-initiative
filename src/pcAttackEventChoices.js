import { PSI_TELEPORT, psychicDestination, soulDie } from "./soulknife.js";
import { DISPERSE } from "./rangerSwarm.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { choiceForm, invalid, spentPool, totalField, reactionBlock } from "./pcAttackChoiceFields.js";
import { speciesTeleportInfo, speciesTeleportRuleId } from "./speciesTeleportCore.js";

const destination=feature=>({ruleId:speciesTeleportRuleId(feature),meters:feature.speciesTeleport.rangeFeet*0.3});

export function eventChoices(feature,state,context) {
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
