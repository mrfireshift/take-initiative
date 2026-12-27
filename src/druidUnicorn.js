import { ID } from "./constants.js";
import { spiritStay, UNICORN_SPIRIT } from "./druidOptions.js";
import { inSpiritAura } from "./druidSpiritAura.js";
import { isSpellSlotPool } from "./spellSlotCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};

// A new cast must spend a slot and actually restore HP. Later ticks, berries and
// temporary HP do not count. The original patient need not be inside the aura.
function sourceOf(caster,entries,operations) {
  const {conditions,initiativeCard}=meta(caster);
  const spirit=spiritStay(conditions);
  if (spirit?.element!=="unicorno" || !operations?.some(op=>op?.type==="class-feature:adjust-resource" &&
      op.sourceId===caster.id && op.adjustment?.delta===-1 && isSpellSlotPool(op.pool))) return null;
  if (!entries.some(e=>e.change?.mode===QUICK_HP_MODES.HEAL && e.change.hpDelta>0)) return null;
  const amount=initiativeCard?.characterBuild?.find(c=>c.classId==="druido")?.level;
  if (!Number.isInteger(amount) || amount<2 || !getEnabledClassFeatures(initiativeCard).some(f=>f.id===UNICORN_SPIRIT)) return null;
  return {spirit,amount};
}

function recipients(source,items,entries) {
  const result=[];
  for (const item of items) {
    if (item.layer!=="CHARACTER" || item.attachedTo) continue;
    const {hp,hpMax,conditions}=meta(item);
    const change=entries.find(e=>e.item.id===item.id)?.change;
    const current=change?.afterHP ?? hp, max=change?.hpMax ?? hpMax;
    if (!Number.isFinite(current) || !Number.isFinite(max) || current>=max ||
        hasEffectiveCondition(conditions?.instances ?? conditions,"Morto") || !inSpiritAura(source.spirit,item)) continue;
    if (change?.mode===QUICK_HP_MODES.DAMAGE && current<=0) continue;
    result.push({item,current,max});
  }
  return result;
}

export async function applyUnicorn({caster,entries,operations,readItems,ask}) {
  const source=sourceOf(caster,entries,operations);
  if (!source) return;
  const options=recipients(source,await readItems(),entries);
  if (!options.length) return;
  const {amount}=source;
  const request={actorId:caster.id,title:"Spirito Unicorno",subject:"Cura "+amount+" PF a ciascuna creatura scelta nell’aura.",
    action:"Cura",alternate:"Solo incantesimo",
    targetIds:[...new Set([...entries.map(e=>e.item.id),...options.map(o=>o.item.id)])],
    field:{checks:options.map(({item,current,max})=>({value:item.id,label:(item.name || "Creatura")+" · "+current+"/"+max+" PF"}))}};
  const choice=await ask(request);
  if (choice===false) return;
  if (!Array.isArray(choice) || !choice.length || choice.some(id=>!options.some(o=>o.item.id===id)))
    throw new Error("Spirito Unicorno · scelta annullata o scaduta.");
  for (const {item,current,max} of options) {
    if (!choice.includes(item.id)) continue;
    const entry=entries.find(e=>e.item.id===item.id);
    const before=entry?.change;
    // Keep an independent intent for shared-HP groups, including the damage of Life Transference.
    const extra=Math.min(max-current,amount);
    if (entry) {
      entry.unicorn={before,amount};
      entry.change={...before,afterHP:current+extra,hpDelta:before.hpDelta+extra,delta:before.delta+extra,changed:true,
        ...(before.mode===QUICK_HP_MODES.HEAL ? {requested:before.requested+amount} : {})};
    } else {
      const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:current,hpMax:max,tempHp:meta(item).tempHp});
      entries.push({item,outcome:"healing",change,unicorn:{amount}});
    }
  }
}

export async function askUnicorn(obr,request) {
  const {askGame}=await import("./gameQuestion.js");
  return askGame(obr,request);
}
