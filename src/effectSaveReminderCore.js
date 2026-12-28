import { abjurerSave, SPELL_SAVE_NOTE } from "./wizardOptions.js";
import { VINES, elderSaveNote, elderMagicNote } from "./paladinAncients.js";
import { spellDamageTypes } from "./spellDamageDefenseCore.js";
import { inCorona, coronaNote } from "./clericOptions.js";
import { nimbusSaveNote, wardNote } from "./paladinWard.js";
import { preySaveNote } from "./rangerSlayerDefense.js";
import { UMBRAL_FORM } from "./sorcererOptions.js";
import { GHOST_WALK } from "./phantom.js";
import { rageEndCheck } from "./barbarianRage.js";
import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { ID } from "./constants.js";
import { fearHint } from "./rangerHunterDefense.js";
import { classSaveNote } from "./barbarianCore.js";
import { initiativeTurnKeyAtOrdinal, initiativeTurnMarkOrdinal } from "./turnBoundaryCore.js";
import { fleshToStoneReminderForInstance } from "./fleshToStoneRules.js";
import { contagionReminderForInstance } from "./contagionRules.js";
import { prismaticSprayIndigoReminderForInstance } from "./prismaticSprayRules.js";
import { prismaticWallIndigoReminderForInstance } from "./prismaticWallRules.js";
import {
  buildEffectSaveReminderResolution,
  buildMovementEscapeReminderResolution,
  buildDeferredEffectResolution,
  normalizeReminderResolution,
  REMINDER_RESOLUTIONS_FIELD,
} from "./reminderResolutionCore.js";
import { normalizeDeferredEffects } from "./spellLifecycleContracts.js";
import { abilitySaveDC, spellcastingModifierFromProfile } from "./abilityModifiersCore.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { creatureIsDead } from "./stabilizeSpellRules.js";
import { deathSaveNotice, isDyingPC } from "./deathSaveCore.js";

const META_KEY = `${ID}/meta`;
const CONC_META_KEY = `${ID}/concentration`;
const TIMINGS = new Set(["turn-start", "turn-end", "damage"]);
const CONCENTRATION_TURN_REMINDERS = Object.freeze({});
const ABILITIES = Object.freeze({
  str: Object.freeze({ key: "str", label: "Forza", short: "FOR" }),
  dex: Object.freeze({ key: "dex", label: "Destrezza", short: "DES" }),
  con: Object.freeze({ key: "con", label: "Costituzione", short: "COS" }),
  int: Object.freeze({ key: "int", label: "Intelligenza", short: "INT" }),
  wis: Object.freeze({ key: "wis", label: "Saggezza", short: "SAG" }),
  cha: Object.freeze({ key: "cha", label: "Carisma", short: "CAR" }),
});
const ABILITY_ALIASES = new Map([
  ["str", "str"], ["strength", "str"], ["for", "str"], ["forza", "str"],
  ["dex", "dex"], ["dexterity", "dex"], ["des", "dex"], ["destrezza", "dex"],
  ["con", "con"], ["constitution", "con"], ["cos", "con"], ["costituzione", "con"],
  ["int", "int"], ["intelligence", "int"], ["intelligenza", "int"],
  ["wis", "wis"], ["wisdom", "wis"], ["sag", "wis"], ["saggezza", "wis"],
  ["cha", "cha"], ["charisma", "cha"], ["car", "cha"], ["carisma", "cha"],
]);

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
));

function normalizedAbility(value) {
  const alias = String(value || "")
    .trim()
    .toLocaleLowerCase("it")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return ABILITIES[ABILITY_ALIASES.get(alias)] || null;
}

function optionalDC(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(99, Math.round(number)));
}

export function normalizeEffectSaveReminder(value) {
  if (!value || typeof value !== "object") return null;
  const ability = normalizedAbility(value.ability);
  const timing = String(value.timing || value.event || "").trim();
  const damage = value.damage && typeof value.damage === "object"
    ? {
      ...value.damage,
      ...(value.damage.dice ? { dice: String(value.damage.dice).trim().slice(0, 80) } : {}),
      ...(value.damage.type ? { type: String(value.damage.type).trim().slice(0, 80) } : {}),
      ...(Number.isInteger(Number(value.damage.baseSlot)) && Number(value.damage.baseSlot) >= 0
        ? { baseSlot: Number(value.damage.baseSlot) }
        : {}),
      ...(Number.isInteger(Number(value.damage.additionalPerSlotAbove)) && Number(value.damage.additionalPerSlotAbove) > 0
        ? { additionalPerSlotAbove: Number(value.damage.additionalPerSlotAbove) }
        : {}),
    }
    : null;
  const hasValidDamage = !!(damage?.dice && damage?.type);
  const mode = ["manual-damage", "consume", "manual-heal", "choice"].includes(value.mode)
    ? value.mode
    : (!ability && hasValidDamage ? "manual-damage" : "");
  const informational = mode === "consume";
  const actionableChoice = mode === "choice";
  // CAP-TEMP, lotto T3d: a reminder that offers temporary hit points (Heroism): "source-spell-modifier" is the amount.
  const temporaryHp = mode === "manual-heal" && value.temporaryHp === "source-spell-modifier"
    ? "source-spell-modifier" : "";
  // CAP-REPEAT-HEAL: a reminder that offers a fixed healing (Regenerate's 1 hit point).
  const fixedHealing = mode === "manual-heal" && Number.isInteger(Number(value.fixedHealing)) && Number(value.fixedHealing) > 0
    ? Number(value.fixedHealing) : 0;
  if ((!ability && !hasValidDamage && !informational && !actionableChoice && !temporaryHp && !fixedHealing) || !TIMINGS.has(timing)) return null;
  const dc = optionalDC(value.dc);
  // "source-ability": CD 8 + competenza + modificatore della card della sorgente.
  const dcAbility = value.dcSource === "source-ability" ? normalizedAbility(value.dcAbility) : null;
  const dcSource = value.dcSource === "source-spell"
    ? "source-spell"
    : dcAbility ? "source-ability" : "";
  const resolution = normalizeReminderResolution(value.resolution);
  return {
    ...(ability ? { ability: ability.key } : {}),
    timing,
    actor: value.actor === "source" ? "source" : "target",
    ...(mode ? { mode } : {}),
    ...(temporaryHp ? { temporaryHp } : {}),
    ...(fixedHealing ? { fixedHealing } : {}),
    ...(ability ? { success: value.success === "keep-effect" ? "keep-effect" : "remove-effect" } : {}),
    ...(dc !== null ? { dc } : {}),
    ...(dcSource ? { dcSource } : {}),
    ...(dcAbility ? { dcAbility: dcAbility.key } : {}),
    ...(value.label ? { label: String(value.label).trim().slice(0, 160) } : {}),
    ...(value.failure ? {
      failure: String(value.failure).trim().slice(0, 160),
    } : {}),
    ...(hasValidDamage ? { damage } : {}),
    ...(resolution ? { resolution } : {}),
  };
}

