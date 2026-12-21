import { getPcAttackCantrip } from "./pcAttackCantripCatalog.js";
import { getPcAttackSpell } from "./pcAttackSpellCatalog.js";

export const QUICK_ACTION_VERSION = 2;
export const MAX_QUICK_ACTIONS = 12;
// Attacks share the quickActions storage but are a list of their own (own tab in the card, own ⚔ launcher
// on the tracker card), with their own limit.
export const MAX_QUICK_ACTION_ATTACKS = 8;

export const QUICK_ACTION_KINDS = Object.freeze([
  "spell",
  "condition",
  "feature",
  "attack",
]);

// Attack quick actions (tracking only): the GM enters the rolled total of each typed component.
// Same ids as DAMAGE_TYPES in damageDefensesCore.js, kept local so the tracker menu stays dependency-free.
export const QUICK_ACTION_ATTACK_RANGES = Object.freeze(["melee", "ranged"]);
export const QUICK_ACTION_ATTACK_DAMAGE_TYPES = Object.freeze([
  "acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
  "piercing", "poison", "psychic", "radiant", "slashing", "thunder",
]);
export const MAX_QUICK_ACTION_ATTACK_COMPONENTS = 3;
// A monster's attack (attacchi dei mostri, lotto 1): a save in place of the attack roll, on one of the six abilities,
// over an area whose creatures the GM picks (or "target": up to maxTargets creatures).
export const QUICK_ACTION_ATTACK_SAVE_ABILITIES = Object.freeze(["str", "dex", "con", "int", "wis", "cha"]);
export const QUICK_ACTION_ATTACK_AREA_SHAPES = Object.freeze(["cone", "line", "sphere", "cube", "cylinder", "target"]);
export const MAX_QUICK_ACTION_ATTACK_NOTE = 280;

export const QUICK_ACTION_TARGET_MODES = Object.freeze([
  "self",
  "selection",
]);

export const QUICK_ACTION_SPELL_LAUNCH_MODES = Object.freeze([
  "auto",
  "review",
]);

export const QUICK_ACTION_EXPIRY_MODES = Object.freeze([
  "manual",
  "rounds",
  "turn-start",
  "turn-end",
]);

// "slot" spends a spell slot; "uses" a counter of the action that comes back with the long rest; "free" nothing.
export const QUICK_ACTION_SPELL_COSTS = Object.freeze(["slot", "uses", "free"]);
export const MAX_QUICK_ACTION_USES = 9;
const QUICK_ACTION_USES_POOL_PREFIX = "quick-action-uses:";
const QUICK_ACTION_RECHARGE_POOL_PREFIX = "quick-action-recharge:";

const spellCostSet = new Set(QUICK_ACTION_SPELL_COSTS);
const kindSet = new Set(QUICK_ACTION_KINDS);
const targetModeSet = new Set(QUICK_ACTION_TARGET_MODES);
const spellLaunchModeSet = new Set(QUICK_ACTION_SPELL_LAUNCH_MODES);
const expiryModeSet = new Set(QUICK_ACTION_EXPIRY_MODES);
const attackRangeSet = new Set(QUICK_ACTION_ATTACK_RANGES);
const attackDamageTypeSet = new Set(QUICK_ACTION_ATTACK_DAMAGE_TYPES);
const attackSaveAbilitySet = new Set(QUICK_ACTION_ATTACK_SAVE_ABILITIES);
const attackAreaShapeSet = new Set(QUICK_ACTION_ATTACK_AREA_SHAPES);

function shortText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function optionalInteger(value, min, max) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function sanitizeId(value) {
  return shortText(value, 96).replace(/[^a-zA-Z0-9:_-]/g, "");
}

// A whole number within the bounds (numbers written as text too, "+7"), or null: never clamped, a printed value
// out of range is a wrong value.
function boundedInteger(value, min, max) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(String(value).trim().replace(/^\+/, ""));
  return Number.isInteger(number) && number >= min && number <= max ? number : null;
}

