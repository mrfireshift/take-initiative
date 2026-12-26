import { ID } from "./constants.js";
import { activeTransformation, challengeRatingLabel, challengeRatingValue } from "./transformationFormsCore.js";
import { oathTargetType } from "./paladinTurning.js";
import { resolveSharedHpGroup } from "./sharedHpCore.js";
import { companionView } from "./rangerCompanion.js";
import { destroyLimit } from "./clericOptions.js";

export const undeadGuards=["initiativeCard","conditions","attitude","creatureType","creatureTypeName",
  "creatureTypeLabel","challengeRating","sharedHpSourceId","hp","hpMax","tempHp"];

// A failed physical save is reported by the GM. A missing GS never implies a weak creature.
export async function inspectFailures(api,card,ids,turnKey,snapshots) {
  if (await api.player.getRole()!=="GM") throw new Error("Conferma i fallimenti come GM.");
  const limit=destroyLimit(card);
  if (!limit || !ids.length) throw new Error("Verifica il livello e seleziona i fallimenti.");
  const scene=await api.scene.items.getItems();
  const rows=await Promise.all([...ids].sort().map(async id=>{
    const group=resolveSharedHpGroup(scene,id);
    const item=group.source;
    if (!item || group.memberIds.length!==1) throw new Error("Risolvi separatamente i non morti con PF condivisi.");
    const meta=item.metadata?.[ID+"/meta"] || {};
    snapshots?.set(id,meta);
    const monster=meta.initiativeCard?.monster;
    const manual=meta.attitude==="pc" || meta.initiativeCard?.characterBuild?.length ||
      activeTransformation(meta) || !Number.isFinite(meta.hp) || meta.hp<=0 || !(meta.hpMax>0);
    const cr=manual?null:challengeRatingValue(monster?.cr ?? meta.challengeRating ??
      (await companionView(item,api))?.header?.find(row=>row.label==="Challenge")?.text?.split(" ")[0]);
    const name=item.name || item.text?.plainText || id;
    const known=cr!==null && !!oathTargetType(item);
    const outcome=manual || (cr!==null && cr>limit) ? "turn" : known ? "destroy" : "ask";
    return {id,name,cr,outcome,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,manual:!!manual};
  }));
  const threshold=challengeRatingLabel(limit);
  const label=rows.map(r=>r.name+(r.cr===null?"":" (GS "+challengeRatingLabel(r.cr)+")")+" · "+
    (r.outcome==="destroy"?"distrutto":r.manual?"scacciato, distruzione al tavolo":r.outcome==="ask"?"verifica":"scacciato")).join(". ");
  return {turnUndead:true,turnKey,limit,rows,label,choices:rows.flatMap((r,i)=>r.outcome==="ask"?
    [{id:"destroy"+i,type:"checkbox",label:"Distruggi "+r.name+" · non morto con GS ≤ "+threshold}]:[])};
}

export function destructionIds(live,confirmation) {
  const {preview,values}=confirmation;
  if (!preview?.turnUndead || preview.turnKey!==live.turnKey || live.limit!==preview.limit ||
    JSON.stringify(live.rows)!==JSON.stringify(preview.rows))
    throw new Error("Turno o bersagli cambiati. Ripeti la verifica.");
  return live.rows.flatMap((r,i)=>r.outcome==="destroy" || (r.outcome==="ask" && values?.["destroy"+i]===true) ? [r.id] : []);
}
