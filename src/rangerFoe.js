import { ID } from "./constants.js";
import { FOE, foePool } from "./rangerOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classFeatureResourceEntries,planClassFeatureResourceAdjustment } from "./classFeatureCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { spellLifecycleOperations } from "./spellLifecycleOperationsCore.js";
import { rageCastingBlock } from "./barbarianRage.js";

const key=ID+"/meta",conc=ID+"/concentration",spells=ID+"/spells";
const pools=new Map([[foePool.id,foePool]]);
const hits=outcome=>outcome==="hit" || outcome==="critical";
export function foeView(source,target,state,choice=null) {
  const meta=source?.metadata?.[key],card=meta?.initiativeCard;
  if (!target?.id || !source?.id || source.id===target.id || !card?.classFeaturesConfigured ||
      !card.enabledClassFeatureIds?.includes(FOE)) return {};
  const feature=getEnabledClassFeatures(card).find(f=>f.id===FOE);
  if (!feature) return {};
  const level=card.characterBuild.find(c=>c.classId==="ranger").level;
  const entries=Object.values(meta[conc] || {}).filter(Boolean);
  const old=entries.find(e=>e.spellId===FOE && e.targets?.includes(target.id) && e.instanceId);
  const active=!!old && !!target.metadata?.[key]?.[spells]?.some?.(s=>
    s.instanceId===old.instanceId && s.spellId===FOE && s.casterId===source.id);
  const turnKey=currentInitiativeTurnKey(state) || "";
  const [pool]=classFeatureResourceEntries(meta.classFeatureState,[feature],pools,card.characterBuild);
  const reason=rageCastingBlock(meta) ? "L’Ira impedisce la concentrazione."
    : !(pool.current>0) ? "Usi esauriti." : "";
  const next=active || reason ? null : {targetId:target.id,turnKey,
    concentration:JSON.stringify(entries.map(e=>[e.instanceId,e.name,e.spellId]).sort())};
  const marking=!!next && choice?.targetId===target.id && choice.turnKey===turnKey && choice.concentration===next.concentration;
  const spent=turnKey && meta.pcAttackState?.riderUses?.some?.(r=>r.turnKey===turnKey && r.riderId===FOE);
  const own=!turnKey || initiativeTurnCreatureId(state)===source.id;
  return {active,marking,choice:next,reason,remaining:pool.current,previous:entries.map(e=>e.name).join(", "),
    faces:level>=14?8:level>=6?6:4,bonus:!!(own && !spent && (marking || active))};
}

export function foeChoiceError(view,choice,outcome,roll) {
  if (!choice) return "";
  if (!roll || !hits(outcome)) return "Avversario Prescelto richiede un tiro per colpire riuscito.";
  return view.marking ? "" : view.reason || "Verifica bersaglio, turno e concentrazione di Avversario Prescelto.";
}
export function foeDamageError(view,outcome,riders,roll=true) {
  const rider=riders.find(r=>r?.id===FOE);
  if (!view.bonus || !hits(outcome) || !roll) return rider?"Danno di Avversario Prescelto non disponibile.":"";
  const count=outcome==="critical" ? 2 : 1, total=Number(rider?.amount);
  return Number.isInteger(total) && total>=count && total<=count*view.faces
    ? "" : "Avversario Prescelto · indica il totale di "+count+"d"+view.faces+".";
}
export function foeOption(view,types) {
  return view.bonus && types.length ? [{id:FOE,label:foePool.name,available:true,mandatory:true,
    dice:"1d"+view.faces,types:types.slice(0,1),limit:{per:"own-turn"}}] : [];
}

export function spendFoe(state,card) {
  return planClassFeatureResourceAdjustment(state,foePool,card.characterBuild,{delta:-1},card.abilityModifiers).state;
}

// Use the existing concentration lifecycle. The mark is not a cast and costs no slot.
export function foeOperations(source,target,instanceId,appliedAt) {
  return spellLifecycleOperations({casterId:source.id,targetIds:[target.id],name:foePool.name,
    spellId:FOE,instanceId:FOE+":"+instanceId,concentration:true,turns:10,appliedAt});
}
export function foeGuards(source,target,snapshot) {
  return [[source,conc],[target,spells]].map(([item,field])=>({id:item.id,
    fields:{[field]:{mode:"assert",expected:snapshot(item.metadata[key],field)}}}));
}
