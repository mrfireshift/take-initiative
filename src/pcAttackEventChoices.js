import { choiceForm, invalid, spentPool } from "./pcAttackChoiceFields.js";
import { speciesTeleportInfo, speciesTeleportRuleId } from "./speciesTeleportCore.js";

const destination=feature=>({ruleId:speciesTeleportRuleId(feature),meters:feature.speciesTeleport.rangeFeet*0.3});

export function eventChoices(feature,state,context) {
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
