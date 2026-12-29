import { hasTrait, offerMovement } from "./forcedMovementFeatures.js";

// One offer per creature and cast, even when several rays hit the same target.
// Later activations of an area may deal damage but are not new casts.
export async function spellMovementOffers(patches,{source,targets,event,cast=true,damaged=()=>false,outcome=()=>""}) {
  if (!source || !event) return;
  const gravity=cast && hasTrait(source,"gravity");
  let distance;
  for (const item of targets) {
    if (!item || item.id===source.id) continue;
    const gem=hasTrait(item,"gem") && damaged(item.id);
    if (!gravity && !gem) continue;
    if (gem && !distance) {
      const {reactionDistanceFunction,readReactionGrid}=await import("./reactionSceneContext.js");
      distance=reactionDistanceFunction({...await readReactionGrid(),squares:true});
    }
    const result=outcome(item.id);
    offerMovement(patches,{source,item,event,spell:gravity && !["miss","immune"].includes(result),
      hit:["hit","critical"].includes(result),failed:result==="failed",damaged:gem,distance:gem?distance(source,item):null});
  }
}
