// Species traits that change hit points: Relentless Endurance, Healing Hands, the temporary hit points of Adrenaline
// Rush, Hungry Jaws and Shifting, and the reactions that reduce the damage just taken (Stone's Endurance, Hadozee
// Dodge). The amounts come from the sheet (level, proficiency bonus, Constitution); the plans say what the HP write is.
// Texts of the 2014 books: Player's Handbook, Volo, Eberron, Mostri del Multiverso, Spelljammer.
// HP stay on the canonical fields, the temporary hit points in meta.tempHp (quickHpCore.js).
// Pure: no SDK, DOM or runtime state.
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPStateOf } from "./quickHpCore.js";
import { DEATH_SAVE_DEAD_CONDITION, readDeathSaves } from "./deathSaveCore.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { reactionBlocked } from "./reactionTrackerCore.js";
import { resolveZeroHPUnconsciousAction } from "./hpConditionRulesCore.js";

export const SPECIES_HP_TRAIT_KINDS = Object.freeze({
  RELENTLESS: "relentless",
  HEAL: "heal",
  TEMP: "temp",
  SHIFT: "shift",
  REDUCE: "reduce",
});

const AMOUNT_LABELS = Object.freeze({
  level: "pari al livello",
  pb: "pari al bonus di competenza",
  "2pb": "pari al doppio del bonus di competenza",
  "con-min1": "pari alla Costituzione (minimo 1)",
  "level-con-min1": "pari a livello + Costituzione (minimo 1)",
});

function cardLevel(card) {
  return totalCharacterLevel(card?.characterBuild);
}

function cardProficiency(card) {
  return proficiencyBonusForLevel(cardLevel(card));
}

// A fixed amount read from the sheet: null when the level or the Constitution modifier is missing.
export function speciesHpTraitAmount(amount, card = {}) {
  const level = cardLevel(card);
  const proficiency = cardProficiency(card);
  const con = abilityModifier(card?.abilityModifiers, "con");
  if (amount === "level") return level > 0 ? level : null;
  if (amount === "pb") return proficiency;
  if (amount === "2pb") return proficiency === null ? null : 2 * proficiency;
  if (amount === "con-min1") return con === null ? null : Math.max(1, con);
  if (amount === "level-con-min1") return level > 0 && con !== null ? Math.max(1, level + con) : null;
  return null;
}

export function speciesHpTraitAmountLabel(amount) {
  return AMOUNT_LABELS[amount] || "";
}

// Whether a trait needs something from the table before its write: a roll (Healing Hands' d4s, a reduction,
// Beasthide's d6) or the bite's outcome. The others resolve from the sheet alone.
export function speciesHpTraitNeedsRoll(spec) {
  return !!spec?.dice || spec?.kind === SPECIES_HP_TRAIT_KINDS.REDUCE || !!spec?.bonusDie || spec?.onHit === true;
}

// Healing Hands of Mostri del Multiverso: a number of d4s equal to the proficiency bonus, rolled at the table. Lot F5-2
// of docs/STUDIO_TALENTI.md: or a fixed roll ("1d6": Healer's cure).
export function speciesHealDice(spec, card = {}) {
  if (spec?.dice === "pb-d4") {
    const count = cardProficiency(card);
    return count === null ? null : { count, faces: 4, min: count, max: count * 4, label: `${count}d4` };
  }
  const [, count, faces] = /^(\d+)d(\d+)$/u.exec(String(spec?.dice || "")) || [];
  return count ? { count: Number(count), faces: Number(faces), min: Number(count), max: Number(count) * Number(faces), label: `${count}d${faces}` } : null;
}

// Lot F5-2 (decision H5): a creature's maximum number of Hit Dice, for Healer's cure: a character's total level, an
// imported monster's from the dice of its hit points' formula ("8d8+16": 8); null when its sheet has neither, and the GM
// writes them.
export function speciesTargetHitDice(targetMeta = {}) {
  const card = targetMeta?.initiativeCard || {};
  const level = totalCharacterLevel(card.characterBuild);
  if (level > 0) return level;
  const count = Number(/^(\d+)d\d+/u.exec(String(card[MONSTER_PROFILE_FIELD]?.hitPoints?.formula || ""))?.[1]);
  return Number.isInteger(count) && count > 0 ? count : null;
}

