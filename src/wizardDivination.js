import { EXPERT_DIVINATION } from "./wizardOptions.js";
import { magicSchool } from "./barbarianWild.js";
import { isSpellSlotPool, SPELL_SLOT_RESOURCE_POOLS, spellSlotStatus } from "./spellSlotCore.js";
import { spellSlotLabel } from "./spellSlotSpendCore.js";

// Check the slot that will actually be spent. This includes Pact Magic, not a free cast,
// an Arcanum, a charge, a spell point or the release of a readied spell.
export function divinationCost(meta,spell,cost,selected="") {
  const card=meta?.initiativeCard;
  const key=isSpellSlotPool(cost?.operation?.pool) ? "operation" : "slotOperation";
  const payment=cost?.[key];
  const unchanged=()=>{
    if (selected) throw new Error("Lo slot da recuperare non è più disponibile.");
    return cost;
  };
  if (!spell || cost?.exhausted || !isSpellSlotPool(payment?.pool) || payment.adjustment?.delta!==-1 ||
      !card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-divinazione" && c.level>=6) ||
      (card.classFeaturesConfigured===true && !card.enabledClassFeatureIds?.includes(EXPERT_DIVINATION)) ||
      magicSchool(spell)!=="Divinazione") return unchanged();
  const slots=spellSlotStatus(card.characterBuild,meta.classFeatureState?.resources);
  const spent=slots.find(row=>row.poolId===payment.pool.id);
  if (!spent?.current || spent.level<2) return unchanged();
  const missing=slots.filter(row=>row.current<row.maximum && row.level<spent.level && row.level<=5);
  if (!missing.length) return unchanged();
  if (!selected && missing.length>1) {
    const options=missing.sort((a,b)=>b.level-a.level).map(row=>({
      value:row.poolId,label:(row.pact?"Patto · ":"")+row.level+"° livello · "+row.current+"/"+row.maximum,
    }));
    return {question:{title:"Divinazione Esperta",action:"Recupera",field:{label:"Slot da recuperare",value:options[0].value,options}}};
  }
  const row=selected ? missing.find(r=>r.poolId===selected) : missing[0];
  if (!row) return unchanged();
  const pool=SPELL_SLOT_RESOURCE_POOLS.find(p=>p.id===row.poolId);
  return {...cost,[key]:{...payment,requireAvailable:true},
    recovery:{type:"class-feature:adjust-resource",sourceId:payment.sourceId,operationId:payment.operationId+":divination",
      characterBuild:card.characterBuild,pool,adjustment:{delta:1},requireSpentSlot:true},
    spent:[cost.spent,"recuperato "+spellSlotLabel(row)].filter(Boolean).join(" · ")};
}

export async function resolveDivination(meta,spell,cost,ask) {
  const plan=divinationCost(meta,spell,cost);
  if (!plan?.question) return plan;
  const answer=await ask(plan.question);
  return answer ? divinationCost(meta,spell,cost,answer) : null;
}
