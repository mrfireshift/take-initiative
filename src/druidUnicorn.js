import { ID } from "./constants.js";
import { constellation } from "./druidStars.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { STARRY, spiritStay, UNICORN_SPIRIT } from "./druidOptions.js";
import { inSpiritAura } from "./druidSpiritAura.js";
import { isSpellSlotPool } from "./spellSlotCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};

// A new cast must spend a slot and actually restore HP. Later ticks, berries and
// temporary HP do not count. The original patient need not be inside the aura.
function sourceOf(caster,entries,operations,round) {
  if (!caster || !operations?.some(op=>op?.type==="class-feature:adjust-resource" &&
      op.sourceId===caster.id && op.adjustment?.delta===-1 && isSpellSlotPool(op.pool))) return null;
  if (!entries.some(e=>e.change?.mode===QUICK_HP_MODES.HEAL && e.change.hpDelta>0)) return null;
  const {conditions,initiativeCard}=meta(caster);
  const level=initiativeCard?.characterBuild?.find(c=>c.classId==="druido")?.level;
  if (!Number.isInteger(level) || level<2) return null;
  if (constellation(caster,round)?.choiceId==="calice" && getEnabledClassFeatures(initiativeCard).some(f=>f.id===STARRY))
    return {dice:level>=10?2:1,mod:abilityModifier(initiativeCard.abilityModifiers,"wis")};
  const spirit=spiritStay(conditions);
  if (spirit?.element!=="unicorno" || !getEnabledClassFeatures(initiativeCard).some(f=>f.id===UNICORN_SPIRIT)) return null;
  return {spirit,amount:level};
}

function recipients(includes,items,entries) {
  const result=[];
  for (const item of items) {
    if (item.layer!=="CHARACTER" || item.attachedTo) continue;
    const {hp,hpMax,conditions}=meta(item);
    const change=entries.find(e=>e.item.id===item.id)?.change;
    const current=change?.afterHP ?? hp, max=change?.hpMax ?? hpMax;
    if (!Number.isFinite(current) || !Number.isFinite(max) || current>=max ||
        hasEffectiveCondition(conditions?.instances ?? conditions,"Morto") || !includes(item)) continue;
    if (change?.mode===QUICK_HP_MODES.DAMAGE && current<=0) continue;
    result.push({item,current,max});
  }
  return result;
}

async function chaliceChoice(caster,source,options,request,ask) {
  const {dice,mod}=source;
  const field={recipients:options,integer:true,min:mod===null?0:dice,max:mod===null?8*dice+10:8*dice,
    label:mod===null?"PF da recuperare, inclusa Saggezza":"Tiro di "+dice+"d8"};
  const subject=mod===null?"":("Saggezza "+(mod>=0?"+":"")+mod);
  const choice=await ask({...request,title:"Calice",subject,field});
  if (choice===false) return null;
  if (!options.some(o=>o.value===choice?.id) || !Number.isInteger(choice?.roll) || choice.roll<field.min || choice.roll>field.max)
    throw Object.assign(new Error("Calice · scelta annullata o scaduta."),{code:"chalice-healing"});
  return {ids:[choice.id],amount:Math.max(0,choice.roll+(mod??0))};
}

export async function applyDruidHealing({caster,entries,operations,readItems,ask,round,readRound}) {
  if (readRound && constellation(caster)?.choiceId==="calice") round=await readRound();
  const source=sourceOf(caster,entries,operations,round);
  if (!source) return;
  const distance=source.dice && await (await import("./reactionSceneContext.js")).loadReactionSceneGrid();
  const includes=source.dice ? item=>item.id===caster.id || (distance(caster,item)??Infinity)<=9
    : item=>inSpiritAura(source.spirit,item);
  const options=recipients(includes,await readItems(),entries);
  if (!options.length) return;
  const request={actorId:caster.id,action:"Cura",alternate:"Solo incantesimo",
    targetIds:[...new Set([...entries.map(e=>e.item.id),...options.map(o=>o.item.id)])]};
  const labels=options.map(({item,current,max})=>({value:item.id,label:(item.name || "Creatura")+" · "+current+"/"+max+" PF"}));
  let {amount}=source, choice;
  if (source.dice) {
    const picked=await chaliceChoice(caster,source,labels,request,ask);
    if (!picked?.amount) return;
    amount=picked.amount;
    choice=picked.ids;
  } else {
    choice=await ask({...request,title:"Spirito Unicorno",subject:"Cura "+amount+" PF a ciascuna creatura scelta nell’aura.",
      field:{checks:labels}});
    if (choice===false) return;
    if (!Array.isArray(choice) || !choice.length || choice.some(id=>!options.some(o=>o.item.id===id)))
      throw new Error("Spirito Unicorno · scelta annullata o scaduta.");
  }
  const grant=source.dice?"chalice":"unicorn";
  for (const {item,current,max} of options) {
    if (!choice.includes(item.id)) continue;
    const entry=entries.find(e=>e.item.id===item.id);
    const before=entry?.change;
    // Keep an independent intent for shared-HP groups, including the damage of Life Transference.
    const extra=Math.min(max-current,amount);
    if (entry) {
      entry[grant]={before,amount};
      entry.change={...before,afterHP:current+extra,hpDelta:before.hpDelta+extra,delta:before.delta+extra,changed:true,
        ...(before.mode===QUICK_HP_MODES.HEAL ? {requested:before.requested+amount} : {})};
    } else {
      const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:current,hpMax:max,tempHp:meta(item).tempHp});
      entries.push({item,outcome:"healing",change,[grant]:{amount}});
    }
  }
}

export async function askUnicorn(obr,request) {
  const {askGame}=await import("./gameQuestion.js");
  return askGame(obr,request);
}
