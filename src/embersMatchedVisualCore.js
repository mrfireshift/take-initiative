import { partyLayers } from "./partyLayers.js";
import { BLOWS, directed, directionFor, featureDirections, spellDirections } from "./spellDirection.js";
import { ID } from "./constants.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { getSpellAreaRules } from "./spellAreaRules.js";

export const EMBERS_MATCHED_VISUAL_CHANNEL = `${ID}/embers-matched-visual`;
export const EMBERS_MATCHED_VISUAL_EVENT_TYPE = "embers-matched";
export const EMBERS_MATCHED_VISUAL_VERSION = 1;
// The events a window sends, for whoever in that same window wants them (a broadcast does not come back to its sender):
// Giant's Might sizes the token on its clips' frame (transformationTokenSize.js, INT-22).
const ownListeners = new Set();
export function onOwnMatchedVisual(listener) {
  ownListeners.add(listener);
  return () => ownListeners.delete(listener);
}
export function ownMatchedVisual(event) {
  for (const listener of ownListeners) {
    try { listener(event); } catch { /* a listener's fault stays its own */ }
  }
}

function freeze(value) {
  return Object.freeze(value);
}

const EFFECTS = freeze({ ...directed.effects });

const canonicalSpellIds = [
  "dancing-lights", "eldritch-blast", "fire-bolt", "ray-of-frost", "sacred-flame",
  "burning-hands", "cure-wounds", "detect-magic", "entangle", "fog-cloud",
  "grease", "guiding-bolt", "hunters-mark", "shield", "sleep",
  "darkness", "flaming-sphere", "gust-of-wind", "hold-person", "hold-monster", "moonbeam",
  "scorching-ray", "shatter", "silence", "spiritual-weapon", "web", "call-lightning",
  "fireball", "lightning-bolt", "wind-wall", "sleet-storm", "spirit-guardians", "banishment",
  "black-tentacles", "dimension-door", "wall-of-fire", "arcane-hand",
  "cone-of-cold", "chain-lightning", "cloudkill",
];

const sourceAwareSpellIds = [
  "xanathar-rintocco-dei-morti",
  "phb2014-braccia-di-hadar",
  "xanathar-coltello-di-ghiaccio",
  "phb2014-nube-di-pugnali",
  "xanathar-passo-del-tuono",
  // Attack console cantrips (and Create Bonfire, cast from the spell panel).
  "chill-touch",
  "shocking-grasp",
  "produce-flame",
  "phb2014-frusta-di-spine",
  "xanathar-ferocia-primordiale",
  "vicious-mockery",
  "poison-spray",
  "acid-splash",
  "xanathar-infestazione",
  "xanathar-morsa-del-gelo",
  "tasha-lenza-elettrizzante",
  "tasha-lama-roboante",
  "tasha-lama-verdefiamma",
  "xanathar-parola-radiosa",
  "xanathar-rombo-di-tuono",
  "tasha-turbine-di-spade",
  "xanathar-creare-falo",
];

export const EMBERS_MATCHED_SPELL_IDS = freeze([
  ...canonicalSpellIds.filter(id => !directionFor(id)),
  ...spellDirections.map(score => score.id),
  ...sourceAwareSpellIds.filter(id => !directionFor(id)),
]);
export const EMBERS_MATCHED_CLASS_FEATURE_IDS = freeze(featureDirections.map(score => score.id));

const VISUALS = freeze({ fireball: [], ...directed.starts });

const END_VISUALS = freeze({
  ...directed.ends,
  // Embers sizes the outro from the same 1.5x target size used by intro/loop.
  // Shield of Faith has no onDestroy blueprint in Embers: its attached loop
  // is removed when the lifecycle ends.
});