// Stone's Endurance (1d12 + Constitution) and Hadozee Dodge (1d6 + proficiency): the hint shown with the roll.
export function speciesReductionHint(spec, card = {}) {
  if (spec?.kind !== SPECIES_HP_TRAIT_KINDS.REDUCE) return "";
  const bonus = spec.bonus === "pb" ? cardProficiency(card) : abilityModifier(card?.abilityModifiers, "con");
  if (bonus === null || bonus === undefined) return `${spec.die} + ${spec.bonus === "pb" ? "competenza" : "Costituzione"}`;
  return bonus === 0 ? spec.die : `${spec.die} ${bonus > 0 ? "+" : "−"} ${Math.abs(bonus)}`;
}

export function speciesActionBlocker(meta){
  return meta?.hp===0 || hasEffectiveCondition(conditionInstances(meta),"Incapacitato")
    ?"La creatura non può agire.":"";
}

export function reductionBlocker(meta,lastDamage){
  if(lastDamage?.endedSource) return "L’effetto dei PF temporanei è terminato. Annulla il danno e riducilo prima di registrarlo.";
  const pills=conditionInstances(meta);
  // Only ignore the automatic unconsciousness caused by this very hit.
  const ignored=lastDamage?.afterHP===0 && lastDamage.beforeHP>0
    ?resolveZeroHPUnconsciousAction({...meta,hp:1},pills).removeInstanceIds:[];
  if(reactionBlocked(meta.conditions) || hasEffectiveCondition(pills.filter(c=>!ignored.includes(c?.id)),"Incapacitato"))
    return "La creatura non può reagire.";
  return "";
}

export function speciesReductionRange(spec,card){
  const bonus=spec.bonus==="pb"?cardProficiency(card):abilityModifier(card?.abilityModifiers,"con");
  return bonus==null?null:{min:Math.max(1,1+bonus),max:Number(spec.die.slice(2))+bonus};
}

