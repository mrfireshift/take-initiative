// The target's values in the attack console (docs/STUDIO_INFO_RAPIDE_PG.md, «Console attacchi»): what the roll has to
// beat, always in sight under the target. An attack roll: the target's AC (a form's while it lasts) and, when the console
// knows the bonus, the d20 it needs. A save: the target's bonus, the DC and the d20 that passes it. The effects on the
// target that change its AC (Shield of Faith, Haste, Mage Armor…) are named beside it, never added: the number stays the
// sheet's (decision of 29/11).
import { ID } from "./constants.js";
import { activeTransformation, transformationArmorClassView } from "./transformationFormsCore.js";
import { pcAttackTargetSaveBonus } from "./pcAttackCore.js";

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

// The active effects that change the target's AC: a summary part about the armour class («CA +2», «CA 13 + Des», «CA min
// 16») or a mechanics bonus. [{ name, label }], one per effect name.
export function targetArmorClassEffects(meta) {
  const effects = new Map();
  for (const instance of activeInstances(meta)) {
    const parts = Array.isArray(instance.summaryParts) ? instance.summaryParts : [];
    const part = parts.find((entry) => /armor-class/.test(text(entry?.id)));
    const bonus = finite(instance.mechanics?.armorClass?.bonus);
    const label = text(part?.label) || (bonus !== null ? `CA ${signed(bonus)}` : "");
    if (!label) continue;
    const name = text(instance.condition) || text(instance.displayLabel) || text(instance.spellId);
    if (name && !effects.has(name)) effects.set(name, { name, label });
  }
  return [...effects.values()];
}

// The d20 an attack roll needs against the AC: 2 at least (a 1 always misses), 20 at most (a 20 always hits).
function attackNeed(ac, bonus) {
  const need = ac - bonus;
  if (need <= 2) return "colpisce con 2+ sul d20";
  if (need >= 20) return "colpisce solo con 20";
  return `serve ${need}+ sul d20`;
}

// The d20 a save needs: no automatic success or failure on a save.
function saveNeed(dc, bonus) {
  const need = dc - bonus;
  if (need <= 1) return "lo supera sempre";
  if (need > 20) return "non può superarlo";
  return `lo supera con ${need}+ sul d20`;
}

/**
 * The line under the target. targetItem: the target's token; rollsToHit: the attack has an attack roll; attackBonus: its
 * bonus, or null when unknown; save: { ability, dc } for a save, else null. null without a target or for an automatic
 * hit. { main, need, effects, title }: main «CA 18» or «TS Des +2 · CD 15», need the d20 («serve 13+ sul d20») or "",
 * effects the names of what changes the AC («Scudo della Fede: CA +2»), title the full sentence for the tooltip.
 */
export function pcAttackTargetFacts({ targetItem = null, rollsToHit = false, attackBonus = null, save = null } = {}) {
  if (!targetItem) return null;
  const meta = targetItem.metadata?.[META_KEY] || {};
  const name = text(targetItem.name) || "Il bersaglio";
  if (rollsToHit) {
    const { armorClass, title: formTitle } = transformationArmorClassView(meta.initiativeCard || {}, meta);
    const ac = finite(armorClass);
    const bonus = finite(attackBonus);
    const effects = targetArmorClassEffects(meta).map((effect) => `${effect.name}: ${effect.label}`);
    if (ac === null) {
      return { main: "CA —", need: "", effects, title: `${name}: la scheda non ha la CA.` };
    }
    const need = bonus === null ? "" : attackNeed(ac, bonus);
    const form = activeTransformation(meta);
    const title = [
      `${name}: CA ${ac}${form ? ` (forma: ${text(form.form?.name)})` : ""}.`,
      bonus === null ? "Il bonus al tiro non è nella scheda: confronta il totale con la CA." : `Con ${signed(bonus)} al tiro ${need}.`,
      ...(effects.length ? [`Effetti sulla CA, non sommati: ${effects.join("; ")}.`] : []),
      ...(formTitle ? [formTitle] : []),
    ].join(" ");
    return { main: `CA ${ac}`, need, effects, title };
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
    ...(need ? [`${name.charAt(0).toUpperCase()}${name.slice(1)} ${need}.`] : []),
  ].join(" ");
  return { main, need, effects: [], title };
}