function finitePoint(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function positiveNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function normalizedTarget(targetValue) {
  if (!targetValue) return null;
  const center = finitePoint(targetValue.center || targetValue.position || targetValue);
  if (!center) return null;
  return {
    id: String(targetValue.id || "").trim(),
    center,
    diameter: positiveNumber(targetValue.diameter, 0),
  };
}

function normalizedPreview(preview, sceneDpi) {
  const start = finitePoint(preview?.start);
  const end = finitePoint(preview?.end);
  if (!start) return null;
  const dpi = positiveNumber(preview?.dpi, sceneDpi);
  const explicitRadius = positiveNumber(preview?.radius, 0);
  const type = String(preview?.type || "").trim();
  const radius = explicitRadius || (
    end && !["square", "rectangle"].includes(type)
      ? Math.hypot(end.x - start.x, end.y - start.y)
      : 0
  );
  const gridOrigin = finitePoint(preview?.gridOrigin);
  const widthSquares = positiveNumber(preview?.widthSquares, 0);
  const widthAnchor = String(preview?.widthAnchor || "").trim();
  const origin = finitePoint(preview?.origin);
  const destination = finitePoint(preview?.destination);
  // Several shapes confirmed together (Meteor Swarm, Fire Storm): the centre of each.
  const areas = (Array.isArray(preview?.areas) ? preview.areas : [])
    .map((area) => [finitePoint(area?.start), Number(area?.radius) > 0 ? null : finitePoint(area?.end)])
    .filter(([from]) => from).map(([from, to]) => (to ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : from));
  return {
    type,
    start,
    end: end || start,
    dpi,
    radius,
    ...(origin ? { origin } : {}),
    ...(destination ? { destination } : {}),
    ...(areas.length ? { areas } : {}),
    ...(gridOrigin ? { gridOrigin } : {}),
    ...(widthSquares > 0 ? { widthSquares } : {}),
    ...(widthAnchor ? { widthAnchor } : {}),
    targetIds: Array.isArray(preview?.targetIds) ? preview.targetIds : [],
  };
}

function targetSize(targetValue, dpi) {
  return positiveNumber(targetValue?.diameter, dpi);
}

function fallbackTarget(targets, index = 0) {
  return targets[index] || targets[0] || null;
}

function areaCenter(preview, targets, source) {
  if (preview?.destination) return preview.destination;
  if (preview?.start) {
    if (["square", "rectangle"].includes(preview.type) && preview.end) {
      return {
        x: (preview.start.x + preview.end.x) / 2,
        y: (preview.start.y + preview.end.y) / 2,
      };
    }
    return preview.start;
  }
  if (preview?.origin) return preview.origin;
  return fallbackTarget(targets)?.center || source || null;
}

function defaultAuraRadius(spellId, dpi, gridScale = {}) {
  const auraRule = getSpellAreaRules(spellId, { triggerType: "cast" })
    .find((rule) => rule.kind === "aura" && rule.geometry?.shape === "circle");
  if (!auraRule) return 0;
  const radiusCells = spellAreaGridCells(auraRule.geometry.size, gridScale);
  return positiveNumber(radiusCells, 0) * dpi;
}

function areaRadius(preview, targets, source, dpi, fallbackRadius = 0) {
  if (preview && ["square", "rectangle"].includes(preview.type)) {
    return Math.max(
      Math.abs(preview.end.x - preview.start.x),
      Math.abs(preview.end.y - preview.start.y),
    ) / 2;
  }
  if (preview?.radius > 0) return preview.radius;
  if (fallbackRadius > 0) return fallbackRadius;
  const target = fallbackTarget(targets);
  if (target) return targetSize(target, dpi) / 2;
  return source ? dpi : dpi;
}

function expandedCircleRadius(visual, targetDiameter, dpi) {
  const radiusCells = positiveNumber(visual?.radiusCells, 0);
  if (!radiusCells) return targetDiameter / 2;
  return (radiusCells * dpi + targetDiameter) / 2;
}

function targetCircleCenters(visual, targetPoints, source, sourceDiameter, dpi, casterId) {
  const centers = [];
  const replicatesCaster = visual?.replicate === "all"
    && visual.firstTargetIsCaster === true;
  if (replicatesCaster && source) {
    centers.push({
      center: source,
      radius: expandedCircleRadius(visual, sourceDiameter, dpi),
      targetId: casterId,
    });
  }
  for (const targetValue of targetPoints) {
    if (replicatesCaster && casterId && targetValue.id === casterId) continue;
    centers.push({
      center: targetValue.center,
      radius: expandedCircleRadius(visual, targetSize(targetValue, dpi), dpi),
      targetId: targetValue.id,
    });
  }
  return centers;
}

function buildTargetLayer(effectId, effect, source, destination, delay, index, visual, targetId = "") {
  if (!source || !destination) return null;
  return {
    kind: "target",
    effectId,
    effect,
    delay,
    source,
    destination,
    variantIndex: index,
    persistent: visual?.persistent === true,
    attachedTo: visual?.attachedTo || "",
    ...(String(visual?.layer || "").trim()
      ? { layer: String(visual.layer).trim() }
      : {}),
    ...(Number.isFinite(Number(visual?.duration))
      ? { duration: Number(visual.duration) }
      : {}),
    ...(String(targetId || "").trim() ? { targetId: String(targetId).trim() } : {}),
  };
}

function buildCircleLayer(effectId, effect, anchor, center, radius, delay, visual, targetId = "") {
  if (!center) return null;
  return {
    kind: "circle",
    effectId,
    effect,
    delay,
    center,
    radius,
    anchor: anchor.anchor,
    scale: visual?.scale ?? anchor.scale,
    persistent: visual?.persistent === true,
    oneShot: visual?.oneShot === true,
    attachedTo: visual?.attachedTo || "",
    ...(String(visual?.layer || "").trim()
      ? { layer: String(visual.layer).trim() }
      : {}),
    ...(Number.isFinite(Number(visual?.duration))
      ? { duration: Number(visual.duration) }
      : {}),
    ...(String(targetId || "").trim() ? { targetId: String(targetId).trim() } : {}),
    // AN-3 of the VTT: a circle on the caster with a radius of its own is an area (Thunderclap), not an effect on them.
    ...(Number(visual?.radiusCells) > 0 ? { radiusCells: Number(visual.radiusCells) } : {}),
  };
}

function buildDirectionalLayer(
  effectId,
  effect,
  kind,
  source,
  destination,
  delay,
  visual,
  geometry = {},
) {
  if (!source || !destination) return null;
  return {
    kind,
    effectId,
    effect,
    delay,
    source,
    destination,
    persistent: visual?.persistent === true,
    attachedTo: visual?.attachedTo || "",
    ...(String(visual?.layer || "").trim()
      ? { layer: String(visual.layer).trim() }
      : {}),
    ...(Number.isFinite(Number(visual?.duration))
      ? { duration: Number(visual.duration) }
      : {}),
    ...(visual?.fitToArea === true
      ? {
        fitToArea: true,
        widthCells: positiveNumber(geometry.widthCells, positiveNumber(visual.widthCells, 1)),
      }
      : {}),
  };
}

function directionalAreaGeometry(preview, visual, dpi) {
  const source = preview?.start;
  const destination = preview?.end;
  if (!source || !destination || visual?.fitToArea !== true) {
    return {
      source,
      destination,
      widthCells: positiveNumber(visual?.widthCells, 0),
    };
  }

  const safeDpi = positiveNumber(dpi, 1);
  const rawDelta = {
    x: destination.x - source.x,
    y: destination.y - source.y,
  };
  const rawLength = Math.hypot(rawDelta.x, rawDelta.y);
  if (!(rawLength > 0)) return { source, destination, widthCells: 0 };
  const direction = {
    x: rawDelta.x / rawLength,
    y: rawDelta.y / rawLength,
  };
  const perpendicular = { x: -direction.y, y: direction.x };
  const widthCells = Math.max(
    1,
    Math.round(positiveNumber(preview.widthSquares, positiveNumber(visual.widthCells, 1))),
  );
  const widthAnchor = String(preview.widthAnchor || visual.widthAnchor || "").trim();
  const gridOrigin = preview.gridOrigin;
  const relativeOrigin = gridOrigin
    ? {
      x: (source.x - gridOrigin.x) / safeDpi,
      y: (source.y - gridOrigin.y) / safeDpi,
    }
    : null;
  const isCorner = relativeOrigin
    ? Math.abs(relativeOrigin.x - Math.round(relativeOrigin.x)) < 1e-6
      && Math.abs(relativeOrigin.y - Math.round(relativeOrigin.y)) < 1e-6
    : true;
  const alignmentOffset = widthCells % 2 === 0
    ? (isCorner ? 0 : safeDpi / 2)
    : 0;
  const edgeOffset = widthAnchor === "edge"
    ? widthCells * safeDpi / 2
    : 0;
  const offset = alignmentOffset + edgeOffset;
  const snappedDistance = Math.max(1, Math.round(rawLength / safeDpi)) * safeDpi;
  const alignedSource = {
    x: source.x + perpendicular.x * offset,
    y: source.y + perpendicular.y * offset,
  };
  return {
    source: alignedSource,
    destination: {
      x: alignedSource.x + direction.x * snappedDistance,
      y: alignedSource.y + direction.y * snappedDistance,
    },
    widthCells,
  };
}

function orderedTargetPoints(targetPoints, targetIds) {
  if (!Array.isArray(targetIds) || !targetIds.length) return targetPoints;
  const pointsById = new Map(targetPoints.map((targetValue) => [targetValue.id, targetValue]));
  return targetIds
    .map((targetId) => pointsById.get(targetId))
    .filter(Boolean);
}

export function getMatchedSpellVisualDefinition(spellId) {
  const normalized = String(spellId || "").trim();
  const visuals = VISUALS[normalized];
  if (!visuals) return null;
  return {
    spellId: normalized,
    visuals: visuals.map((visual) => ({ ...visual })),
    endVisuals: (END_VISUALS[normalized] || []).map((visual) => ({ ...visual })),
    usesExistingFireballRenderer: normalized === "fireball",
  };
}

export function isMatchedSpellVisualSpell(spellId) {
  return EMBERS_MATCHED_SPELL_IDS.includes(String(spellId || "").trim());
}

export function isMatchedClassFeatureVisual(featureId) {
  return EMBERS_MATCHED_CLASS_FEATURE_IDS.includes(String(featureId || "").trim());
}

export function buildMatchedVisualEvent({
  spellId = "",
  eventId = "",
  casterId = "",
  targetIds = [],
  caster = null,
  targets = [],
  preview = null,
  sceneDpi = 1,
  gridScale = {},
  zoneId = "",
  placementChoice = "",
  mode = "start",
  lifecycleId = "",
  sceneEpoch = null,
  facts = {},
} = {}) {
  const normalizedSpellId = String(spellId || "").trim();
  const normalizedPlacementChoice = String(placementChoice || "").trim();
  const definition = getMatchedSpellVisualDefinition(normalizedSpellId);
  if (!definition || definition.usesExistingFireballRenderer) return null;
  const dpi = positiveNumber(preview?.dpi, positiveNumber(sceneDpi, 1));
  const normalizedTargets = (Array.isArray(targets) ? targets : [])
    .map(normalizedTarget)
    .filter(Boolean);
  const previewData = normalizedPreview(preview, dpi);
  const fallbackIds = Array.isArray(targetIds)
    ? targetIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  const resolvedTargets = normalizedTargets.length
    ? normalizedTargets
    : fallbackIds.map((id) => ({ id, center: null, diameter: dpi }));
  // These fields follow the resolved beneficiaries, never a nearby token or a fallback area.
  const score = directionFor(normalizedSpellId);
  const normalizedCasterId = String(casterId || "").trim();
  const fieldIds = fallbackIds.length ? fallbackIds : normalizedTargets.map(t => t.id);
  // Searing Smite ends on the creature that burns, not on the one whose weapon was ready.
  const burned = mode === "end" && score?.encounter === "smite";
  const allowed = score && [...new Set(fieldIds)].filter(id => id && !(score.excludeSelf && id === normalizedCasterId));
  const recipientCount = normalizedSpellId === "vicious-mockery" && facts?.twinnedSave ? 2 : score?.count;
  const targetPoints = score
    ? (allowed.length ? orderedTargetPoints(normalizedTargets, allowed.slice(0, score.perSlot || score.areaTargets || burned || (score.elemental && Array.isArray(facts?.recordedShots)) ? undefined : recipientCount)) : [])
    : resolvedTargets.filter((targetValue) => targetValue.center);
  const normalizedZoneId = String(zoneId || "").trim();
  const casterTarget = normalizedTargets.find((targetValue) => (
    normalizedCasterId && targetValue.id === normalizedCasterId
  ));
  const teleportOrigin = ["misty-step", "dimension-door", "xanathar-passo-del-tuono", "xanathar-passo-remoto"]
    .includes(normalizedSpellId)
    ? previewData?.origin
    : null;
  const source = teleportOrigin
    || finitePoint(caster)
    || finitePoint(caster?.center)
    || casterTarget?.center
    || null;
  const sourceDiameter = positiveNumber(caster?.diameter, dpi);
  if ((score?.selfOnly && !facts.cue && !burned) || (score?.selfDefault && !fieldIds.length)) {
    targetPoints.length = 0;
    if (source && normalizedCasterId) {
      targetPoints.push({ id: normalizedCasterId, center: source, diameter: sourceDiameter });
    }
  }
  const fallbackAreaRadius = defaultAuraRadius(normalizedSpellId, dpi, gridScale);
  const firstTarget = fallbackTarget(targetPoints);
  const fallbackTargetId = firstTarget?.id
    || fallbackIds[0]
    || (!fallbackIds.length ? normalizedCasterId : "");
  const destination = previewData?.end || firstTarget?.center || null;
  const layers = [];
  const visualList = mode === "end"
    ? (definition.endVisuals || [])
    : definition.visuals;

  if (score?.party) {
    layers.push(...partyLayers({
      score, effects: EFFECTS, mode, source, diameter: sourceDiameter, casterId: normalizedCasterId,
      targets: targetPoints, dpi, gridScale, preview: previewData,
      placement: previewData ? areaCenter(previewData, targetPoints, source) : null,
      choice: normalizedPlacementChoice, facts, zoneId: normalizedZoneId,
    }));
  }
  for (const visual of score?.party ? [] : visualList) {
    const effect = EFFECTS[visual.effectId];
    if (!effect) continue;
    if (visual.kind === "chain") {
      const secondaryEffect = EFFECTS[visual.secondaryEffectId];
      const chainTargets = orderedTargetPoints(targetPoints, fallbackIds);
      const primaryTarget = chainTargets[0];
      if (!secondaryEffect || !source || !primaryTarget) continue;

      const primaryLayer = visual.skipPrimary === true ? null : buildTargetLayer(
        visual.effectId,
        effect,
        source,
        primaryTarget.center,
        0,
        0,
        visual,
        primaryTarget.id,
      );
      if (primaryLayer) layers.push(primaryLayer);

      for (const targetValue of chainTargets.slice(1)) {
        const secondaryLayer = buildTargetLayer(
          visual.secondaryEffectId,
          secondaryEffect,
          primaryTarget.center,
          targetValue.center,
          visual.delay,
          0,
          visual,
          targetValue.id,
        );
        if (secondaryLayer) layers.push(secondaryLayer);
      }
      continue;
    }
    if (visual.kind === "target") {
      if (score && (!source || !targetPoints.length)) continue;
      const pairs = targetPoints.length
        ? targetPoints.map((targetValue) => ({
          source: source || firstTarget?.center,
          destination: targetValue.center,
          targetId: targetValue.id,
        }))
        : [{ source, destination, targetId: fallbackTargetId }];
      pairs.forEach((pair, index) => {
        const layer = buildTargetLayer(
          visual.effectId,
          effect,
          pair.source,
          pair.destination,
          visual.delay,
          index,
          visual,
          pair.targetId,
        );
        if (layer) layers.push(layer);
      });
      continue;
    }
    if (visual.kind === "circle") {
      const anchor = visual.anchor;
      if (score && anchor === "target" && !targetPoints.length) continue;
      const anchoredTargets = visual.targets === "first"
        ? orderedTargetPoints(targetPoints, fallbackIds).slice(0, 1)
        : visual.targets === "others"
          ? orderedTargetPoints(targetPoints, fallbackIds).slice(1)
          : targetPoints;
      if (anchor === "target" && visual.targets === "others" && !anchoredTargets.length) continue;
      const centers = anchor === "target"
        ? targetCircleCenters(
          visual,
          anchoredTargets,
          source,
          sourceDiameter,
          dpi,
          normalizedCasterId,
        )
          : anchor === "caster"
          ? source ? [{ center: source, radius: expandedCircleRadius(visual, sourceDiameter, dpi) }] : []
          : [{
            center: areaCenter(previewData, targetPoints, source),
            radius: areaRadius(
              previewData,
              targetPoints,
              source,
              dpi,
              fallbackAreaRadius,
            ),
          }];
      if (!centers.length && anchor === "target" && (previewData || source)) {
        centers.push({
          center: areaCenter(previewData, targetPoints, source),
          radius: areaRadius(
            previewData,
            targetPoints,
            source,
            dpi,
            fallbackAreaRadius,
          ),
          targetId: fallbackTargetId,
        });
      }
      centers.forEach((entry, index) => {
        const layer = buildCircleLayer(
          visual.effectId,
          effect,
          visual,
          entry.center,
          entry.radius * visual.scale,
          visual.delay,
          visual,
          anchor === "target" ? entry.targetId || anchoredTargets[index]?.id : "",
        );
        if (layer) layers.push(layer);
      });
      continue;
    }
    if (visual.kind === "cone" || visual.kind === "wall") {
      const directionalGeometry = directionalAreaGeometry(previewData, visual, dpi);
      const layer = buildDirectionalLayer(
        visual.effectId,
        effect,
        visual.kind,
        directionalGeometry.source || source,
        directionalGeometry.destination || destination,
        visual.delay,
        visual,
        directionalGeometry,
      );
      if (layer) layers.push(layer);
    }
  }

  const normalizedLifecycleId = String(lifecycleId || "").trim();
  const normalizedEventId = String(eventId || "").trim();
  if (!layers.length && !(mode === "end" && normalizedLifecycleId)) return null;
  return {
    type: EMBERS_MATCHED_VISUAL_EVENT_TYPE,
    version: EMBERS_MATCHED_VISUAL_VERSION,
    spellId: normalizedSpellId,
    ...(normalizedEventId ? { eventId: normalizedEventId } : {}),
    ...(normalizedCasterId ? { casterId: normalizedCasterId } : {}),
    ...(normalizedZoneId ? { zoneId: normalizedZoneId } : {}),
    ...(normalizedPlacementChoice ? { placementChoice: normalizedPlacementChoice } : {}),
    ...(normalizedLifecycleId ? { lifecycleId: normalizedLifecycleId } : {}),
    ...(sceneEpoch != null && Number.isFinite(Number(sceneEpoch)) ? { sceneEpoch: Number(sceneEpoch) } : {}),
    mode: mode === "end" ? "end" : "start",
    targetIds: score && mode !== "end" ? targetPoints.map(t => t.id) : fallbackIds,
    dpi,
    layers,
  };
}

export function effectAssetUrl(effect) {
  // A stale event carrying just a legacy basename cannot start a download.
  return effect?.asset || "";
}

// The host cache only accepts external URLs. The approved catalogue ships
// with the extension, so it requires no separate host download.
export function matchedVisualAssetUrls() {
  return [...new Set(Object.values(EFFECTS).map(effectAssetUrl).filter(url => /^https?:/.test(url)))];
}

// Where a clip lies among the others. Equal heights would fall to the random id of the items, at each cast and in each window:
// the score decides (order), then the place among the layers of the event. z puts a phase over, or under, all the others.
// The loops lie under 900000, where Fireball's own renderer draws, and the blows over it.
export function layerHeight(layer, mode = "start", place = 0) {
  const order = layer.effect?.order ?? (layer.persistent ? 0 : BLOWS);
  return 800000 + ((mode === "end" ? 1 : 0) + (layer.z || 0)) * 200000 + order * 50 + Math.max(0, Math.min(49, place));
}

export function matchedVisualLayerPlan(layer, sceneDpi = 1) {
  const effect = layer?.effect;
  const url = effectAssetUrl(effect);
  if (!url) return null;
  const safeSceneDpi = positiveNumber(sceneDpi, 1);
  const effectDpi = positiveNumber(effect.dpi, safeSceneDpi);
  if (layer.kind === "circle") {
    const radius = positiveNumber(layer.radius, safeSceneDpi / 2);
    const desiredDiameter = (radius * 2) / safeSceneDpi;
    const targetPixels = desiredDiameter * effectDpi;
    const variant = effect.variants.reduce((closest, current) =>
      !closest || Math.abs(current.distance - targetPixels) < Math.abs(closest.distance - targetPixels)
        ? current
        : closest
    , null);
    if (!variant) return null;
    return {
      ...variant,
      url,
      scale: desiredDiameter / (variant.distance / effectDpi),
      position: layer.center,
      rotation: layer.rotation || 0,
      // The renderer measures the offset in clip heights. A clip may draw its art off the canvas centre (anchorX and
      // anchorY, in clip pixels: the Primal Savagery claw sits at the middle of its 800 px width).
      offset: {
        x: Number(variant.anchorX) > 0 ? Number(variant.anchorX) / variant.height : 0.5,
        y: Number(variant.anchorY) > 0 ? Number(variant.anchorY) / variant.height : 0.5,
      },
      duration: layer.duration ?? variant.duration,
    };
  }

  const source = finitePoint(layer.source);
  const destination = finitePoint(layer.destination);
  if (!source || !destination) return null;
  const distanceInGridUnits = Math.hypot(
    destination.x - source.x,
    destination.y - source.y,
  ) / safeSceneDpi;
  const targetPixels = distanceInGridUnits * effectDpi;
  const variant = effect.variants.reduce((closest, current) =>
    !closest || Math.abs(current.distance - targetPixels) < Math.abs(closest.distance - targetPixels)
      ? current
      : closest
  , null);
  if (!variant) return null;
  const scale = distanceInGridUnits / (variant.distance / effectDpi);
  return {
    ...variant,
    url,
    scale,
    ...(layer?.fitToArea === true
      // Keep the original Embers aspect treatment. The area-aware geometry
      // changes the line's position and length; it must not make the flame
      // visually thinner than the source WebM.
      ? { scaleX: scale, scaleY: scale }
      : {}),
    ...(effect.asset ? { scaleX: scale, scaleY: layer.scaleY || 1 } : {}),
    position: source,
    rotation: Math.atan2(destination.y - source.y, destination.x - source.x) * (180 / Math.PI),
    offset: effect.asset ? { x: (variant.width - variant.distance) / (2 * variant.height), y: .5 } : effect.type === "TARGET" ? { x: 0.5, y: 0.5 } : { x: 0, y: 0.5 },
    duration: layer.duration ?? variant.duration,
  };
}

export function matchedVisualEffectIds(spellId, placementChoice = "") {
  const definition = getMatchedSpellVisualDefinition(spellId, placementChoice);
  return definition
    ? definition.visuals.flatMap((visual) => [visual.effectId, visual.secondaryEffectId].filter(Boolean))
    : [];
}
