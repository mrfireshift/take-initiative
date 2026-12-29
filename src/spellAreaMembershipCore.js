import { areaContainsBounds, areaHitsBounds } from "./aoeGeometryCore.js";
import { areaAtHeight, areaSolid, riseInSquares } from "./areaHeightCore.js";

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
));

function effectMechanicsWithMovementContext(
  effect,
  { sourceId = "", instanceId = "", zoneId = "" } = {},
) {
  const mechanics = effect?.mechanics;
  if (!mechanics || typeof mechanics !== "object") return null;
  const movement = mechanics.movement;
  if (!movement || typeof movement !== "object") return { ...mechanics };
  const directionalKey = ["directional", "directionalCosts", "directionalCost"]
    .find((key) => movement[key] !== undefined);
  if (!directionalKey) return { ...mechanics, movement: { ...movement } };
  const rawEntries = Array.isArray(movement[directionalKey])
    ? movement[directionalKey]
    : [movement[directionalKey]];
  const directional = rawEntries.map((entry) => (
    entry && typeof entry === "object"
      ? {
        ...entry,
        ...(entry.sourceId || !sourceId ? {} : { sourceId: String(sourceId) }),
        ...(entry.instanceId || !instanceId
          ? {}
          : { instanceId: String(instanceId) }),
        ...(entry.zoneId || !zoneId ? {} : { zoneId: String(zoneId) }),
      }
      : entry
  ));
  return {
    ...mechanics,
    movement: {
      ...movement,
      [directionalKey]: directional,
    },
  };
}

function sameEffectMechanics(left, right) {
  if (!right || typeof right !== "object") return true;
  try {
    return JSON.stringify(left || null) === JSON.stringify(right || null);
  } catch {
    return false;
  }
}

function conditionInstances(item, metaKey) {
  const conditions = item?.metadata?.[metaKey]?.conditions;
  if (Array.isArray(conditions)) return conditions;
  return Array.isArray(conditions?.instances) ? conditions.instances : [];
}

function effectThemeMatches(currentTheme, expectedTheme) {
  if (!expectedTheme || typeof expectedTheme !== "object") return true;
  if (!currentTheme || typeof currentTheme !== "object") return false;
  return Object.entries(expectedTheme).every(([key, value]) =>
    String(currentTheme[key] ?? "") === String(value ?? "")
  );
}

// Player characters only (attitude pc), for an aura that only the heroes resist.
function isPlayerCharacter(item, metaKey) {
  return String(item?.metadata?.[metaKey]?.attitude || "").toLocaleLowerCase("it") === "pc";
}

function attitudeGroup(item, metaKey) {
  const attitude = String(
    item?.metadata?.[metaKey]?.attitude || "neutral"
  ).trim().toLocaleLowerCase("it");
  if (attitude === "enemy") return "enemy";
  if (attitude === "pc" || attitude === "ally") return "friendly";
  return "neutral";
}

// A neutral remains eligible on either side. An unknown source keeps the historical party perspective.
export function nonHostileAreaTarget(source, target, metaKey) {
  const hostileGroup = attitudeGroup(source, metaKey) === "enemy" ? "friendly" : "enemy";
  return attitudeGroup(target, metaKey) !== hostileGroup;
}

function effectMembershipTargetIds(
  effect,
  desiredTargetIds,
  { sourceId = "", items = [], metaKey = "" } = {},
) {
  const targeting = effect?.targeting;
  const desired = uniqueIds(desiredTargetIds);
  if (!targeting || typeof targeting !== "object") return desired;

  const normalizedSourceId = String(sourceId || "").trim();
  const itemsById = new Map(
    (Array.isArray(items) ? items : [])
      .map((item) => [String(item?.id || "").trim(), item])
      .filter(([id]) => id),
  );
  const source = itemsById.get(normalizedSourceId);
  const sourceGroup = attitudeGroup(source, metaKey);
  return desired.filter((targetId) => {
    if (targeting.includeCaster !== true && targetId === normalizedSourceId) {
      return false;
    }
    const target = itemsById.get(targetId);
    if (!target) return true;
    const targetGroup = attitudeGroup(target, metaKey);
    const filter = targeting.filter || "all";
    if (filter === "hostile" && targetGroup === sourceGroup) return false;
    if (filter === "friendly" && targetGroup !== sourceGroup) return false;
    if (filter === "non-hostile" && !nonHostileAreaTarget(targeting.relativeToCaster ? source : null, target, metaKey)) return false;
    if (filter === "pc" && !isPlayerCharacter(target, metaKey)) return false;
    return true;
  });
}

