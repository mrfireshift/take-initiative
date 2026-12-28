// Rehydration of persistent Embers loops (Bless, Moonbeam…). The loops are OBR local items, so they
// vanish when the room closes or the scene changes; the spells stay active in the token metadata.
// Pure planning: which active lifecycles have a loop, and with which anchors and area geometry.
import { BASTION } from "./sorcererOptions.js";
import { cubeStay, spiritStay } from "./druidOptions.js";
import { ID } from "./constants.js";
import { countercharmEchoes } from "./classCatalogueFacts.js";
import { visualChoice } from "./partySecondary.js";
import { isSecretFeature } from "./secretFeatureCore.js";
import { featureLoopFacts, isSilentFeatureChoice, lapsedFeatureVisual } from "./featureScores.js";
import { heldSpells } from "./elementScores.js";
import { CLASS_FEATURE_STATE_FIELD, classFeatureRemainingRounds } from "./classFeatureCore.js";
import { wizard } from "./wizardScores.js";
import { FEATURE_STAYS_META_KEY, WIZARD_WARD_META_KEY, visibleWard, wizardVisualLifecycle } from "./wizardVisualState.js";
export { FEATURE_STAYS_META_KEY, WIZARD_WARD_META_KEY };

const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;
const CONC_KEY = `${ID}/concentration`;
// Stored on the spell zone root at cast: the placement the loop was drawn from. A key of its own,
// so the zone code never rewrites or strips it.
export const EMBERS_ZONE_VISUAL_KEY = `${ID}/embersZoneVisual`;
// On a token that stands for a copy of another creature (the Cleric's duplicates): { instanceId, sourceId } of the feature
// that made it. It means nothing once that instance has ended.
export const FEATURE_COPY_META_KEY = `${ID}/featureCopy`;
// On the character whose feature waits at a point of the map (the Wild Surge's spirit): { instanceId, featureId, point, turnKey }.
export const FEATURE_PLACE_META_KEY = `${ID}/featurePlace`;
// On the character: a ward its clips keep on a creature, with nothing in the game behind it (Bastion of Law): { instanceId,
// featureId, targetId }.
// A multiclass wizard may have both a Bastion of Law and an Arcane Ward.
export const FEATURE_KEPT_META_KEY = `${ID}/featureKept`;
// On the character: what its clips keep at points of the map (Spirit Totem, the Cauterizing Flames): [{ instanceId, featureId,
// point, element, parentId }]. With a parentId it means nothing once that use of the feature has ended.
// On the character: the use whose blow has landed (Planar Warrior). Its loops are gone; the game ends it with the turn.
export const FEATURE_SPENT_META_KEY = `${ID}/featureSpent`;
export const featureCopyIds = (items, instanceId) => (Array.isArray(items) ? items : [])
  .filter((item) => item?.id && instanceId && item.metadata?.[FEATURE_COPY_META_KEY]?.instanceId === instanceId).map((item) => item.id);

const text = (value) => String(value || "").trim();
const finitePoint = (value) => (
  Number.isFinite(Number(value?.x)) && Number.isFinite(Number(value?.y))
    ? { x: Number(value.x), y: Number(value.y) }
    : null
);

export function featureStays(item) {
  const list = item?.metadata?.[FEATURE_STAYS_META_KEY];
  return (Array.isArray(list) ? list : []).filter((stay) => text(stay?.instanceId) && text(stay.featureId) && finitePoint(stay.point));
}
// The ones still there. In the VTT another player finds the use from the condition: the feature state is not theirs.
export function activeFeatureStays(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const uses = new Set([...(meta[CLASS_FEATURE_STATE_FIELD]?.instances || []).map((entry) => text(entry?.instanceId)),
    ...(meta.conditions?.instances || []).filter((entry) => entry?.active !== false).map((entry) => text(entry?.parentEffectId))]);
  const live=featureStays(item).filter((stay) => {
    if (stay.featureId === wizard.mind) {
      if (stay.closed) return false;
      // The public placement is sufficient on a VTT client without the character's sheet.
      if (!meta[CLASS_FEATURE_STATE_FIELD]) return !!stay.parentId;
      return meta[CLASS_FEATURE_STATE_FIELD].instances?.some(i => i.featureId === wizard.mind &&
        (!stay.parentId || stay.parentId === i.instanceId));
    }
    return !stay.parentId || uses.has(text(stay.parentId));
  });
  if (Array.isArray(meta.wildfireFlames)) live.push(...meta.wildfireFlames.filter(s=>
    s?.remaining>0 && text(s.instanceId) && finitePoint(s.point)));
  // A moved totem follows the condition, including on Undo and on another player's screen.
  const placed=[spiritStay(meta.conditions),cubeStay(meta.conditions)].filter(Boolean);
  return placed.length?[...live.filter(stay=>!placed.some(p=>p.parentId===stay.parentId)),...placed]:live;
}

