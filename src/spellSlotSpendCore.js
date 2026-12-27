// Which spell slot a cast spends, and the class-feature operation that spends it in the spell's own command
// (spellApplicationExecutor.js and spellAreaResolutionExecutor.js take it as extraOperations, so one Undo
// gives the slot back with the spell). Pure: the callers read the caster's build and resources.
import { wizardCastBenefit } from "./wizardSpellUse.js";
import { signaturePools } from "./wizardOptions.js";
import { SPELL_SLOT_RESOURCE_POOLS, spellSlotStatus } from "./spellSlotCore.js";
import { quickActionRechargeState, quickActionUsesLeft, sanitizeQuickAction } from "./quickActionsCore.js";

// "": the slot the rules pick; "pact": Pact Magic; "none": no slot (ritual, a free cast).
export const SPELL_SLOT_SOURCES = Object.freeze(["", "pact", "none"]);

const POOL_BY_ID = new Map([...SPELL_SLOT_RESOURCE_POOLS,...signaturePools].map((pool) => [pool.id, pool]));

function level(value) {
  const number = Math.floor(Number(value));
  return Number.isInteger(number) && number >= 0 && number <= 9 ? number : null;
}

export function spellSlotLabel(row) {
  if (!row) return "";
  return row.pact ? `slot del Patto (${row.level}°)` : `slot di ${row.level}° livello`;
}

/**
 * The slot a cast spends. Returns { spend, slotLevel, exhausted, reason, message }:
 * - spend: the slot row ({ poolId, level, pact, current, maximum }) or null;
 * - slotLevel: the level the spell is cast at (a Pact Magic slot casts at its own level);
 * - exhausted: the character has slots but none left for this cast (message says which).
 * Nothing is spent for a cantrip, outside the cast and prepare phases, with source "none", or for a caster
 * without slots (monsters, NPCs without a class build).
 */
export function planSpellSlotSpend({
  card = null, spellId = "",
  characterBuild = [],
  resources = {},
  spellLevel = 0,
  slotLevel = null,
  source = "",
  phase = "cast",
  allowPactFallback = true,
} = {}) {
  const baseLevel = level(spellLevel) ?? 0;
  const requestedLevel = Math.max(baseLevel, level(slotLevel) ?? baseLevel);
  const none = (reason) => ({ spend: null, slotLevel: requestedLevel || null, exhausted: false, reason, message: "" });
  const castPhase = String(phase || "cast").trim().toLowerCase();
  if (castPhase !== "cast" && castPhase !== "prepare") return none("phase");
  if (baseLevel === 0) return none("cantrip");
  if (source === "none") return none("free");
  const benefit=!source && requestedLevel===baseLevel && wizardCastBenefit(card,spellId,baseLevel,resources);
  if (benefit) return {...none("wizard"),benefit};
  const rows = spellSlotStatus(characterBuild, resources);
  if (!rows.length) return none("no-slots");
  const standard = rows.find((row) => !row.pact && row.level === requestedLevel) || null;
  const pact = rows.find((row) => row.pact && row.level >= baseLevel) || null;
  const hasStandardSlots = rows.some((row) => !row.pact);
  const spendRow = (row) => ({ spend: row, slotLevel: row.level, exhausted: false, reason: row.pact ? "pact" : "standard", message: "" });
  const exhausted = (row) => ({
    spend: null,
    slotLevel: row?.level ?? requestedLevel,
    exhausted: true,
    reason: row ? "exhausted" : "missing-level",
    message: row
      ? `Nessuno ${spellSlotLabel(row)} disponibile.`
      : `Il personaggio non ha slot di ${requestedLevel}° livello.`,
  });
  if (source === "pact") {
    if (!pact) return exhausted(null);
    return pact.current > 0 ? spendRow(pact) : exhausted(pact);
  }
  if (!allowPactFallback) return standard?.current>0 ? spendRow(standard) : exhausted(standard);
  // A warlock without other slots always casts with Pact Magic, at the pact slot level.
  if (!hasStandardSlots) {
    if (!pact) return exhausted(null);
    return pact.current > 0 ? spendRow(pact) : exhausted(pact);
  }
  if (standard?.current > 0) return spendRow(standard);
  if (pact && pact.level >= requestedLevel && pact.current > 0) return spendRow(pact);
  return exhausted(standard || (pact && pact.level >= requestedLevel ? pact : null));
}

// The slot choices of the spell panel: every level the spell can be cast at, with what is left, then
// Pact Magic. value is what the panel stores (the level, or "pact").
export function spellSlotChoices({ card=null,spellId="",characterBuild = [], resources = {}, spellLevel = 0 } = {}) {
  const baseLevel = level(spellLevel) ?? 0;
  if (baseLevel === 0) return [];
  const benefit=wizardCastBenefit(card,spellId,baseLevel,resources);
  return spellSlotStatus(characterBuild, resources)
    .filter((row) => row.level >= baseLevel)
    .map((row) => ({
      value: row.pact ? "pact" : String(row.level),
      level: row.level,
      pact: row.pact,
      current: row.current,
      maximum: row.maximum,
      label: `${row.pact ? `Patto ${row.level}°` : `${row.level}°`} · ${row.current}/${row.maximum}`,
      ...(benefit && !row.pact && row.level===baseLevel
        ? {benefit, label:row.level+"° · "+benefit.label} : {}),
    }));
}

