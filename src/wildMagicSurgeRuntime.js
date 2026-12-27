// The Wild Magic Surge engine's writes (wildMagicSurgeCore.js plans them): the operations the Conditions popup, the
// character sheet and the class features write, in one command named after the surge, so History, the combat log
// and Undo show "Impulso di Magia Selvaggia" and take the whole outcome back at once.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  conditionMutationOperations,
  getEffectsMutationSceneContext,
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import { getClassFeatureState } from "./classFeatureRuntime.js";
import { emitMatchedClassFeatureVisual } from "./embersMatchedVisualRenderer.js";
import { getClassFeatureResourcePool } from "./classFeatureCatalog.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { getInitiativeCard } from "./initiativeCards.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";
import { absorbWard } from "./wizardWardDamage.js";
import { componentDamageAfterDefense, damageDefenseFor, damageDefensesForItem } from "./damageDefensesCore.js";
import { takesDeathSaveDamage, isDeadByDeathSaves, planDeathSaveHpChange } from "./deathSaveCore.js";
import { planTransformationRevert } from "./transformationHpCore.js";
import { planDeathWard } from "./reactionHpCore.js";
import { getConditionInstances } from "./conditions.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { refreshConditionLabels } from "./conditions.js";
import { lowestSpentSpellSlot, WILD_MAGIC_SURGE_FEATURE_ID, WILD_MAGIC_TIDES_POOL_ID, wildMagicSurgeRecord } from "./wildMagicSurgeCore.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;

function expectation(meta, field) {
  return Object.prototype.hasOwnProperty.call(meta || {}, field)
    ? { present: true, value: structuredClone(meta[field]) }
    : { present: false };
}

async function appliedAtNow() {
  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  const state = metadata?.[STATE_KEY] || { order: [], current: 0, round: 1 };
  const order = Array.isArray(state.order) ? state.order : [];
  return {
    round: Math.max(1, Number(state.round || 1)),
    actorId: order[state.current] || null,
    phase: "turn",
    turnKey: currentInitiativeTurnKey(state),
  };
}

// Onde di Caos spent: the surge the DM asked for gives its use back.
export async function wildMagicTidesSpent(sorcererId) {
  const [item] = await OBR.scene.items.getItems([sorcererId]);
  return hasSpentTides(item);
}

function hasSpentTides(item) {
  const current = getClassFeatureState(item)?.resources?.[WILD_MAGIC_TIDES_POOL_ID]?.current;
  return current !== null && current !== undefined && Number(current) <= 0;
}

// The writes of each outcome, as operations of one command: the pill or condition, the healing, the resource.
function conditionOperations({ conditionName, targetIds, sourceId = "", sourceName = "", appliedAt, expiry, extraOptions = {} }) {
  return conditionMutationOperations({
    targetIds,
    conditionName,
    mode: "add",
    options: { ...extraOptions, sourceId, sourceName, appliedAt, expiry },
  });
}

function pillOperations(pill, appliedAt) {
  const { expiry, sourceId, sourceName, ...extraOptions } = pill.options;
  // A buff never takes a "custom" slot: it must not evict the target's other effects.
  return conditionOperations({
    conditionName: pill.conditionName, targetIds: pill.targetIds, sourceId, sourceName: sourceName || "", appliedAt, extraOptions,
    expiry: extraOptions.effectId === "buff:wild-magic-81-82:immediate" && appliedAt.actorId
      ? {mode:"turn-end",actor:"target",actorId:appliedAt.actorId,remaining:1} : expiry,
  });
}

function surgeConditionOperations(condition, { appliedAt, sorcererId, sorcererName }) {
  const rounds = Math.floor(Number(condition.rounds) || 0);
  return conditionOperations({
    conditionName: condition.conditionName,
    targetIds: condition.targetIds,
    extraOptions: condition.options,
    sourceId: sorcererId,
    sourceName: sorcererName || "",
    appliedAt,
    expiry: condition.expiry ?? (rounds > 0 ? { mode: "rounds", remaining: rounds } : { mode: "manual" }),
  });
}

function resourceOperation(item, poolId, adjustment, suffix) {
  const pool = getClassFeatureResourcePool(poolId);
  if (!pool) throw new Error(`Risorsa non trovata: ${poolId}.`);
  const card = getInitiativeCard(item) || {};
  return {
    type: "class-feature:adjust-resource",
    operationId: `wild-magic-surge:${Date.now().toString(36)}:${suffix}`,
    sourceId: item.id,
    pool,
    characterBuild: card.characterBuild,
    abilityModifiers: card.abilityModifiers,
    adjustment,
  };
}

