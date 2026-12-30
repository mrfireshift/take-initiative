// Rehydration of persistent Embers loops (Bless, Moonbeam…). The loops are OBR local items, so they
// vanish when the room closes or the scene changes; the spells stay active in the token metadata.
// Pure planning: which active lifecycles have a loop, and with which anchors and area geometry.
import { rayPoisoned, sickness } from "./catalogueRay.js";
import { guiding, chill, restoredBeacons } from "./catalogueBellFacts.js";
import { heldFrost } from "./catalogueFrostFacts.js";
import { monkLoops, skipMonkInstance, tranquilityLoops } from "./monkVisualState.js";
import { permanentGestures, restoredGesture } from "./catalogueGesturesFacts.js";
import { BASTION } from "./sorcererOptions.js";
import { cubeStay, spiritStay } from "./druidOptions.js";
import { ID } from "./constants.js";
import { DANCING, dancingState } from "./catalogueLights.js";
import { groundRemains } from "./catalogueGround.js";
import { restoredBarriers } from "./catalogueBarrierFacts.js";
import { formChoice } from "./catalogueFormsFacts.js";
import { terrainLifecycles } from "./catalogueTerrainFacts.js";
import { revNatureLifecycles } from "./revNatureFacts.js";
import { revWallsLifecycles } from "./revWallsFacts.js";
import { silkLifecycles } from "./catalogueSilkFacts.js";
import { revZonesLifecycles } from "./revZonesFacts.js";
import { marshLifecycles } from "./catalogueMarshFacts.js";
import { countercharmEchoes } from "./classCatalogueFacts.js";
import { directionFor } from "./spellDirection.js";
import { visualChoice } from "./partySecondary.js";
import { heldBlade } from "./revArmsBlade.js";
import { armChoice, ELEMENT, holyVeils, BLADE } from "./revArmsFacts.js";
import { absorbId, absorbedCharge } from "./partyAbsorb.js";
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
    if (values.facts.beacons) entry.facts.beacons = { ...prior?.beacons, ...values.facts.beacons };
    if (values.facts.origins) entry.facts.origins = { ...prior?.origins, ...values.facts.origins };
    for (const key of ["applied","reduced","affected","bound","statue"]) {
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

// An ended area can have neither a live root nor a preview on the caster's
// pill. Use only its own committed removal, including a moved root's offset.
export function removedZonePreview(entry, mutation, zoneMetaKey) {
  if (!entry?.lifecycleId || mutation?.status !== "applied" || mutation.committed === false || mutation.duplicate ||
      !directionFor(entry.spellId)?.phases.some(p => p.phase === "end" && /^z\d/.test(p.anchor))) return null;
  const removed = (mutation.sideEffectChanges || mutation.commitResult?.sideEffectChanges || [])
    .filter(c => c.after === null && c.before?.id && c.before.id === c.id).map(c => c.before)
    .filter(item => {
      const field = item.metadata?.[zoneMetaKey];
      return field?.spellId === entry.spellId && field.instanceId === entry.lifecycleId
        && field.casterId === entry.casterId && (field.role || "root") === "root" && item.visible !== false;
    });
  if (removed.length !== 1) return null;
  return zoneRootVisual(removed, entry.lifecycleId, zoneMetaKey)?.preview || null;
}

// The direction action changes the live rectangle in place. The cast
// preview records its first heading only. Read the current root, including
// after an undo, without writing or broadcasting a second copy of this area.
function livePreview(item, zone) {
  const visual = item?.metadata?.[EMBERS_ZONE_VISUAL_KEY];
  if (zone?.spellId !== "gust-of-wind") return visual;
  const area = item?.metadata?.[ID + "/aoeArea"];
  if (area?.type !== "rectangle" || !finitePoint(area.start) || !finitePoint(area.end)) return visual;
  return zoneVisualMetadata({ preview: area, zonePosition: area.basePosition });
}

// The root of a spell's zone, with the placement its visual was drawn from as it stands now: { id, preview }, or null.
export function zoneRootVisual(items, instanceId, zoneMetaKey) {
  const root = (Array.isArray(items) ? items : []).find((item) => {
    const zone = item?.metadata?.[zoneMetaKey];
    return zone && text(zone.role || "root") === "root" && text(zone.instanceId) === text(instanceId);
  });
  const visual = livePreview(root, root?.metadata?.[zoneMetaKey]);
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

// Tempesta di vendetta cambia fase a inizio turno del lanciatore.
// Al rientro nel round di confine, chi lo precede vede ancora la fase prima.
function stormAge(entry,owner,currentRound,turn) {
  if (entry.spellId !== "storm-of-vengeance") return 0;
  const cast=Number(entry.appliedAt?.round) || parseInt(entry.appliedAt?.turnKey,10);
  const index=Array.isArray(turn?.order) ? turn.order.indexOf(owner) : -1;
  const before=turn?.round===currentRound && Number.isInteger(turn?.current)
    && turn.current>=0 && turn.current<index;
  return Number(currentRound)-cast-(before ? 1 : 0);
}

export function activeMatchedVisualLifecycles(items = [], {
  isSpellVisual = () => false,
  isFeatureVisual = () => false,
  currentRound = null,
  turn = null,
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
    for (const patch of groundRemains(item,currentRound))
      if (isSpellVisual(patch.spellId)) map.set(patch.lifecycleId,{ ...patch,featureId:"",zoneId:"",targetIds:new Set() });
    for (const veil of holyVeils(meta.conditions,itemId))
      if (isSpellVisual(veil.spellId)) lifecycleEntry(map,veil.lifecycleId,veil);
    for (const stone of permanentGestures(meta, itemId))
      if (isSpellVisual(stone.spellId)) lifecycleEntry(map, stone.lifecycleId, stone);
    for (const spellId of [guiding,chill]) {
      if (!isSpellVisual(spellId)) continue;
      for (const mark of restoredBeacons(meta,itemId,spellId)) {
        lifecycleEntry(map,mark.lifecycleId,mark);
        if (mark.film) map.get(mark.lifecycleId).film = true;
      }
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
      if (spellId === "freezing-sphere") {
        const kept = heldFrost(spell,itemId);
        if (kept) lifecycleEntry(map,kept.lifecycleId,kept);
        continue;
      }
      const ctx = spell.castContext;
      if(spellId==="mislead" && ctx?.pack)continue;
      if (spellId === "entangle" && ctx?.staticZoneOwner) continue;
      if (spellId === "produce-flame" && item.metadata[ID + "/flameThrown"] === lifecycleId) continue;
      const score = directionFor(spellId);
      if (score?.confirmSpell && spell.active === false) continue;
      if (spellId === guiding || spellId === chill) continue; // The live condition owns the persistent mark.
      if (spellId === sickness && !rayPoisoned(meta.conditions, lifecycleId)) continue;
      if (score?.form && ctx?.phase === "prepare") continue;
      lifecycleEntry(map, lifecycleId, { spellId, casterId: text(spell.casterId) || itemId, targetIds: [itemId],
        ...(score?.confirmSpell || score?.catalogue ? { facts: {
          applied: [itemId],
          ...(spellId === "xanathar-prigione-mentale" && finitePoint(ctx?.prisonOrigin)
            ? { origins: { [itemId]:finitePoint(ctx.prisonOrigin) } } : {}),
          ...(score.catalogue ? { restoring: true, ...(itemId === spell.casterId ? { active: true } : {}) } : {}),
          ...(spellId===BLADE && heldBlade(meta,lifecycleId,turn) ? { cue:"throw",blade:heldBlade(meta,lifecycleId,turn) } : {}),
          ...(score.gesture ? restoredGesture(spell, meta, itemId) : {}),
        } } : {}),
        ...(score?.catalogue && ctx?.choiceValue ? { placementChoice: text(ctx.choiceValue) } : {}),
        ...(score?.form ? { placementChoice: formChoice(spell, meta.conditions) } : {}),
        ...(spellId===ELEMENT ? { placementChoice:armChoice(spell,meta.conditions) } : {}),
        ...(spellId===absorbId ? { placementChoice:absorbedCharge(item,spell) } : {}),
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
      if (spellId === "freezing-sphere") continue;
      // Storm of Vengeance: its wind and snow, from the fifth round of the spell to the tenth.
      const storm = stormAge(entry,itemId,currentRound,turn);
      lifecycleEntry(map, lifecycleId, { spellId, casterId: itemId, targetIds: Array.isArray(entry.targets) ? entry.targets : [],
        ...(directionFor(spellId)?.catalogue ? { facts: { active: true, restoring: true } } : {}),
        ...(storm >= 4 && storm < 10 ? { facts: { cue: "gale" } } : {}) });
    }
    if (isSpellVisual("sanctuary")) for (const ward of tranquilityLoops(meta.conditions,itemId))
      lifecycleEntry(map,ward.lifecycleId,ward);
    if (item.layer==="CHARACTER") for (const entry of monkLoops(item,currentRound)) {
      if (isFeatureVisual(entry.featureId)) lifecycleEntry(map,entry.lifecycleId,entry);
    }
    const features = Array.isArray(meta[CLASS_FEATURE_STATE_FIELD]?.instances) ? meta[CLASS_FEATURE_STATE_FIELD].instances : [];
    for (const instance of features) {
      const featureId = text(instance?.featureId);
      const lifecycleId = wizardVisualLifecycle(featureId, text(instance?.instanceId), itemId, instance?.targetIds);
      if (!lifecycleId || skipMonkInstance(featureId) || featureId === wizard.mind || !isFeatureVisual(featureId) || isSilentFeatureChoice(featureId, instance.choiceId)) continue;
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
      const visual = livePreview(item, zone);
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
      if (condition?.type !== "class-feature" || condition.active === false || !lifecycleId || !isFeatureVisual(featureId) || isSecretFeature(featureId) || skipMonkInstance(featureId)
        || isSilentFeatureChoice(featureId, condition.choiceId)) continue;
      const caster = tokens.get(casterId);
      if (lapsedFeatureVisual(featureId, item.metadata?.[META_KEY])) continue;
      if (!caster || (featureId!==BASTION && caster.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD]) || caster.metadata?.[FEATURE_SPENT_META_KEY] === lifecycleId) continue;
      lifecycleEntry(map, lifecycleId, { featureId, casterId, targetIds: [itemId, ...featureCopyIds(items, lifecycleId)], ...featureLoopFacts(featureId, condition.choiceId) });
    }
  }
  const entries = [...map.values()].flatMap(entry => {
    if (entry.spellId === "phb2014-allucinazione-di-forza") {
      // Owlbear receives an opaque reference. Only an active effect on the
      // subject can identify a viewer. The caster also owns the static zone.
      const zone = tokens.get(entry.zoneId)?.metadata?.[zoneMetaKey];
      if (!entry.preview || zone?.spellId !== entry.spellId) return [];
      const casterId = text(zone.casterId) || entry.casterId;
      const targetIds = [...entry.targetIds].filter(id => {
        const spells = tokens.get(id)?.metadata?.[META_KEY]?.[SPELLS_KEY];
        return Array.isArray(spells) && spells.some(s => s?.spellId === entry.spellId &&
          s.instanceId === entry.lifecycleId && s.active !== false && !s.castContext?.staticZoneOwner &&
          (!s.casterId || s.casterId === casterId));
      });
      return targetIds.length ? [{ ...entry, casterId, targetIds, facts: { ...entry.facts, restored: targetIds } }] : [];
    }
    const barriers = restoredBarriers(entry, items);
    if (barriers) return barriers;
    if (entry.spellId === "guidance" && items.some(t =>
      entry.targetIds.has(t.id) && t.metadata?.[ID + "/guidanceSpent"] === entry.lifecycleId)) return [];
    if (entry.spellId === DANCING) {
      const lights = dancingState(items, entry.casterId,entry.lifecycleId);
      return lights ? [{ ...entry, targetIds:lights.slots.map(({id})=>id), facts:{ lights, restoring:true } }] : [];
    }
    if (entry.spellId === "light") {
      const source = items.find(t => t.id === entry.casterId)?.metadata?.[ID + "/lightVisual"];
      if (!source?.targetId || source.instanceId !== entry.lifecycleId || source.covered
          || !items.some(t => t.id === source.targetId && t.visible !== false)) return [];
      return [{ ...entry, targetIds: [source.targetId], facts: { cue: "kindle" } }];
    }
    return [{ ...entry, targetIds: [...entry.targetIds] }];
  });
  const walls = revWallsLifecycles(entries,items,zoneMetaKey,isSpellVisual);
  const terrain = terrainLifecycles(walls,items,zoneMetaKey,isSpellVisual);
  const nature = revNatureLifecycles(terrain,items,zoneMetaKey,isSpellVisual);
  const fields = marshLifecycles(nature,items,zoneMetaKey,isSpellVisual);
  return revZonesLifecycles(silkLifecycles(fields,items,zoneMetaKey,isSpellVisual),items,zoneMetaKey);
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
      return attachedToToken || layer.fixedPoint === true || layer.tether === true || layer.privateCaster === true || hasPreview;
    })
    // The hand is discovered after the scene commits both the piece and its
    // restraint. Only a new restraint plays the entry. Reloads and Undo set
    // restored on the source layer and go directly to the last frame.
    .map(layer => (layer.terrainHand || layer.revWall || layer.natureEntry) && layer.hold && !layer.restored ? layer :
      { ...layer, delay:0, ...(layer.hold ? { restored:true } : {}),
        ...(layer.offsetMs && layer.effect ? { effect:{ ...layer.effect,fadeInMs:8 * 1000 / 30 } } : {}) });
}
