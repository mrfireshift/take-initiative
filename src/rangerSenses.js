import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { tokenSensesOf } from "./tokenSensesCore.js";
import { SCOUT, deepFeature, UMBRAL, gloomFeature } from "./rangerGloom.js";
import { hiddenPills } from "./attackAdvantagePillsCore.js";

export const UA_FERAL="ranger-revised-sensi-ferini";
export const FERAL="ranger-sensi-ferini";
const meta=item=>item?.metadata?.[ID+"/meta"];
const conditions=item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions;
export function feralSenses(source) {
  const card=meta(source)?.initiativeCard;
  return !!card?.characterBuild?.some?.(c=>c.level>=18 && ["ranger","ranger-revised"].includes(c.classId)
    && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(c.classId==="ranger" ? FERAL : UA_FERAL)));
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

// The map reports light and sight, not which sense actually made sight possible.
// A monster's private block and lighting on Owlbear may be unknown to this panel.
export function umbralNote(ranger,observer,view,distance,attacking) {
  const deep=deepFeature(meta(ranger)?.initiativeCard,SCOUT);
  if (!observer || (!deep && !gloomFeature(meta(ranger)?.initiativeCard,UMBRAL)) || view?.sees==="no" ||
    view?.light==="bright" || (!deep && view?.light==="dim")) return "";
  const meters=distance && ranger.position && observer.position ? distance(ranger,observer) : null;
  const senses=tokenSensesOf(observer,undefined,{excludeBlindsense:true});
  if (Number.isFinite(meters)) {
    if (["blindsight","truesight","devilsSight"].some(key=>senses?.[key]>0 && senses[key]>=meters)) return "";
    if (senses?.darkvision && senses.darkvision<meters) return "";
  }
  if (!senses?.darkvision && !meta(observer)?.initiativeCard?.monster &&
    meta(observer)?.initiativeCard?.species?.id) return "";
  if (deep) return "Esploratore dell’Underdark · al buio o in luce fioca la scurovisione non aiuta a individuarti né impedisce di nasconderti.";
  const result=attacking?"vantaggio se vedi il bersaglio":"svantaggio al tiro";
  const where=view?.light==="dark"?"al buio":"se il Ranger è al buio";
  return "Vista dell’Ombra · "+where+", se l’osservatore usa solo la scurovisione, "+result+".";
}