export function normalizeEffectSaveReminders(value) {
  const reminders = (Array.isArray(value) ? value : [value])
    .map(normalizeEffectSaveReminder)
    .filter(Boolean);
  const unique = new Map(reminders.map((reminder) => [
    `${reminder.timing}:${reminder.actor}`,
    reminder,
  ]));
  return [...unique.values()];
}

function conditionInstances(item) {
  const conditions = item?.metadata?.[META_KEY]?.conditions;
  if (Array.isArray(conditions)) return conditions;
  return Array.isArray(conditions?.instances) ? conditions.instances : [];
}

function spellInstances(item) {
  const spells = item?.metadata?.[META_KEY]?.[`${ID}/spells`];
  return Array.isArray(spells) ? spells : [];
}

function normalizedConditionKey(value) {
  return String(value?.condition || value?.name || value || "")
    .trim()
    .toLocaleLowerCase("it")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

const FREEDOM_OF_MOVEMENT_KEYS = new Set([
  "freedom-of-movement",
  "freedom of movement",
  "liberta di movimento",
]);

function freedomEscapeDefinition(item) {
  const condition = conditionInstances(item).find((instance) =>
    instance?.active !== false
      && instance?.mechanics?.movement?.escape
      && typeof instance.mechanics.movement.escape === "object"
  );
  if (condition) {
    return {
      instance: condition,
      escape: condition.mechanics.movement.escape,
    };
  }

  const spell = spellInstances(item).find((entry) =>
    FREEDOM_OF_MOVEMENT_KEYS.has(String(entry?.spellId || "").trim().toLocaleLowerCase("it"))
    || FREEDOM_OF_MOVEMENT_KEYS.has(normalizedConditionKey(entry?.name))
  );
  return spell
    ? {
      instance: {
        id: `spell:${String(spell.instanceId || spell.id || "freedom-of-movement")}`,
        appliedAt: spell.appliedAt,
      },
      escape: {
        costMeters: 1.5,
        conditions: ["Afferrato", "Trattenuto"],
        prompt: "Spendere 1,5 m di movimento per liberarsi?",
      },
    }
    : null;
}

function magicalRestriction(instance) {
  const type = String(instance?.type || instance?.effectType || "")
    .trim()
    .toLocaleLowerCase("it");
  return instance?.magical === true
    || instance?.mechanics?.magical === true
    || String(instance?.sourceType || "").trim().toLocaleLowerCase("it") === "spell"
    || type === "spell"
    || type === "spell-effect";
}

function freedomEscapeNoticesForTiming({
  item,
  timing,
  boundaryActorId,
  eventKey,
  noticeTurnKey,
}) {
  if (timing !== "turn-start" || String(item?.id || "") !== boundaryActorId) return [];
  const definition = freedomEscapeDefinition(item);
  if (!definition) return [];
  if (String(definition.instance?.appliedAt?.turnKey || "").trim() === eventKey) return [];

  const cost = Number(definition.escape?.costMeters);
  const conditionKeys = new Set(
    (Array.isArray(definition.escape?.conditions) ? definition.escape.conditions : [])
      .map(normalizedConditionKey)
      .filter(Boolean),
  );
  if (!Number.isFinite(cost) || cost <= 0 || !conditionKeys.size) return [];

  return conditionInstances(item)
    .filter((restriction) => (
      restriction?.active !== false
      && restriction?.id
      && conditionKeys.has(normalizedConditionKey(restriction))
      && !magicalRestriction(restriction)
    ))
    .map((restriction) => {
      const activationId = `${item.id}:${restriction.id}:movement-escape:${eventKey}`;
      const resolutions = item?.metadata?.[META_KEY]?.[REMINDER_RESOLUTIONS_FIELD];
      if (
        resolutions
        && typeof resolutions === "object"
        && Object.prototype.hasOwnProperty.call(resolutions, activationId)
      ) return null;
      const conditionName = String(restriction.condition || restriction.name || "restrizione")
        .trim() || "restrizione";
      const defaultPrompt = `Spendere ${String(cost).replace(".", ",")} m di movimento per liberarsi da ${conditionName}?`;
      const configuredPrompt = String(definition.escape?.prompt || "").trim();
      const instruction = configuredPrompt
        ? configuredPrompt.replace(/\?\s*$/u, ` da ${conditionName}?`)
        : defaultPrompt;
      const resolution = buildMovementEscapeReminderResolution({
        targetId: item.id,
        restrictionInstanceId: restriction.id,
        activationId,
        turnKey: noticeTurnKey,
        costMeters: cost,
      });
      if (!resolution) return null;
      return {
        activationId,
        turnKey: noticeTurnKey,
        effectName: "Libertà di movimento",
        saveLabel: `Movimento ${String(cost).replace(".", ",")} m`,
        instruction,
        timing,
        kind: "effect-reminder",
        eyebrow: "Libertà di movimento",
        resolution,
        target: {
          id: item.id,
          name: String(item.name || "Token").trim().slice(0, 100) || "Token",
          portrait: itemPortrait(item),
        },
      };
    })
    .filter(Boolean);
}

function concentrationEntries(item) {
  const concentrations = item?.metadata?.[META_KEY]?.[CONC_META_KEY];
  return concentrations && typeof concentrations === "object"
    ? Object.entries(concentrations)
    : [];
}

function concentrationTurnReminder(key, entry) {
  const candidates = [
    entry?.spellId,
    key,
    entry?.name,
  ].map((value) => String(value || "").trim().toLocaleLowerCase("it"));
  return candidates
    .map((candidate) => CONCENTRATION_TURN_REMINDERS[candidate])
    .find(Boolean) || null;
}

export function effectSaveReminderSourceIds(items = []) {
  return uniqueIds((Array.isArray(items) ? items : []).flatMap((item) => (
    conditionInstances(item)
      .filter((instance) => (
        instance?.active !== false
        && normalizeEffectSaveReminders(instance?.saveReminder)
          .some((reminder) => reminder.dcSource === "source-spell" || reminder.dcSource === "source-ability")
      ))
      .map((instance) => instance?.sourceId)
  )));
}

function itemPortrait(item) {
  return tokenPortraitUrl(item).slice(0, 2048);
}

function actorId(value) {
  const id = String(value || "").trim();
  if (!id || id === "__LAIR__" || id.startsWith("__EPIC__")) return "";
  return id.replace(/::p\d+$/, "");
}

function stateSnapshot(state) {
  const order = Array.isArray(state?.order) ? state.order.map(String) : [];
  if (!order.length) return null;
  const current = Math.max(
    0,
    Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)),
  );
  const round = Math.max(1, Math.floor(Number(state?.round) || 1));
  return { order, current, round };
}