// Only the geometry the visual core reads (see normalizedPreview), never target lists.
export function storableVisualPreview(preview) {
  const start = finitePoint(preview?.start);
  if (!start) return null;
  const result = { start };
  for (const key of ["end", "origin", "destination", "gridOrigin"]) {
    const point = finitePoint(preview?.[key]);
    if (point) result[key] = point;
  }
  for (const key of ["dpi", "radius", "widthSquares"]) {
    const number = Number(preview?.[key]);
    if (Number.isFinite(number) && number > 0) result[key] = number;
  }
  for (const key of ["type", "widthAnchor"]) {
    if (text(preview?.[key])) result[key] = text(preview[key]);
  }
  return result;
}

export function zoneVisualMetadata({ preview = null, placementChoice = "", zonePosition = null } = {}) {
  const stored = storableVisualPreview(preview);
  if (!stored) return null;
  return {
    version: 1,
    preview: stored,
    ...(text(placementChoice) ? { placementChoice: text(placementChoice) } : {}),
    ...(finitePoint(zonePosition) ? { zonePosition: finitePoint(zonePosition) } : {}),
  };
}

// A moved zone translates its path by its position: the loop follows by the same delta.
export function translatedVisualPreview(preview, delta) {
  const dx = Number(delta?.x) || 0;
  const dy = Number(delta?.y) || 0;
  if (!preview || (!dx && !dy)) return preview || null;
  const result = { ...preview };
  for (const key of ["start", "end", "origin", "destination"]) {
    if (result[key]) result[key] = { x: result[key].x + dx, y: result[key].y + dy };
  }
  return result;
}

function lifecycleEntry(map, lifecycleId, values) {
  const entry = map.get(lifecycleId) || { lifecycleId, spellId: "", featureId: "", casterId: "", targetIds: new Set(), zoneId: "", preview: null, placementChoice: "" };
  if (!entry.spellId && values.spellId) entry.spellId = values.spellId;
  if (!entry.featureId && values.featureId) entry.featureId = values.featureId;
  if (!entry.casterId && values.casterId) entry.casterId = values.casterId;
  for (const id of values.targetIds || []) if (text(id)) entry.targetIds.add(text(id));
  if (values.facts) {
    const prior = entry.facts;
    entry.facts = { ...prior, ...values.facts };
    for (const key of ["applied","reduced","affected"]) {
      if (prior?.[key] && values.facts[key]) entry.facts[key] = [...new Set([...prior[key],...values.facts[key]])];
    }
  }
  if (values.placementChoice) entry.placementChoice = values.placementChoice;
  if (values.zoneId && !entry.zoneId) {
    entry.zoneId = values.zoneId;
    entry.preview = values.preview || null;
    entry.placementChoice = values.placementChoice || "";
  }
  map.set(lifecycleId, entry);
}

// The root of a spell's zone, with the placement its visual was drawn from as it stands now: { id, preview }, or null.
export function zoneRootVisual(items, instanceId, zoneMetaKey) {
  const root = (Array.isArray(items) ? items : []).find((item) => {
    const zone = item?.metadata?.[zoneMetaKey];
    return zone && text(zone.role || "root") === "root" && text(zone.instanceId) === text(instanceId);
  });
  const visual = root?.metadata?.[EMBERS_ZONE_VISUAL_KEY];
  const origin = finitePoint(visual?.zonePosition) || { x: 0, y: 0 }, current = finitePoint(root?.position) || origin;
  return visual?.preview ? { id: root.id, preview: translatedVisualPreview(visual.preview, { x: current.x - origin.x, y: current.y - origin.y }) } : null;
}

