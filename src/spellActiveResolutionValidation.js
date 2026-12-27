import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { areaHitsBounds, buildArea, buildCircleArea } from "./aoeGeometryCore.js";
import { gridPlanarDistance } from "./distance3dCore.js";
import {
  clipChildZoneAreaToParent,
  validateChildZoneContainment,
} from "./spellChildZoneCore.js";
import { mobileAuraTargetIds } from "./spellAuraCore.js";
import {
  spellAreaOriginAdjacentToCaster,
  spellAreaOriginWithinRange,
  spellAreaGridCells,
} from "./spellAreaPlacementCore.js";
import {
  getSpellAreaRuleById,
  getSpellAreaRuleForPlacement,
} from "./spellAreaRules.js";
import {
  SPELL_STATIC_ZONE_META_KEY,
  translatedZoneArea,
} from "./spellStaticZoneCore.js";
import { SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import { wallOfLightTargetWithinRange } from "./wallOfLightActiveCore.js";
import { resolveTargetingCapacity } from "./spellTargetingCapacityCore.js";
import {
  SPELL_ACTIVE_RESOLUTION_ATTACK_OUTCOMES,
  SPELL_ACTIVE_RESOLUTION_PAYLOAD_TYPE,
  SPELL_ACTIVE_RESOLUTION_SAVE_OUTCOMES,
  spellActiveResolutionAttackDamageRequired,
  validateSpellActiveResolutionPayload,
} from "./spellActiveResolutionCore.js";
import {
  PRISMATIC_WALL_SPELL_ID,
  prismaticWallFirstRemainingLayer,
  prismaticWallLayerManagementPlan,
  prismaticWallStateFromCastContext,
  prismaticWallTraversalPlan,
} from "./prismaticWallRules.js";
import {
  BLINK_ID,
  blinkStateFromCastContext,
  validateBlinkReturnPlacement,
} from "./blinkRules.js";
import { spellTeleportActionSubject } from "./spellTeleportCore.js";
import { getSpellStructureRule, planSpellStructureSegmentChange } from "./spellStructureCore.js";
import {
  TELEKINESIS_CONTEST_RESOLUTION_KIND,
  TELEKINESIS_OUTCOMES,
  TELEKINESIS_RANGE_METERS,
  telekinesisActivationAlreadyUsed,
  telekinesisActivationId,
  telekinesisStateFromCastContext,
} from "./telekinesisRules.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;
const CONCENTRATION_KEY = `${ID}/concentration`;
const STATE_KEY = `${ID}/state`;

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean),
));

function conditionInstances(value) {
  if (Array.isArray(value)) return value;
  return Array.isArray(value?.instances) ? value.instances : [];
}

