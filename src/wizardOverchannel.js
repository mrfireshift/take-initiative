import { ID } from "./constants.js";
import { canOverchannel, overchannelPool } from "./wizardOptions.js";
import { wizardOrigin } from "./wizardSpells.js";
import { calculateQuickHPChange } from "./quickHpCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";

import { getPcAttackSpell } from "./pcAttackSpellCatalog.js";
import { spellCastDamageParts, spellSaveDamageFormula } from "./spellCastResolutionRules.js";
import { isReadiedHoldEntry } from "./reactionTrackerCore.js";

import { getSpellAreaRules } from "./spellAreaRules.js";
import { getSpellActiveResolutionActions } from "./spellActiveResolutionRules.js";

export function hasActiveSpellDamage(id) {
  return getPcAttackSpell(id)?.fromActiveSpell===true || getSpellActiveResolutionActions(id).some(action=>action.damage?.formula) ||
    getSpellAreaRules(id).some(rule=>rule.zonePolicy?.triggers?.some(t=>t.damage?.dice || t.resolutionData?.damage?.dice));
}

// At preparation the target and damage inputs are deliberately absent.
function readiedDamage(id,session) {
  return !!getPcAttackSpell(id) || hasActiveSpellDamage(id) ||
    spellCastDamageParts(id,session).length>0 || !!spellSaveDamageFormula(id,"failed",session.slotLevel);
}

// A release uses the choice on this exact hold, even if another cast has since changed the counter.
export function currentReadiedCast(caster,spell,session) {
  const instanceId=String(session?.readiedRelease?.instanceId || "").trim();
  if (!instanceId || !spell?.id) return null;
  const spells=caster?.metadata?.[ID+"/meta"]?.[ID+"/spells"];
  const entry=Array.isArray(spells) && spells.find(s=>s?.instanceId===instanceId && s.spellId===spell.id);
  if (!isReadiedHoldEntry(entry)) return null;
  const context=entry.castContext;
  if (context.slotLevel!=null && Number(context.slotLevel)!==Number(session.slotLevel)) return null;
  return context;
}

// A fresh cast with a damage roll. The school is unrestricted.
export function overchannelOffer(caster,spell,session) {
  const meta=caster?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!canOverchannel(card) || !(spell?.level>=1) || !session || session.activeActionId ||
      session.triggerRuntime || session.readiedRelease || session.monsterActionContext || session.castContext?.ritual) return null;
  if (session.castContext?.readied===true) {
    if (session.phase!=="prepare" || !readiedDamage(spell.id,session)) return null;
  } else if (session.phase!=="cast") return null;
  const level=Math.max(spell.level,Number(session.slotLevel)||0);
  if (!Number.isInteger(level) || level>5) return null;
  const origin=wizardOrigin(card,spell.id);
  if (!origin) return null;
  const uses=meta.classFeatureState?.resources?.[overchannelPool.id]?.current ?? 0;
  return {id:spell.id,casterId:caster.id,level,uses,max:true,dice:uses ? (uses+1)*level : 0,uncertain:origin.uncertain};
}

export function planOverchannel(caster,spell,session,choice,roll,eventId) {
  return resolveOverchannel(caster,spell,session,choice,roll,eventId).operations;
}

export function resolveOverchannel(caster,spell,session,choice,roll,eventId) {
  const offer=overchannelOffer(caster,spell,session);
  if (!offer || !choice || ["id","level","uses","casterId","uncertain"].some(k=>choice[k]!==offer[k]))
    throw new Error("Saturazione Magica è cambiata. Verifica il lancio.");
  const meta=caster.metadata[ID+"/meta"];
  const {characterBuild}=meta.initiativeCard;
  const operations=[{type:"class-feature:adjust-resource",operationId:"overchannel:"+eventId,
    sourceId:caster.id,pool:overchannelPool,characterBuild,expectedUses:offer.uses,adjustment:{current:offer.uses+1}}];
  if (!offer.dice) return {operations};
  const value=Number(roll);
  if (!Number.isInteger(value) || value<offer.dice || value>offer.dice*12)
    throw new Error("Verifica il totale di "+offer.dice+"d12.");
  if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw new Error("Verifica i PF del Mago.");
  // The backlash ignores resistance and immunity, but temporary hit points still absorb damage.
  const change=calculateQuickHPChange({value,mode:"damage",hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,
    deathSaveDamage:takesDeathSaveDamage(meta)});
  if (change.changed) operations.push({type:"hp:set",overchannel:true,updates:[{itemId:caster.id,hp:change.afterHP,hpMax:change.hpMax,
    tempHp:change.afterTempHp,hpIntent:{mode:"damage",amount:value,eventId:"overchannel:"+eventId},
    expectedHP:{present:true,value:meta.hp},expectedHPMax:{present:true,value:meta.hpMax}}]});
  return {operations,change};
}