// The save that replaces a monster's attack roll: its ability and DC (both needed: the card's spell save DC is not the
// monster's), half damage on a passed save, its area and the condition of a failed save. Null without one.
function attackSaveOf(value) {
  const save = attackSaveAbilitySet.has(value?.save) ? value.save : "";
  const saveDC = boundedInteger(value?.saveDC, 1, 30);
  if (!save || saveDC === null) return null;
  const condition = shortText(value.onFail?.condition, 80);
  // A failure that is no condition of the book (decision D12 of STUDIO_IMPORT_STATBLOCK_TESTO.md): condition is then the
  // pill's name (the action's) and effect its description.
  const effect = shortText(value.onFail?.effect, 400);
  const area = attackAreaOf(value.area);
  const immuneHours = boundedInteger(value.immuneHours, 1, 720);
  return {
    save, saveDC,
    ...(value.saveHalf === true ? { saveHalf: true } : {}),
    ...(area ? { area } : {}),
    ...(condition ? { onFail: { condition, ...(effect ? { effect } : {}), ...attackFailureTimingOf(value.onFail) } } : {}),
    // A success makes the creature immune to this action for these hours (fase 5, lotto 3: Frightful Presence, 24).
    ...(immuneHours !== null ? { immuneHours } : {}),
  };
}

// A hit's effects (fase 5, lotto 4), all optional: a second save of the target ({ ability, dc, half, damage: up to two
// { type, formula }, onFail: a failure as a save action's }), a grapple ({ escapeDC, restrained: held, it is also
// restrained }), prone, a push in feet (moved by hand), a condition the hit gives by itself (apply: { condition, also,
// rounds, until, anchor }, fase 3 lotto 6).
function attackHitEffectsOf(value) {
  if (!value || typeof value !== "object") return null;
  const ability = attackSaveAbilitySet.has(value.save?.ability) ? value.save.ability : "";
  const dc = boundedInteger(value.save?.dc, 1, 30);
  const damage = (Array.isArray(value.save?.damage) ? value.save.damage : [])
    .filter((entry) => attackDamageTypeSet.has(entry?.type)).slice(0, 2)
    .map((entry) => ({ type: entry.type, ...(shortText(entry.formula, 24) ? { formula: shortText(entry.formula, 24) } : {}) }));
  const condition = shortText(value.save?.onFail?.condition, 80);
  const save = ability && dc !== null && (damage.length || condition) ? { ability, dc, ...(value.save.half === true ? { half: true } : {}),
    ...(damage.length ? { damage } : {}), ...(condition ? { onFail: { condition, ...attackFailureTimingOf(value.save.onFail) } } : {}) } : null;
  const escapeDC = boundedInteger(value.grapple?.escapeDC, 1, 30);
  const pushFeet = boundedInteger(value.pushFeet, 5, 300);
  // A condition the hit gives by itself (fase 3, lotto 6: the 2024 "has the Poisoned condition until …"), with its
  // duration as a failure's, never a repeated save.
  const applied = shortText(value.apply?.condition, 80);
  const { repeat: _noRepeat, ...appliedTiming } = applied ? attackFailureTimingOf(value.apply) : {};
  const effects = {
    ...(save ? { save } : {}),
    ...(applied ? { apply: { condition: applied, ...appliedTiming } } : {}),
    ...(escapeDC !== null ? { grapple: { escapeDC, ...(value.grapple.restrained === true ? { restrained: true } : {}) } } : {}),
    ...(value.prone === true ? { prone: true } : {}),
    ...(pushFeet !== null ? { pushFeet } : {}),
  };
  return Object.keys(effects).length ? effects : null;
}

// What a failure lasts (fase 5, lotto 3), all optional: more conditions (also), rounds ("for 1 minute": 10), the end or
// start of the next turn of the target or of the monster (until, anchor), the repeated save (repeat: "turn-end" or
// "turn-start", a success ending it).
function attackFailureTimingOf(value) {
  const also = [...new Set((Array.isArray(value?.also) ? value.also : []).map((name) => shortText(name, 80)).filter(Boolean))].slice(0, 2);
  const rounds = boundedInteger(value?.rounds, 1, 6000);
  const until = ["turn-end", "turn-start"].includes(value?.until) ? value.until : "";
  const repeat = ["turn-end", "turn-start"].includes(value?.repeat) ? value.repeat : "";
  return {
    ...(also.length ? { also } : {}),
    ...(rounds !== null ? { rounds } : {}),
    ...(until ? { until, anchor: value.anchor === "source" ? "source" : "target" } : {}),
    ...(repeat ? { repeat } : {}),
  };
}