// Preview the same zero-HP rules as the coordinator so the later healing starts
// on the surviving creature, including a ward or a return from a temporary form.
function afterSurgeHit(item, change) {
  const meta = item.metadata[META_KEY];
  const damageToHp = change.requested - change.absorbedByTempHp;
  const revert = planTransformationRevert({ itemId:item.id, meta, hpAfter:change.afterHP, damageToHp });
  const before = revert ? { ...meta, hp:revert.stash.hp, hpMax:revert.hpMax } : meta;
  const damage = revert?.excess ?? damageToHp;
  const hpAfter = revert?.hp ?? change.afterHP;
  const ward = planDeathWard({ item:{...item,metadata:{...item.metadata,[META_KEY]:before}}, hpAfter, damage });
  const hp = ward?.hp ?? hpAfter;
  const instances = getConditionInstances(meta.conditions || {});
  if (isDeadByDeathSaves(instances) || planDeathSaveHpChange({meta:before,instances,hpAfter:hp,damage})?.instantDeath) return null;
  return { ...item, metadata:{ ...item.metadata, [META_KEY]:{ ...before, hp, tempHp:change.afterTempHp } } };
}

// Resolve the one physical roll for every selected token. A draining surge deals
// damage first, including any absorbed by temporary HP, then restores the total.
async function checkSurgeRange(source, targets, limit) {
  if (!targets.some(target => target.id !== source.id)) return;
  const [dpi, scale] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
  const distance = reactionDistanceFunction({ dpi, scale });
  for (const target of targets) {
    if (target.id === source.id) continue;
    if (target.attachedTo || !target.metadata?.[META_KEY] || !target.position || !source.position ||
        (distance(source,target) ?? Infinity) > limit)
      throw new Error(`Seleziona solo bersagli entro ${limit} m.`);
  }
}

async function surgeDamage(item, { amount, type, targetIds }) {
  const [targets, dpi, scale] = await Promise.all([
    OBR.scene.items.getItems(targetIds), OBR.scene.grid.getDpi(), OBR.scene.grid.getScale(),
  ]);
  const distance = reactionDistanceFunction({ dpi, scale });
  const updates = [],operations=[];
  const eventId = crypto.randomUUID();
  let total = 0;
  let source = item;
  for (const id of targetIds) {
    const target = id === item.id ? item : targets.find(t => t.id === id);
    const meta = target?.metadata?.[META_KEY];
    if (!Number.isFinite(meta?.hp) || !(meta.hpMax > 0) || target.attachedTo)
      throw new Error("Controlla i bersagli selezionati e i loro PF.");
    if (id !== item.id && (!item.position || !target.position || (distance(item,target) ?? Infinity) > 9))
      throw new Error("Seleziona solo bersagli entro 9 m.");
    const ward=absorbWard(target,amount);
    if (ward) operations.push(ward.operation);
    const value = componentDamageAfterDefense(ward?.remaining ?? amount, "full", damageDefenseFor(damageDefensesForItem(target,META_KEY),type));
    if (!value) continue;
    total += value;
    const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.DAMAGE, value, hp:meta.hp, hpMax:meta.hpMax,
      tempHp:meta.tempHp, deathSaveDamage:takesDeathSaveDamage(meta) });
    if (!change.changed) continue;
    updates.push({ itemId:id, hp:change.afterHP, hpMax:change.hpMax, tempHp:change.afterTempHp,
      expectedHP:expectation(meta,"hp"), expectedHPMax:expectation(meta,"hpMax"),
      hpIntent:{ mode:"damage", amount:value, eventId } });
    if (id === item.id && type === "necrotic") source = afterSurgeHit(item,change);
  }
  if (updates.length) operations.push({type:"hp:set",updates});
  let summary = total + (type === "lightning" ? " danni da fulmine" : " danni necrotici");
  if (type === "necrotic" && total && source && !isDeadByDeathSaves(getConditionInstances(source.metadata[META_KEY].conditions || {}))) {
    const {change,operation} = healOperation(source,{amount:total});
    if (operation) {
      // Both writes in the same command guard the original token snapshot.
      if (source !== item) {
        operation.updates[0].expectedHP = expectation(item.metadata[META_KEY], "hp");
        operation.updates[0].expectedHPMax = expectation(item.metadata[META_KEY], "hpMax");
        delete operation.updates[0].tempHp;
      }
      operations.push(operation);
    }
    summary += " · +" + change.delta + " PF";
  }
  return {operations,summary};
}