export function areaWithCellPadding(area, paddingSquares) {
  const padding = Math.max(0, Math.floor(Number(paddingSquares) || 0));
  if (!padding || !Array.isArray(area?.cells) || !area.cells.length) {
    return area;
  }
  const cellsByKey = new Map();
  for (const cell of area.cells) {
    const x = Number(cell?.x);
    const y = Number(cell?.y);
    const width = Number(cell?.width);
    const height = Number(cell?.height);
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      continue;
    }
    for (let columnOffset = -padding; columnOffset <= padding; columnOffset += 1) {
      for (let rowOffset = -padding; rowOffset <= padding; rowOffset += 1) {
        const paddedCell = {
          ...cell,
          x: x + columnOffset * width,
          y: y + rowOffset * height,
          ...(Number.isFinite(Number(cell.column))
            ? { column: Number(cell.column) + columnOffset }
            : {}),
          ...(Number.isFinite(Number(cell.row))
            ? { row: Number(cell.row) + rowOffset }
            : {}),
        };
        const key = [
          paddedCell.x,
          paddedCell.y,
          width,
          height,
        ].join(":");
        cellsByKey.set(key, paddedCell);
      }
    }
  }
  return cellsByKey.size
    ? { ...area, cells: [...cellsByKey.values()] }
    : area;
}

export function areaMembershipEffects(rule, ruleChoice = "") {
  const zonePolicy = rule?.zonePolicy;
  const normalizedChoice = String(ruleChoice || "").trim();
  const choiceEffects = zonePolicy?.membershipEffectsByChoice;
  if (
    normalizedChoice
    && choiceEffects
    && typeof choiceEffects === "object"
    && !Array.isArray(choiceEffects)
    && Object.prototype.hasOwnProperty.call(choiceEffects, normalizedChoice)
  ) {
    return Array.isArray(choiceEffects[normalizedChoice])
      ? choiceEffects[normalizedChoice]
      : [];
  }
  if (Array.isArray(zonePolicy?.membershipEffects)) {
    return zonePolicy.membershipEffects;
  }
  if (Array.isArray(rule?.effectPolicy?.effects)) {
    return rule.effectPolicy.effects;
  }
  const auraEffect = rule?.effectPolicy?.mode === "while-inside"
    ? rule.effectPolicy.effect
    : null;
  return auraEffect ? [auraEffect] : [];
}

export function areaMembershipEffectIds(rule) {
  const zonePolicy = rule?.zonePolicy;
  const variants = zonePolicy?.membershipEffectsByChoice;
  const effects = [
    ...(Array.isArray(zonePolicy?.membershipEffects)
      ? zonePolicy.membershipEffects
      : []),
    ...(
      variants && typeof variants === "object" && !Array.isArray(variants)
        ? Object.values(variants).flatMap((entries) => Array.isArray(entries) ? entries : [])
        : []
    ),
    ...areaMembershipEffects(rule),
  ];
  return uniqueIds(effects.map((effect) => effect?.id));
}

export function areaMembershipTargetIds({
  sourceId = "",
  sourceItem = null,
  rule = null,
  area = null,
  candidates = [],
  metaKey = "",
  membershipPaddingSquares = undefined,
  // MP-7 of the VTT: with the height of the area's centre (or base) and the scene's units per square, a sphere, a
  // cylinder or a cube takes only the candidates at its height (each candidate's `height`, its absolute height). Without
  // them, every height, as before.
  centreHeight = null,
  multiplier = 1,
} = {}) {
  if (!rule || !area) return [];
  const normalizedSourceId = String(sourceId || "").trim();
  const source = sourceItem?.id === normalizedSourceId ? sourceItem : candidates.find(
    (entry) => String(entry?.item?.id || "").trim() === normalizedSourceId
  )?.item;
  const sourceGroup = attitudeGroup(source, metaKey);
  const targeting = rule.zonePolicy?.membershipTargeting || rule.targeting || {};
  const paddingSquares = membershipPaddingSquares === undefined
    ? rule.zonePolicy?.membershipPaddingSquares
    : membershipPaddingSquares;
  const membershipArea = areaWithCellPadding(area, paddingSquares);
  const solid = Number.isFinite(Number(centreHeight)) && centreHeight !== null
    ? areaSolid({ rule, type: area?.type })
    : null;
  return uniqueIds(candidates
    .filter(({ item, bounds, height }) => {
      const targetId = String(item?.id || "").trim();
      if (!targetId || !bounds) return false;
      if (!targeting.includeCaster && targetId === normalizedSourceId) {
        return false;
      }
      const filter = targeting.filter || "all";
      const targetGroup = attitudeGroup(item, metaKey);
      if (filter === "hostile" && targetGroup === sourceGroup) return false;
      if (filter === "friendly" && targetGroup !== sourceGroup) return false;
      if (filter === "non-hostile" && !nonHostileAreaTarget(targeting.relativeToCaster ? source : null, item, metaKey)) return false;
      if (filter === "pc" && !isPlayerCharacter(item, metaKey)) return false;
      // The area sliced at the candidate's height first, then padded: a padding is the rule's margin around the area.
      const seen = solid && Number.isFinite(Number(height))
        ? areaWithCellPadding(areaAtHeight(area, solid, riseInSquares(height, centreHeight, multiplier)), paddingSquares)
        : membershipArea;
      return targeting.containment === "fully-inside"
        ? areaContainsBounds(seen, bounds)
        : areaHitsBounds(seen, bounds);
    })
    .map(({ item }) => item.id));
}

