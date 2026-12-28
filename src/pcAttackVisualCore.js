// Pure visual-model helpers for the ludic, compact PC attack console (T4 shield/d20, dynamic weapon icons,
// compact turn pill labels, HP bar ratios, slot gems, resource pips, and maneuver VS strip).
import { ID } from "./constants.js";
import { PC_ATTACK_TARGET_SAVE_SHORT, targetArmorClassEffects, targetEffectiveArmorClass } from "./pcAttackTargetFactsCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { pcAttackTargetSaveBonus } from "./pcAttackCore.js";

const META_KEY = `${ID}/meta`;
const text = (value) => String(value ?? "").trim();
const finite = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value));
const signed = (value) => (value >= 0 ? `+${value}` : `−${Math.abs(value)}`);

export function attackKindOf(entry = null, action = null) {
  if (entry?.spellId || entry?.cantrip || action?.cantrip || action?.spell || action?.spellAttack || entry?.tab === "spells") return "magic";
  if (action?.range === "ranged") return "ranged";
  return "melee";
}

export function compactTurnPillLabel(rawLabel) {
  const s = text(rawLabel);
  if (!s) return "Isolato";
  if (/^attacco isolato$/iu.test(s)) return "Isolato";
  if (/^scegli l[’']azione$/iu.test(s)) return "Azione…";
  const count = s.match(/(\d+)\s*[°º]?\s*(?:attacco|colpo)/iu);
  const slash = s.match(/(\d+\s*\/\s*\d+)/u);
  if (/raffica/iu.test(s)) return slash ? `Raffica ${slash[1].replace(/\s+/g, "")}` : "Raffica";
  if (/azione impetuosa/iu.test(s)) return slash ? `Impetuosa ${slash[1].replace(/\s+/g, "")}` : "Impetuosa";
  if (/opportunit/iu.test(s)) return "AdO";
  if (/bonus/iu.test(s)) return "Bonus";
  if (slash) return slash[1].replace(/\s+/g, "");
  if (count) return `${count[1]}° att.`;
  return s.length > 14 ? `${s.slice(0, 13)}…` : s;
}

export function turnPillCostKind(rawLabel, value = "") {
  const s = `${text(rawLabel)} ${text(value)}`.toLowerCase();
  if (s.includes("reazion") || s.includes("opportunit") || s.includes("retaliat") || s.includes("counter") || s.includes("vengeance") || s.includes("giant-killer")) return "reaction";
  if (s.includes("bonus") || s.includes("raffica") || s.includes("flurry")) return "bonus";
  return "action";
}

export function hpRatioState(hp, hpMax, tempHp = 0) {
  const cur = finite(hp);
  const max = finite(hpMax);
  const temp = Math.max(0, finite(tempHp) ?? 0);
  if (cur === null || max === null || max <= 0) return null;
  const pct = Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
  const tone = pct <= 25 ? "low" : pct <= 55 ? "mid" : "ok";
  return { cur, max, temp, pct, tone };
}

export function hpDeltaBarState(before, after, hpMax) {
  const b = finite(before), a = finite(after), m = finite(hpMax);
  if (b === null || a === null || m === null || m <= 0) return null;
  const denom = Math.max(m, b);
  const keepPct = Math.max(0, Math.min(100, Math.round((Math.max(0, a) / denom) * 100)));
  const lossPct = Math.max(0, Math.min(100 - keepPct, Math.round((Math.max(0, b - a) / denom) * 100)));
  const tone = keepPct <= 25 ? "low" : keepPct <= 55 ? "mid" : "ok";
  return { keepPct, lossPct, tone };
}

// Parse theoretical extra AC from target notes (e.g. "Mezza copertura (proposta): +2 alla CA." / "Copertura di tre quarti (proposta): +5 alla CA.")
export function parseTheoreticalExtraAc(notes = []) {
  let total = 0;
  const reasons = [];
  for (const raw of Array.isArray(notes) ? notes : []) {
    const line = text(raw);
    if (!line) continue;
    const match = /\+(\d+)\s+alla\s+CA/iu.exec(line);
    if (match) {
      total += Number(match[1]);
      reasons.push(line);
    }
  }
  return { total, reasons };
}

export function classifyTargetNotes(notes = [], extraNotes = []) {
  const cover = [];
  const advantage = [];
  const disadvantage = [];
  const blocking = [];
  for (const raw of [...(Array.isArray(notes) ? notes : []), ...(Array.isArray(extraNotes) ? extraNotes : [])]) {
    const line = text(raw);
    if (!line) continue;
    if (/\+\d+\s+alla\s+CA/iu.test(line) || /copertura/iu.test(line)) {
      cover.push(line);
    } else if (/\bsvantaggio\b/iu.test(line)) {
      disadvantage.push(line);
    } else if (/\bvantaggio\b/iu.test(line)) {
      advantage.push(line);
    } else {
      blocking.push(line);
    }
  }
  const advantageState = advantage.length && disadvantage.length ? "none"
    : advantage.length ? "adv"
    : disadvantage.length ? "dis"
    : "none";
  return { cover, advantage, disadvantage, blocking, advantageState };
}

export function formatNeedBadge(needText) {
  const s = text(needText);
  if (!s) return "";
  if (/supera sempre/iu.test(s)) return "✓";
  if (/non può superare/iu.test(s)) return "✕";
  if (/solo con 20/iu.test(s)) return "20";
  const m = /(\d+\+)/u.exec(s);
  return m ? m[1] : s;
}

export function targetT4Model({
  targetItem = null,
  facts = null,
  targetNotes = [],
  extraAttackNotes = [],
  rollsToHit = false,
  attackBonus = null,
  critical = 20,
  save = null,
  ignoreCover = false,
  attackerId = "",
} = {}) {
  if (!targetItem || !facts) return null;
  const meta = targetItem.metadata?.[META_KEY] || {};
  const classified = classifyTargetNotes(targetNotes, extraAttackNotes);
  const { total: extraAc, reasons: extraAcReasons } = parseTheoreticalExtraAc(targetNotes);

  if (rollsToHit) {
    const { armorClass } = transformationArmorClassView(meta.initiativeCard || {}, meta);
    const baseAc = finite(armorClass);
    const acEffects = targetArmorClassEffects(meta, ignoreCover, attackerId);
    const effective = baseAc === null ? { armorClass: null, uncounted: [] } : targetEffectiveArmorClass(baseAc, acEffects);
    const acText = effective.armorClass === null ? "—" : String(effective.armorClass);
    const needShort = formatNeedBadge(facts.need);
    const bonus = finite(attackBonus);
    const withExtraNeed = effective.armorClass !== null && bonus !== null && extraAc > 0
      ? Math.max(2, Math.min(20, (effective.armorClass + extraAc) - bonus))
      : null;

    const shieldLines = [];
    if (effective.armorClass !== null) {
      shieldLines.push(extraAc > 0
        ? { text: `CA ${effective.armorClass} · +${extraAc} teorici → ${effective.armorClass + extraAc}`, bold: true }
        : { text: `CA ${effective.armorClass}${baseAc !== effective.armorClass ? ` (base ${baseAc})` : " (scheda)"}`, bold: true });
    } else {
      shieldLines.push({ text: "CA non indicata in scheda", bold: true });
    }
    if (facts.influence) shieldLines.push({ text: facts.influence, tone: "warn" });
    for (const reason of extraAcReasons) shieldLines.push({ text: reason, tone: "warn" });
    if (withExtraNeed !== null) {
      shieldLines.push({ text: `Con +${extraAc} CA: serve ${withExtraNeed >= 20 ? "20" : `${withExtraNeed}+`} sul d20`, tone: "muted" });
    }

    const dieLines = [];
    if (facts.need) {
      dieLines.push({
        text: `${facts.need} sul d20${bonus !== null ? ` (${signed(bonus)} vs CA ${acText})` : ""}`,
        bold: true,
      });
    }
    if (critical < 20) dieLines.push({ text: `Critico esteso: ${critical}–20`, tone: "warn" });
    for (const line of classified.advantage) dieLines.push({ text: `▲ ${line}`, tone: "adv" });
    for (const line of classified.disadvantage) dieLines.push({ text: `▼ ${line}`, tone: "dis" });
    if (classified.advantage.length && classified.disadvantage.length) {
      dieLines.push({ text: "Vantaggio e svantaggio si annullano", tone: "muted" });
    }
    if (withExtraNeed !== null) {
      dieLines.push({ text: `Con +${extraAc} extra CA: serve ${withExtraNeed >= 20 ? "20" : `${withExtraNeed}+`}`, tone: "muted" });
    }

    return {
      mode: "attack",
      acText,
      extraAc,
      hasAcWarning: extraAc > 0 || acEffects.length > 0,
      needShort,
      isNat20Only: needShort === "20",
      advantageState: classified.advantageState,
      shieldLines,
      dieLines,
      blockingNotes: classified.blocking,
    };
  }

  const ability = text(save?.ability);
  if (ability) {
    const abilityShort = (PC_ATTACK_TARGET_SAVE_SHORT[ability] || ability).toUpperCase();
    const bonus = pcAttackTargetSaveBonus(targetItem, ability);
    const bonusText = bonus === null ? "—" : signed(bonus);
    const dc = finite(save?.dc);
    const needShort = formatNeedBadge(facts.need);
    const saveLines = [
      { text: `TS ${abilityShort} ${bonusText}${dc !== null ? ` vs CD ${dc}` : ""}`, bold: true },
      ...(facts.need ? [{ text: facts.need, tone: "muted" }] : []),
      ...(facts.influence ? [{ text: facts.influence, tone: "warn" }] : []),
      ...classified.advantage.map((line) => ({ text: `▲ ${line}`, tone: "adv" })),
      ...classified.disadvantage.map((line) => ({ text: `▼ ${line}`, tone: "dis" })),
    ];
    return {
      mode: "save",
      abilityShort,
      bonusText,
      needShort,
      saveLines,
      blockingNotes: classified.blocking,
    };
  }

  return null;
}

export function slotGemStates(current, maximum) {
  const max = Math.max(0, Math.floor(Number(maximum) || 0));
  const cur = Math.max(0, Math.min(max, Math.floor(Number(current) || 0)));
  if (max === 0 || max > 6) return null;
  return Array.from({ length: max }, (_, i) => i < cur);
}

// 1-click slot gem rule (identical to Character Sheet): clicking a filled gem spends from it onward;
// clicking an empty socket restores up to and including that socket.
export function spellSlotNextCount(current, index, maximum = Infinity) {
  const max = Number.isFinite(Number(maximum)) ? Math.max(0, Math.floor(Number(maximum))) : Infinity;
  const cur = Math.max(0, Math.min(max, Math.floor(Number(current) || 0)));
  const idx = Math.max(0, Math.floor(Number(index) || 0));
  const next = idx < cur ? idx : idx + 1;
  return Math.max(0, Math.min(max, next));
}

// Compact spell casting-time labels for the Magia picker rows (leaves Azione/Reazione intact).
export function compactSpellCostLabel(rawCost) {
  const s = text(rawCost);
  if (!s) return "";
  const lower = s.toLocaleLowerCase("it");
  if (lower === "azione bonus") return "Bonus";
  const mins = lower.match(/^(\d+)\s+minut[oi]$/u);
  if (mins) return `${mins[1]} min`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Split Italian spell components "V, S, M (un campanellino...)" into { short: "V, S, M", material: "un campanellino..." }.
export function parseSpellComponents(rawComponents) {
  const s = text(rawComponents);
  if (!s) return { short: "", material: "" };
  const open = s.indexOf("(");
  if (open < 0) return { short: s, material: "" };
  const close = s.lastIndexOf(")");
  const short = s.slice(0, open).replace(/[,;\s]+$/u, "").trim();
  const material = (close > open ? s.slice(open + 1, close) : s.slice(open + 1)).trim();
  return { short, material };
}

export function resourcePipStates(current, maximum) {
  const max = Math.max(0, Math.floor(Number(maximum) || 0));
  const cur = Math.max(0, Math.min(max, Math.floor(Number(current) || 0)));
  if (max === 0 || max > 5) return null;
  return Array.from({ length: max }, (_, i) => i < cur);
}

export function maneuverVsSides(actorName, targetName, actorNote = "", targetNote = "") {
  const clean = (note, fallback) => {
    const s = text(note);
    return s || fallback;
  };
  return {
    actorName: text(actorName) || "Attaccante",
    actorStat: clean(actorNote, "Atletica"),
    targetName: text(targetName) || "Bersaglio",
    targetStat: clean(targetNote, "Atletica o Acrobazia"),
  };
}
