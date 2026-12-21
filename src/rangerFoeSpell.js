import { ID } from "./constants.js";
import { FOE,foePool } from "./rangerOptions.js";
import { foeGuards,foeOperations,foeView } from "./rangerFoe.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { slayerView } from "./rangerSlayer.js";

const key=ID+"/meta";
const cancelled={error:"Avversario Prescelto · lancio annullato."};

// The attack part only. For Ice Knife this is the shard, never the saving throw or the burst.
export async function spellFoe({source,target,state,command,primary,ask,instanceId,appliedAt}) {
  const outcome=command.outcomes?.attack;
  if (!ask || command.source?.kind!=="cast" || command.monsterActionContext ||
      command.hp?.mode!=="damage" || !["hit","critical"].includes(outcome)) return null;
  const field=primary?"primaryAmount":"amount";
  const result=await spellFoeBonus({source,target,state,outcome,base:Number(command.hp[field]),ask,instanceId,appliedAt});
  if (!result || result.error) return result;
  const {amount,...plan}=result;
  return {...plan,command:{...command,hp:{...command.hp,[field]:amount}},
    turnPatch(entries,warPatch) {
      const row=entries.find(e=>e.item.id===target.id);
      return result.turnPatch(primary ? row?.change?.primaryRequested : row?.change?.requested,warPatch);
    }};
}

export async function spellFoeBonus({source,target,state,outcome,base,ask,instanceId,appliedAt,warning=""}) {
  let view=foeView(source,target,state);
  if (!view.choice && !view.active) return null;
  const title=foePool.name,who=target.name || "Bersaglio",meta=source.metadata[key];
  const question=q=>ask({title,targetIds:[target.id],...q});
  if (!view.active) {
    const use=await question({subject:who+" · "+view.remaining+" usi. "+(view.previous
      ? "Il marchio sostituisce la concentrazione su "+view.previous+".":"Concentrazione fino a un minuto.")+warning,
      action:"Marca",alternate:"Non usare"});
    if (use==null) return cancelled;
    if (!use) return null;
    view=foeView(source,target,state,view.choice);
  }
  let damage=0,slayer=0;
  if (view.bonus && base>0) {
    const count=outcome==="critical"?2:1;
    const value=await question({subject:who+" · danno del colpo "+base,action:"Aggiungi",
      field:{label:"Totale di "+count+"d"+view.faces,integer:true,min:count,max:count*view.faces}});
    if (!Number.isInteger(Number(value)) || Number(value)<count || Number(value)>count*view.faces) return cancelled;
    damage=Number(value);
  }
  const finish=slayerView(source,target,state,view.marking);
  if (base>0 && finish.bonus>0) {
    const use=await question({title:"Sterminatore di Nemici",subject:who+" · +"+finish.bonus+" ai danni",
      action:"Applica",alternate:"Non usare"});
    if (use==null) return cancelled;
    if (use) slayer=finish.bonus;
  }
  if (!view.marking && !damage && !slayer) return null;
  const operations=view.marking ? [
    {type:"class-feature:adjust-resource",operationId:FOE+":"+instanceId,sourceId:source.id,
      characterBuild:meta.initiativeCard.characterBuild,pool:foePool,adjustment:{delta:-1},requireAvailable:true},
    ...foeOperations(source,target,instanceId,appliedAt),
  ] : [];
  const guards=foeGuards(source,target,bossMetadataSnapshot);
  guards.push({id:source.id,fields:{initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")},
    classFeatureState:{mode:"assert",expected:bossMetadataSnapshot(meta,"classFeatureState")}}});
  const turnKey=currentInitiativeTurnKey(state);
  return {amount:base+damage+slayer,operations,guards,
    record:{targetId:target.id,marking:view.marking,damage,slayer},
    turnChecks:turnKey?["round","current","order"].map(field=>({key:ID+"/state",field,value:state[field]})):[],
    // Merge with War Magic's change, if any. An immune target leaves the damage die available.
    turnPatch(dealt,warPatch) {
      const used=damage && dealt>0;
      if (!turnKey || (!used && !slayer)) return warPatch;
      const prev=warPatch?.fields.pcAttackState.value || meta.pcAttackState || {};
      const riderUses=(prev.riderUses || []).filter(r=>r.turnKey===turnKey);
      if (used) riderUses.push({turnKey,riderId:FOE});
      const monkTurn=prev.monkTurn?.turnKey===turnKey?prev.monkTurn:{turnKey,attacks:0};
      return {id:source.id,fields:{pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),
        value:{...prev,version:1,riderUses,...(slayer?{monkTurn:{...monkTurn,foeSlayer:true}}:{})}}}};
    }};
}
