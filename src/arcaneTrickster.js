import { ID } from "./constants.js";
const sub="ladro-mistificatore-arcano-";
export const HAND=sub+"gioco-di-prestigio-della-mano-magica";
export const TRICK=sub+"ingannatore-versatile";
export const AMBUSH=sub+"imboscata-magica";
export const AMBUSH_NOTE="Imboscata Magica · svantaggio ai TS contro l’incantesimo indicato in questo turno";

function sources(item,id) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  const list=conditions?.instances ?? conditions;
  return Array.isArray(list)?list.filter(c=>c?.active!==false && c?.effectId===id && c.sourceId).map(c=>c.sourceId):[];
}
export const ambushSources=item=>sources(item,AMBUSH);
export const distracted=(target,source)=>!!source?.id && sources(target,TRICK).includes(source.id);
