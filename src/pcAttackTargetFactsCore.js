// The target's values in the attack console (docs/STUDIO_INFO_RAPIDE_PG.md, «Console attacchi»): what the roll has to
// beat, always in sight under the target. An attack roll: the target's AC (a form's while it lasts) and, when the console
// knows the bonus, the d20 it needs. A save: the target's bonus, the DC and the d20 that passes it. The effects on the
// target that change its AC (Shield of Faith, Haste, Mage Armor…) are named beside it, never added: the number stays the
// sheet's (decision of 29/11).
import { bladesongBonus } from "./wizardOptions.js";
import { durableMagic } from "./wizardWarMagic.js";
import { hunterDefenseAgainst } from "./rangerHunterDefense.js";
import { SHROUD_NAME } from "./clericOptions.js";
import { grantsHalfCover, halfCoverSource } from "./psiWarrior.js";
import { ID } from "./constants.js";
import { activeTransformation, transformationArmorClassView } from "./transformationFormsCore.js";
import { pcAttackTargetSaveBonus } from "./pcAttackCore.js";
import { getSpellDefinition } from "./spells-srd.js";

const META_KEY = `${ID}/meta`;
export const PC_ATTACK_TARGET_SAVE_SHORT = Object.freeze({ str: "For", dex: "Des", con: "Cos", int: "Int", wis: "Sag", cha: "Car" });

const text = (value) => String(value ?? "").trim();
const finite = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
  ? null : Number(value));
const signed = (value) => (value >= 0 ? `+${value}` : `−${Math.abs(value)}`);

function activeInstances(meta) {
  const value = meta?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.filter((instance) => instance && typeof instance === "object" && instance.active !== false);
}

// What an effect does to the AC, from its mechanics or its summary label (30/11: the d20 needed counts it when it can):
// { bonus } for «CA +2», «+5 CA», «+1 CA e TS»; { floor } for «CA min 16» (Barkskin); {} when it cannot be computed here
// («CA 13 + Des», Mage Armor, which depends on the armour worn).
function armorClassChange(instance, label) {
  const bonus = finite(instance.mechanics?.armorClass?.bonus);
  if (bonus !== null) return { bonus };
  const floor = /CA\s+min(?:ima)?\s+(\d+)/iu.exec(label);
  if (floor) return { floor: Number(floor[1]) };
  const signedBonus = /(?:CA\s*([+−-]\s*\d+)(?![\d\s]*\+))|(?:([+−-]\s*\d+)\s*CA)/iu.exec(label);
  const raw = signedBonus ? (signedBonus[1] || signedBonus[2]).replace(/\s/gu, "").replace("−", "-") : "";
  return raw && !/\+\s*Des/iu.test(label) ? { bonus: Number(raw) } : {};
}