// A save's area: its shape and size in feet (a line's width too), or "target" with the creatures it can choose.
function attackAreaOf(value) {
  const shape = attackAreaShapeSet.has(value?.shape) ? value.shape : "";
  if (!shape) return null;
  if (shape === "target") return { shape, maxTargets: boundedInteger(value.maxTargets, 1, 20) ?? 1 };
  const sizeFeet = boundedInteger(value.sizeFeet, 5, 1000);
  if (sizeFeet === null) return null;
  const widthFeet = shape === "line" ? boundedInteger(value.widthFeet, 5, 100) : null;
  // Where it starts (fase 5, lotto 1): "self" (a breath, "within 30 feet of the dragon") or "point"; choice: "each
  // creature of its choice". Optional: an area without them is drawn wherever the GM wants.
  const origin = ["self", "point"].includes(value.origin) ? value.origin : "";
  return { shape, sizeFeet, ...(widthFeet !== null ? { widthFeet } : {}), ...(origin ? { origin } : {}), ...(value.choice === true ? { choice: true } : {}) };
}

// A monster's attack fields besides its damage (attacchi dei mostri, lotto 1), all optional, kept only when valid: the
// save in place of the attack roll (attackSaveOf), else the attack bonus; reach and range in feet (shown, never checked);
// a recharge (Recharge 5–6: 5), uses a day, and a note for what the console does not automate.
function monsterAttackFieldsOf(value, save = attackSaveOf(value)) {
  const attackBonus = save ? null : boundedInteger(value?.attackBonus, -30, 30);
  const reachFeet = boundedInteger(value?.reachFeet, 5, 300);
  const normal = boundedInteger(value?.rangeFeet?.normal, 5, 10000);
  const long = normal === null ? null : boundedInteger(value.rangeFeet.long, normal, 10000);
  const recharge = boundedInteger(value?.recharge, 2, 6);
  const uses = boundedInteger(value?.uses, 1, MAX_QUICK_ACTION_USES);
  const note = shortText(value?.note, MAX_QUICK_ACTION_ATTACK_NOTE);
  // What a weapon attack's hit adds (fase 5, lotto 4): never on a save action, whose failure is its own.
  const onHit = save ? null : attackHitEffectsOf(value?.onHit);
  return {
    ...(attackBonus !== null ? { attackBonus } : {}),
    ...(save || {}),
    ...(onHit ? { onHit } : {}),
    ...(reachFeet !== null ? { reachFeet } : {}),
    ...(normal !== null ? { rangeFeet: { normal, ...(long !== null && long > normal ? { long } : {}) } } : {}),
    ...(recharge !== null ? { recharge } : {}),
    ...(uses !== null ? { uses } : {}),
    ...(note ? { note } : {}),
    // A magic weapon (lotto M5), a character's or a monster's: it gets through the defenses against nonmagical attacks.
    // Switched in the attack console (✦ Magica), stored only when on; never on a save action.
    ...(!save && value?.spellAttack === true ? { spellAttack: true } : {}),
    ...(!save && value?.magical === true ? { magical: true } : {}),
  };
}

// The monster's fields of a stored weapon attack, for the card's editor to keep them on a row it cannot edit yet
// (collectQuickActions rebuilds an attack from its label, range and components). {} for any other action.
export function quickActionMonsterAttackFields(action) {
  if (action?.kind !== "attack" || action.source) return {};
  return monsterAttackFieldsOf(action);
}

// The bonus to hit typed in the card's editor (lot BA1 of docs/STUDIO_GIOCO_ONLINE.md), a character's or a monster's:
// the fields the row keeps, with the box's bonus in place of the stored one; an empty box removes it. A save action has
// no attack roll: its fields stay as they are. Null when the box holds something that is not a bonus from −30 to +30.
export function quickActionAttackFieldsWithBonus(fields, value) {
  const kept = fields && typeof fields === "object" && !Array.isArray(fields) ? fields : {};
  if (kept.save) return { ...kept };
  const { attackBonus: _stored, ...rest } = kept;
  const text = String(value ?? "").trim().replace(/^−/u, "-");
  if (!text) return rest;
  const attackBonus = boundedInteger(text, -30, 30);
  return attackBonus === null ? null : { ...rest, attackBonus };
}