function currentTurnStartBoundary(state) {
  const current = stateSnapshot(state);
  if (!current) return null;
  const currentActorId = actorId(current.order[current.current]);
  if (!currentActorId) return null;
  const ordinal = ((current.round - 1) * current.order.length) + current.current;
  return {
    timing: "turn-start",
    actorId: currentActorId,
    turnKey: initiativeTurnKeyAtOrdinal(current.order, ordinal),
    noticeTurnKey: initiativeTurnKeyAtOrdinal(current.order, ordinal),
  };
}

export function effectSaveReminderBoundaries(previousState, nextState) {
  const previous = stateSnapshot(previousState);
  const next = stateSnapshot(nextState);
  if (!previous || !next || previous.order.length !== next.order.length) return [];
  if (previous.order.some((id, index) => id !== next.order[index])) return [];
  const length = next.order.length;
  const previousOrdinal = ((previous.round - 1) * length) + previous.current;
  const nextOrdinal = ((next.round - 1) * length) + next.current;
  const distance = nextOrdinal - previousOrdinal;
  if (distance <= 0 || distance > 1000) return [];

  const boundaries = [];
  for (let ordinal = previousOrdinal; ordinal < nextOrdinal; ordinal += 1) {
    const endingActorId = actorId(next.order[ordinal % length]);
    const startingActorId = actorId(next.order[(ordinal + 1) % length]);
    const endingTurnKey = initiativeTurnKeyAtOrdinal(next.order, ordinal);
    const startingTurnKey = initiativeTurnKeyAtOrdinal(next.order, ordinal + 1);
    if (endingActorId) {
      boundaries.push({
        timing: "turn-end",
        actorId: endingActorId,
        turnKey: endingTurnKey,
        noticeTurnKey: startingTurnKey,
      });
    }
    if (startingActorId) {
      boundaries.push({
        timing: "turn-start",
        actorId: startingActorId,
        turnKey: startingTurnKey,
        noticeTurnKey: startingTurnKey,
      });
    }
  }
  return boundaries;
}

// The turn whose death save is due: the current turn, when the initiative reached it by advancing (a PC that drops to
// 0 HP during its own turn rolls at the start of its next one), never a turn skipped in a batch or a second paragon
// pass. The order may change in the same update (a creature added or removed, the epic turns rebuilt): the turn then
// counts as reached when the initiative moved forward, to a later round or past the turn that was current.
export function deathSaveTurnStartKey(previousInitiativeState, initiativeState) {
  const currentStart = currentTurnStartBoundary(initiativeState);
  if (!currentStart?.turnKey || /::p\d+$/u.test(String(currentStart.turnKey))) return "";
  if (effectSaveReminderBoundaries(previousInitiativeState, initiativeState)
    .some((boundary) => boundary.timing === "turn-start" && boundary.turnKey === currentStart.turnKey)) {
    return currentStart.turnKey;
  }
  const previous = stateSnapshot(previousInitiativeState);
  const next = stateSnapshot(initiativeState);
  if (!previous || !next) return "";
  if (previous.order.length === next.order.length
    && previous.order.every((id, index) => id === next.order[index])) return "";
  if (next.round > previous.round) return currentStart.turnKey;
  if (next.round < previous.round) return "";
  const previousIndex = next.order.indexOf(previous.order[previous.current]);
  return previousIndex >= 0 && previousIndex < next.current ? currentStart.turnKey : "";
}

function spellSaveDC(item) {
  return optionalDC(
    item?.metadata?.[META_KEY]?.initiativeCard?.spellSaveDC,
  );
}

function reminderDC(reminder, instance, itemsById) {
  const explicit = optionalDC(reminder.dc);
  if (explicit !== null) return explicit;
  const source = itemsById.get(String(instance?.sourceId || "").trim());
  if (reminder.dcSource === "source-ability") {
    return optionalDC(abilitySaveDC(source?.metadata?.[META_KEY]?.initiativeCard, reminder.dcAbility));
  }
  if (reminder.dcSource !== "source-spell") return null;
  return spellSaveDC(source);
}