function healOperation(item, { amount }) {
  const meta = item?.metadata?.[META_KEY] || {};
  const hp = Number(meta.hp);
  const hpMax = Number(meta.hpMax);
  if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) throw new Error("PF dello Stregone non validi.");
  const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: amount, hp, hpMax, tempHp: meta.tempHp });
  return {
    change,
    operation: change.changed ? {
      type: "hp:set",
      updates: [{
        itemId: item.id,
        hp: change.afterHP,
        hpMax: change.hpMax,
        tempHp: change.afterTempHp,
        hpIntent: { mode: QUICK_HP_MODES.HEAL, amount, eventId: `wild-magic-${Date.now()}` },
        expectedHP: expectation(meta, "hp"),
        expectedHPMax: expectation(meta, "hpMax"),
      }],
    } : null,
  };
}

// The combat log of this page, for a surge that writes nothing (resolved at the table, a spell cast from the panel):
// the entry has no History, as a recorded cast that spends nothing (spellCastRecord.js).
async function recordInCombatLog(entry, sceneEpoch) {
  const [{ startRuntimeOptions }, combatLog] = await Promise.all([
    import("./options/optionsRuntime.js"),
    import("./combatLog.js"),
  ]);
  await startRuntimeOptions().catch(() => {});
  combatLog.mountCombatLogEventSink();
  return combatLog.recordHistoryInCombatLog(entry, { sceneEpoch });
}

/**
 * Applica: one command with the outcome's writes and, when asked, the use of Onde di Caos given back, named
 * "Impulso di Magia Selvaggia (72): ..." in History and in the combat log (wildMagicSurgeRecord). An outcome that
 * writes nothing (at the table, a spell the popup opens in the panel) is still written to the combat log. Then the surge's
 * clip, the same for every row; not for a second write of the same roll (shown).
 */