export function sanitizeQuickAction(value) {
  if (!value || typeof value !== "object") return null;

  const id = sanitizeId(value.id);
  const kind = kindSet.has(value.kind) ? value.kind : "";
  const label = shortText(value.label, 80);
  if (!id || !kind || !label) return null;

  const targetMode = targetModeSet.has(value.targetMode)
    ? value.targetMode
    : "selection";

  if (kind === "spell") {
    const spellId = shortText(value.spellId, 160);
    if (!spellId) return null;
    const legacyLaunchMode = value.workflow === "area" ? "review" : "auto";
    const launchMode = spellLaunchModeSet.has(value.launchMode)
      ? value.launchMode
      : legacyLaunchMode;
    // The cost of the cast: a spell slot (the default, never stored, so existing actions keep their shape), a
    // counter of its own (a spell from a feat, a species or an item) or nothing.
    const cost = spellCostSet.has(value.cost) ? value.cost : "slot";
    // A monster's innate spell with a recharge ("Entangling Plants (Recharge 5–6)"): cast without a slot, its recharge
    // counted as an attack's (quickActionRechargePool).
    const recharge = cost === "free" ? boundedInteger(value.recharge, 2, 6) : null;
    return {
      version: QUICK_ACTION_VERSION,
      id,
      label,
      kind,
      spellId,
      targetMode,
      slotLevel: optionalInteger(value.slotLevel, 1, 9),
      turns: optionalInteger(value.turns, 1, 999),
      applyAutomations: value.applyAutomations !== false,
      launchMode,
      ...(cost !== "slot" ? { cost } : {}),
      ...(cost === "uses" ? { uses: optionalInteger(value.uses, 1, MAX_QUICK_ACTION_USES) ?? 1 } : {}),
      ...(recharge !== null ? { recharge } : {}),
    };
  }

  if (kind === "feature") {
    const featureId = shortText(value.featureId, 220);
    if (!featureId) return null;
    return {
      version: QUICK_ACTION_VERSION,
      id,
      label,
      kind,
      featureId,
      targetMode,
    };
  }

  if (kind === "attack") {
    // A cantrip attack: one quick action per caster; the cantrip, its range and its damage are picked in the
    // attack console. spellIds optionally lists the cantrips this actor knows (empty: every attack cantrip).
    if (value.source?.kind === "cantrip") {
      const known = Array.isArray(value.source.spellIds) ? value.source.spellIds : [];
      const spellIds = [...new Set(known.map((spellId) => String(spellId || "")))].filter((spellId) => getPcAttackCantrip(spellId));
      return {
        version: QUICK_ACTION_VERSION,
        id,
        label,
        kind,
        targetMode: "selection",
        source: { kind: "cantrip", ...(spellIds.length ? { spellIds } : {}) },
      };
    }
    // A leveled attack spell (lotto L4): the same shape; the spell and its slot are picked in the attack console.
    if (value.source?.kind === "spell") {
      const known = Array.isArray(value.source.spellIds) ? value.source.spellIds : [];
      const spellIds = [...new Set(known.map((spellId) => String(spellId || "")))].filter((spellId) => getPcAttackSpell(spellId));
      return {
        version: QUICK_ACTION_VERSION,
        id,
        label,
        kind,
        targetMode: "selection",
        source: { kind: "spell", ...(spellIds.length ? { spellIds } : {}) },
      };
    }
    // Component ids come from their position: no identity to persist. The formula is a hint, never evaluated.
    // A monster's save without damage is an attack only when a failed save applies a condition (Frightful Presence).
    const source = Array.isArray(value.components) ? value.components : [];
    const save = attackSaveOf(value);
    if ((!source.length && !save?.onFail) || source.length > MAX_QUICK_ACTION_ATTACK_COMPONENTS) return null;
    const components = [];
    for (const [index, component] of source.entries()) {
      const type = attackDamageTypeSet.has(component?.type) ? component.type : "";
      if (!type) return null;
      const formula = shortText(component.formula, 24);
      components.push({ id: `c${index + 1}`, type, ...(formula ? { formula } : {}) });
    }
    return {
      version: QUICK_ACTION_VERSION,
      id,
      label,
      kind,
      targetMode: "selection",
      range: attackRangeSet.has(value.range) ? value.range : "melee",
      components,
      ...monsterAttackFieldsOf(value, save),
      ...(!save && value.monkWeapon!=="unarmed" && ["duel","off-str","off-dex","great","thrown"].includes(value.fightingStyle)
        && !(value.range!=="ranged" && value.fightingStyle==="thrown")
        && !(value.range==="ranged" && value.fightingStyle==="great") ? {fightingStyle:value.fightingStyle} : {}),
      ...(!save && value.monkWeapon!=="unarmed" && ["finesse","ranged","other"].includes(value.sneakWeapon)
        ? {sneakWeapon:value.sneakWeapon} : {}),
      ...(!save && value.range!=="ranged" && ["str","dex","other"].includes(value.weaponAbility)
        ? {weaponAbility:value.weaponAbility} : {}),
      ...(!save && (["weapon","dedicated"].includes(value.monkWeapon) || (value.monkWeapon === "unarmed" && value.range !== "ranged"))
        ? { monkWeapon:value.monkWeapon } : {}),
      ...(!save && value.monkWeapon!=="unarmed" && shortText(value.kenseiWeapon,60)
        ? {kenseiWeapon:shortText(value.kenseiWeapon,60),...(value.kenseiFixed===true ? {kenseiFixed:true} : {})} : {}),
      ...(!save && value.range==="ranged" && value.magicArrow===true ? {magicArrow:true} : {}),
      ...(!save && value.monkWeapon!=="unarmed" && value.bondedWeapon===true ? {bondedWeapon:true} : {}),
      ...(!save && value.pactWeapon === true ? { pactWeapon: true } : {}),
    };
  }

  const conditionName = shortText(value.conditionName, 80);
  if (!conditionName) return null;
  const expiryMode = expiryModeSet.has(value.expiryMode)
    ? value.expiryMode
    : "manual";
  return {
    version: QUICK_ACTION_VERSION,
    id,
    label,
    kind,
    conditionName,
    targetMode,
    expiryMode,
    duration: expiryMode === "manual"
      ? null
      : optionalInteger(value.duration, 1, 999) ?? 1,
  };
}