// The slot a launch at its own level can be cast with: one choice per level (a Pact Magic slot of a level that has
// standard ones too is the spell panel's to choose).
export function spellLaunchSlotChoices(context) {
  const seen = new Set();
  return spellSlotChoices(context).filter((choice) => !seen.has(choice.level) && seen.add(choice.level));
}

// The lowest slot above slotLevel with one left, for a cast whose own slots are over (a Ranger with only 1st-level
// spells and 2nd-level slots); null when there is none.
export function nextSpellSlotUp({ characterBuild = [], resources = {}, spellLevel = 0, slotLevel = null } = {}) {
  const from = Math.max(level(spellLevel) ?? 0, level(slotLevel) ?? 0);
  return spellLaunchSlotChoices({ characterBuild, resources, spellLevel })
    .filter((choice) => choice.level > from && choice.current > 0)
    .sort((left, right) => left.level - right.level)[0] || null;
}

/**
 * The cost of a cast, for the quick actions and the spell panel: a spell slot (the default, and every spellbook
 * spell), a use of the quick action's own counter (cost "uses": a spell from a feat, a species or an item) or
 * nothing (cost "free"). Returns { operation, spent, exhausted, message, slotLevel }: operation goes in the
 * spell's command; spent names what it spends, for the status line.
 */
export function planSpellCastCost({
  card = null, spellId = "",
  action = null,
  sourceId = "",
  characterBuild = [],
  abilityModifiers = null,
  resources = {},
  spellLevel = 0,
  slotLevel = null,
  source = "",
  phase = "cast",
} = {}) {
  const quickAction = sanitizeQuickAction(action);
  const castPhase = String(phase || "cast").trim().toLowerCase();
  const nothing = { operation: null, spent: "", exhausted: false, message: "", slotLevel: null };
  if (quickAction?.kind === "spell" && quickAction.cost === "free") {
    // A monster's innate spell with a recharge: the cast spends it while it is ready; spent, the GM rolled the d6 at the
    // table and it came back (as an attack's recharge, never a block). Only the cast, never a readied spell's release.
    const recharge = castPhase === "cast" || castPhase === "prepare" ? quickActionRechargeState(quickAction, resources) : null;
    if (!recharge?.ready) return nothing;
    return {
      ...nothing,
      operation: {
        type: "class-feature:adjust-resource",
        operationId: `quick-action-recharge:${quickAction.id}:${Date.now().toString(36)}`,
        sourceId: String(sourceId || "").trim(),
        pool: recharge.pool,
        characterBuild,
        abilityModifiers,
        adjustment: { delta: -1 },
      },
      spent: `ricarica di ${quickAction.label} (${recharge.recharge === 6 ? "6" : `${recharge.recharge}–6`})`,
    };
  }
  if (quickAction?.kind === "spell" && quickAction.cost === "uses") {
    if (castPhase !== "cast" && castPhase !== "prepare") return nothing;
    const uses = quickActionUsesLeft(quickAction, resources);
    if (!uses.current) {
      return { ...nothing, exhausted: true, message: `Nessun uso rimasto per ${quickAction.label} (0/${uses.maximum}).` };
    }
    return {
      ...nothing,
      operation: {
        type: "class-feature:adjust-resource",
        operationId: `quick-action-use:${quickAction.id}:${Date.now().toString(36)}`,
        sourceId: String(sourceId || "").trim(),
        pool: uses.pool,
        characterBuild,
        abilityModifiers,
        adjustment: { delta: -1 },
      },
      spent: `uso di ${quickAction.label} (${uses.current - 1}/${uses.maximum})`,
    };
  }
  const plan = planSpellSlotSpend({ card,spellId,characterBuild, resources, spellLevel, slotLevel, source, phase });
  if (plan.benefit) return {...nothing,spent:plan.benefit.label,
    operation:plan.benefit.pool ? spellSlotSpendOperation({sourceId,poolId:plan.benefit.pool.id,characterBuild,abilityModifiers}) : null};
  return {
    operation: plan.spend
      ? spellSlotSpendOperation({ sourceId, poolId: plan.spend.poolId, characterBuild, abilityModifiers })
      : null,
    spent: spellSlotLabel(plan.spend),
    exhausted: plan.exhausted,
    message: plan.message,
    slotLevel: plan.spend ? plan.slotLevel : null,
  };
}

// The operation that spends one slot of the caster: an ordinary class-feature resource adjustment.
export function spellSlotSpendOperation({
  sourceId = "",
  poolId = "",
  characterBuild = [],
  abilityModifiers = null,
  operationId = "",
} = {}) {
  const pool = POOL_BY_ID.get(poolId);
  const caster = String(sourceId || "").trim();
  if (!pool || !caster) return null;
  return {
    type: "class-feature:adjust-resource",
    operationId: operationId || `spell-slot:${pool.id}:${Date.now().toString(36)}`,
    sourceId: caster,
    ...(signaturePools.includes(pool) ? {requireAvailable:true} : {}),
    pool,
    characterBuild,
    abilityModifiers,
    adjustment: { delta: -1 },
  };
}
