import { directed } from "./spellDirection.js";
import { handScore } from "./catalogueHandScore.js";

const poses = new Map(handScore.phases.map(p=>[p.rule,p]));
const pairs = { invoca:"vigile", pugno:"urto", critico:"critico", afferra:"presa", stritola:"presa", interponi:"riparo" };
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function handLayers({ cue,center,target,size=1,dpi,handId,targetId,rotation=0 }) {
  if (!handId || !point(center) || !Number.isFinite(dpi) || !(dpi>0) || !poses.has(cue)) return [];
  const facing = point(target) && (target.x!==center.x || target.y!==center.y)
    ? Math.atan2(target.y-center.y,target.x-center.x)*180/Math.PI : rotation;
  const suffix = size>=3 ? "3" : size>=2 ? "2" : "";
  const result=[];
  function append(name,at) {
    const keyed = ["afferra","presa","stritola","sfugge","lascia","fallita"].includes(name);
    const p = poses.get(name+(keyed?suffix:""));
    const impact = p.anchor==="t";
    if (impact && (!targetId || !point(target))) return;
    const persistent = p.phase==="loop";
    result.push({
      effectId:p.id, effect:directed.effects[p.id], kind:"circle", radius:dpi/2, scale:1,
      delay:at*1000/30, persistent, oneShot:!persistent, layer:"ATTACHMENT", ownScale:true,
      anchor:"target", attachedTo:"target", targetId:impact?targetId:handId,
      center:impact?target:center, rotation:facing,
      ...(impact ? {struck:[targetId]} : {pose:"replace"}),
      ...(targetId && targetId!==handId && point(target) ? {handSubject:targetId} : {}),
    });
  }
  append(cue==="critico"?"pugno":cue,0);
  if (pairs[cue]) append(pairs[cue],cue==="critico" || cue==="pugno" ? 14 : poses.get(cue).frames);
  return result;
}