// Attacks pasted into the Attacks tab: a JSON array of attacks, or { attacks: [...] } (other fields, such as
// the character's name, are ignored). Each entry is validated as an attack quick action; the ids are the
// caller's. Nothing is saved here: the attacks become editor rows to review.
export function parseQuickActionAttackImport(text) {
  let data;
  try {
    data = JSON.parse(String(text ?? ""));
  } catch {
    return { attacks: [], invalid: 0, error: "Blocco non leggibile: incollalo così com'è." };
  }
  const entries = Array.isArray(data) ? data : Array.isArray(data?.attacks) ? data.attacks : null;
  if (!entries) return { attacks: [], invalid: 0, error: "Nel blocco non c'è un elenco di attacchi." };
  const attacks = [];
  let invalid = 0;
  for (const entry of entries) {
    const attack = entry && typeof entry === "object"
      ? sanitizeQuickAction({ ...entry, id: "import", kind: "attack" })
      : null;
    if (!attack) {
      invalid += 1;
      continue;
    }
    const { id: _id, ...draft } = attack;
    attacks.push(draft);
  }
  return { attacks, invalid, error: "" };
}

// The counter of a spell quick action with its own uses: a class-feature resource pool built from the action, kept in
// classFeatureState.resources like the others (History, Undo, reset at the long rest).
// A monster's attack with uses a day (attacchi dei mostri, lotto 3) has the same counter.
export function quickActionUsesPool(action) {
  const normalized = sanitizeQuickAction(action);
  const uses = normalized?.kind === "spell" && normalized.cost === "uses" ? normalized.uses
    : normalized?.kind === "attack" && !normalized.source && normalized.uses ? normalized.uses : null;
  if (!uses) return null;
  return {
    id: `${QUICK_ACTION_USES_POOL_PREFIX}${normalized.id}`,
    name: `Usi: ${normalized.label}`,
    capacity: { type: "fixed", value: uses },
    refresh: [{ event: "riposo_lungo", amount: "massimo" }],
  };
}

