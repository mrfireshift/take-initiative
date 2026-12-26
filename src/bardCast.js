import { ID } from "./constants.js";
import { battleCastRecorded, warMagicTurn } from "./monkTurn.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

// For a cast through the panel, including single effects and record-only casts.
// The attack console and the area command use the same turn plan directly.
export function bardCastPatch(caster,state,spell,context={}) {
  if (!caster || !spell || context.readied || context.ritual || context.innate ||
      (context.actionId && !context.actionId.startsWith("book:")) || context.phase==="resolve") return null;
  const meta=caster.metadata?.[ID+"/meta"];
  if (!meta?.initiativeCard?.characterBuild?.some(c=>c.classId==="bardo" && c.level>=14)) return null;
  const next=warMagicTurn(caster,state,spell);
  if (!battleCastRecorded(next)) return null;
  return {patch:{id:caster.id,fields:{
    initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")},
    pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),value:{...meta.pcAttackState,version:1,monkTurn:next}},
  }},checks:["round","current","order"].map(field=>({key:ID+"/state",field,value:state[field]}))};
}