// The active effects that change the target's AC: a summary part about the armour class («CA +2», «CA 13 + Des», «CA min
// 16») or a mechanics bonus. [{ name, label, bonus?, floor? }], one per effect name.
export function targetArmorClassEffects(meta,ignoreCover=false,attackerId="") {
  const effects = new Map();
  const song=bladesongBonus(meta);
  if (song) effects.set("Melodia della Lama",{name:"Melodia della Lama",label:"CA +"+song,bonus:song});
  if (durableMagic(meta)) effects.set("Magia Durevole",{name:"Magia Durevole",label:"CA +2",bonus:2});
  if (!ignoreCover && halfCoverSource(meta)===SHROUD_NAME)
    effects.set(SHROUD_NAME,{name:SHROUD_NAME,label:"CA +2",bonus:2});
  if (hunterDefenseAgainst(meta,attackerId)) effects.set("Difesa dal Multiattacco",{name:"Difesa dal Multiattacco",label:"CA +4",bonus:4});
  const spells = Array.isArray(meta?.[`${ID}/spells`]) ? meta[`${ID}/spells`] : [];
  for (const instance of activeInstances(meta)) {
    if (ignoreCover && grantsHalfCover(instance.effectId)) continue;
    const parts = Array.isArray(instance.summaryParts) ? instance.summaryParts : [];
    const part = parts.find((entry) => /armor-class/.test(text(entry?.id)));
    const mechanicsBonus = finite(instance.mechanics?.armorClass?.bonus);
    const label = text(part?.label) || (mechanicsBonus !== null ? `CA ${signed(mechanicsBonus)}` : "");
    if (!label) continue;
    // A spell's pill is named by its effect («+2 CA»): the spell's own name comes first (30/11, room tests of B76). The
    // effect carries no spellId: it points to its spell's entry (meta[ID/spells]) through parentEffectId.
    const parent = text(instance.parentEffectId)
      ? spells.find((entry) => text(entry?.instanceId) === text(instance.parentEffectId)) : null;
    const spellId = text(instance.spellId) || text(parent?.spellId);
    const spell = spellId ? getSpellDefinition(spellId) : null;
    const name = (grantsHalfCover(instance.effectId) && halfCoverSource(meta)) || text(spell?.displayName) || text(parent?.name) || text(spell?.name) || text(instance.condition)
      || text(instance.displayLabel) || spellId;
    if (name && !effects.has(name)) effects.set(name, { name, label, ...armorClassChange(instance, label) });
  }
  return [...effects.values()];
}

// The AC the d20 is measured against: the sheet's, plus the bonuses, raised to a floor. uncounted: the effects whose
// change cannot be computed (Mage Armor).
export function targetEffectiveArmorClass(ac, effects = []) {
  let total = ac;
  const uncounted = [];
  for (const effect of effects) {
    if (Number.isFinite(effect.bonus)) total += effect.bonus;
    else if (!Number.isFinite(effect.floor)) uncounted.push(effect.name);
  }
  for (const effect of effects) if (Number.isFinite(effect.floor)) total = Math.max(total, effect.floor);
  return { armorClass: total, uncounted };
}

// The d20 an attack roll needs against the AC, as a sentence (30/11): 2 at least (a 1 always misses), 20 at most (a 20
// always hits).
export function naturalOutcome(die,{targetItem,attackBonus,critical=20,ignoreCover=false,attackerId=""}={}) {
  if (!Number.isInteger(die) || die<1 || die>20) return "";
  if (die===1) return "miss";
  if (die>=critical) return "critical";
  const meta=targetItem?.metadata?.[META_KEY] || {};
  const ac=finite(transformationArmorClassView(meta.initiativeCard || {},meta).armorClass);
  if (ac===null || finite(attackBonus)===null) return "";
  const effective=targetEffectiveArmorClass(ac,targetArmorClassEffects(meta,ignoreCover,attackerId));
  if (effective.uncounted.length) return "";
  return die+Number(attackBonus)>=effective.armorClass ? "hit" : "miss";
}

function attackNeed(ac, bonus, critical) {
  const need = ac - bonus;
  if (need <= 2) return "Serve 2+";
  if (critical<20 && need>=critical) return "Serve "+critical+"+";
  if (need >= 20) return "Solo con 20";
  return `Serve ${need}+`;
}

// The d20 a save needs: no automatic success or failure on a save.
function saveNeed(dc, bonus) {
  const need = dc - bonus;
  if (need <= 1) return "Supera sempre";
  if (need > 20) return "Non può superare";
  return `Supera con ${need}+`;
}

/**
 * The lines under the target (30/11): «CA 20. Serve 6 o più per colpire.», then «(Influenzata da Scudo della Fede, +2)».
 * targetItem: the target's token; rollsToHit: the attack has an attack roll; attackBonus: its bonus, or null when
 * unknown; save: { ability, dc } for a save, else null. null without a target or for an automatic hit.
 * { main, influence, need, effects, title }:
 * - main: «CA 20», the AC with the effects that can be counted (the sheet's in a form's view), or «TS Des +2 · CD 15»;
 * - influence: «Influenzata da Scudo della Fede, +2; Armatura magica, CA 13 + Des, non contata», or "";
 * - need: the d20, as a sentence («Serve 6 o più per colpire»), or "" when the bonus is unknown;
 * - effects: what changes the AC with its value («Scudo della Fede: CA +2»); title: the full account, for the tooltip.
 */