// The panels of a wall of ice still standing, and the sheets of frigid air where one fell.
export function icePanels(items, instanceId, zoneMetaKey) {
  const panels = [], veils = [];
  for (const item of Array.isArray(items) ? items : []) {
    const zone = item?.metadata?.[zoneMetaKey];
    if (!zone || text(zone.parentInstanceId || zone.instanceId) !== text(instanceId) || !["panel", "frigid-air"].includes(zone.childKind)) continue;
    const start = finitePoint(zone.geometry?.start), end = finitePoint(zone.geometry?.end);
    if (start && end) (zone.childKind === "panel" ? panels : veils).push({ id: item.id, index: Number(zone.childIndex) || 1, start, end });
  }
  return { panels, veils };
}

// The condition whose acid still has to burn on a creature.
export function activeHeld(item, effectId) {
  const conditions = item?.metadata?.[META_KEY]?.conditions?.instances;
  return Array.isArray(conditions) && conditions.find((c) => c?.id && c.active !== false && c.effectId === effectId);
}

// Active spell and class-feature lifecycles with a matched visual, read from the scene items.
export function activeHarm(item) {
  const conditions = item?.metadata?.[META_KEY]?.conditions?.instances;
  return Array.isArray(conditions) && conditions.find(c =>
    c?.id && c.active !== false && c.effectId === "harm-reduction" && c.spellId === "harm");
}