export async function applyWildMagicSurgePlan(plan, {
  sorcererId, sorcererName = "", recoverTides = false, row = null, roll = null, outcome = "", shown = false,
} = {}) {
  if (!plan?.ok) throw new Error(plan?.error || "Esito non applicabile.");
  const sceneEpoch = currentSceneEpoch();
  const [item] = await OBR.scene.items.getItems([sorcererId]);
  if (!item) throw new Error("Stregone non trovato.");
  if (recoverTides && !hasSpentTides(item)) throw new Error("Onde di Caos già disponibili. Verifica il recupero prima di applicare l’esito.");
  const appliedAt = await appliedAtNow();
  const operations = [];
  const targetIds = new Set([sorcererId]);
  let kind = "class-feature";
  let message = "";
  let done = String(outcome || "").trim();
  if (plan.kind === "buff") {
    if (plan.pill.targetIds.length > 1) {
      const targets = await OBR.scene.items.getItems(plan.pill.targetIds);
      if (targets.length !== plan.pill.targetIds.length) throw new Error("Verifica i bersagli selezionati.");
      await checkSurgeRange(item,targets,9);
    }
    operations.push(...pillOperations(plan.pill, appliedAt));
    for (const id of plan.pill.targetIds) targetIds.add(id);
    if (plan.condition) operations.push(...surgeConditionOperations(plan.condition, { appliedAt, sorcererId, sorcererName }));
    kind = "condition";
    done ||= `pillola «${plan.pill.conditionName}»${plan.condition ? ` e ${plan.condition.conditionName}` : ""}`;
    message = `Pillola «${plan.pill.conditionName}» applicata.`;
  } else if (plan.kind === "condition") {
    const { pcAttackTargetConditionImmune } = await import("./pcAttackCore.js");
    const targets = await OBR.scene.items.getItems(plan.condition.targetIds);
    if (targets.length !== plan.condition.targetIds.length) throw new Error("Verifica i bersagli selezionati.");
    await checkSurgeRange(item,targets,plan.condition.conditionName === "Avvelenato" ? 18 : 9);
    const affected = targets.filter(t => !pcAttackTargetConditionImmune(t,plan.condition.conditionName,item));
    if (affected.length) operations.push(...surgeConditionOperations({...plan.condition,targetIds:affected.map(t=>t.id)},
      { appliedAt, sorcererId, sorcererName }));
    for (const id of plan.condition.targetIds) targetIds.add(id);
    kind = "condition";
    done ||= affected.length ? plan.condition.conditionName : "Immunità a " + plan.condition.conditionName;
    message = affected.length ? plan.condition.conditionName + " applicato." : done;
  } else if (plan.kind === "damage") {
    const damage = await surgeDamage(item,plan.damage);
    operations.push(...damage.operations);
    for (const id of plan.damage.targetIds) targetIds.add(id);
    kind = "hp";
    done ||= damage.summary;
    message = damage.summary;
  } else if (plan.kind === "heal") {
    const { change, operation } = healOperation(item, plan.heal);
    if (operation) operations.push(operation);
    kind = "hp";
    done ||= change.changed ? `+${change.delta} PF (${plan.heal.dice})` : `nessun PF (${plan.heal.dice}, già al massimo)`;
    message = change.changed ? `Recuperati ${change.delta} PF.` : "PF già al massimo.";
  } else if (plan.kind === "sorcery-points") {
    operations.push(resourceOperation(item, plan.poolId, { reset: true }, "points"));
    done ||= "punti stregoneria ripristinati";
    message = "Punti stregoneria ripristinati.";
  } else if (plan.kind === "spell-slot") {
    const slot = lowestSpentSpellSlot(spellSlotStatus(getInitiativeCard(item)?.characterBuild, getClassFeatureState(item).resources));
    if (slot) operations.push(resourceOperation(item, slot.poolId, { delta: 1 }, "slot"));
    done ||= slot ? `slot di ${slot.level}° livello recuperato` : "nessuno slot speso";
    message = slot ? `Slot di ${slot.level}° livello recuperato.` : "Nessuno slot speso da recuperare.";
  } else {
    done ||= "al tavolo";
    message = plan.hint || "Risolvi l'esito al tavolo.";
  }
  if (recoverTides) {
    operations.push(resourceOperation(item, WILD_MAGIC_TIDES_POOL_ID, { delta: 1 }, "tides"));
    done = `${done} · Onde di Caos recuperate`;
    message = `${message} Onde di Caos recuperate.`;
  }
  const record = wildMagicSurgeRecord({ row, roll, outcome: done, sorcererId, sorcererName: sorcererName || item.name || "" });
  if (operations.length) {
    const sceneContext = await getEffectsMutationSceneContext({});
    const mutation = await runEffectsMutation(operations, {
      kind,
      label: record.label,
      targetIds: [...targetIds],
      sceneIdentity: sceneContext.sceneIdentity,
      commandId: sceneContext.commandId,
      history: { kind, label: record.label, payload: record.payload },
    });
    requireAppliedEffectsMutation(mutation);
    await refreshConditionLabels(mutation.changedIds || [...targetIds]);
    if (plan.kind === "damage" && !mutation.duplicate && sceneEpoch === currentSceneEpoch()) {
      const hits = operations.flatMap(op => op.updates || []).filter(u => u.hpIntent?.mode === "damage")
        .map(u => ({ itemId:u.itemId, damage:u.hpIntent.amount, sourceId:sorcererId }));
      const { broadcastConcentrationSaveWarnings } = await import("./concentrationSaveReminder.js");
      await broadcastConcentrationSaveWarnings(hits,{sceneEpoch,eventId:sceneContext.commandId})
        .catch(error => console.warn("[wild-magic] concentrazione", error));
    }
  } else {
    await recordInCombatLog({
      id: "",
      kind,
      label: record.label,
      at: Date.now(),
      changes: [],
      payload: record.payload,
      provenance: { recordingSource: "wild-magic-surge" },
    }, sceneEpoch).catch((error) => console.warn("[wild-magic] combat log:", error?.message || error));
  }
  if (!shown) {
    const eventId = `${globalThis.crypto.randomUUID()}:wild-magic`;
    void emitMatchedClassFeatureVisual({ featureId: WILD_MAGIC_SURGE_FEATURE_ID, casterId: sorcererId, targetIds: [], eventId, lifecycleId: eventId, sceneEpoch })
      .catch((error) => console.warn("[wild-magic] visual:", error?.message || error));
  }
  return { message, label: record.label };
}