function reminderNotice({
  item,
  instance,
  reminder,
  activationId,
  turnKey,
  itemsById,
}) {
  const ability = ABILITIES[reminder.ability];
  const hasDamageOnly = !ability && !!(reminder.damage?.dice && reminder.damage?.type);
  const informational = !ability && !hasDamageOnly && reminder.mode === "consume";
  const actionableChoice = !ability && !hasDamageOnly && reminder.mode === "choice";
  const offersTempHp = !ability && !hasDamageOnly && !!reminder.temporaryHp;
  const offersHealing = !ability && !hasDamageOnly && !offersTempHp && !!reminder.fixedHealing;
  if (!item?.id || !instance?.id || (!ability && !hasDamageOnly && !informational && !actionableChoice && !offersTempHp && !offersHealing) || !activationId) return null;
  // Nothing to heal: not on the dead, not at full hit points (decision R4).
  if (offersHealing) {
    const meta = item?.metadata?.[META_KEY] || {};
    const state = quickHPStateOf(meta);
    if (creatureIsDead(meta) || state.hp >= state.hpMax) return null;
  }
  const dc = ability ? reminderDC(reminder, instance, itemsById) : null;
  const sourceName = String(
    itemsById.get(String(instance?.sourceId || "").trim())?.name
    || instance?.sourceName
    || ""
  ).trim().slice(0, 100);
  const effectName = String(
    instance.condition || instance.name || instance.effectDetail || "Effetto"
  ).trim().slice(0, 120) || "Effetto";
  const spellName = String(
    instance.spellName
    || (instance.type === "spell" && instance.name ? instance.name : "")
    || ""
  ).trim().slice(0, 120);
  const spellId = String(instance.spellId || "").trim().slice(0, 120);
  // The source's card, read now: when it does not tell the modifier the field stays empty for the GM to fill.
  const sourceModifier = offersTempHp
    ? spellcastingModifierFromProfile(itemsById.get(String(instance?.sourceId || "").trim())?.metadata?.[META_KEY]?.initiativeCard)
    : null;
  const suggestedTempHp = sourceModifier === null ? null : Math.max(0, sourceModifier);
  const saveLabel = ability
    ? `TS ${ability.label}${dc === null ? "" : ` CD ${dc}`}`
    : (reminder.damage?.dice
      ? `Danni (${reminder.damage.dice})`
      : offersTempHp
      ? "PF temporanei"
      : offersHealing
      ? "Cura"
      : (reminder.label || "Promemoria effetto"));
  const instruction = offersTempHp
    ? (suggestedTempHp === null
      ? `Inserisci il modificatore da incantatore di ${sourceName || "chi l'ha lanciato"}.`
      : `Modificatore da incantatore di ${sourceName || "chi l'ha lanciato"}: ${suggestedTempHp}.`)
    : offersHealing
    ? `Recupera ${reminder.fixedHealing} PF all'inizio del turno.`
    : reminder.label || (
    ability
      ? (reminder.success === "remove-effect"
        ? "In caso di successo rimuovi l'effetto."
        : "Risolvi il tiro e mantieni l'effetto.")
      : "Inserisci i danni e conferma."
  );
  const parentSpell = spellInstances(item).find((s) => s.instanceId === instance.parentEffectId);
  const slotLevelCandidate = Number(instance?.slotLevel ?? parentSpell?.castContext?.slotLevel ?? parentSpell?.slotLevel);
  const slotLevel = Number.isInteger(slotLevelCandidate) && slotLevelCandidate >= 0 ? slotLevelCandidate : null;
  const resolution = buildEffectSaveReminderResolution({
    item,
    instance: offersHealing && !instance.spellId && parentSpell?.spellId
      ? { ...instance, spellId: parentSpell.spellId }
      : instance,
    reminder,
    dc,
    activationId,
    turnKey,
    slotLevel,
    suggestedTempHp,
  });
  return {
    activationId,
    turnKey,
    effectName,
    ...(spellName ? { spellName } : {}),
    ...(spellId ? { spellId } : {}),
    saveLabel,
    instruction: [instruction,ability && classSaveNote(item,ability.key,itemsById.values()),ability && preySaveNote(item,instance.sourceId),ability && fearHint(item,instance),ability && (instance.effectId===VINES
      ? elderSaveNote(item,instance.sourceId) : elderMagicNote(item,itemsById.get(instance.sourceId),spellId)),
      ability && (spellId || parentSpell?.spellId) && abjurerSave(item?.metadata?.[META_KEY]?.initiativeCard) && SPELL_SAVE_NOTE,
      ability && spellId && coronaNote(inCorona(item?.metadata?.[META_KEY]),spellDamageTypes(spellId)),
      ability && spellId && nimbusSaveNote(item,itemsById.get(instance.sourceId)),ability && wardNote(item,itemsById.get(instance.sourceId),instance.condition || instance.name || "")].filter(Boolean).join(" · "),
    timing: reminder.timing,
    ...(ability ? { ability: ability.short } : {}),
    ...(dc !== null ? { dc } : {}),
    ...(sourceName ? { sourceName } : {}),
    kind: ability ? "effect-save" : "effect-reminder",
    ...(ability ? {} : {
      eyebrow: informational || actionableChoice || offersTempHp || offersHealing ? "Promemoria effetto" : "Danno continuo",
    }),
    ...(resolution ? { resolution } : {}),
    target: {
      id: item.id,
      name: String(item.name || "Token").trim().slice(0, 100) || "Token",
      portrait: itemPortrait(item),
    },
  };
}

function deferredEffectNotice({
  item,
  instance,
  deferredEffect,
  activationId,
  turnKey,
  itemsById,
}) {
  if (!item?.id || !instance?.id || !deferredEffect?.id || !activationId) return null;
  const save = deferredEffect.save && typeof deferredEffect.save === "object"
    ? deferredEffect.save
    : null;
  const ability = save ? ABILITIES[String(save.ability || "").trim().toLowerCase()] : null;
  const dc = save ? optionalDC(save.dc) : null;
  const source = deferredEffect.provenance || {};
  const sourceName = String(
    itemsById.get(String(instance?.sourceId || source.casterId || "").trim())?.name
      || source.casterName
      || instance?.sourceName
      || ""
  ).trim().slice(0, 100);
  const effectName = String(
    instance.condition || instance.name || deferredEffect.reminder || "Effetto"
  ).trim().slice(0, 120) || "Effetto";
  const saveLabel = ability
    ? `TS ${ability.label}${dc === null ? "" : ` CD ${dc}`}`
    : deferredEffect.reminder;
  const resolution = buildDeferredEffectResolution({
    item,
    instance,
    deferredEffect,
    activationId,
    turnKey,
  });
  return {
    activationId,
    turnKey,
    effectName,
    saveLabel,
    instruction: deferredEffect.reminder,
    ...(deferredEffect.timing !== "immediate"
      ? { timing: deferredEffect.timing }
      : {}),
    ...(ability ? { ability: ability.short } : {}),
    ...(dc !== null ? { dc } : {}),
    ...(sourceName ? { sourceName } : {}),
    kind: ability ? "effect-save" : "effect-reminder",
    eyebrow: ability ? "Tiro salvezza differito" : "Promemoria effetto",
    ...(resolution ? { resolution } : {}),
    target: {
      id: item.id,
      name: String(item.name || "Token").trim().slice(0, 100) || "Token",
      portrait: itemPortrait(item),
    },
  };
}