// A monster's attack with a recharge (Recharge 5–6): one charge, spent when it is used and back with a rest. It never
// blocks the attack: the GM rolls the d6 at the table and, when it comes back, simply uses it again. A monster's innate
// spell with a recharge (cost "free") has the same counter, spent when it is cast.
export function quickActionRechargePool(action) {
  const normalized = sanitizeQuickAction(action);
  const counted = normalized?.kind === "attack" ? !normalized.source : normalized?.kind === "spell";
  if (!counted || !normalized.recharge) return null;
  return {
    id: `${QUICK_ACTION_RECHARGE_POOL_PREFIX}${normalized.id}`,
    name: `Ricarica: ${normalized.label}`,
    capacity: { type: "fixed", value: 1 },
    refresh: [{ event: "riposo_breve", amount: "massimo" }, { event: "riposo_lungo", amount: "massimo" }],
  };
}

// Every counter of an action: its uses, its recharge.
export function quickActionResourcePools(action) {
  return [quickActionUsesPool(action), quickActionRechargePool(action)].filter(Boolean);
}

// The recharge of an action (resources is classFeatureState.resources): ready until it is used; null without one.
export function quickActionRechargeState(action, resources = {}) {
  const pool = quickActionRechargePool(action);
  if (!pool) return null;
  const stored = resources?.[pool.id]?.current;
  return { pool, recharge: sanitizeQuickAction(action).recharge, ready: stored === null || stored === undefined || Number(stored) > 0 };
}

// The uses left of an action with its own counter (resources is classFeatureState.resources); null without one.
export function quickActionUsesLeft(action, resources = {}) {
  const pool = quickActionUsesPool(action);
  if (!pool) return null;
  const maximum = pool.capacity.value;
  const stored = resources?.[pool.id]?.current;
  const current = stored === null || stored === undefined ? maximum : Number(stored);
  return { pool, current: Number.isFinite(current) ? Math.max(0, Math.min(maximum, Math.floor(current))) : maximum, maximum };
}

export function isAttackQuickAction(action) {
  return action?.kind === "attack";
}

// limit caps the quick actions, attackLimit the attacks: each list counts on its own.
export function sanitizeQuickActions(values, { limit = MAX_QUICK_ACTIONS, attackLimit = MAX_QUICK_ACTION_ATTACKS } = {}) {
  const source = Array.isArray(values) ? values : [];
  const maximum = Math.max(1, Math.min(256, Math.floor(Number(limit) || MAX_QUICK_ACTIONS)));
  const attackMaximum = Math.max(1, Math.min(256, Math.floor(Number(attackLimit) || MAX_QUICK_ACTION_ATTACKS)));
  const seen = new Set();
  const actions = [];
  let quickCount = 0;
  let attackCount = 0;
  for (const value of source) {
    const action = sanitizeQuickAction(value);
    if (!action || seen.has(action.id)) continue;
    const attack = isAttackQuickAction(action);
    if (attack ? attackCount >= attackMaximum : quickCount >= maximum) continue;
    seen.add(action.id);
    if (action.monkWeapon === "dedicated" && actions.some(other => other.monkWeapon === "dedicated")) delete action.monkWeapon;
    if (action.pactWeapon && actions.some(other => other.pactWeapon)) delete action.pactWeapon;
    if (action.bondedWeapon && actions.filter(other=>other.bondedWeapon).length>=2) delete action.bondedWeapon;
    actions.push(action);
    if (attack) attackCount += 1;
    else quickCount += 1;
  }
  return actions;
}

export function findQuickAction(profile, actionId) {
  const wantedId = sanitizeId(actionId);
  if (!wantedId) return null;
  return sanitizeQuickActions(profile?.quickActions)
    .find((action) => action.id === wantedId) || null;
}

export function quickActionInitialTargetIds(action, sourceId, selectedIds = []) {
  const normalized = sanitizeQuickAction(action);
  if (!normalized) return [];
  const normalizedSourceId = String(sourceId || "").trim();
  if (normalized.targetMode === "self") {
    return normalizedSourceId ? [normalizedSourceId] : [];
  }
  return Array.from(new Set(
    (Array.isArray(selectedIds) ? selectedIds : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean)
  ));
}

export function quickActionDirectTargetIds(action, sourceId, selectedIds = []) {
  const normalized = sanitizeQuickAction(action);
  if (!normalized) return [];
  const initialIds = quickActionInitialTargetIds(
    normalized,
    sourceId,
    selectedIds,
  );
  if (normalized.targetMode === "self") return initialIds;
  return initialIds.length === 1 ? initialIds : [];
}