export function activeMatchedVisualLifecycles(items = [], {
  isSpellVisual = () => false,
  isFeatureVisual = () => false,
  currentRound = null,
  zoneMetaKey = "",
} = {}) {
  const map = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const itemId = text(item?.id);
    if (!itemId) continue;
    const meta = item.metadata?.[META_KEY] || {};
    const piece = item.metadata?.[ID + "/spellBoardToken"];
    if (piece?.spellId === "spiritual-weapon" && piece.instanceId && isSpellVisual(piece.spellId) && finitePoint(item.position)) {
      const start = finitePoint(item.position);
      lifecycleEntry(map, piece.instanceId, { spellId: piece.spellId, casterId: piece.casterId, zoneId: itemId,
        preview: { start, end: start, type: "circle" } });
    }
    const reduction = activeHarm(item);
    if (reduction && isSpellVisual("harm")) {
      lifecycleEntry(map, reduction.id, { spellId: "harm", casterId: reduction.sourceId,
        targetIds: [itemId], facts: { reduced: [itemId] } });
    }
    for (const [effectId, spellId] of heldSpells) {
      const acid = activeHeld(item, effectId);
      if (!acid || !isSpellVisual(spellId)) continue;
      lifecycleEntry(map, `${acid.id}:film`, { spellId, casterId: text(acid.sourceId) || itemId, targetIds: [itemId] });
      map.get(`${acid.id}:film`).film = true;
    }
    for (const spell of Array.isArray(meta[SPELLS_KEY]) ? meta[SPELLS_KEY] : []) {
      const lifecycleId = text(spell?.instanceId);
      const spellId = text(spell?.spellId);
      if (!lifecycleId || !isSpellVisual(spellId)) continue;
      const ctx = spell.castContext;
      if (spellId === "entangle" && ctx?.staticZoneOwner) continue;
      if (spellId === "produce-flame" && item.metadata[ID + "/flameThrown"] === lifecycleId) continue;
      lifecycleEntry(map, lifecycleId, { spellId, casterId: text(spell.casterId) || itemId, targetIds: [itemId],
        ...(spellId === "phb2014-raggio-di-infermita" ? { facts: { applied: [itemId] } } : {}),
        ...(["spirit-guardians","tasha-sudario-spirituale","blindness-deafness","bestow-curse","calm-emotions","fire-shield"].includes(spellId) ? { placementChoice: text(visualChoice(item, spell)) } : {}),
        ...(["branding-smite","phb2014-punizione-collerica","phb2014-punizione-incandescente"].includes(spellId)
          && itemId !== spell.casterId && ctx?.phase !== "prepare" ? { facts: { cue: "hit", fear: true } } : {}),
        ...(spellId === "mislead" && finitePoint(ctx?.doubleOrigin) ? { facts: { doubleOrigin: finitePoint(ctx.doubleOrigin) } } : {}),
        ...(spellId === "phb2014-colpo-intrappolante" && itemId !== spell.casterId ? { facts: { cue: "restrain" } } : {}),
        ...(spellId === "harm" ? { facts: { reduced: [itemId] } } : {}),
        // Melf's meteors still to be thrown.
        ...(Number.isInteger(ctx?.uses?.remaining) && spellId === "xanathar-minuscole-meteore-di-melf" ? { facts: { embers: ctx.uses.remaining } } : {}),
      });
    }
    const concentrations = meta[CONC_KEY] && typeof meta[CONC_KEY] === "object" ? Object.values(meta[CONC_KEY]) : [];
    for (const entry of concentrations) {
      const lifecycleId = text(entry?.instanceId);
      const spellId = text(entry?.spellId);
      if (!lifecycleId || !isSpellVisual(spellId)) continue;
      // Storm of Vengeance: its wind and snow, from the fifth round of the spell to the tenth.
      const storm = spellId === "storm-of-vengeance" ? Number(currentRound) - Number(entry.appliedAt?.round) : 0;
      lifecycleEntry(map, lifecycleId, { spellId, casterId: itemId, targetIds: Array.isArray(entry.targets) ? entry.targets : [],
        ...(storm >= 4 && storm < 10 ? { facts: { cue: "gale" } } : {}) });
    }
    const features = Array.isArray(meta[CLASS_FEATURE_STATE_FIELD]?.instances) ? meta[CLASS_FEATURE_STATE_FIELD].instances : [];
    for (const instance of features) {
      const featureId = text(instance?.featureId);
      const lifecycleId = wizardVisualLifecycle(featureId, text(instance?.instanceId), itemId, instance?.targetIds);
      if (!lifecycleId || featureId === wizard.mind || !isFeatureVisual(featureId) || isSilentFeatureChoice(featureId, instance.choiceId)) continue;
      if (item.metadata?.[FEATURE_SPENT_META_KEY] === lifecycleId) continue;
      // endsWith: gone with its temporary hit points.
      if (lapsedFeatureVisual(featureId, meta)) continue;
      const remaining = currentRound == null ? null : classFeatureRemainingRounds(instance, currentRound);
      if (remaining !== null && remaining <= 0) continue;
      lifecycleEntry(map, lifecycleId, { featureId, casterId: itemId, targetIds: [...(instance.targetIds || [itemId]), ...featureCopyIds(items, lifecycleId)], ...featureLoopFacts(featureId, instance.choiceId) });
    }
    const placed = meta.wildSpirit && !meta.wildSpirit.targets ? meta.wildSpirit : item.metadata?.[FEATURE_PLACE_META_KEY];
    if (text(placed?.instanceId) && isFeatureVisual(text(placed.featureId)) && finitePoint(placed.point)) {
      const start = finitePoint(placed.point);
      lifecycleEntry(map, text(placed.instanceId), { featureId: text(placed.featureId), casterId: itemId, targetIds: [] });
      map.get(text(placed.instanceId)).preview = { start, destination: start, type: "circle" };
    }
    for (const stay of activeFeatureStays(item)) {
      if (!isFeatureVisual(text(stay.featureId))) continue;
      const start = finitePoint(stay.point);
      lifecycleEntry(map, text(stay.instanceId), { featureId: text(stay.featureId), casterId: itemId, targetIds: [], ...(stay.element ? { facts: { element: stay.element } } : {}) });
      map.get(text(stay.instanceId)).preview = { start, destination: start, type: "circle" };
    }
    for (const key of [FEATURE_KEPT_META_KEY, WIZARD_WARD_META_KEY]) {
      const kept = key === WIZARD_WARD_META_KEY ? visibleWard(item) : item.metadata?.[key];
      if (text(kept?.instanceId) && text(kept.targetId) && isFeatureVisual(text(kept.featureId))) {
        lifecycleEntry(map, text(kept.instanceId), { featureId: text(kept.featureId), casterId: itemId, targetIds: [text(kept.targetId)] });
      }
    }
    const zone = zoneMetaKey ? item.metadata?.[zoneMetaKey] : null;
    if (zone && text(zone.role || "root") === "root" && text(zone.instanceId) && isSpellVisual(text(zone.spellId))) {
      if (item.metadata?.[ID + "/spellSource"]?.covered) continue;
      const visual = item.metadata?.[EMBERS_ZONE_VISUAL_KEY];
      const stored = visual?.preview || null;
      const origin = finitePoint(visual?.zonePosition) || { x: 0, y: 0 };
      const current = finitePoint(item.position) || origin;
      lifecycleEntry(map, text(zone.instanceId), {
        spellId: text(zone.spellId),
        casterId: text(zone.casterId),
        zoneId: itemId,
        preview: stored ? translatedVisualPreview(stored, { x: current.x - origin.x, y: current.y - origin.y }) : null,
        placementChoice: text(visual?.placementChoice || zone.ruleChoice),
        ...(text(zone.spellId) === "wall-of-ice" ? { facts: icePanels(items, zone.instanceId, zoneMetaKey) } : {}),
      });
    }
  }
  // In the VTT a player does not receive the feature state of somebody else's character: there the loop is found from the
  // condition on its targets. Never a secret feature's: its clips are not theirs to see.
  const tokens = new Map((Array.isArray(items) ? items : []).map((item) => [text(item?.id), item]));
  for (const [itemId, item] of tokens) {
    const conditions = item?.metadata?.[META_KEY]?.conditions?.instances;
    for (const echo of countercharmEchoes(conditions, itemId)) {
      if (isFeatureVisual(echo.featureId) && tokens.has(echo.casterId)) lifecycleEntry(map, echo.lifecycleId, echo);
    }
    for (const condition of Array.isArray(conditions) ? conditions : []) {
      const featureId = text(condition?.effectId), casterId = text(condition?.sourceId);
      const lifecycleId = wizardVisualLifecycle(featureId, text(condition?.parentEffectId), casterId, [itemId]);
      if (condition?.type !== "class-feature" || condition.active === false || !lifecycleId || !isFeatureVisual(featureId) || isSecretFeature(featureId)
        || isSilentFeatureChoice(featureId, condition.choiceId)) continue;
      const caster = tokens.get(casterId);
      if (lapsedFeatureVisual(featureId, item.metadata?.[META_KEY])) continue;
      if (!caster || (featureId!==BASTION && caster.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD]) || caster.metadata?.[FEATURE_SPENT_META_KEY] === lifecycleId) continue;
      lifecycleEntry(map, lifecycleId, { featureId, casterId, targetIds: [itemId, ...featureCopyIds(items, lifecycleId)], ...featureLoopFacts(featureId, condition.choiceId) });
    }
  }
  return [...map.values()].flatMap(entry => {
    if (entry.spellId === "guidance" && items.some(t =>
      entry.targetIds.has(t.id) && t.metadata?.[ID + "/guidanceSpent"] === entry.lifecycleId)) return [];
    if (entry.spellId === "light") {
      const source = items.find(t => t.id === entry.casterId)?.metadata?.[ID + "/lightVisual"];
      if (!source?.targetId || source.instanceId !== entry.lifecycleId || source.covered
          || !items.some(t => t.id === source.targetId && t.visible !== false)) return [];
      return [{ ...entry, targetIds: [source.targetId], facts: { cue: "kindle" } }];
    }
    return [{ ...entry, targetIds: [...entry.targetIds] }];
  });
}

// Only the loops come back: no intro, no one-shot, no delay. A layer drawn at the placed area
// needs the stored placement; without it the loop would appear in the wrong place, so it is skipped.
export function rehydrationLayers(layers = [], { hasPreview = false, shown = [] } = {}) {
  return (Array.isArray(layers) ? layers : [])
    .filter((layer) => layer?.persistent === true && layer?.oneShot !== true)
    .filter(layer => !shown.some(existing => existing.effectId === layer.effectId
      && (existing.targetId || "") === (layer.targetId || "") && existing.ember === layer.ember))
    .filter((layer) => {
      const attachedToToken = layer.attachedTo === "caster" || layer.attachedTo === "target"
        || layer.anchor === "caster" || layer.anchor === "target";
      return attachedToToken || layer.tether === true || layer.privateCaster === true || hasPreview;
    })
    .map((layer) => ({ ...layer, delay: 0, ...(layer.offsetMs && layer.effect
      ? { effect: { ...layer.effect, fadeInMs: 8 * 1000 / 30 } } : {}) }));
}