function pathValue(root, path) {
  return String(path || "").split(".").filter(Boolean).reduce(
    (value, key) => value && typeof value === "object" ? value[key] : undefined,
    root,
  );
}

function spellTurnBoundaryNoticesForTiming({
  items,
  itemsById,
  timing,
  boundaryActorId,
  eventKey,
  noticeTurnKey,
  onlyInstanceId = "",
  onlyDescriptorId = "",
} = {}) {
  const notices = [];
  for (const item of Array.isArray(items) ? items : []) {
    for (const spell of spellInstances(item)) {
      if (onlyInstanceId
        && String(spell?.instanceId || "").trim() !== String(onlyInstanceId).trim()) continue;
      const pendingBoundary = spell?.castContext?.pendingTurnBoundary
        && typeof spell.castContext.pendingTurnBoundary === "object"
        ? spell.castContext.pendingTurnBoundary
        : null;
      if (pendingBoundary) {
        if (String(pendingBoundary.timing || "").trim() !== timing
          || String(pendingBoundary.turnKey || "").trim() !== eventKey) continue;
      } else if (Number.isFinite(Number(spell?.turns)) && Number(spell.turns) <= 0) {
        continue;
      }
      const descriptors = Array.isArray(spell?.castContext?.turnBoundaryNotices)
        ? spell.castContext.turnBoundaryNotices
        : [];
      for (const descriptor of descriptors) {
        if (pendingBoundary
          && String(descriptor?.id || "").trim() !== String(pendingBoundary.descriptorId || "").trim()) continue;
        if (onlyDescriptorId
          && String(descriptor?.id || "").trim() !== String(onlyDescriptorId).trim()) continue;
        if (spell?.pendingTermination && typeof spell.pendingTermination === "object") continue;
        if (String(descriptor?.timing || "").trim() !== timing) continue;
        const casterId = actorId(spell?.casterId || item?.id);
        const expectedActorId = descriptor?.actor === "target"
          ? String(item?.id || "").trim()
          : casterId;
        if (!expectedActorId || expectedActorId !== boundaryActorId) continue;
        const requiredState = String(descriptor?.requiresPlane || "").trim();
        if (requiredState) {
          const actualState = String(
            pathValue(spell?.castContext, descriptor?.statePath)
              || "",
          ).trim();
          if (actualState !== requiredState) continue;
        }
        if (timing === "turn-start"
          && String(spell?.appliedAt?.turnKey || "").trim() === eventKey) continue;
        const instanceId = String(spell?.instanceId || "").trim();
        const descriptorId = String(descriptor?.id || "").trim();
        if (!instanceId || !descriptorId) continue;
        const activationId = String(pendingBoundary?.activationId || "").trim()
          || `${instanceId}:${descriptorId}:${eventKey}`;
        const resolvedBoundary = spell?.castContext?.resolvedTurnBoundary;
        if (
          resolvedBoundary
          && typeof resolvedBoundary === "object"
          && String(resolvedBoundary.activationId || "").trim() === activationId
        ) continue;
        const effectiveNoticeTurnKey = pendingBoundary?.noticeTurnKey || noticeTurnKey;
        const resolutions = item?.metadata?.[META_KEY]?.[REMINDER_RESOLUTIONS_FIELD];
        if (
          resolutions
          && typeof resolutions === "object"
          && Object.prototype.hasOwnProperty.call(resolutions, activationId)
        ) continue;
        const resolution = normalizeReminderResolution({
          mode: "choice",
          target: {
            id: item.id,
            name: String(item.name || "Token").trim().slice(0, 100) || "Token",
          },
          source: {
            id: casterId,
            name: String(itemsById.get(casterId)?.name || "").trim().slice(0, 100),
          },
          choiceLabels: descriptor.choiceLabels,
          outcomes: {
            passed: { mode: "none" },
            failed: { mode: "none" },
          },
          activation: {
            kind: "spell-turn-boundary",
            activationId,
            instanceId,
            spellId: String(spell?.spellId || "").trim(),
            casterId,
            turnKey: eventKey,
            noticeTurnKey: effectiveNoticeTurnKey,
            descriptorId,
            resolutionData: descriptor.resolutionData && typeof descriptor.resolutionData === "object"
              ? descriptor.resolutionData
              : {},
          },
        });
        if (!resolution) continue;
        notices.push({
          activationId,
          turnKey: effectiveNoticeTurnKey,
          effectName: String(descriptor?.title || spell?.name || "Incantesimo")
            .trim().slice(0, 120) || "Incantesimo",
          spellName: String(spell?.name || "Incantesimo").trim().slice(0, 120),
          spellId: String(spell?.spellId || "").trim().slice(0, 120),
          saveLabel: String(descriptor?.label || "Promemoria turno")
            .trim().slice(0, 160) || "Promemoria turno",
          instruction: String(descriptor?.instruction || descriptor?.label || "Risolvi il turno.")
            .trim().slice(0, 320) || "Risolvi il turno.",
          timing,
          kind: "effect-reminder",
          eyebrow: String(descriptor?.title || "Incantesimo").trim().slice(0, 120),
          resolution,
          target: {
            id: item.id,
            name: String(item.name || "Token").trim().slice(0, 100) || "Token",
            portrait: itemPortrait(item),
          },
          casterId,
          casterName: String(itemsById.get(casterId)?.name || "").trim().slice(0, 100),
          sourceId: casterId,
          sourceName: String(itemsById.get(casterId)?.name || "").trim().slice(0, 100),
        });
      }
    }
  }
  return notices;
}

