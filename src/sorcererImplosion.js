import { ID } from "./constants.js";
import { classSpellDC } from "./abilityModifiersCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { readAbsoluteElevation } from "./distance3d.js";
import { endsInside } from "./ghostTerrain.js";
import { askGame } from "./gameQuestion.js";

const key=ID+"/meta";
const creatures=(items,source,distance)=>items.filter(i=>i.id!==source.id && i.position && i.layer==="CHARACTER" &&
  !i.attachedTo && i.metadata?.[key] && (distance(i,source)??Infinity)<=9);

// Move the nearest first. Keep each occupied footprint on the board for the next pull.
export function implosionPulls(items,source,position,failed,dpi,eventId) {
  const after=items.map(i=>i.id===source.id?{...i,position}:i);
  const moves=[];
  const span=i=>Math.max(Math.abs(i.position.x-source.position.x),Math.abs(i.position.y-source.position.y));
  for (const target of [...failed].sort((a,b)=>span(a)-span(b) || a.id.localeCompare(b.id))) {
    if (readAbsoluteElevation(target)!==readAbsoluteElevation(source)) continue;
    const steps=Math.ceil(span(target)/dpi);
    let point=null;
    for(let n=1;n<=steps;n++) {
      const proposed={x:target.position.x+(source.position.x-target.position.x)*n/steps,
        y:target.position.y+(source.position.y-target.position.y)*n/steps};
      if (endsInside(after,{...target,position:proposed},dpi,readAbsoluteElevation)) break;
      point=proposed;
    }
    if (!point) continue;
    after[after.findIndex(i=>i.id===target.id)]={...target,position:point};
    moves.push({type:"token:teleport",targetId:target.id,position:point,skipAnimation:true,
      wildfireOrigin:target.position,operationId:eventId+"-"+target.id});
  }
  return moves;
}

export async function resolveImplosion(api,source,position,eventId,ask,damage) {
  const [items,dpi,scale]=await Promise.all([api.scene.items.getItems(),api.scene.grid.getDpi(),api.scene.grid.getScale()]);
  if (!(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica la scala della griglia.");
  const distance=reactionDistanceFunction({dpi,scale});
  const targets=creatures(items,source,distance);
  const dc=classSpellDC(source.metadata[key].initiativeCard,"cha");
  const height=targets.some(t=>readAbsoluteElevation(t)!==readAbsoluteElevation(source));
  const result={updates:[],moves:[],ids:targets.map(t=>t.id)};
  const validate=list=>{
    const actor=list.find(i=>i.id===source.id);
    if (!actor || actor.position.x!==source.position.x || actor.position.y!==source.position.y ||
        endsInside(list,{...source,position},dpi,readAbsoluteElevation))
      throw new Error("Partenza o destinazione cambiata. Riprova.");
  };
  validate(items);
  if (!targets.length) return result;
  const response=await askGame(api,{actorId:source.id,targetIds:result.ids,ask,title:"Implosione Distorcente",
    subject:"TS Forza"+(dc?" CD "+dc:"")+" · seleziona chi ha fallito entro 9 m dalla partenza. Gli altri subiscono metà danni."+
      (height?" Per quote diverse regola lo spostamento al tavolo.":""),
    action:"Applica",field:{checks:targets.map(t=>({value:t.id,label:t.name || "Creatura"})),allowEmptyChecks:true,
      label:"Forza · 3d10",integer:true,min:3,max:30}});
  if (!response) throw new Error("Implosione annullata.");
  const {ids,roll}=response;
  if (!Array.isArray(ids) || new Set(ids).size!==ids.length || ids.some(id=>!result.ids.includes(id)) ||
      !Number.isInteger(roll) || roll<3 || roll>30) throw new Error("Verifica il tiro di 3d10 e i bersagli.");
  const live=await api.scene.items.getItems();
  validate(live);
  const current=creatures(live,source,distance);
  if (current.length!==targets.length || current.some(t=>!result.ids.includes(t.id)))
    throw new Error("Sono cambiate le creature entro 9 m. Riprova.");
  result.updates=current.flatMap(t=>damage(t,ids.includes(t.id)?roll:Math.floor(roll/2),"force",eventId));
  result.moves=implosionPulls(live,source,position,current.filter(t=>ids.includes(t.id)),dpi,eventId);
  return result;
}