function snapshotHp(change, side, key="hp") {
  for(const container of [change?.[side],change?.[side+"Metadata"]]){
    if(!container || !Object.hasOwn(container,key)) continue;
    const raw=container[key];
    const value=typeof raw?.present==="boolean"?(raw.present?raw.value:key==="tempHp"?0:null):raw;
    if(value!=null && value!=="" && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

// Project only the actor's amounts and the identity needed to check the confirmation.
// A reduction is itself the latest relevant event, even when it prevented the entire hit.
export function speciesDamageReview(entries,itemId,meta={}){
  const hp=meta.hp??null,temp=meta.tempHp??0;
  const result=(entry,lastDamage=null,corrected=false)=>({
    lastDamage,corrected,revision:JSON.stringify([entry?.id || "",hp,temp,meta.hpMax,corrected,lastDamage?.amount]),
  });
  const list=Array.isArray(entries)?entries:[];
  for(let i=list.length-1;i>=0;i--){
    const entry=list[i],data=entry?.payload;
    const trait=data?.speciesTrait;
    const prevented=[data?.damageReactions,data?.reactions].some(rows=>rows?.some?.(r=>
      r.reactorId===itemId && ["stone-endurance","hadozee-dodge"].includes(r.reactionId)));
    const change=entry?.changes?.find?.(c=>c.id===itemId);
    if(prevented || (trait?.damageFrom && trait.actor?.id===itemId)){
      const after=snapshotHp(change,"after");
      const afterTemp=snapshotHp(change,"after","tempHp");
      return result(entry,null,(after==null || after===hp) && (afterTemp==null || afterTemp===temp));
    }
    if(!change) continue;
    const oldMax=snapshotHp(change,"before","hpMax"),newMax=snapshotHp(change,"after","hpMax");
    if(oldMax!==null && newMax!==null && oldMax!==newMax) return result(entry);
    const before=snapshotHp(change,"before"),after=snapshotHp(change,"after");
    const start=snapshotHp(change,"before","tempHp"),end=snapshotHp(change,"after","tempHp");
    if(before===after && start===end) continue;
    if((after!==null && hp!==null && after!==hp) || (end!==null && end!==temp)
      || (before===null)!==(after===null) || (start===null)!==(end===null)) return result(entry);
    const regular=(before??0)-(after??0),temporary=(start??0)-(end??0);
    if(regular<0 || temporary<0 || (data?.tempHp?.some?.(r=>r.id===itemId && r.mode!=="absorbed") && temporary>0))
      return result(entry);
    const lost=regular+temporary;
    const total=data?.causality?.targets?.find?.(t=>t.id===itemId)?.requestedDamage;
    const known=Number.isInteger(total) && total>=lost;
    return result(entry,{amount:after===0 && known?total:lost,beforeHP:before??hp,afterHP:after??hp,entryId:String(entry.id || ""),
      ...(after===0 && !known?{needsTotal:true}:{}),
      ...(temporary && change.beforeMetadata?.tempHpSource?.value && !meta.tempHpSource?{endedSource:true}:{}),
      ...(temporary?{beforeTempHp:start,afterTempHp:end}:{})});
  }
  return result(null);
}

export function speciesLastDamageTaken(entries = [], itemId = "", currentHp = null) {
  return itemId?speciesDamageReview(entries,itemId,{hp:currentHp}).lastDamage:null;
}

function conditionInstances(meta = {}) {
  const conditions = meta?.conditions;
  return Array.isArray(conditions) ? conditions : Array.isArray(conditions?.instances) ? conditions.instances : [];
}

export function speciesHpTargetDead(meta = {}) {
  return isDead(meta);
}

function isDead(meta = {}) {
  return conditionInstances(meta).some((instance) => String(instance?.condition || instance?.name || "").trim() === DEATH_SAVE_DEAD_CONDITION);
}

function positiveInteger(value) {
  const number = Number(value);
  return value !== "" && value !== null && value !== undefined && Number.isInteger(number) && number > 0 ? number : null;
}

function blocked(reason) {
  return { ok: false, blocker: reason };
}

// The HP write of a trait. targetMeta is the token whose HP change (the character itself, or Healing Hands' target);
// value is the roll entered at the table (Healing Hands of Mostri del Multiverso, the reduction, Beasthide's d6),
// damage the damage being reduced, hit whether Hungry Jaws' bite hit. Returns { ok, change, amount, detail, warning }
// or { ok: false, blocker }. A trait whose write changes nothing still spends its use (a missed bite). hitDice: the
// target's Hit Dice written by the GM, for a cure that adds them when its sheet has none (lot F5-2: Healer).
export function planSpeciesHpTrait({ feature, card = {}, targetMeta = {}, targetName = "", value = "", damage = "", hit = true,
  hitDice = "", lastDamage = null } = {}) {
  const spec = feature?.hpTrait;
  const name = String(feature?.name || "Tratto");
  if (!spec) return blocked(`${name}: tratto senza effetto sui PF.`);
  const hp = Number(targetMeta?.hp);
  const hpMax = Number(targetMeta?.hpMax);
  if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) return blocked(`${name}: PF del bersaglio non validi.`);
  const who = String(targetName || "").trim() || "Il bersaglio";
  if (isDead(targetMeta)) return blocked(`${name}: ${who} è morto.`);

  if (spec.kind === SPECIES_HP_TRAIT_KINDS.RELENTLESS) {
    if (hp > 0) return blocked(`${name}: vale solo a 0 PF.`);
    const tally = readDeathSaves(targetMeta);
    if (tally.successes || tally.failures || hasEffectiveCondition(conditionInstances(targetMeta),"Stabile"))
      return blocked(`${name}: vale solo nel momento in cui scendi a 0 PF, non durante i tiri contro la morte.`);
    const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: 1, hp, hpMax, tempHp: targetMeta?.tempHp });
    return { ok: true, mode: QUICK_HP_MODES.HEAL, amount: 1, change, detail: "Resta a 1 PF invece di scendere a 0" };
  }

  if (spec.kind === SPECIES_HP_TRAIT_KINDS.HEAL) {
    const dice = speciesHealDice(spec, card);
    let amount = null;
    let detail = "";
    if (dice) {
      amount = positiveInteger(value);
      if (amount === null || amount < dice.min || amount > dice.max) return blocked(`${name}: inserisci il totale di ${dice.label} (${dice.min}–${dice.max}).`);
      detail = `${dice.label}: ${amount}`;
    } else {
      amount = speciesHpTraitAmount(spec.amount, card);
      if (amount === null) return blocked(`${name}: manca il livello del personaggio sulla scheda.`);
      detail = `${amount} PF, ${speciesHpTraitAmountLabel(spec.amount)}`;
    }
    // Lot F5-2 (decision H5): Healer's cure adds 4 and the target's Hit Dice, from its sheet, else as the GM writes them.
    if (spec.plus || spec.plusTargetHitDice) {
      const targetHitDice = spec.plusTargetHitDice ? speciesTargetHitDice(targetMeta) ?? positiveInteger(hitDice) : 0;
      if (targetHitDice === null) return blocked(`${name}: inserisci i Dadi Vita di ${who}: la sua scheda non li ha.`);
      const plus = Math.max(0, Math.floor(Number(spec.plus) || 0));
      amount += plus + targetHitDice;
      detail = `${detail} + ${plus}${spec.plusTargetHitDice ? ` + ${targetHitDice} Dadi Vita` : ""} = ${amount} PF`;
    }
    if (hp >= hpMax) return blocked(`${name}: ${who} ha già tutti i PF.`);
    const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: amount, hp, hpMax, tempHp: targetMeta?.tempHp });
    return { ok: true, mode: QUICK_HP_MODES.HEAL, amount, change, detail };
  }

  if (spec.kind === SPECIES_HP_TRAIT_KINDS.TEMP || spec.kind === SPECIES_HP_TRAIT_KINDS.SHIFT) {
    // At 0 HP the creature is unconscious: it can't use the trait.
    if (hp <= 0) return blocked(`${name}: a 0 PF non si può usare.`);
    if (spec.onHit && hit === false) {
      return { ok: true, mode: QUICK_HP_MODES.TEMP, amount: 0, change: null, detail: "Morso mancato: l'uso è speso, nessun PF temporaneo" };
    }
    const base = speciesHpTraitAmount(spec.amount, card);
    if (base === null) return blocked(`${name}: mancano livello o Costituzione sulla scheda.`);
    let bonus = 0;
    if (spec.bonusDie) {
      bonus = positiveInteger(value);
      const faces = Number(String(spec.bonusDie).match(/d(\d+)/u)?.[1]) || 6;
      if (bonus === null || bonus > faces) return blocked(`${name}: inserisci il ${spec.bonusDie} tirato (1–${faces}).`);
    }
    const amount = base + bonus;
    const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.TEMP, value: amount, hp, hpMax, tempHp: targetMeta?.tempHp });
    const existing = quickHPStateOf({ hp, hpMax, tempHp: targetMeta?.tempHp }).tempHp;
    return {
      ok: true, mode: QUICK_HP_MODES.TEMP, amount, change,
      detail: `${amount} PF temporanei${bonus ? ` (${base} + ${spec.bonusDie} ${bonus})` : ""}, ${speciesHpTraitAmountLabel(spec.amount)}`,
      ...(change.changed ? {} : { warning: `Ha già ${existing} PF temporanei: non si sommano, l'uso si spende senza guadagno.` }),
    };
  }

  if (spec.kind === SPECIES_HP_TRAIT_KINDS.REDUCE) {
    const reduction = positiveInteger(value);
    if (reduction === null) return blocked(`${name}: inserisci il totale tirato (${speciesReductionHint(spec, card)}).`);
    const taken = positiveInteger(damage);
    if (taken === null) return blocked(`${name}: inserisci i danni subiti.`);
    if(lastDamage?.needsTotal && taken<lastDamage.amount) return blocked("Il danno non può essere inferiore ai PF persi.");
    const lost=lastDamage?lastDamage.beforeHP-lastDamage.afterHP+(lastDamage.beforeTempHp??0)-(lastDamage.afterTempHp??0):taken;
    const restored = Math.max(0, lost-Math.max(0,taken-reduction));
    // The damage the temporary hit points took comes back to them: the HP up to hpMax, the rest temporary (CAP-TEMP).
    const state = quickHPStateOf({ hp, hpMax, tempHp: targetMeta?.tempHp });
    // Undo the ordinary HP loss first, then rebuild only the temporary buffer lost on that same hit.
    const afterHP = Math.min(state.hpMax,lastDamage?.beforeHP ?? state.hpMax, state.hp + restored);
    const afterTempHp = state.tempHp + state.hp + restored - afterHP;
    const change = { mode: QUICK_HP_MODES.HEAL, factor: "full", hp: state.hp, hpMax: state.hpMax, tempHp: state.tempHp,
      requested: restored, afterHP, afterTempHp, delta: restored, changed: restored > 0 };
    return { ok: true, mode: QUICK_HP_MODES.HEAL, amount: restored, change,
      detail: `Riduzione ${reduction} su ${taken} danni: ${restored} PF restituiti` };
  }
  return blocked(`${name}: tratto non gestito.`);
}