function pendingSpellTurnBoundaryNotices({ items, itemsById } = {}) {
  const notices = [];
  for (const item of Array.isArray(items) ? items : []) {
    for (const spell of spellInstances(item)) {
      const pending = spell?.castContext?.pendingTurnBoundary;
      if (!pending || typeof pending !== "object") continue;
      const timing = String(pending.timing || "").trim();
      const eventKey = String(pending.turnKey || "").trim();
      const boundaryActorId = actorId(pending.actorId || spell?.casterId || item?.id);
      if (!timing || !eventKey || !boundaryActorId) continue;
      notices.push(...spellTurnBoundaryNoticesForTiming({
        items: [item],
        itemsById,
        timing,
        boundaryActorId,
        eventKey,
        noticeTurnKey: String(pending.noticeTurnKey || eventKey).trim() || eventKey,
        onlyInstanceId: spell?.instanceId,
        onlyDescriptorId: pending.descriptorId,
      }));
    }
  }
  return notices;
}

function noticesForTiming(
  items,
  itemsById,
  timing,
  boundaryActorId,
  eventKey,
  noticeTurnKey = eventKey,
  insideObstacle = null,
) {
  const notices = [];
  notices.push(...spellTurnBoundaryNoticesForTiming({
    items,
    itemsById,
    timing,
    boundaryActorId,
    eventKey,
    noticeTurnKey,
  }));
  for (const item of Array.isArray(items) ? items : []) {
    notices.push(...freedomEscapeNoticesForTiming({
      item,
      timing,
      boundaryActorId,
      eventKey,
      noticeTurnKey,
    }));
    for (const instance of conditionInstances(item)) {
      if (instance?.active === false || !instance?.id) continue;
      const rage = timing==="turn-end" && instance.effectId==="barbaro-ira" &&
        rageEndCheck(item.metadata?.[META_KEY],instance,eventKey);
      const umbral=timing==="turn-end" && instance.effectId===UMBRAL_FORM && item.id===boundaryActorId &&
        insideObstacle?.(item,true) && {timing,actor:"target",mode:"manual-damage",damage:{dice:"5",type:"force"},
          label:"Forma d’Ombra · se sei dentro un oggetto, applica 5 danni da forza. Altrimenti indica 0."};
      const ghost=timing==="turn-end" && instance.effectId===GHOST_WALK && item.id===boundaryActorId &&
        insideObstacle?.(item)
        && {timing,actor:"target",mode:"manual-damage",damage:{dice:"1d10",type:"force"},
          label:"Cammino Fantasma · se sei dentro una creatura o un oggetto, applica 1d10 da forza. Altrimenti indica 0."};
      const eagle=timing==="turn-end" && instance.effectId==="barbaro-cammino-del-combattente-totemico-sintonia-totemica-aquila"
        && Number(item.metadata?.[META_KEY]?.elevation)>0 && {timing,actor:"target",mode:"consume",
          label:"Sintonia dell’Aquila · se sei ancora in aria senza altro sostegno, cadi. Verifica la quota."};
      for (const normalizedReminder of normalizeEffectSaveReminders(
        rage || eagle || umbral || ghost || instance.saveReminder,
      )) {
        const fleshReminder = fleshToStoneReminderForInstance({
          instance,
          conditions: conditionInstances(item),
          reminder: normalizedReminder,
        });
        const contagionReminder = contagionReminderForInstance({
          instance,
          reminder: fleshReminder,
        });
        const reminder = prismaticSprayIndigoReminderForInstance({
          instance,
          reminder: contagionReminder,
        });
        const wallReminder = prismaticWallIndigoReminderForInstance({
          instance,
          reminder,
        });
        if (!wallReminder || wallReminder.timing !== timing) continue;
        const wantedActorId = wallReminder.actor === "source"
          ? actorId(instance.sourceId)
          : String(item.id || "").trim();
        if (!wantedActorId || wantedActorId !== boundaryActorId) continue;
        if (
          timing === "turn-start"
          && String(instance?.appliedAt?.turnKey || "").trim() === eventKey
        ) {
          continue;
        }
        const activationId = `${instance.id}:${timing}:${eventKey}`;
        const resolutions = item?.metadata?.[META_KEY]?.[REMINDER_RESOLUTIONS_FIELD];
        if (
          resolutions
          && typeof resolutions === "object"
          && Object.prototype.hasOwnProperty.call(resolutions, activationId)
        ) continue;
        const notice = reminderNotice({
          item,
          instance,
          reminder: wallReminder,
          activationId,
          turnKey: noticeTurnKey,
          itemsById,
        });
        if (notice) notices.push(notice);
      }
      for (const deferredEffect of normalizeDeferredEffects(
        instance.deferredEffects ?? instance.deferredEffect,
      )) {
        if (deferredEffect.timing !== timing) continue;
        const wantedActorId = deferredEffect.actor === "source"
          ? actorId(deferredEffect.provenance?.casterId || instance.sourceId)
          : String(item.id || "").trim();
        if (timing !== "immediate" && (!wantedActorId || wantedActorId !== boundaryActorId)) continue;
        if (
          deferredEffect.anchor === "next-turn"
          && String(instance?.appliedAt?.turnKey || "").trim() === eventKey
        ) continue;
        const activationId = `${item.id}:${instance.id}:deferred:${deferredEffect.id}:${timing}:${eventKey}`;
        const resolutions = item?.metadata?.[META_KEY]?.[REMINDER_RESOLUTIONS_FIELD];
        if (
          resolutions
          && typeof resolutions === "object"
          && Object.prototype.hasOwnProperty.call(resolutions, activationId)
        ) continue;
        const notice = deferredEffectNotice({
          item,
          instance,
          deferredEffect,
          activationId,
          turnKey: noticeTurnKey,
          itemsById,
        });
        if (notice) notices.push(notice);
      }
    }
  }
  return notices;
}