function point(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function itemCenter(bounds, item) {
  const center = point(bounds?.center);
  if (center) return center;
  const min = point(bounds?.min);
  const max = point(bounds?.max);
  if (min && max) return { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 };
  return point(item?.position);
}

function pointsMatch(left, right, tolerance = 1) {
  const first = point(left);
  const second = point(right);
  if (!first || !second) return false;
  return Math.abs(first.x - second.x) <= tolerance
    && Math.abs(first.y - second.y) <= tolerance;
}

function boundsSize(bounds, dpi = 1) {
  const min = point(bounds?.min);
  const max = point(bounds?.max);
  if (!min || !max) return { width: dpi, height: dpi };
  return {
    width: Math.max(1, max.x - min.x),
    height: Math.max(1, max.y - min.y),
  };
}


// Feet as D&D counts them (5 ft = 1,5 m), as the spell ranges do (docs/AREE_SU_GRIGLIA.md, MP-09).
const GRID_UNIT_METERS = Object.freeze({
  m: 1,
  meter: 1,
  meters: 1,
  metro: 1,
  metri: 1,
  ft: 0.3,
  foot: 0.3,
  feet: 0.3,
  cm: 0.01,
  km: 1000,
});

function gridMetersPerCell(scale = {}) {
  const parsed = scale?.parsed && typeof scale.parsed === "object" ? scale.parsed : scale;
  const multiplier = Number(parsed?.multiplier);
  const unit = String(parsed?.unit || "").trim().toLocaleLowerCase("it");
  return (Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1.5)
    * (GRID_UNIT_METERS[unit] || 1);
}

function fixedCasterRadiusConfig(payload = null) {
  const config = payload?.action?.fixedCasterRadius;
  if (!config || typeof config !== "object") return null;
  const value = Number(config.value);
  if (!Number.isFinite(value) || value <= 0 || String(config.unit || "") !== "m") return null;
  return {
    value,
    includeCaster: config.includeCaster === true,
  };
}

function activeParentInstance(items, payload) {
  const wanted = String(payload?.instanceId || "").trim();
  const spellId = String(payload?.spellId || "").trim();
  const casterId = String(payload?.casterId || "").trim();
  if (!wanted || !spellId || !casterId) return false;
  const caster = items.find((item) => item?.id === casterId);
  const spells = caster?.metadata?.[META_KEY]?.[SPELLS_KEY];
  if ((Array.isArray(spells) ? spells : []).some((spell) => (
    String(spell?.instanceId || "") === wanted
    && String(spell?.spellId || "") === spellId
    && String(spell?.casterId || casterId) === casterId
  ))) return true;
  const concentrations = caster?.metadata?.[META_KEY]?.[CONCENTRATION_KEY];
  return Object.values(concentrations && typeof concentrations === "object" ? concentrations : {})
    .some((entry) => (
      String(entry?.instanceId || "") === wanted
      && (!entry?.spellId || String(entry.spellId) === spellId)
    ));
}

function baseActorId(value) {
  return String(value || "").trim().replace(/::p\d+$/u, "");
}

export function telekinesisParentFromItems(allItems, payload) {
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  const spells = caster?.metadata?.[META_KEY]?.[SPELLS_KEY];
  const spellParent = (Array.isArray(spells) ? spells : []).find((spell) => (
    String(spell?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
    && String(spell?.spellId || "").trim() === "telekinesis"
    && String(spell?.casterId || payload?.casterId || "").trim()
      === String(payload?.casterId || "").trim()
  ));
  if (spellParent) return spellParent;
  const concentrations = caster?.metadata?.[META_KEY]?.[CONCENTRATION_KEY];
  const concentration = Object.values(
    concentrations && typeof concentrations === "object" ? concentrations : {},
  ).find((entry) => (
    String(entry?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
    && String(entry?.spellId || "").trim() === "telekinesis"
  ));
  return concentration
    ? {
      ...concentration,
      spellId: "telekinesis",
      casterId: String(payload?.casterId || "").trim(),
    }
    : null;
}

function telekinesisOutcomeValidation(targetIds, outcomes) {
  const ids = uniqueIds(targetIds);
  const keys = outcomeKeys(outcomes);
  const errors = [];
  if (keys.some((id) => !ids.includes(id))) errors.push("outcome-target-mismatch");
  if (ids.length !== 1 || keys.length !== 1 || !TELEKINESIS_OUTCOMES.includes(
    String(outcomes?.[ids[0]] || "").trim(),
  )) {
    errors.push("telekinesis-contest-outcome-invalid");
  }
  return errors;
}

async function telekinesisRangeValidation({ caster, target } = {}) {
  const errors = [];
  const [casterBounds, targetBounds, dpi, scale] = await Promise.all([
    caster
      ? OBR.scene.items.getItemBounds([caster.id]).catch(() => null)
      : null,
    target
      ? OBR.scene.items.getItemBounds([target.id]).catch(() => null)
      : null,
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const casterOrigin = itemCenter(casterBounds, caster);
  const targetOrigin = itemCenter(targetBounds, target);
  if (!casterBounds || !targetBounds || !casterOrigin || !targetOrigin) {
    errors.push("telekinesis-geometry-missing");
  } else if (!spellAreaOriginWithinRange({
    origin: targetOrigin,
    casterOrigin,
    range: { value: TELEKINESIS_RANGE_METERS, unit: "m" },
    dpi,
    scale: scale?.parsed || scale,
  })) {
    errors.push("target-out-of-range");
  }
  return [...new Set(errors)];
}

export async function validateTelekinesisCast({
  casterId = "",
  targetIds = [],
  outcomes = {},
  allItems = [],
} = {}) {
  const errors = [];
  const caster = allItems.find((item) => item?.id === casterId);
  const ids = uniqueIds(targetIds);
  if (!caster) errors.push("caster-missing");
  if (ids.length !== 1 || ids.length !== targetIds.length) {
    errors.push(ids.length !== targetIds.length ? "duplicate-targets" : "single-target-required");
  }
  if (ids.includes(String(casterId || "").trim())) errors.push("caster-target-forbidden");
  const target = allItems.find((item) => item?.id === ids[0]);
  if (!target) errors.push("target-missing");
  if (target && target.layer !== "CHARACTER") errors.push("telekinesis-creature-target-required");
  errors.push(...telekinesisOutcomeValidation(ids, outcomes));
  if (caster && target && target.layer === "CHARACTER") {
    errors.push(...await telekinesisRangeValidation({ caster, target }));
  }
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    caster,
    target,
  };
}

async function validateTelekinesisContest({
  payload,
  targetIds,
  outcomes,
  allItems,
} = {}) {
  const errors = [];
  const parent = telekinesisParentFromItems(allItems, payload);
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  if (!parent) errors.push("telekinesis-parent-missing");
  if (!caster) errors.push("caster-missing");

  const liveState = telekinesisStateFromCastContext(parent?.castContext);
  const snapshotState = telekinesisStateFromCastContext(payload?.castContext);
  if (parent && JSON.stringify(liveState) !== JSON.stringify(snapshotState)) {
    errors.push("telekinesis-state-stale");
  }
  if (parent?.castContext?.telekinesis?.mode
    && parent.castContext.telekinesis.mode !== "creature") {
    errors.push("telekinesis-creature-mode-required");
  }

  const ids = uniqueIds(targetIds);
  if (ids.length !== targetIds.length) errors.push("duplicate-targets");
  if (ids.length !== 1) errors.push("telekinesis-single-target-required");
  if (ids.includes(String(payload?.casterId || "").trim())) {
    errors.push("caster-target-forbidden");
  }
  const target = allItems.find((item) => item?.id === ids[0]);
  if (!target) errors.push("target-missing");
  if (target && target.layer !== "CHARACTER") errors.push("telekinesis-creature-target-required");
  errors.push(...telekinesisOutcomeValidation(ids, outcomes));

  const operation = String(payload?.action?.telekinesisOperation || "").trim();
  if (!liveState.targetId) errors.push("telekinesis-current-target-missing");
  if (operation === "maintain" && ids[0] !== liveState.targetId) {
    errors.push("telekinesis-maintain-target-mismatch");
  }
  if (operation === "retarget" && ids[0] === liveState.targetId) {
    errors.push("telekinesis-retarget-target-unchanged");
  }

  const turnKey = String(payload?.turnKey || "").trim();
  const expectedActivationId = telekinesisActivationId(
    payload?.instanceId,
    payload?.actionId,
    turnKey,
  );
  if (!turnKey || String(payload?.activationId || "").trim() !== expectedActivationId) {
    errors.push("telekinesis-activation-invalid");
  }
  if (telekinesisActivationAlreadyUsed(parent?.castContext, turnKey)) {
    errors.push("telekinesis-activation-already-used");
  }

  let initiativeState = null;
  try {
    const sceneMetadata = await OBR.scene.getMetadata();
    initiativeState = sceneMetadata?.[STATE_KEY] || {};
  } catch {
    initiativeState = null;
  }
  const currentTurnKey = currentInitiativeTurnKey(initiativeState);
  if (!currentTurnKey) {
    errors.push("telekinesis-turn-state-missing");
  } else if (currentTurnKey !== turnKey) {
    errors.push("telekinesis-turn-stale");
  }
  const currentActorId = Array.isArray(initiativeState?.order)
    ? initiativeState.order[Math.max(0, Math.floor(Number(initiativeState?.current) || 0))]
    : "";
  if (currentActorId && baseActorId(currentActorId) !== baseActorId(payload?.casterId)) {
    errors.push("telekinesis-caster-turn-required");
  }

  if (caster && target && target.layer === "CHARACTER") {
    errors.push(...await telekinesisRangeValidation({ caster, target }));
  }
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    parent,
    state: liveState,
    target,
  };
}

function placementArea(placement, { parentArea = null, childKind = "" } = {}) {
  if (!placement?.start || !placement?.end || !placement?.gridOrigin) return null;
  const dpi = Number(placement.dpi);
  if (!Number.isFinite(dpi) || dpi <= 0) return null;
  let area = buildArea(
    String(placement.type || "circle"),
    placement.start,
    placement.end,
    dpi,
    placement.gridOrigin,
    {
      widthSquares: placement.widthSquares,
      widthAnchor: placement.widthAnchor,
      ...(placement.metric === "grid" ? { metric: "grid", footprint: placement.footprint } : {}),
    },
  );
  if (String(childKind || "").trim() === "fissure") {
    area = clipChildZoneAreaToParent({
      parentArea: placement.parentClip || parentArea,
      childArea: {
        ...area,
        centerlineStart: point(placement.start),
        centerlineEnd: point(placement.end),
      },
    });
  }
  return area;
}

function numericRoll(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

function outcomeKeys(outcomes) {
  return outcomes && typeof outcomes === "object" ? Object.keys(outcomes) : [];
}

function validateOutcomes({ targetIds, outcomes, allowed }) {
  const keys = outcomeKeys(outcomes);
  if (keys.some((id) => !targetIds.includes(id))) return ["outcome-target-mismatch"];
  if (targetIds.some((id) => !allowed.includes(String(outcomes?.[id] || "")))) {
    return ["outcomes-incomplete"];
  }
  return [];
}

async function validateSaveArea({ payload, placement, targetIds, outcomes, damageRoll, directHit = null }) {
  const fixedRadius = fixedCasterRadiusConfig(payload);
  const action = payload?.action || {};
  const anchoredToPrimary = action.areaAnchor === "primary-target";
  const allowEmptyTargets = action.allowEmptyTargets === true;
  const errors = [];
  const ids = uniqueIds(targetIds);
  if (!allowEmptyTargets && !ids.length) errors.push("targets-required");
  const anchorTargetId = anchoredToPrimary
    ? String(placement?.anchorTargetId || "").trim()
    : "";
  if (anchoredToPrimary && !anchorTargetId) errors.push("placement-anchor-required");
  if (anchoredToPrimary
    && action.excludeAnchorTarget === true
    && anchorTargetId
    && ids.includes(anchorTargetId)) {
    errors.push("anchor-target-must-be-excluded");
  }
  const targetCapacity = resolveTargetingCapacity({
    mode: "discrete",
    declaration: payload.action,
    targetIds,
    ignoreTargetLimit: payload.ignoreTargetLimit === true,
    initialTargeting: false,
    defaultDiscreteTargeting: false,
    source: "active-action",
  });
  if (targetCapacity.errors.length) errors.push(...targetCapacity.errors);
  if (targetCapacity.exceeded) {
    errors.push("target-limit-exceeded");
  }
  errors.push(...validateOutcomes({
    targetIds,
    outcomes,
    allowed: SPELL_ACTIVE_RESOLUTION_SAVE_OUTCOMES,
  }));
  const damageRequired = !!action.damage
    && (!action.damageRequiredWithTargetsOnly || ids.length > 0);
  if (damageRequired && numericRoll(damageRoll) === null) errors.push("damage-required");
  // Lightning Arrow's own hit: on the creature the burst is anchored to, with its outcome and its roll.
  if (action.directHit) {
    const hitTargetId = String(directHit?.targetId || "").trim();
    if (!anchoredToPrimary || !hitTargetId || hitTargetId !== anchorTargetId) errors.push("direct-hit-target-invalid");
    const hitOutcomes = Array.isArray(action.directHit.outcomes) ? action.directHit.outcomes : [];
    if (!hitOutcomes.includes(String(directHit?.attackOutcome || "").trim())) errors.push("direct-hit-outcome-required");
    if (String(directHit?.damageRoll ?? "").trim() === "" || numericRoll(directHit?.damageRoll) === null) {
      errors.push("direct-hit-damage-required");
    }
  } else if (directHit) {
    errors.push("direct-hit-unexpected");
  }

  // CAP-ORIGIN, lotto O6: an area drawn from the spell's token (the Illusory Dragon's cone) is measured from it.
  const originId = action.placementOrigin === "root" && String(payload.zoneItemId || "").trim()
    ? String(payload.zoneItemId).trim()
    : payload.casterId;
  const [caster] = await OBR.scene.items.getItems([originId]);
  const [anchorTarget] = anchorTargetId
    ? await OBR.scene.items.getItems([anchorTargetId])
    : [];
  const [casterBounds, anchorBounds, dpi, scale] = await Promise.all([
    caster ? OBR.scene.items.getItemBounds([originId]).catch(() => null) : null,
    anchoredToPrimary && anchorTarget
      ? OBR.scene.items.getItemBounds([anchorTargetId]).catch(() => null)
      : null,
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  if (!caster || !casterBounds) errors.push("caster-missing");
  if (anchoredToPrimary && (!anchorTarget || !anchorBounds)) {
    errors.push("anchor-target-missing");
  }
  const anchorCenter = anchoredToPrimary ? itemCenter(anchorBounds, anchorTarget) : null;
  const placementAnchorOrigin = point(placement?.anchorOrigin);
  if (anchoredToPrimary && anchorCenter
    && !pointsMatch(placementAnchorOrigin, anchorCenter, 1)) {
    errors.push("placement-anchor-stale");
  }

  if (ids.length !== targetIds.length) errors.push("duplicate-targets");
  const items = ids.length ? await OBR.scene.items.getItems(ids) : [];
  if (items.length !== ids.length) errors.push("target-missing");
  const bounds = await Promise.all(items.map((item) =>
    OBR.scene.items.getItemBounds([item.id]).catch(() => null)
  ));

  if (fixedRadius) {
    if (!fixedRadius.includeCaster && ids.includes(payload.casterId)) {
      errors.push("caster-target-forbidden");
    }
    const casterOrigin = itemCenter(casterBounds, caster);
    const metersPerCell = gridMetersPerCell(scale);
    const gridOrigin = point(casterBounds?.min);
    const radiusPixels = fixedRadius.value / metersPerCell * Math.max(1, Number(dpi) || 1);
    const circleArea = casterOrigin && gridOrigin
      ? buildCircleArea(
        casterOrigin,
        { x: casterOrigin.x + radiusPixels, y: casterOrigin.y },
        dpi,
        gridOrigin,
      )
      : null;
    items.forEach((item, index) => {
      if (!circleArea || !bounds[index]) {
        errors.push("target-geometry-missing");
        return;
      }
      if (!areaHitsBounds(circleArea, bounds[index])) errors.push("target-out-of-range");
    });
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }

  const rule = getSpellAreaRuleForPlacement(payload.action.placementRuleId);
  const area = placementArea(placement);
  if (!rule || !area || area.type !== rule.geometry.shape) errors.push("placement-invalid");
  if (anchoredToPrimary && area && placementAnchorOrigin
    && !pointsMatch(area.origin, placementAnchorOrigin, 1)) {
    errors.push("placement-anchor-mismatch");
  }
  if (!rule?.targeting?.includeCaster && targetIds.includes(payload.casterId)) {
    errors.push("caster-target-forbidden");
  }
  const origin = point(area?.origin);
  const casterOrigin = itemCenter(casterBounds, caster);
  if (origin && casterOrigin && rule?.placement?.range
    && !spellAreaOriginWithinRange({
      origin,
      casterOrigin,
      range: rule.placement.range,
      dpi,
      scale: scale?.parsed || scale,
    })) {
    errors.push("placement-out-of-range");
  }
  if (origin && casterBounds && rule?.placement?.origin === "caster-adjacent"
    && !spellAreaOriginAdjacentToCaster({ origin, casterBounds, dpi, allowCasterEdge: area?.type === "cone" })) {
    errors.push("placement-not-adjacent");
  }
  if (area && items.some((item, index) => !areaHitsBounds(area, bounds[index]))) {
    errors.push("target-outside-placement");
  }
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

async function validateStorm({ payload, targetIds, outcomes, damageRoll, attackOutcome }) {
  const errors = [];
  const rootId = String(payload?.zoneItemId || "").trim();
  const requiresZoneRoot = payload?.action?.requiresZoneRoot !== false;
  const [root] = rootId ? await OBR.scene.items.getItems([rootId]) : [];
  const metadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  const boardMetadata = root?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  const staticRoot = metadata?.role === "root"
    && String(metadata.instanceId || "") === String(payload.instanceId)
    && String(metadata.casterId || "") === String(payload.casterId);
  const boardRoot = boardMetadata?.kind === "spell-board-token"
    && String(boardMetadata.instanceId || "") === String(payload.instanceId)
    && String(boardMetadata.casterId || "") === String(payload.casterId)
    && String(boardMetadata.spellId || "") === String(payload.spellId);
  if (requiresZoneRoot && (
    !root
    || (!staticRoot && !boardRoot)
  )) errors.push("zone-root-missing");
  const rootArea = staticRoot && root ? translatedZoneArea(root) : null;
  const [caster] = !requiresZoneRoot
    ? await OBR.scene.items.getItems([payload.casterId])
    : [];
  const casterBounds = caster
    ? await OBR.scene.items.getItemBounds([caster.id]).catch(() => null)
    : null;
  const rootOrigin = point(rootArea?.origin)
    || point(root?.position)
    || (!requiresZoneRoot ? itemCenter(casterBounds, caster) : null);
  if (!rootOrigin) errors.push("zone-root-geometry-missing");
  const ids = uniqueIds(targetIds);
  if (ids.length !== 1) errors.push("single-target-required");
  if (ids.includes(payload.casterId)) errors.push("caster-target-forbidden");
  if (!SPELL_ACTIVE_RESOLUTION_ATTACK_OUTCOMES.includes(String(attackOutcome || ""))) {
    errors.push("attack-outcome-invalid");
  }
  // A miss needs no damage when the action asks it on a hit only (Mano arcana's Pugno serrato, as the PC console).
  const damageNeeded = payload?.action?.attack?.damageRequiredOnHitOnly === true
    ? spellActiveResolutionAttackDamageRequired(payload.action, attackOutcome)
    : true;
  if (damageNeeded && numericRoll(damageRoll) === null) errors.push("damage-required");
  const [target] = ids.length ? await OBR.scene.items.getItems(ids) : [];
  const [targetBounds, dpi, scale] = await Promise.all([
    target ? OBR.scene.items.getItemBounds([target.id]).catch(() => null) : null,
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const targetOrigin = itemCenter(targetBounds, target);
  if (!target || !targetBounds) errors.push("target-missing");
  // adjacentRing: the reach of a large root (Mano arcana) is measured from its edge, as for the single saves.
  const rootBounds = payload.action.adjacentRing === true && payload.action.rangeOrigin === "root" && boardRoot
    ? await OBR.scene.items.getItemBounds([root.id]).catch(() => null)
    : null;
  if (targetOrigin && payload.action.range) {
    const metersPerCell = Number(scale?.parsed?.multiplier ?? scale?.multiplier ?? 1.5) || 1.5;
    const planar = rootBounds && targetBounds
      ? gridPlanarDistance(itemCenter(rootBounds, root), targetOrigin, dpi, metersPerCell,
        boundsSize(rootBounds, dpi), boundsSize(targetBounds, dpi))
      : null;
    const inRange = planar
      ? planar.squares > 0 && planar.squares <= 1 + 1e-9
      : payload.action.rangeFromZoneArea === true && rootArea
      ? wallOfLightTargetWithinRange({
        area: rootArea,
        targetBounds,
        range: payload.action.range,
        dpi,
        scale: scale?.parsed || scale,
      })
      : rootOrigin && spellAreaOriginWithinRange({
        origin: targetOrigin,
        casterOrigin: rootOrigin,
        range: payload.action.range,
        dpi,
        scale: scale?.parsed || scale,
      });
    if (!inRange) errors.push("target-out-of-range");
  }
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    insideRoot: !!(rootArea && targetBounds && areaHitsBounds(rootArea, targetBounds)),
  };
}

function itemHasLinkedEffect(item, { parentEffectId = "", effectId = "" } = {}) {
  const wantedParent = String(parentEffectId || "").trim();
  const wantedEffect = String(effectId || "").trim();
  if (!wantedEffect) return true;
  const meta = item?.metadata?.[META_KEY] || {};
  return conditionInstances(meta.conditions).some((instance) => (
    String(instance?.effectId || "").trim() === wantedEffect
    && (!wantedParent || String(instance?.parentEffectId || "").trim() === wantedParent)
  ));
}

async function validateLinkedSave(input) {
  const { payload, targetIds, outcomes, allItems } = input;
  if (payload.action.id !== "witch-bolt-repeat") return validateSingleSave(input);
  const links = allItems.filter(item => itemHasLinkedEffect(item, {
    parentEffectId: payload.instanceId, effectId: "witch-bolt-link",
  })).map(item => item.id);
  if (links.length < 2 && !payload.linkedTargetIds) return validateSingleSave(input);
  // One pulse for both live links. Never accept a stale pair or a replacement target.
  if (links.length !== 2 || targetIds.length !== 2 ||
      links.some(id => !targetIds.includes(id) || !payload.linkedTargetIds?.includes(id))) {
    return { valid: false, errors: ["target-required-effect-missing"] };
  }
  if (Object.keys(outcomes || {}).length !== 2 || links.some(id => outcomes?.[id] !== "failed")) {
    return { valid: false, errors: ["outcomes-incomplete"] };
  }
  const checks = await Promise.all(links.map(id => validateSingleSave({
    ...input, targetIds: [id], outcomes: { [id]: outcomes[id] },
  })));
  const errors = [...new Set(checks.flatMap(check => check.errors))];
  return { valid: !errors.length, errors };
}

async function validateSingleSave({
  payload,
  targetIds,
  outcomes,
  damageRoll,
  saveAbility = "",
  allItems,
}) {
  const errors = [];
  const ids = uniqueIds(targetIds);
  if (ids.length !== 1) errors.push("single-target-required");
  if (ids.includes(payload.casterId)) errors.push("caster-target-forbidden");
  errors.push(...validateOutcomes({
    targetIds: ids,
    outcomes,
    allowed: SPELL_ACTIVE_RESOLUTION_SAVE_OUTCOMES,
  }));
  const declaredAbility = String(payload?.action?.save?.ability || "").trim().toLowerCase();
  const selectedAbility = String(saveAbility || declaredAbility).trim().toLowerCase();
  const abilityOptions = Array.isArray(payload?.action?.save?.abilityOptions)
    ? payload.action.save.abilityOptions
      .map((option) => String(option?.value || "").trim().toLowerCase())
      .filter(Boolean)
    : [];
  if (!selectedAbility
    || (abilityOptions.length
      ? !abilityOptions.includes(selectedAbility)
      : selectedAbility !== declaredAbility)) {
    errors.push("save-ability-invalid");
  }
  if (payload?.action?.damage && numericRoll(damageRoll) === null) errors.push("damage-required");
  const target = allItems.find((item) => item?.id === ids[0]);
  const caster = allItems.find((item) => item?.id === payload.casterId);
  if (!target) errors.push("target-missing");
  if (!caster) errors.push("caster-missing");
  if (target && payload.action.requiredTargetEffectId
    && !itemHasLinkedEffect(target, {
      parentEffectId: payload.instanceId,
      effectId: payload.action.requiredTargetEffectId,
    })) {
    errors.push("target-required-effect-missing");
  }
  const excludedEffectIds = Array.from(new Set([
    String(payload?.action?.excludedTargetEffectId || "").trim(),
    ...(Array.isArray(payload?.action?.excludedTargetEffectIds)
      ? payload.action.excludedTargetEffectIds.map((effectId) => String(effectId || "").trim())
      : []),
  ].filter(Boolean)));
  if (target && excludedEffectIds.some((effectId) => itemHasLinkedEffect(target, {
    parentEffectId: payload.instanceId,
    effectId,
  }))) {
    errors.push("target-excluded-effect-present");
  }
  if (target && caster && payload.action.range) {
    const root = allItems.find((item) => item?.id === payload.zoneItemId);
    const [targetBounds, casterBounds, rootBounds, dpi, scale] = await Promise.all([
      OBR.scene.items.getItemBounds([target.id]).catch(() => null),
      OBR.scene.items.getItemBounds([caster.id]).catch(() => null),
      root ? OBR.scene.items.getItemBounds([root.id]).catch(() => null) : null,
      OBR.scene.grid.getDpi().catch(() => 150),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
    ]);
    const targetOrigin = itemCenter(targetBounds, target);
    const originSource = payload.action.rangeOrigin === "root" ? root : caster;
    const originBounds = payload.action.rangeOrigin === "root" ? rootBounds : casterBounds;
    const rangeOrigin = itemCenter(originBounds, originSource);
    if (!targetBounds || !originBounds) errors.push("target-geometry-missing");
    if (targetOrigin && rangeOrigin) {
      const metersPerCell = Number(scale?.parsed?.multiplier ?? scale?.multiplier ?? 1.5) || 1.5;
      const inRange = payload.action.adjacentRing === true && payload.action.rangeOrigin === "root"
        ? (() => {
          const planar = gridPlanarDistance(
            rangeOrigin,
            targetOrigin,
            dpi,
            metersPerCell,
            boundsSize(originBounds, dpi),
            boundsSize(targetBounds, dpi),
          );
          return planar.squares > 0 && planar.squares <= 1 + 1e-9;
        })()
        : spellAreaOriginWithinRange({
          origin: targetOrigin,
          casterOrigin: rangeOrigin,
          range: payload.action.range,
          dpi,
          scale: scale?.parsed || scale,
        });
      if (!inRange) errors.push("target-out-of-range");
    }
  }
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

async function validateSingleHeal({ payload, targetIds, damageRoll, allItems }) {
  const errors = [];
  const ids = uniqueIds(targetIds);
  if (ids.length !== 1) errors.push("single-target-required");
  if (ids.length !== targetIds.length) errors.push("duplicate-targets");
  if (numericRoll(damageRoll) === null) errors.push("healing-required");

  const target = allItems.find((item) => item?.id === ids[0]);
  const caster = allItems.find((item) => item?.id === payload.casterId);
  if (!target) errors.push("target-missing");
  if (!caster) errors.push("caster-missing");
  const targetMeta = target?.metadata?.[META_KEY] || {};
  if (target && (
    !Object.prototype.hasOwnProperty.call(targetMeta, "hp")
    || !Object.prototype.hasOwnProperty.call(targetMeta, "hpMax")
  )) {
    errors.push("target-hp-required");
  }
  // anyCreature (Goodberry): any creature on the scene may be healed, no aura to be inside.
  if (payload?.action?.anyCreature === true) {
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }

  const membership = payload?.action?.membership;
  const membershipRuleId = String(membership?.ruleId || "").trim();
  const rule = getSpellAreaRuleById(membershipRuleId);
  if (
    !rule
    || rule.kind !== "aura"
    || String(rule.spellId || "").trim() !== String(payload?.spellId || "").trim()
  ) {
    errors.push("aura-membership-invalid");
  }
  if (!caster || !target || !rule) {
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }

  const [casterBounds, targetBounds, dpi, scale] = await Promise.all([
    OBR.scene.items.getItemBounds([caster.id]).catch(() => null),
    OBR.scene.items.getItemBounds([target.id]).catch(() => null),
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const casterOrigin = itemCenter(casterBounds, caster);
  if (!casterBounds || !targetBounds || !casterOrigin) {
    errors.push("aura-geometry-missing");
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }
  const snappedOrigin = typeof OBR.scene.grid.snapPosition === "function"
    ? await OBR.scene.grid.snapPosition(casterOrigin, 1, true, false).catch(() => casterOrigin)
    : casterOrigin;
  const gridOrigin = point(snappedOrigin) || casterOrigin;
  const sizeCells = spellAreaGridCells(rule.geometry?.size, scale?.parsed || scale);
  const area = sizeCells > 0
    ? buildArea(
      rule.geometry.shape,
      casterOrigin,
      { x: casterOrigin.x + sizeCells * Math.max(1, Number(dpi) || 1), y: casterOrigin.y },
      Math.max(1, Number(dpi) || 1),
      gridOrigin,
    )
    : null;
  if (!area) {
    errors.push("aura-geometry-invalid");
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }
  const membershipRule = membership?.targeting && typeof membership.targeting === "object"
    ? {
      ...rule,
      targeting: { ...rule.targeting, ...membership.targeting },
    }
    : rule;
  const currentAuraTargetIds = mobileAuraTargetIds({
    aura: { casterId: payload.casterId, rule: membershipRule },
    area,
    candidates: [
      { item: caster, bounds: casterBounds },
      { item: target, bounds: targetBounds },
    ],
    metaKey: META_KEY,
  });
  if (!currentAuraTargetIds.includes(ids[0])) errors.push("target-outside-aura");
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

function normalizedAttackEntries(attacks = []) {
  return (Array.isArray(attacks) ? attacks : [])
    .map((entry) => ({
      targetId: String(entry?.targetId || entry?.id || "").trim(),
      attackOutcome: String(entry?.attackOutcome || entry?.outcome || "").trim(),
      damageRoll: entry?.damageRoll ?? entry?.damage ?? 0,
    }))
    .filter((entry) => entry.targetId);
}

function childPlacementEntries(placement) {
  if (Array.isArray(placement?.children)) return placement.children.filter(Boolean);
  return placement?.start && placement?.end ? [placement] : [];
}

async function validateChildZone({
  payload,
  placement,
  targetIds,
  outcomes,
  allItems,
}) {
  const errors = [];
  const childZone = payload?.action?.childZone || {};
  const rootId = String(payload?.zoneItemId || "").trim();
  const root = allItems.find((item) => item?.id === rootId);
  const rootMetadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  if (
    !root
    || rootMetadata?.role !== "root"
    || String(rootMetadata.instanceId || "") !== String(payload.instanceId || "")
    || String(rootMetadata.casterId || "") !== String(payload.casterId || "")
  ) {
    errors.push("zone-root-missing");
  }
  const rootArea = root ? translatedZoneArea(root) : null;
  if (!rootArea) errors.push("zone-root-geometry-missing");
  const entries = childPlacementEntries(placement);
  const minimum = Number(childZone.placementCount?.min);
  const maximum = Number(childZone.placementCount?.max);
  if (!Number.isInteger(minimum) || !Number.isInteger(maximum)
    || entries.length < minimum || entries.length > maximum) {
    errors.push("child-placement-count-invalid");
  }
  const ruleId = String(childZone.placementRuleId || payload.action.placementRuleId || "").trim();
  const rule = getSpellAreaRuleForPlacement(ruleId);
  const areas = [];
  for (const entry of entries) {
    const area = placementArea(entry, {
      parentArea: rootArea,
      childKind: childZone.childKind,
    });
    if (!area || !rule || area.type !== rule.geometry.shape) {
      errors.push("child-placement-invalid");
      continue;
    }
    if (!validateChildZoneContainment({
      parentArea: rootArea,
      childArea: area,
      childKind: childZone.childKind,
    })) {
      errors.push("child-placement-outside-parent");
    }
    if (entry.depthRoll !== undefined && entry.depthRoll !== "") {
      const depth = numericRoll(entry.depthRoll);
      const minimumDepth = Number(childZone.depth?.min ?? 1);
      const maximumDepth = Number(childZone.depth?.max ?? 10);
      if (depth === null || !Number.isInteger(depth)
        || depth < minimumDepth || depth > maximumDepth) {
        errors.push("child-depth-invalid");
      }
    }
    areas.push(area);
  }
  const ids = uniqueIds(targetIds);
  if (ids.length !== targetIds.length) errors.push("duplicate-targets");
  if (childZone.resolution === "save") {
    errors.push(...validateOutcomes({
      targetIds: ids,
      outcomes,
      allowed: SPELL_ACTIVE_RESOLUTION_SAVE_OUTCOMES,
    }));
  }
  if (ids.length && areas.length) {
    const targetItems = await OBR.scene.items.getItems(ids);
    if (targetItems.length !== ids.length) errors.push("target-missing");
    const bounds = await Promise.all(targetItems.map((item) =>
      OBR.scene.items.getItemBounds([item.id]).catch(() => null)
    ));
    if (targetItems.some((item, index) =>
      !areas.some((area) => areaHitsBounds(area, bounds[index]))
    )) {
      errors.push("target-outside-child-placement");
    }
  }
  if (childZone.singleActivation === true) {
    const existing = allItems.filter((item) => {
      const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      return metadata?.role === "subzone"
        && String(metadata.parentZoneId || metadata.parentId || "") === rootId
        && String(metadata.parentInstanceId || metadata.instanceId || "")
          === String(payload.instanceId || "")
        && String(metadata.childKind || "") === String(childZone.childKind || "");
    });
    if (existing.length) errors.push("child-activation-already-used");
  }
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    areas,
  };
}

function prismaticWallParent(allItems, payload) {
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  const spells = caster?.metadata?.[META_KEY]?.[SPELLS_KEY];
  return (Array.isArray(spells) ? spells : []).find((spell) => (
    String(spell?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
    && String(spell?.spellId || "").trim() === PRISMATIC_WALL_SPELL_ID
    && String(spell?.casterId || payload?.casterId || "").trim() === String(payload?.casterId || "").trim()
  )) || null;
}

function prismaticWallStateSnapshotMatches(live, snapshot) {
  return live.shape === snapshot.shape
    && JSON.stringify(live.remainingLayers) === JSON.stringify(snapshot.remainingLayers)
    && JSON.stringify(live.exemptCreatureIds) === JSON.stringify(snapshot.exemptCreatureIds);
}

async function validatePrismaticWall({
  payload,
  targetIds,
  layerOutcomes,
  layerDamage,
  layerId,
  traversalId,
  allItems,
} = {}) {
  const errors = [];
  const parent = prismaticWallParent(allItems, payload);
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  if (!parent) errors.push("prismatic-wall-parent-missing");
  if (!caster) errors.push("caster-missing");

  const rootId = String(payload?.zoneItemId || "").trim();
  const root = allItems.find((item) => item?.id === rootId);
  const rootMetadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  if (
    !root
    || rootMetadata?.role !== "root"
    || String(rootMetadata.instanceId || "").trim() !== String(payload?.instanceId || "").trim()
    || String(rootMetadata.casterId || "").trim() !== String(payload?.casterId || "").trim()
    || String(rootMetadata.spellId || "").trim() !== PRISMATIC_WALL_SPELL_ID
  ) {
    errors.push("prismatic-wall-zone-root-missing");
  }

  const liveState = prismaticWallStateFromCastContext(parent?.castContext);
  const snapshotState = prismaticWallStateFromCastContext(payload?.castContext);
  if (parent && !prismaticWallStateSnapshotMatches(liveState, snapshotState)) {
    errors.push("prismatic-wall-state-stale");
  }

  const kind = String(payload?.action?.resolutionKind || "").trim();
  if (kind === "prismatic-wall-layers") {
    if (uniqueIds(targetIds).length) errors.push("prismatic-wall-layer-targets-forbidden");
    const plan = prismaticWallLayerManagementPlan({
      remainingLayers: liveState.remainingLayers,
      layerId,
    });
    if (!String(layerId || "").trim()) errors.push("prismatic-wall-layer-required");
    errors.push(...(plan.errors || []));
    return {
      valid: errors.length === 0,
      errors: [...new Set(errors)],
      parent,
      state: liveState,
      plan,
    };
  }

  const ids = uniqueIds(targetIds);
  if (ids.length !== 1) errors.push("prismatic-wall-target-count-invalid");
  if (ids.includes(String(payload?.casterId || "").trim())) {
    errors.push("caster-target-forbidden");
  }
  const target = allItems.find((item) => item?.id === ids[0]);
  if (!target) errors.push("target-missing");
  const normalizedTraversalId = String(traversalId || "").trim();
  if (!normalizedTraversalId) errors.push("prismatic-wall-traversal-id-required");
  if (liveState.resolvedTraversalIds.includes(normalizedTraversalId)) {
    errors.push("prismatic-wall-traversal-already-resolved");
  }
  const exempt = liveState.exemptCreatureIds.includes(ids[0]);
  const outcomeKeys = layerOutcomes && typeof layerOutcomes === "object"
    ? Object.keys(layerOutcomes)
    : [];
  const damageKeys = layerDamage && typeof layerDamage === "object"
    ? Object.keys(layerDamage)
    : [];
  if (outcomeKeys.some((key) => !liveState.remainingLayers.includes(key))) {
    errors.push("prismatic-wall-outcome-layer-mismatch");
  }
  if (damageKeys.some((key) => !liveState.remainingLayers.includes(key))) {
    errors.push("prismatic-wall-damage-layer-mismatch");
  }
  const plan = prismaticWallTraversalPlan({
    targetId: ids[0],
    remainingLayers: liveState.remainingLayers,
    outcomes: layerOutcomes,
    damageTotals: layerDamage,
    parentEffectId: payload?.instanceId,
    sourceId: payload?.casterId,
    sourceName: payload?.casterName,
    exempt,
  });
  errors.push(...(plan.errors || []).map((error) => error?.code || error));
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    parent,
    state: liveState,
    plan,
    target,
    firstRemainingLayer: prismaticWallFirstRemainingLayer(liveState.remainingLayers),
  };
}

function blinkParent(allItems, payload) {
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  const spells = caster?.metadata?.[META_KEY]?.[SPELLS_KEY];
  return (Array.isArray(spells) ? spells : []).find((spell) => (
    String(spell?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
    && String(spell?.spellId || "").trim() === BLINK_ID
    && String(spell?.casterId || payload?.casterId || "").trim()
      === String(payload?.casterId || "").trim()
  )) || null;
}

async function validateBlinkReturn({
  payload,
  placement,
  targetIds,
  allItems,
} = {}) {
  const errors = [];
  const parent = blinkParent(allItems, payload);
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  if (!parent) errors.push("blink-parent-missing");
  if (!caster) errors.push("caster-missing");
  const state = blinkStateFromCastContext(parent?.castContext);
  if (state.plane !== "ethereal") errors.push("blink-return-not-ethereal");
  const ids = uniqueIds(targetIds);
  if (ids.some((id) => id !== String(payload?.casterId || "").trim())) {
    errors.push("blink-return-target-invalid");
  }
  const chosenPosition = point(
    placement?.position || placement?.returnPosition || placement,
  );
  const [casterBounds, dpi, scale] = await Promise.all([
    caster
      ? OBR.scene.items.getItemBounds([caster.id]).catch(() => null)
      : null,
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const placementValidation = validateBlinkReturnPlacement({
    departurePosition: state.departurePosition,
    chosenPosition,
    dpi,
    scale: scale?.parsed || scale,
    fallback: placement?.fallback === true,
    enforceDistance: false,
    maxMeters: payload?.action?.maxMeters || 3,
  });
  errors.push(...placementValidation.errors);
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    parent,
    state,
    chosenPosition,
    placementValidation,
  };
}

// CAP-STRUCTURE: the panel or pillar chosen, still standing, and a damage (a collapse needs none).
function validateStructureSegment({
  payload,
  segmentIndex,
  damageRoll,
  damageType,
  allItems,
} = {}) {
  const rule = getSpellStructureRule(payload?.spellId);
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  const spells = caster?.metadata?.[META_KEY]?.[SPELLS_KEY];
  const parent = (Array.isArray(spells) ? spells : []).find((spell) => (
    String(spell?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
  )) || null;
  if (!rule) return { valid: false, errors: ["structure-rule-missing"] };
  if (!parent) return { valid: false, errors: ["structure-parent-missing"] };
  const plan = planSpellStructureSegmentChange({
    rule,
    state: parent.castContext?.structure,
    index: segmentIndex,
    amount: numericRoll(damageRoll) ?? 0,
    type: damageType,
    operation: String(payload?.action?.structure?.operation || "damage").trim(),
  });
  return { valid: plan.valid, errors: [...plan.errors], plan };
}

// CAP-TELEPORT: the creature moved and the cell chosen. The tool keeps the click within the rule's range; free space
// and sight stay the GM's, as for Blink's return.
function validateTeleportAction({
  payload,
  placement,
  targetIds,
  allItems,
} = {}) {
  const errors = [];
  const subject = spellTeleportActionSubject(payload?.action);
  const casterId = String(payload?.casterId || "").trim();
  const ids = uniqueIds(targetIds);
  if (subject === "caster" && ids.some((id) => id !== casterId)) errors.push("teleport-target-invalid");
  if (subject === "target" && ids.length !== 1) errors.push("teleport-target-required");
  const subjectId = subject === "caster" ? casterId : ids[0] || "";
  const item = subjectId ? allItems.find((entry) => entry?.id === subjectId) : null;
  if (!item) errors.push(subject === "caster" ? "caster-missing" : "target-missing");
  else if (item.layer !== "CHARACTER") errors.push("teleport-target-not-creature");
  const position = point(placement?.position || placement);
  if (!position) errors.push("teleport-position-required");
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    subjectId,
    position,
  };
}

export async function validateSpellActiveResolutionCommit({
  payload = null,
  placement = null,
  targetIds = [],
  outcomes = {},
  damageRoll = 0,
  attackOutcome = "",
  saveAbility = "",
  attacks = [],
  layerOutcomes = {},
  layerDamage = {},
  layerId = "",
  traversalId = "",
  directHit = null,
  segmentIndex = 0,
  damageType = "",
} = {}) {
  const payloadValidation = validateSpellActiveResolutionPayload(payload);
  const errors = [...payloadValidation.errors];
  if (payload?.type !== SPELL_ACTIVE_RESOLUTION_PAYLOAD_TYPE) {
    return { valid: false, errors };
  }
  // The popup runs in a separate runtime and cannot compare its local epoch
  // with the one captured by the controller. The background mutation
  // coordinator performs the authoritative scene/epoch check before commit.
  const allItems = await OBR.scene.items.getItems();
  if (!activeParentInstance(allItems, payload)) errors.push("spell-instance-missing");
  const caster = allItems.find((item) => item?.id === payload.casterId);
  if (!caster) errors.push("caster-missing");
  const ids = uniqueIds(targetIds);
  const attackEntries = normalizedAttackEntries(attacks);
  const maxAttacks = Math.max(1, Math.floor(Number(payload.action.maxAttacks) || 1));
  const result = payload.action.resolutionKind === TELEKINESIS_CONTEST_RESOLUTION_KIND
    ? await validateTelekinesisContest({
      payload,
      targetIds: ids,
      outcomes,
      allItems,
    })
    : payload.action.resolutionKind === "blink-return"
    ? await validateBlinkReturn({ payload, placement, targetIds: ids, allItems })
    : payload.action.resolutionKind === "teleport"
    ? validateTeleportAction({ payload, placement, targetIds: ids, allItems })
    : payload.action.resolutionKind === "structure-segment"
    ? validateStructureSegment({ payload, segmentIndex, damageRoll, damageType, allItems })
    : ["prismatic-wall-traversal", "prismatic-wall-layers"]
    .includes(String(payload.action.resolutionKind || "").trim())
    ? await validatePrismaticWall({
      payload,
      targetIds: ids,
      layerOutcomes,
      layerDamage,
      layerId,
      traversalId,
      allItems,
    })
    : payload.action.resolutionKind === "single-attack"
    ? attackEntries.length
      ? {
        valid: attackEntries.length <= maxAttacks,
        errors: attackEntries.length <= maxAttacks ? [] : ["attacks-maximum"],
        insideRoot: false,
      }
      : await validateStorm({ payload, targetIds: ids, outcomes, damageRoll, attackOutcome })
    : payload.action.resolutionKind === "single-heal"
      ? await validateSingleHeal({ payload, targetIds: ids, damageRoll, allItems })
    : payload.action.resolutionKind === "single-save"
      ? await validateLinkedSave({
        payload,
        targetIds: ids,
        outcomes,
        damageRoll,
        saveAbility,
        allItems,
      })
    : payload.action.resolutionKind === "child-zone"
      ? await validateChildZone({ payload, placement, targetIds: ids, outcomes, allItems })
      : await validateSaveArea({ payload, placement, targetIds: ids, outcomes, damageRoll, directHit });
  if (payload.action.resolutionKind === "single-attack" && attackEntries.length) {
    for (const entry of attackEntries) {
      const attackResult = await validateStorm({
        payload,
        targetIds: [entry.targetId],
        outcomes,
        damageRoll: entry.damageRoll,
        attackOutcome: entry.attackOutcome,
      });
      result.errors.push(...attackResult.errors);
    }
  }
  errors.push(...result.errors);
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    ...(result.insideRoot !== undefined ? { insideRoot: result.insideRoot } : {}),
  };
}

export { itemCenter, placementArea };