export function pcAttackTargetFacts({ targetItem = null, rollsToHit = false, attackBonus = null, critical = 20, save = null, ignoreCover = false, attackerId = "" } = {}) {
  if (!targetItem) return null;
  const meta = targetItem.metadata?.[META_KEY] || {};
  const name = text(targetItem.name) || "Il bersaglio";
  if (rollsToHit) {
    const { armorClass, title: formTitle } = transformationArmorClassView(meta.initiativeCard || {}, meta);
    const ac = finite(armorClass);
    const bonus = finite(attackBonus);
    const acEffects = targetArmorClassEffects(meta,ignoreCover,attackerId);
    const effects = acEffects.map((effect) => `${effect.name}: ${effect.label}`);
    // 30/11: «Influenzata da Scudo della Fede, +2; Pelle coriacea, minimo 16; Armatura magica, CA 13 + Des, non contata».
    const influence = acEffects.length
      ? `Influenzata da ${acEffects.map((effect) => `${effect.name}, ${Number.isFinite(effect.bonus) ? signed(effect.bonus)
        : Number.isFinite(effect.floor) ? `minimo ${effect.floor}` : `${effect.label}, non contata`}`).join("; ")}`
      : "";
    if (ac === null) {
      return { main: "CA —", influence, need: "", effects, title: `${name}: la scheda non ha la CA.` };
    }
    const effective = targetEffectiveArmorClass(ac, acEffects);
    const need = bonus === null ? "" : attackNeed(effective.armorClass, bonus, critical);
    const form = activeTransformation(meta);
    const title = [
      `${name}: CA ${ac} sulla scheda${form ? ` (forma: ${text(form.form?.name)})` : ""}${effective.armorClass !== ac ? `, ${effective.armorClass} con gli effetti attivi` : ""}.`,
      ...(effects.length ? [`Effetti sulla CA: ${effects.join("; ")}.`] : []),
      ...(effective.uncounted.length ? [`Non contati: ${effective.uncounted.join(", ")}.`] : []),
      bonus === null ? "Il bonus al tiro non è nella scheda: confronta il totale con la CA." : `Con ${signed(bonus)} al tiro: ${need.charAt(0).toLowerCase()}${need.slice(1)}.`,
      ...(formTitle ? [formTitle] : []),
    ].join(" ");
    return { main: `CA ${effective.armorClass}`, influence, need, effects, title };
  }
  const ability = text(save?.ability);
  if (!ability) return null;
  const short = PC_ATTACK_TARGET_SAVE_SHORT[ability] || ability;
  const bonus = pcAttackTargetSaveBonus(targetItem, ability);
  const dc = finite(save?.dc);
  const main = [`TS ${short} ${bonus === null ? "—" : signed(bonus)}`, ...(dc === null ? [] : [`CD ${dc}`])].join(" · ");
  const need = bonus === null || dc === null ? "" : saveNeed(dc, bonus);
  const title = [
    `${name}: tiro salvezza su ${short} ${bonus === null ? "non scritto nella scheda" : signed(bonus)}${dc === null ? "" : ` contro CD ${dc}`}.`,
    ...(need ? [`${name} ${need.charAt(0).toLowerCase()}${need.slice(1)}.`] : []),
  ].join(" ");
  const influence=ability==="dex" && halfCoverSource(meta) ? halfCoverSource(meta)+" · mezza copertura +2"+(bonus===null?"":" inclusa") : "";
  return { main, influence, need, effects: [], title };
}
