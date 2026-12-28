import { circleOfMortality } from "./clericGrave.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";
import { spellCastHealingDice } from "./spellTemporaryHpRules.js";
import { spellCastHealingFormula } from "./spellCastResolutionRules.js";

const life="chierico-dominio-della-vita-";
export const DISCIPLE=life+"discepolo-della-vita";
export const HEALER=life+"guaritore-benedetto";
export const SUPREME=life+"guarigione-suprema";

export function lifeDomain(card) {
  if (!card?.characterBuild?.some(c=>c.subclassId==="chierico-dominio-della-vita")) return null;
  const ids=new Set(getEnabledClassFeatures(card).map(f=>f.id));
  return {disciple:ids.has(DISCIPLE),healer:ids.has(HEALER),supreme:ids.has(SUPREME)};
}

// The normal field remains the physical total, including the caster's modifier.
// Known dice are maximized in the formula. Neither a spellcasting ability nor an extra item bonus is assumed.
const minimum={ "healing-word":1,"cure-wounds":1,"prayer-of-healing":2,"mass-healing-word":3,"mass-cure-wounds":5,
  "xanathar-trasferimento-di-vita":3,"xanathar-debilitazione":5,"vampiric-touch":3,regenerate:7,heal:6,"mass-heal":9,"phb2014-parola-del-potere-guarire":9 };
export function lifeCast(features,id,slot) {
  if (!features || !Object.hasOwn(minimum,id)) return null;
  const level=Math.min(9,Math.max(minimum[id],Math.trunc(Number(slot)) || 0));
  const formula=spellCastHealingDice(id) || spellCastHealingFormula(id,level);
  const max=formula && features.supreme ? formula.replace(/(\d+)d(\d+)/gi,(_,n,d)=>String(Number(n)*Number(d))) : "";
  const bonus=features.disciple ? 2+level : 0;
  const self=features.healer ? 2+level : 0;
  return {bonus,self,max,formula};
}

// The berry or the later bonus action heals now. Neither is another casting.
export function lifeRepeat(card,id,slot,hp=null) {
  if (hp===0 && id==="phb2014-aura-di-vitalita" && circleOfMortality(card)) return {bonus:0,fixed:12};
  const features=lifeDomain(card);
  const berry=id==="goodberry";
  if (!features || (!berry && id!=="phb2014-aura-di-vitalita")) return null;
  const level=Math.min(9,Math.max(berry?1:3,Math.trunc(Number(slot)) || 0));
  const bonus=features.disciple ? 2+level : 0;
  const fixed=berry && bonus ? 1 : !berry && features.supreme ? 12 : null;
  return bonus || fixed ? {bonus,fixed} : null;
}

// A turn or an entry into the spirit's area is a new heal, never a new cast.
export function lifeReminderSpell(resolution) {
  if (resolution?.mode!=="manual-heal" || resolution.activation?.resolutionData?.temporaryHp) return "";
  if (resolution.effect?.spellId==="regenerate") return "regenerate";
  return ["phb2014-aura-di-vita","xanathar-spirito-guaritore"].includes(resolution.activation?.spellId) ? resolution.activation.spellId : "";
}

export function lifeReminder(card,resolution,hp=null) {
  const id=lifeReminderSpell(resolution);
  if (hp===0 && id==="xanathar-spirito-guaritore" && circleOfMortality(card)) {
    const level=Math.min(9,Math.max(2,Math.trunc(Number(resolution.slotLevel)) || 0));
    return {bonus:0,fixed:6*(level-1)};
  }
  const features=id && lifeDomain(card);
  if (!features) return null;
  const spirit=id==="xanathar-spirito-guaritore";
  const level=Math.min(9,Math.max(spirit?2:id==="regenerate"?7:4,Math.trunc(Number(resolution.slotLevel)) || 0));
  const bonus=features.disciple ? 2+level : 0;
  const fixed=spirit && features.supreme ? 6*(level-1) : null;
  return bonus || fixed ? {bonus,fixed} : null;
}

// The roll is damage. Supreme Healing never changes it, and the caster only heals itself.
export function drainBonus(card,id,slot) {
  if (id!=="xanathar-debilitazione" && id!=="vampiric-touch") return 0;
  return lifeCast(lifeDomain(card),id,slot)?.bonus || 0;
}

export function healingLabel(base,cast) {
  if (!cast?.formula) return base;
  return "Cura · "+(cast.max || cast.formula)+(cast.bonus?" · +"+cast.bonus+" automatici":"");
}

export function healed(meta,amount) {
  return calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
}

// Circle of Mortality changes only rolled spell healing. Read HP again when the cast resolves.
export function graveHealing(enabled,id,slot,targets) {
  if (!enabled || !targets.some(t=>t.hp===0)) return null;
  const cast=lifeCast({supreme:true},id,slot);
  if (!cast?.max || cast.formula===cast.max) return null;
  return {max:cast.max,mixed:targets.some(t=>t.hp>0)};
}

export function applyGraveHealing(entries,metaOf,total) {
  if (!Number.isInteger(total) || total<0) return false;
  for (const entry of entries) {
    const meta=metaOf(entry.item);
    if (meta.hp!==0 || entry.change?.mode!==QUICK_HP_MODES.HEAL) continue;
    entry.change={...entry.change,...healed({...meta,hpMax:entry.change.hpMax},total)};
  }
  return true;
}

export function applyLifeCast(entries,caster,metaOf,cast) {
  if (!cast || !caster) return;
  let other=false;
  for (const entry of entries) {
    const {change,item}=entry;
    if (change?.mode!==QUICK_HP_MODES.HEAL || change.requested<=0) continue;
    if (cast.bonus) {
      const updated=healed({...metaOf(item),hpMax:change.hpMax},change.requested+cast.bonus);
      entry.change={...change,...updated,changed:updated.changed || change.changed};
    }
    if (caster.id!==item.id && entry.change.delta>0) other=true;
  }
  if (!other || !cast.self) return;
  const meta=metaOf(caster);
  if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax)) return;
  const own=entries.find(e=>e.item.id===caster.id);
  if (own && own.change.mode!==QUICK_HP_MODES.HEAL) return;
  const change=healed({...meta,hpMax:own?.change.hpMax ?? meta.hpMax},(own?.change.requested || 0)+cast.self);
  if (!change.changed) return;
  if (own) own.change={...own.change,...change};
  else {
    entries.push({item:caster,outcome:"healing",change});
    return caster.id;
  }
}

export function previewLifeCast(preview,candidates,casterId,cast,graveTotal=null) {
  if ((!cast && graveTotal===null) || !preview.valid || preview.mode!=="heal") return;
  const byId=new Map(candidates.map(c=>[c.key,{...c,id:c.key}]));
  const caster=byId.get(casterId);
  if (!caster) return;
  const entries=preview.targets.filter(t=>t.change && byId.has(t.key)).map(t=>({item:byId.get(t.key),change:t.change}));
  if (graveTotal!==null) applyGraveHealing(entries,item=>item,graveTotal);
  applyLifeCast(entries,caster,item=>item,cast);
  for (const {item,change} of entries) {
    let row=preview.targets.find(t=>t.key===item.key);
    if (!row) {
      row={key:item.key,label:item.label,beforeHP:item.hp,hpMax:item.hpMax,available:true,
        pendingOutcome:false,factor:change.factor,factorLabel:"Guaritore Benedetto"};
      preview.targets.push(row);
    } else if (row.change!==change) row.factorLabel="Cura · "+change.requested+" PF";
    Object.assign(row,{afterHP:change.afterHP,delta:change.delta,change});
  }
}