function concentrationNoticesForTiming(
  items,
  timing,
  boundaryActorId,
  eventKey,
  noticeTurnKey = eventKey,
) {
  if (timing !== "turn-start") return [];
  const caster = (Array.isArray(items) ? items : []).find(
    (item) => actorId(item?.id) === boundaryActorId,
  );
  if (!caster?.id) return [];

  const notices = [];
  for (const [key, entry] of concentrationEntries(caster)) {
    const reminder = concentrationTurnReminder(key, entry);
    if (!reminder) continue;
    if (String(entry?.appliedAt?.turnKey || "").trim() === eventKey) continue;
    const reference = String(entry?.instanceId || key).trim();
    if (!reference) continue;
    notices.push({
      activationId: `${reference}:concentration-reminder:${eventKey}`,
      turnKey: noticeTurnKey,
      effectName: String(entry?.name || reminder.effectName)
        .trim()
        .slice(0, 120) || reminder.effectName,
      saveLabel: reminder.saveLabel,
      instruction: reminder.instruction,
      timing,
      kind: "effect-reminder",
      eyebrow: "Concentrazione",
      target: {
        id: caster.id,
        name: String(caster.name || "Token").trim().slice(0, 100) || "Token",
        portrait: itemPortrait(caster),
      },
    });
  }
  return notices;
}

// Death saving throws: the PC at 0 HP, neither stable nor dead, rolls at the start of its own turn.
function deathSaveNoticesForTiming(items, timing, boundaryActorId, eventKey, noticeTurnKey = eventKey) {
  if (timing !== "turn-start") return [];
  const item = (Array.isArray(items) ? items : []).find((entry) => actorId(entry?.id) === boundaryActorId);
  const meta = item?.metadata?.[META_KEY];
  if (!item?.id || !meta || !isDyingPC(meta, conditionInstances(item))) return [];
  const notice = deathSaveNotice({ item, eventKey, noticeTurnKey, portrait: itemPortrait(item) });
  const resolutions = meta[REMINDER_RESOLUTIONS_FIELD];
  if (!notice || (resolutions && typeof resolutions === "object"
    && Object.prototype.hasOwnProperty.call(resolutions, notice.activationId))) return [];
  return [notice];
}

export function planEffectSaveReminderNotices({
  items = [],
  previousInitiativeState = null,
  initiativeState = null,
  includeCurrentTurnStart = true,
  // The turn reached a moment ago (effectSaveReminderController.js): the HP write that dropped its PC to 0 can land
  // just after the turn change.
  recentDeathSaveTurnKey = "",
  insideObstacle = null,
  // The furthest turn already reached (turnBoundaryCore.js, lot L15): a boundary at or before it was already asked
  // for (◀ then ▶, a creature removed before the active one). null: no mark, every boundary counts.
  turnMark = null,
} = {}) {
  const list = Array.isArray(items) ? items : [];
  const itemsById = new Map(list.map((item) => [String(item?.id || ""), item]));
  const markOrdinal = turnMark ? initiativeTurnMarkOrdinal(turnMark, stateSnapshot(initiativeState)?.order || []) : -1;
  const orderLength = stateSnapshot(initiativeState)?.order.length || 0;
  const boundaryOrdinal = (turnKey) => {
    const [round, index] = String(turnKey || "").split(":").map(Number);
    return Number.isInteger(round) && Number.isInteger(index) ? ((round - 1) * orderLength) + index : -1;
  };
  // A turn end at the mark is new (the mark's own turn ends now); a turn start must be past it.
  const beyondMark = (boundary) => markOrdinal < 0 || (boundary.timing === "turn-end"
    ? boundaryOrdinal(boundary.turnKey) >= markOrdinal
    : boundaryOrdinal(boundary.turnKey) > markOrdinal);
  const boundaries = effectSaveReminderBoundaries(
    previousInitiativeState,
    initiativeState,
  ).filter(beyondMark);
  const currentStart = currentTurnStartBoundary(initiativeState);
  // The current turn's start is offered again on every pass (an effect can land just after the turn change; the
  // controller's announced activations drop the repeats). Not behind the mark (◀), and not for the mark's own turn
  // under a shifted key (a creature removed before it): that turn was already asked under its first key.
  const currentStartIsNew = !!currentStart && (() => {
    if (markOrdinal < 0) return true;
    const ordinal = boundaryOrdinal(currentStart.turnKey);
    if (ordinal !== markOrdinal) return ordinal > markOrdinal;
    return currentStart.turnKey === `${turnMark.round}:${turnMark.index}:${turnMark.actorId}`;
  })();
  // A death save comes only when the turn of the PC at 0 HP really starts (deathSaveTurnStartKey).
  const deathSaveTurnKey = (currentStartIsNew ? deathSaveTurnStartKey(previousInitiativeState, initiativeState) : "")
    || (recentDeathSaveTurnKey && currentStart?.turnKey === recentDeathSaveTurnKey ? recentDeathSaveTurnKey : "");
  if (includeCurrentTurnStart) {
    if (currentStartIsNew) boundaries.push(currentStart);
  }
  const uniqueBoundaries = new Map(boundaries.map((boundary) => [
    `${boundary.timing}:${boundary.actorId}:${boundary.turnKey}`,
    boundary,
  ]));
  const notices = [
    ...noticesForTiming(
      list,
      itemsById,
      "immediate",
      "",
      "immediate",
      "",
    ),
    ...[...uniqueBoundaries.values()].flatMap((boundary) => [
    ...noticesForTiming(
      list,
      itemsById,
      boundary.timing,
      boundary.actorId,
      boundary.turnKey,
      boundary.noticeTurnKey,
      insideObstacle,
    ),
    ...concentrationNoticesForTiming(
      list,
      boundary.timing,
      boundary.actorId,
      boundary.turnKey,
      boundary.noticeTurnKey,
    ),
    ]),
    ...(deathSaveTurnKey ? deathSaveNoticesForTiming(
      list,
      currentStart.timing,
      currentStart.actorId,
      currentStart.turnKey,
      currentStart.noticeTurnKey,
    ) : []),
    ...(!includeCurrentTurnStart && currentStart
      ? spellTurnBoundaryNoticesForTiming({
        items: list,
        itemsById,
        timing: currentStart.timing,
        boundaryActorId: currentStart.actorId,
        eventKey: currentStart.turnKey,
        noticeTurnKey: currentStart.noticeTurnKey,
      })
      : []),
    ...pendingSpellTurnBoundaryNotices({ items: list, itemsById }),
  ];
  return [...new Map(notices.map((notice) => [
    notice.activationId,
    notice,
  ])).values()];
}

