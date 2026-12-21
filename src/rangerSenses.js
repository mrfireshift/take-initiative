import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { hiddenPills } from "./attackAdvantagePillsCore.js";

export const FERAL="ranger-sensi-ferini";
const meta=item=>item?.metadata?.[ID+"/meta"];
const conditions=item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions;
export function feralSenses(source) {
  const card=meta(source)?.initiativeCard;
  return !!card?.characterBuild?.some?.(c=>c.classId==="ranger" && c.level>=18) &&
    (!card.classFeaturesConfigured || !!card.enabledClassFeatureIds?.includes(FERAL));
}

export function detectsInvisible(source,target,distance) {
  if (!feralSenses(source) || !distance || !source.position || !target?.position || target.id===source.id
    || hiddenPills(target).length || !hasEffectiveCondition(conditions(target),"Invisibile")
    || ["Accecato","Assordato"].some(name=>hasEffectiveCondition(conditions(source),name))) return false;
  const meters=distance(source,target);
  return Number.isFinite(meters) && meters>=0 && meters<=9;
}

// Local report only. The ranger learns a position, not a name or the contents of the stat block.
export function invisibleLocations(source,items,distance,dpi,elevation) {
  if (!source?.position || !(dpi>0)) return [];
  const cells=n=>(Math.round(Math.abs(n)*10/dpi)/10).toLocaleString("it");
  const level=elevation(source);
  return items.filter(t=>t.layer==="CHARACTER" && !t.attachedTo && detectsInvisible(source,t,distance))
    .map(t=>{
      const dx=t.position.x-source.position.x,dy=t.position.y-source.position.y,dz=elevation(t)-level;
      const directions=[dx && cells(dx)+(dx>0?" a destra":" a sinistra"),dy && cells(dy)+(dy>0?" in basso":" in alto")].filter(Boolean);
      return (directions.join(", ") || "stessa posizione")+(dz>0?" · sopra":dz<0?" · sotto":"");
    });
}