export function areaMembershipPlan({
  instanceId = "",
  sourceId = "",
  zoneId = "",
  rule = null,
  ruleChoice = "",
  desiredTargetIds = [],
  castContext = null,
  items = [],
  metaKey = "",
  sourceName = "",
  defaultExpiry = { mode: "manual" },
  effectType = "spell",
  manualRemoval = false,
  removeLinkedTriggerConditions = false,
} = {}) {
  const parentEffectId = String(instanceId || "").trim();
  const effects = areaMembershipEffects(rule, ruleChoice);
  const trackedEffectIds = new Set(areaMembershipEffectIds(rule));
  const expectedEffectIds = new Set(
    effects.map((effect) => String(effect?.id || "").trim()).filter(Boolean),
  );
  const linkedConditionTriggers = removeLinkedTriggerConditions === true
    ? (Array.isArray(rule?.zonePolicy?.triggers) ? rule.zonePolicy.triggers : [])
      .filter((trigger) => trigger?.removeLinkedConditionOnLeave === true)
    : [];
  if (!parentEffectId || (
    !effects.length
    && !linkedConditionTriggers.length
    && !trackedEffectIds.size
  )) {
    return { entering: [], leaving: [], operations: [] };
  }

  const desired = new Set(uniqueIds(desiredTargetIds));
  const effectDesired = new Set();
  const currentMembers = new Set();
  const removals = [];
  const additions = [];
  const skipClassFeatureReconcile = effectType === "class-feature-area";

  for (const effect of effects) {
    const effectId = String(effect?.id || "").trim();
    if (!effectId) continue;
    const expectedMechanics = effectMechanicsWithMovementContext(effect, {
      sourceId,
      instanceId: parentEffectId,
      zoneId,
    });
    const expectedConditionName = String(
      effect?.condition || effect?.label || ""
    ).trim();
    const expectedEffectKind = effect?.condition
      ? ""
      : String(effect?.kind || "").trim();
    const desiredForEffect = new Set(effectMembershipTargetIds(effect, [...desired], {
      sourceId,
      items,
      metaKey,
    }));
    if (effectId==="darkness-obscured" && sourceId && castContext?.shadowDarkness===sourceId)
      desiredForEffect.delete(sourceId);
    for (const targetId of desiredForEffect) effectDesired.add(targetId);
    const currentForEffect = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      for (const instance of conditionInstances(item, metaKey)) {
        if (
          instance?.active === false
          || String(instance?.parentEffectId || "") !== parentEffectId
          || String(instance?.effectId || "") !== effectId
        ) {
          continue;
        }
        const targetId = String(item?.id || "").trim();
        const conditionId = String(instance?.id || "").trim();
        if (!targetId || !conditionId) continue;
        currentMembers.add(targetId);
        const currentConditionName = String(
          instance?.condition || instance?.name || ""
        ).trim();
        const currentEffectKind = String(instance?.effectKind || "").trim();
        if (
          currentConditionName !== expectedConditionName
          || currentEffectKind !== expectedEffectKind
          || !effectThemeMatches(instance?.theme, effect?.theme)
          || !sameEffectMechanics(instance?.mechanics, expectedMechanics)
        ) {
          removals.push({
            itemId: targetId,
            instanceId: conditionId,
            ...(skipClassFeatureReconcile
              ? { skipClassFeatureReconcile: true }
              : {}),
          });
          continue;
        }
        if (currentForEffect.has(targetId)) {
          removals.push({
            itemId: targetId,
            instanceId: conditionId,
            ...(skipClassFeatureReconcile
              ? { skipClassFeatureReconcile: true }
              : {}),
          });
        } else {
          currentForEffect.set(targetId, conditionId);
        }
      }
    }

    for (const [targetId, conditionId] of currentForEffect) {
      if (!desiredForEffect.has(targetId)) {
        removals.push({
          itemId: targetId,
          instanceId: conditionId,
          ...(skipClassFeatureReconcile
            ? { skipClassFeatureReconcile: true }
            : {}),
        });
      }
    }
    const enteringForEffect = [...desiredForEffect].filter(
      (targetId) => !currentForEffect.has(targetId)
    );
    if (enteringForEffect.length) {
      if (!expectedConditionName) continue;
      additions.push({
        type: "condition:add",
        targetIds: enteringForEffect,
        conditionName: expectedConditionName,
        options: {
          sourceId: String(sourceId || "").trim(),
          sourceName: String(sourceName || "").trim(),
          parentEffectId,
          type: effectType,
          effectId,
          ...(!effect?.condition && effect?.kind
            ? { effectKind: effect.kind }
            : {}),
          effectDetail: String(effect.detail || ""),
          ...(Array.isArray(effect?.summaryParts)
            ? { summaryParts: effect.summaryParts }
            : {}),
          ...(manualRemoval ? { manualRemoval: true } : {}),
          ...(effect?.theme && typeof effect.theme === "object"
            ? { theme: { ...effect.theme } }
            : {}),
          ...(expectedMechanics ? { mechanics: expectedMechanics } : {}),
          expiry: effect.expiry && typeof effect.expiry === "object"
            ? { ...effect.expiry }
            : { ...(defaultExpiry || { mode: "manual" }) },
        },
      });
    }
  }

  if (trackedEffectIds.size) {
    for (const item of Array.isArray(items) ? items : []) {
      const targetId = String(item?.id || "").trim();
      if (!targetId) continue;
      for (const instance of conditionInstances(item, metaKey)) {
        const instanceId = String(instance?.id || "").trim();
        const effectId = String(instance?.effectId || "").trim();
        if (
          instance?.active === false
          || !instanceId
          || String(instance?.parentEffectId || "") !== parentEffectId
          || !trackedEffectIds.has(effectId)
          || expectedEffectIds.has(effectId)
        ) continue;
        currentMembers.add(targetId);
        removals.push({
          itemId: targetId,
          instanceId,
          ...(skipClassFeatureReconcile
            ? { skipClassFeatureReconcile: true }
            : {}),
        });
      }
    }
  }

  const linkedRemovalKeys = new Set(
    removals.map((removal) => `${removal.itemId}:${removal.instanceId}`),
  );
  for (const trigger of linkedConditionTriggers) {
    const triggerId = String(trigger?.id || "").trim();
    const failureCondition = trigger?.failureCondition
      || trigger?.resolutionData?.failureCondition;
    const conditionName = String(
      failureCondition?.condition || failureCondition?.name || "",
    ).trim().toLocaleLowerCase("it");
    if (!triggerId || !conditionName) continue;
    for (const item of Array.isArray(items) ? items : []) {
      const targetId = String(item?.id || "").trim();
      if (!targetId || desired.has(targetId)) continue;
      for (const instance of conditionInstances(item, metaKey)) {
        const instanceId = String(instance?.id || "").trim();
        const currentConditionName = String(
          instance?.condition || instance?.name || "",
        ).trim().toLocaleLowerCase("it");
        if (
          instance?.active === false
          || !instanceId
          || String(instance?.parentEffectId || "") !== parentEffectId
          || String(instance?.effectId || "") !== triggerId
          || currentConditionName !== conditionName
        ) continue;
        const key = `${targetId}:${instanceId}`;
        if (linkedRemovalKeys.has(key)) continue;
        linkedRemovalKeys.add(key);
        removals.push({ itemId: targetId, instanceId });
      }
    }
  }

  const operations = [];
  if (removals.length) {
    operations.push({
      type: "condition:remove-instances",
      removals,
    });
  }
  operations.push(...additions);
  const effectiveDesired = effects.length ? effectDesired : desired;
  return {
    entering: [...effectiveDesired].filter((targetId) => !currentMembers.has(targetId)),
    leaving: [...currentMembers].filter((targetId) => !effectiveDesired.has(targetId)),
    operations,
  };
}

export function staleAreaMembershipEffectRemovals(items = [], {
  activeInstanceIds = [],
  effectIds = [],
  metaKey = "",
} = {}) {
  const active = new Set(uniqueIds(activeInstanceIds));
  const effects = new Set(uniqueIds(effectIds));
  const removals = [];
  for (const item of Array.isArray(items) ? items : []) {
    for (const instance of conditionInstances(item, metaKey)) {
      if (
        instance?.active !== false
        && effects.has(String(instance?.effectId || ""))
        && !active.has(String(instance?.parentEffectId || ""))
      ) {
        const instanceId = String(instance?.id || "").trim();
        if (item?.id && instanceId) removals.push({ itemId: item.id, instanceId });
      }
    }
  }
  return removals;
}
