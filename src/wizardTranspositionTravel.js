import { ID } from "./constants.js";
import { surgeSize } from "./wildMagicSize.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { normalizeMonsterSize } from "./tokenSizeCore.js";
import { askGame } from "./gameQuestion.js";
import { isCurrentSceneEpoch } from "./sceneEpoch.js";
import { teleportChallenge } from "./rangerNemesis.js";

const key=ID+"/meta";
function swapSize(item) {
  const meta=item.metadata?.[key];
  const size=activeTransformation(meta)?.form?.size || meta?.initiativeCard?.monster?.tokenSize;
  return surgeSize(meta,normalizeMonsterSize(size));
}

// A click chooses the space. The occupant comes from the map, never from a previous selection.
export async function transpositionPlan(api,{source,point,occupants,blind,sceneEpoch,eventId,ask}) {
  const [partner]=occupants;
  const current=()=>isCurrentSceneEpoch(sceneEpoch);
  if (!current()) throw new Error("Scena cambiata.");
  if (occupants.length>1 || partner?.id===source.id) throw new Error("La destinazione è occupata.");
  if (!partner && blind) throw new Error("Devi poter vedere la destinazione.");
  if (partner) {
    const size=swapSize(partner);
    if (size && !["small","medium"].includes(size)) throw new Error("Serve una creatura di taglia Piccola o Media.");
    const consent=await askGame(api,{actorId:source.id,targetIds:[partner.id],showActor:false,current,ask,
      title:"Scambiare posto?",subject:(partner.name || "La creatura")+(size?" è consenziente?":" è di taglia Piccola o Media e consenziente?"),
      action:"Scambia posto"});
    if (!consent || !current()) throw Object.assign(new Error("Scambio annullato."),{cancelled:true});
  }
  const counter=await teleportChallenge(api,source.id,eventId,sceneEpoch);
  if (!current()) throw new Error("Scena cambiata.");
  const hop=(item,position)=>({type:"token:teleport",targetId:item.id,position,
    operationId:eventId+"-"+item.id,skipAnimation:true,wildfireOrigin:item.position});
  return {partner,counter,moves:counter.blocked?[]:[hop(source,partner?.position || point),
    ...(partner?[hop(partner,source.position)]:[])]};
}