export function effectSaveReminderNoticesForDamage({
  items = [],
  damageById = new Map(),
  eventId = Date.now(),
} = {}) {
  const list = Array.isArray(items) ? items : [];
  const itemsById = new Map(list.map((item) => [String(item?.id || ""), item]));
  const damagedIds = uniqueIds(
    typeof damageById?.keys === "function"
      ? [...damageById.keys()]
      : Object.keys(damageById || {}),
  );
  return damagedIds.flatMap((itemId) => noticesForTiming(
    list.filter((item) => item?.id === itemId),
    itemsById,
    "damage",
    itemId,
    String(eventId),
  ));
}

function replayNoticeTarget(item, descriptor = {}) {
  const targetId = String(
    descriptor?.targetId
      || descriptor?.notice?.targets?.[0]?.id
      || descriptor?.notice?.resolution?.target?.id
      || "",
  ).trim();
  if (!item?.id || targetId !== String(item.id)) return null;
  return {
    id: targetId,
    name: String(item.name || descriptor?.notice?.targets?.[0]?.name || "Token")
      .trim()
      .slice(0, 100) || "Token",
    portrait: itemPortrait(item),
  };
}

function replayEffectInstance(item, descriptor = {}) {
  const instanceId = String(
    descriptor?.instanceId
      || descriptor?.notice?.resolution?.effect?.instanceId
      || "",
  ).trim();
  if (!instanceId) return { instanceId: "", instance: null };
  const instances = [
    ...conditionInstances(item),
    ...spellInstances(item),
  ];
  return {
    instanceId,
    instance: instances.find((entry) => String(entry?.id || entry?.instanceId || "").trim() === instanceId)
      || null,
  };
}

/**
 * Rebuilds a historical effect-save notice from current canonical items.
 * The historical descriptor supplies only the activation/resolution shape;
 * target identity, active effect presence and resolution state are checked
 * against the current owner state before a replay is accepted.
 */
export function effectSaveReminderNoticeFromHistoryReplay({
  replay = null,
  items = [],
} = {}) {
  const descriptor = replay?.descriptor && typeof replay.descriptor === "object"
    ? replay.descriptor
    : replay;
  const noticeDescriptor = descriptor?.notice && typeof descriptor.notice === "object"
    ? descriptor.notice
    : descriptor;
  const activationId = String(
    replay?.activationId
      || descriptor?.activationId
      || noticeDescriptor?.activationId
      || "",
  ).trim();
  const targetId = String(
    replay?.targetId
      || descriptor?.targetId
      || noticeDescriptor?.targets?.[0]?.id
      || noticeDescriptor?.resolution?.target?.id
      || "",
  ).trim();
  if (!activationId || !targetId) return null;
  const item = (Array.isArray(items) ? items : [])
    .find((candidate) => String(candidate?.id || "") === targetId);
  const target = replayNoticeTarget(item, { ...descriptor, targetId, notice: noticeDescriptor });
  if (!target) return null;
  const resolutions = item?.metadata?.[META_KEY]?.[REMINDER_RESOLUTIONS_FIELD];
  if (
    resolutions
    && typeof resolutions === "object"
    && Object.prototype.hasOwnProperty.call(resolutions, activationId)
  ) return null;

  const { instanceId, instance } = replayEffectInstance(item, {
    ...descriptor,
    notice: noticeDescriptor,
  });
  if (instanceId && (!instance || instance.active === false)) return null;
  const resolutionValue = noticeDescriptor?.resolution;
  const sourceId = String(
    replay?.sourceId
      || descriptor?.sourceId
      || resolutionValue?.source?.id
      || instance?.sourceId
      || "",
  ).trim();
  const instanceSourceId = String(instance?.sourceId || "").trim();
  if (sourceId && instanceSourceId && sourceId !== instanceSourceId) return null;
  const resolution = normalizeReminderResolution(resolutionValue, {
    targetId,
    sourceId: instanceSourceId || sourceId,
    instanceId,
  });
  if (!resolution) return null;
  const sourceItem = (Array.isArray(items) ? items : [])
    .find((candidate) => String(candidate?.id || "") === (instanceSourceId || sourceId));
  const sourceName = String(
    sourceItem?.name
      || noticeDescriptor?.sourceName
      || "",
  ).trim().slice(0, 100);
  const effectName = String(
    noticeDescriptor?.effectName
      || noticeDescriptor?.spellName
      || instance?.condition
      || instance?.name
      || "Effetto",
  ).trim().slice(0, 120) || "Effetto";
  return {
    activationId,
    ...(String(noticeDescriptor?.turnKey || "").trim()
      ? { turnKey: String(noticeDescriptor.turnKey).trim().slice(0, 300) }
      : {}),
    ...(String(noticeDescriptor?.timing || "").trim()
      ? { timing: String(noticeDescriptor.timing).trim().slice(0, 40) }
      : {}),
    effectName,
    ...(String(noticeDescriptor?.spellName || "").trim()
      ? { spellName: String(noticeDescriptor.spellName).trim().slice(0, 120) }
      : {}),
    saveLabel: String(noticeDescriptor?.saveLabel || "Promemoria effetto")
      .trim().slice(0, 160) || "Promemoria effetto",
    instruction: String(noticeDescriptor?.instruction || noticeDescriptor?.saveLabel || "Risolvi il promemoria.")
      .trim().slice(0, 320) || "Risolvi il promemoria.",
    ...(String(noticeDescriptor?.ability || "").trim()
      ? { ability: String(noticeDescriptor.ability).trim().slice(0, 20) }
      : {}),
    ...(Number.isFinite(Number(noticeDescriptor?.dc))
      ? { dc: Number(noticeDescriptor.dc) }
      : {}),
    ...(sourceName ? { sourceName } : {}),
    kind: noticeDescriptor?.kind === "effect-reminder" ? "effect-reminder" : "effect-save",
    ...(String(noticeDescriptor?.eyebrow || "").trim()
      ? { eyebrow: String(noticeDescriptor.eyebrow).trim().slice(0, 80) }
      : {}),
    resolution,
    target: {
      id: target.id,
      name: target.name,
      portrait: target.portrait,
    },
  };
}
