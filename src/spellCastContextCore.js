const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
));

// The spell as this cast has it. Wild Magic Surge (PHB 2014): a spell the surge casts "does not require
// concentration and lasts its full duration": castContext.withoutConcentration names that spell's id, so a
// panel switched to another spell casts it as usual.
export function spellForCastContext(spell, castContext = {}) {
  if (!spell || typeof spell !== "object") return spell;
  // A readied spell held on the caster (docs/STUDIO_AZIONI_DI_TURNO.md §9, lot T6a, decision P4): holding its energy is
  // concentration, whatever the spell and its slot. Released (phase "resolve"), the spell is itself again.
  if (castContext?.readied === true && String(castContext?.phase || "").trim() === "prepare") {
    return spell.concentration === true ? spell : { ...spell, concentration: true };
  }
  if (spell.id==="tasha-evoca-folletto" && castContext?.feyMinute===true)
    return {...spell,concentration:false,duration:"1 minuto",defaultTurns:10};
  if (spell.concentration === true) {
    const exempt = String(castContext?.withoutConcentration || "").trim();
    if (exempt && exempt === String(spell.id || "").trim()) return { ...spell, concentration: false };
  }
  // A slot high enough lifts the concentration (Bestow Curse from the 5th level), and lifts the end too from
  // manualFromSlot ("until dispelled", its 9th level; Geas, which has no concentration to lift): no expiry, the pill ends
  // by hand or by another spell.
  const rule = spell.durationBySlot;
  const slot = Math.floor(Number(castContext?.slotLevel));
  if (!Number.isFinite(slot)) return spell;
  const lifted = spell.concentration === true && Number(rule?.concentrationBelowSlot) <= slot;
  const untilDispelled = spell.concentration !== true && Number(rule?.manualFromSlot) <= slot;
  if (!lifted && !untilDispelled) return spell;
  return {
    ...spell,
    concentration: false,
    ...(Number(rule.manualFromSlot) <= slot ? { expiry: { mode: "manual" } } : {}),
  };
}

export function resolveSpellConcentration(spell, requestedConcentration = false) {
  if (spell && typeof spell === "object") return spell.concentration === true;
  return requestedConcentration === true;
}

export function resolveSpellSubjectIds({
  spell = null,
  casterId = "",
  selectedIds = [],
  subjectMode = "",
} = {}) {
  const caster = String(casterId || "").trim();
  const mode = String(subjectMode || spell?.targetMode || "selected")
    .trim()
    .toLocaleLowerCase("it");
  if (mode === "self" || mode === "caster") return caster ? [caster] : [];
  return uniqueIds(selectedIds);
}

export function resolveSpellSlotLevel(spell, requestedLevel = null) {
  const baseLevel = Math.max(0, Math.floor(Number(spell?.level) || 0));
  const parsed = Math.floor(Number(requestedLevel));
  if (!Number.isFinite(parsed)) return baseLevel;
  return Math.max(baseLevel, Math.min(9, parsed));
}
