import { dispelSpells } from "./cleanseSpellRules.js";
import { floors } from "#platform";
import { sameFloor } from "./classPlacementFloor.js";
import { pcAttackHasPotentCantrip } from "./pcAttackRiderCatalog.js";
import { empoweredEvocation } from "./wizardSpells.js";
import { improvedAbjuration, abjurerSave } from "./wizardOptions.js";
import { bastionWard } from "./bastionDamage.js";
import { SHADOW_HOUND } from "./sorcererOptions.js";
import { ID } from "./constants.js";
import { counterTarget } from "./rangerCounter.js";
import { defendedPrey } from "./rangerSlayerDefense.js";
import { explorerAdvantage, greaterEnemy, revisedCreatureType } from "./rangerRevised.js";
import { hearsCountercharm } from "./bardSongs.js";
import { steelWill, beguiling, psychicDefenses } from "./rangerHunterDefense.js";
import { warriorOfGods } from "./zealot.js";
import { inCorona } from "./clericOptions.js";
import { bearAdvantage } from "./druidSpiritAura.js";
import { classSaveHints } from "./barbarianCore.js";
import { gridGeometryFromBounds, gridRangeDistance } from "./distance3dCore.js";
import { areaHitsBounds, buildArea, buildCircleArea } from "./aoeGeometryCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import {
  CHAIN_LIGHTNING_TARGETING,
  chainCastRule,
  resolveChainLightningTargeting,
} from "./chainLightningTargetingCore.js";
import { resolveSpellSaveTargeting } from "./spellSaveTargetingCore.js";
import { twinnedSaveRule } from "./metamagicTwinned.js";
import { getSpellSaveWorkflowRule } from "./spellSaveWorkflowRules.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import {
  getSpellCatalog,
  getSpellDefinition,
  getSpellSummaryParts,
} from "./spells-srd.js";
import { buildSpellUnifiedCatalogEntries } from "./spellUnifiedPanelCatalogCore.js";
import {
  findActiveSpellConcentration,
} from "./spellCastPhaseCore.js";
import {
  getSpellOverviewActions,
} from "./spellActiveActionCore.js";
import {
  getSpellUnifiedActiveActionDeclarations,
} from "./spellUnifiedPanelCore.js";
import {
  getTrackerBaseItemId,
  spellOverviewGroups,
  spellTurnsLabel,
} from "./spellsPanelViewCore.js";
import {
  SPELL_BOARD_TOKEN_META_KEY,
  getSpellBoardTokenPlacementRule,
  spellBoardTokenView,
} from "./spellBoardTokenCore.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import { getSpellAreaRuleForPlacement, getSpellAreaRules } from "./spellAreaRules.js";
import { selfRange, spellTargetRangeMeters } from "./spellAreaCatalog.js";
import { getMobileAuraRule, SPELL_AURA_META_KEY } from "./spellAuraCore.js";
import { pendingSpellZoneTriggerActivations } from "./spellZoneTriggerCore.js";
import { turbineSizeFromToken } from "./xanatharTurbineCore.js";
import { magicMissileTargetGuard } from "./magicMissileCore.js";
import { magicalDamageDefensesForItem } from "./spellDamageDefenseCore.js";
import { GRAVE_PATH } from "./clericOptions.js";
import { graveAttack } from "./damageDefensesCore.js";
import { hasEmissary, emissaryProtects } from "./redemptionEmissary.js";
import { evasionForItem, featResistanceBypassForItem } from "./damageDefensesCore.js";
import { DECEIT } from "./rogueOptions.js";
import { hasBombardment } from "./sorcererBombardment.js";
import { AFFINITY, draconicElement } from "./sorcererOptions.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { enhancedBondParent, enhancedBondSpirit, spiritStay, hasNatureWard } from "./druidOptions.js";
import { isLandStride } from "./classFeatureCore.js";
import { ambushSources } from "./arcaneTrickster.js";
import { circleOfMortality } from "./clericGrave.js";
import { lifeDomain } from "./clericHealing.js";
import { majestySources } from "./bardPresence.js";
import { eldritchMarks } from "./eldritchStrike.js";
import { isDodging, shieldMasterDexSave } from "./attackAdvantagePillsCore.js";
import { blinkSemanticDetail } from "./blinkRules.js";
import { transformationStashForMeta } from "./transformationHpCore.js";
import { characterTotalLevel } from "./transformationFormsCore.js";
import { createSceneMetadataKeyWatcher } from "./sceneMetadataDigest.js";
import {
  getSpellTeleportRule,
  spellTeleportGeometriesAdjacent,
  spellTeleportDestinationPosition,
  spellTeleportRelativeOffset,
} from "./spellTeleportCore.js";

import { extendedTargetRange } from "./metamagicRange.js";
import { spellRangeForCaster } from "./warlockChecks.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const CONC_META_KEY = `${ID}/concentration`;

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
});

export const SPELL_UNIFIED_VIRTUAL_IDS = Object.freeze([
  "__LAIR__",
  "__EPIC__",
  "__PARAGON__",
]);

function text(value) {
  return String(value || "").trim();
}

const FACTION_LABELS = Object.freeze({
  pc: "PG",
  ally: "Alleati",
  neutral: "Neutrali",
  enemy: "Nemici",
});

function factionKey(value) {
  const normalized = text(value).toLocaleLowerCase("it");
  if (Object.prototype.hasOwnProperty.call(FACTION_LABELS, normalized)) return normalized;
  if (["friendly", "friend", "good"].includes(normalized)) return "ally";
  if (["hostile", "foe", "bad"].includes(normalized)) return "enemy";
  return "neutral";
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, cloneValue(entry)]),
  );
}

function initiativeTurnStateDigest(metadata, key) {
  const state = metadata?.[key] || {};
  const order = Array.isArray(state.order) ? state.order.map(text) : [];
  return JSON.stringify({
    order,
    current: Math.max(0, Math.floor(Number(state.current) || 0)),
    round: Math.max(1, Math.floor(Number(state.round) || 1)),
  });
}

function currentInitiativeActorId(state) {
  const order = Array.isArray(state?.order) ? state.order : [];
  const current = Math.max(0, Math.min(
    Math.max(0, order.length - 1),
    Math.floor(Number(state?.current) || 0),
  ));
  return text(order[current]);
}

export function uniqueSceneIds(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value))
      .filter(Boolean),
  ));
}

function isVirtualId(value) {
  const id = text(value);
  return SPELL_UNIFIED_VIRTUAL_IDS.some((virtualId) => (
    id === virtualId || id.startsWith(virtualId)
  ));
}

function sceneApi(obr) {
  if (!obr?.scene?.items?.getItems) throw new Error("scene-runtime-unavailable");
  return obr.scene.items;
}

export async function getContextOrSelectionIds(obr) {
  try {
    const context = await obr?.contextMenu?.getContext?.();
    const ids = (context?.items || []).map((item) => item?.id).filter(Boolean);
    if (ids.length) return uniqueSceneIds(ids);
  } catch {}
  try {
    return uniqueSceneIds(await obr?.player?.getSelection?.());
  } catch {
    return [];
  }
}

export async function getCardTargetIds(obr, sourceId, initiativeCharacters = []) {
  try {
    const selected = uniqueSceneIds(await obr?.player?.getSelection?.());
    if (selected.length) {
      const activeIds = new Set(initiativeCharacters.map((item) => item?.id).filter(Boolean));
      const valid = selected.filter((id) => activeIds.has(id));
      if (valid.length) return valid;
    }
  } catch {}
  return sourceId ? [sourceId] : [];
}

export async function getAllInitiativeCharacters(obr, sourceId = "") {
  try {
    const metadata = await obr.scene.getMetadata();
    const order = Array.isArray(metadata?.[STATE_KEY]?.order)
      ? metadata[STATE_KEY].order
      : [];
    const orderedIds = uniqueSceneIds(order.map(getTrackerBaseItemId))
      .filter((id) => !isVirtualId(id));
    const orderedSet = new Set(orderedIds);
    const items = await sceneApi(obr).getItems((item) => {
      const meta = item.metadata?.[META_KEY];
      return item.layer === "CHARACTER"
        && !!meta
        && !isVirtualId(item.id)
        && (meta.inInitiative === true || orderedSet.has(item.id) || item.id === sourceId);
    });
    const byId = new Map(items.map((item) => [item.id, item]));
    const active = orderedIds.map((id) => byId.get(id)).filter(Boolean);
    for (const item of items) {
      if (!active.some((candidate) => candidate.id === item.id)
        && (item.metadata?.[META_KEY]?.inInitiative === true || item.id === sourceId)) {
        active.push(item);
      }
    }
    if (active.length) return active;
  } catch (error) {
    console.warn("[spell-unified-panel] initiative lookup:", error?.message || error);
  }

  try {
    const items = await sceneApi(obr).getItems(
      (item) => item.layer === "CHARACTER" && !!item.metadata?.[META_KEY],
    );
    return items
      .filter((item) => !isVirtualId(item.id))
      .sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id, "it"));
  } catch {
    return [];
  }
}

export async function getAppliedAt(obr) {
  try {
    const metadata = await obr.scene.getMetadata();
    const state = metadata?.[STATE_KEY] || {};
    const order = Array.isArray(state.order) ? state.order : [];
    return {
      round: Math.max(1, Number(state.round || 1)),
      actorId: order[state.current] || null,
      phase: "turn",
      turnKey: currentInitiativeTurnKey(state),
    };
  } catch {
    return null;
  }
}

export async function getCasterConcentrations(obr, casterId) {
  if (!text(casterId)) return {};
  const [item] = await sceneApi(obr).getItems([casterId]);
  const concentrations = item?.metadata?.[META_KEY]?.[CONC_META_KEY];
  return concentrations && typeof concentrations === "object" ? concentrations : {};
}

export async function getActiveConcentration(obr, casterId, spell) {
  const concentrations = await getCasterConcentrations(obr, casterId);
  return findActiveSpellConcentration(concentrations, spell);
}

function draconicAffinity(card) {
  if (!card?.characterBuild?.some(c=>c.subclassId==="stregone-discendenza-draconica" && c.level>=6)) return null;
  const ids=getEnabledClassFeatures(card).map(f=>f.id);
  const type=draconicElement(ids);
  const bonus=abilityModifier(card.abilityModifiers,"cha");
  return ids.includes(AFFINITY) && type && bonus>0 ? {type,bonus} : null;
}

function targetCandidate(item, dpi = 150, spirits=[]) {
  const meta = item?.metadata?.[META_KEY] || {};
  const boardToken = spellBoardTokenView(item);
  const faction = factionKey(meta.attitude);
  const attitude = FACTION_LABELS[faction];
  const hp = Number(meta.hp);
  const hpMax = Number(meta.hpMax);
  const label = [
    item?.name,
    item?.text?.plainText,
    item?.id,
    "Token",
  ].map(text).find(Boolean) || "Token";
  const uaGreater=greaterEnemy(item),uaType=revisedCreatureType(item);
  const preyId=defendedPrey(item),counterId=counterTarget(item);
  const affinity=draconicAffinity(meta.initiativeCard);
  const bastion=bastionWard(meta);
  const magicMissileGuard=magicMissileTargetGuard(item);
  return {
    key: item.id,
    ...(bastion?{bastion}:{}),
    ...(affinity?{draconicAffinity:affinity}:{}),
    ...(hasBombardment(meta.initiativeCard)?{bombardment:true}:{}),
    ...(meta.initiativeCard?.characterBuild?.some(c=>c.classId==="mago" && c.level>=6) &&
      pcAttackHasPotentCantrip(meta.initiativeCard)?{potentCantrip:true}:{}),
    ...(abjurerSave(meta.initiativeCard)?{abjurerSave:true}:{}),
    ...(uaGreater?{uaGreater}:{}),
    ...(uaType?{uaType}:{}),
    ...(hasNatureWard(meta.initiativeCard)?{natureWard:true}:{}),
    ...(preyId?{preyId}:{}),
    ...(counterId?{counterId}:{}),
    label,
    subtitle: boardToken
      ? `Pedina · ${boardToken.objectSizeLabel || boardToken.sizeCategory || "Oggetto"}`
      : `Creatura · ${attitude}`,
    faction,
    factionLabel: FACTION_LABELS[faction],
    hp: Number.isFinite(hp) ? hp : null,
    hpMax: Number.isFinite(hpMax) ? hpMax : null,
    // CAP-TEMP: the temporary hit points, so the preview takes them first as the commit does (quickHpCore.js).
    tempHp: Math.max(0, Math.floor(Number(meta.tempHp) || 0)),
    turbineSize: turbineSizeFromToken({ item, dpi }) || null,
    layer: item?.layer || null,
    isCreature: item?.layer === "CHARACTER",
    sharedHpSourceId: text(meta.sharedHpSourceId),
    // Its force defense and Shield, for the Magic Missile preview.
    magicMissileGuard,
    ...(magicMissileGuard.wardHP ? {wardHP:magicMissileGuard.wardHP} : {}),
    // Against a spell's damage, for the preview of the others.
    damageDefenses: magicalDamageDefensesForItem(item, `${ID}/meta`),
    // Lot F7-2 of docs/STUDIO_TALENTI.md: as the caster, the resistances its spells ignore (Elemental Adept, Poisoner).
    resistanceBypass: featResistanceBypassForItem(item, `${ID}/meta`, { spell: true }),
    // Evasion (the rogue's, the monk's, the hunter's, a monster's): a Dexterity save that halves takes nothing or half.
    evasion: evasionForItem(item, `${ID}/meta`),
    // In Dodge: advantage on a Dexterity save, said on its row (lot T5 of docs/STUDIO_AZIONI_DI_TURNO.md).
    ambushSources: ambushSources(item),
    ...(meta.initiativeCard?.characterBuild?.some(c=>(c.classId==="ranger" && c.level>=8)
      || (c.subclassId==="druido-circolo-della-terra" && c.level>=6))
      && getEnabledClassFeatures(meta.initiativeCard).some(isLandStride)?{landStride:true}:{}),
    ...(meta.initiativeCard?.characterBuild?.some(c=>c.subclassId==="ladro-pianificatore")
      && getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===DECEIT)?{soulOfDeceit:true}:{}),
    ...(steelWill(meta)?{steelWill:true}:{}),
    ...(psychicDefenses(meta)?{psychicDefenses:true}:{}),
    ...(beguiling(meta)?{beguiling:true}:{}),
    ...(hearsCountercharm(meta)?{countercharm:true}:{}),
    majestySources: majestySources(item),
    ...(circleOfMortality(meta.initiativeCard)?{mortality:true}:{}),
    lifeDomain: lifeDomain(meta.initiativeCard),
    eldritchSources: eldritchMarks(item).map(i=>i.sourceId),
    dodging: isDodging(item),
    ...(warriorOfGods(meta.initiativeCard)?{warriorOfGods:true}:{}),
    ...(inCorona(meta)?{inCorona:true}:{}),
    classSaveHints: classSaveHints(meta,bearAdvantage(item,spirits)),
    // Shield Master (lot F8-1 of docs/STUDIO_TALENTI.md): its reminder on a Dexterity save.
    shieldMaster: shieldMasterDexSave(item, "dex"),
    // Trasformazioni (G35): in a form, its own HP, for the preview's return at 0 HP of the form.
    ...(transformationStashForMeta(meta) ? { transformationStash: transformationStashForMeta(meta) } : {}),
    // Trasformazioni, lotto W7: a character's level, the limit of Polymorph's form on it.
    ...(characterTotalLevel(meta.initiativeCard?.characterBuild) ? { characterLevel: characterTotalLevel(meta.initiativeCard.characterBuild) } : {}),
  };
}

export async function getAllSpellTargetItems(obr, spellId = "") {
  const characters = String(spellId || "").trim() === "dimension-door"
    ? await sceneApi(obr).getItems((item) => (
      // For Dimension Door, CHARACTER is the authoritative token identity
      // available to the plugin. A passenger does not need to be in the
      // initiative tracker (or even have initiative metadata) to be a
      // nearby creature that can be selected for this cast.
      item?.layer === "CHARACTER"
    )).catch(() => [])
    : await getAllInitiativeCharacters(obr, "");
  const boardTokens = await sceneApi(obr).getItems((item) => (
    item?.layer === "PROP"
      && item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.kind === "spell-board-token"
      && Number.isFinite(Number(item?.metadata?.[META_KEY]?.hpMax))
  )).catch(() => []);
  const byId = new Map();
  const sharedMembers = await sceneApi(obr).getItems(item => item.layer === "CHARACTER" && !item.attachedTo
    && !!item.metadata?.[META_KEY]?.sharedHpSourceId).catch(() => []);
  const sharedSources = sharedMembers.length ? await sceneApi(obr).getItems(uniqueSceneIds(sharedMembers
    .map(item => item.metadata[META_KEY].sharedHpSourceId))).catch(() => []) : [];
  for (const item of [...characters, ...boardTokens, ...sharedMembers, ...sharedSources]) {
    if (item?.id) byId.set(item.id, item);
  }
  return [...byId.values()];
}

export async function getSpellTeleportPassengerCandidateIds(
  obr,
  { casterId = "", candidates = [] } = {},
) {
  const normalizedCasterId = text(casterId);
  if (!normalizedCasterId) return [];
  const passengerCandidates = (Array.isArray(candidates) ? candidates : [])
    .filter((candidate) => (
      candidate?.isCreature === true
      && text(candidate?.key)
      && text(candidate.key) !== normalizedCasterId
    ));
  if (!passengerCandidates.length) return [];
  const geometry = await sceneGeometry(obr, [
    normalizedCasterId,
    ...passengerCandidates.map((candidate) => candidate.key),
  ]);
  const casterGeometry = geometry.byId.get(normalizedCasterId);
  // Adjacency is the deterministic product rule for this selector. If the
  // scene cannot expose the caster footprint, fail closed so the panel never
  // offers a passenger whose eligibility has not been measured.
  if (!casterGeometry) return [];
  const snapshot=floors();
  return passengerCandidates
    .filter(candidate=>sameFloor(snapshot,normalizedCasterId,candidate.key))
    .filter((candidate) => spellTeleportGeometriesAdjacent(
      casterGeometry,
      geometry.byId.get(candidate.key),
      geometry.dpi,
    ) === true)
    .map((candidate) => candidate.key);
}

// Only the marked creature rolls at disadvantage, and only against this summoner.
function houndCasters(target,hounds,distance) {
  const conditions=target.metadata?.[META_KEY]?.conditions;
  const marks=Array.isArray(conditions)?conditions:conditions?.instances;
  if (!marks?.length || target.metadata[META_KEY].hp===0) return [];
  const sources=new Set();
  for (const pet of hounds) {
    const data=pet.metadata[META_KEY],link=data.shadowHound;
    if (link.targetId!==target.id || !link.sourceId || !link.instanceId || !(data.hp>0)) continue;
    if (!marks.some(c=>c.active!==false && c.effectId===SHADOW_HOUND && c.mechanics?.houndId===pet.id &&
        c.sourceId===link.sourceId && c.parentEffectId===link.instanceId)) continue;
    const gap=distance(target,pet);
    if (Number.isFinite(gap) && gap<=1.5) sources.add(link.sourceId);
  }
  return [...sources];
}

async function getAllSpellTargetCandidates(obr, spellId = "") {
  const [items, dpi] = await Promise.all([
    getAllSpellTargetItems(obr, spellId),
    obr?.scene?.grid?.getDpi?.().catch?.(() => 150) || Promise.resolve(150),
  ]);
  const candidates = String(spellId || "").trim() === "telekinesis"
    ? items.filter((item) => item?.layer === "CHARACTER")
    : items;
  const rangers=candidates.filter(item=>item.metadata?.[META_KEY]?.initiativeCard?.characterBuild?.some(c=>c.classId==="ranger-revised"));
  const state=rangers.length && obr.scene?.getMetadata ? (await obr.scene.getMetadata().catch(()=>null))?.[STATE_KEY] : null;
  const actor=rangers.find(r=>r.id===getTrackerBaseItemId(currentInitiativeActorId(state)));
  const hounds=candidates.filter(i=>i.metadata?.[META_KEY]?.shadowHound);
  const scale=hounds.length ? await obr.scene.grid?.getScale?.().catch(()=>null) : null;
  const houndDistance=scale?.parsed?.multiplier>0
    ? (await import("./reactionSceneContext.js")).reactionDistanceFunction({dpi,scale}) : null;
  const spirits=candidates.filter(item=>spiritStay(item.metadata?.[META_KEY]?.conditions)?.element==="orso");
  return candidates.map(item=>{
    const row=targetCandidate(item,dpi,spirits);
    const boost=empoweredEvocation(item.metadata?.[META_KEY]?.initiativeCard,spellId);
    if (row && boost) row.empoweredEvocation=boost;
    if (row && spellId==="dispel-magic") {
      row.dispelSpells=dispelSpells(item,id=>getSpellDefinition(id)?.level);
      row.improvedAbjuration=improvedAbjuration(item.metadata?.[META_KEY]?.initiativeCard);
    }
    if (row && houndDistance) {
      const sources=houndCasters(item,hounds,houndDistance);
      if (sources.length) row.houndCasters=sources;
    }
    if (row && enhancedBondSpirit(item,candidates,META_KEY)) row.enhancedBond=true;
    const conditions=item.metadata?.[META_KEY]?.conditions;
    if (row && (Array.isArray(conditions)?conditions:conditions?.instances)?.some(c=>c.effectId===GRAVE_PATH && c.active!==false))
      row.graveSources=candidates.filter(c=>graveAttack(c,item,META_KEY)).map(c=>c.id);
    if (row && hasEmissary(item)) row.emissarySources=candidates.filter(c=>emissaryProtects(item,c)).map(c=>c.id);
    return actor && explorerAdvantage(actor,item,state)?{...row,uaFirst:actor.id}:row;
  });
}

function gridMetersPerCell(scale = {}) {
  const parsed = scale?.parsed && typeof scale.parsed === "object"
    ? scale.parsed
    : scale;
  const multiplier = Number(parsed?.multiplier);
  const unit = text(parsed?.unit).toLocaleLowerCase("it");
  return (Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1.5)
    * (GRID_UNIT_METERS[unit] || 1);
}

function itemGeometry(item, bounds, dpi) {
  if (bounds) return gridGeometryFromBounds(bounds, dpi);
  if (item?.position && Number.isFinite(Number(item.position.x))
    && Number.isFinite(Number(item.position.y))) {
    return {
      position: {
        x: Number(item.position.x),
        y: Number(item.position.y),
      },
      size: { width: dpi, height: dpi },
    };
  }
  return null;
}

async function safeSceneRead(read, fallback) {
  try {
    return await read();
  } catch {
    return fallback;
  }
}

async function sceneGeometry(obr, ids = [], items = null) {
  const normalizedIds = uniqueSceneIds(ids);
  if (!normalizedIds.length) return { dpi: 150, metersPerCell: 1.5, byId: new Map() };
  const [liveItems, dpiValue, scale, bounds] = await Promise.all([
    Array.isArray(items)
      ? Promise.resolve(items.filter((item) => normalizedIds.includes(item?.id)))
      : safeSceneRead(() => sceneApi(obr).getItems(normalizedIds), []),
    safeSceneRead(() => obr?.scene?.grid?.getDpi?.(), 150),
    safeSceneRead(
      () => obr?.scene?.grid?.getScale?.(),
      { parsed: { multiplier: 1.5, unit: "m" } },
    ),
    Promise.all(normalizedIds.map(async (id) => [
      id,
      await safeSceneRead(
        () => obr?.scene?.items?.getItemBounds?.([id]),
        null,
      ) || null,
    ])),
  ]);
  const dpi = Math.max(1, Number(dpiValue) || 150);
  const boundsById = new Map(bounds);
  const byId = new Map(
    (Array.isArray(liveItems) ? liveItems : []).map((item) => [
      item.id,
      itemGeometry(item, boundsById.get(item.id), dpi),
    ]),
  );
  return {
    dpi,
    metersPerCell: gridMetersPerCell(scale),
    byId,
    items: liveItems,
  };
}

function distanceBetween(first, second, geometry) {
  const from = geometry.byId.get(first);
  const to = geometry.byId.get(second);
  if (!from || !to) return null;
  return gridRangeDistance(
    from.position,
    to.position,
    geometry.dpi,
    geometry.metersPerCell,
    from.size,
    to.size,
  ).distance;
}

// Prefer the caster. A single alternate origin must reach the entire selection.
// The spirit is often absent from the executor's caster/target snapshot.
async function spellRangeOrigin(obr, geometry, casterId, ids, maximum, spell, items) {
  const caster = geometry.items?.find(item => item.id === casterId);
  const parent = enhancedBondParent(caster, META_KEY);
  if (!parent || !spell?.range || selfRange(spell.range) || !(maximum > 0) ||
      !ids.some(id => distanceBetween(casterId, id, geometry) > maximum + 1e-6)) return casterId;
  const id = parent.mechanics.wildfireId;
  if (!geometry.byId.has(id)) {
    const snapshot = items?.some(item => item.id === id) ? items : null;
    const extra = await sceneGeometry(obr, [id], snapshot);
    if (!enhancedBondSpirit(caster, extra.items || [], META_KEY)) return casterId;
    geometry.byId.set(id, extra.byId.get(id));
  } else if (!enhancedBondSpirit(caster, geometry.items, META_KEY)) return casterId;
  return ids.every(targetId => {
    const distance = distanceBetween(id, targetId, geometry);
    return Number.isFinite(distance) && distance <= maximum + 1e-6;
  }) ? id : casterId;
}

// The targets a cast cannot reach from its caster. No caster, a token the scene cannot measure or the GM's exception
// (rangeOverrideIds: the target chosen again after the refusal) stay with the GM.
async function targetsBeyondCasterRange(obr, { maxMeters, spellId, casterId, targetIds, items = null, rangeOverrideIds = [], castContext }) {
  const overridden = new Set(uniqueSceneIds(rangeOverrideIds));
  const ids = uniqueSceneIds(targetIds).filter((id) => !overridden.has(id));
  let maximum = Number(maxMeters);
  if (!(maximum > 0) || !text(casterId) || !ids.length) return [];
  const geometry = await sceneGeometry(obr, [casterId, ...ids], items);
  if (spellId === "eldritch-blast" || spellId==="spare-the-dying") {
    const card = geometry.items?.find(item => item.id === casterId)?.metadata?.[META_KEY]?.initiativeCard;
    maximum = spellRangeForCaster(spellId, maximum, card);
  }
  const spell=getSpellDefinition(spellId);
  maximum=extendedTargetRange(spell,maximum,castContext);
  const origin = await spellRangeOrigin(obr, geometry, casterId, ids, maximum, spell, items);
  return ids.filter((id) => {
    const distance = distanceBetween(origin, id, geometry);
    return Number.isFinite(distance) && distance > maximum + 1e-6;
  });
}

// The spell's range on a cast that does not pass from the area command (the spell lifecycle lane).
export async function validateSpellCasterRange(obr, { contract = null, session = {}, items = null } = {}) {
  const targeting = contract?.presentation?.targeting;
  const invalidTargetIds = await targetsBeyondCasterRange(obr, {
    spellId: contract?.spell?.id,
    castContext: session?.castContext,
    maxMeters: targeting?.casterRange?.maxMeters
      ?? (targeting?.spatialRules?.mode === "caster-range" ? targeting.spatialRules.maxMeters : null),
    casterId: session?.casterId,
    targetIds: session?.targetIds,
    items,
    rangeOverrideIds: session?.rangeOverrideIds,
  });
  return {
    valid: invalidTargetIds.length === 0,
    errors: invalidTargetIds.length ? ["caster-range-exceeded"] : [],
    invalidTargetIds,
  };
}

function circleCommands(radius, Command) {
  const handle = radius * 0.5522847498;
  return [
    [Command.MOVE, radius, 0],
    [Command.CUBIC, radius, handle, handle, radius, 0, radius],
    [Command.CUBIC, -handle, radius, -radius, handle, -radius, 0],
    [Command.CUBIC, -radius, -handle, -handle, -radius, 0, -radius],
    [Command.CUBIC, handle, -radius, radius, -handle, radius, 0],
    [Command.CLOSE],
  ];
}

export async function startSpellUnifiedTargetingReference(
  obr,
  {
    targetId = "",
    radiusMeters = null,
    label = "Raggio bersagli",
  } = {},
) {
  const normalizedTargetId = text(targetId);
  const radius = Number(radiusMeters);
  if (!normalizedTargetId || !Number.isFinite(radius) || radius <= 0) return null;
  if (typeof obr?.interaction?.startItemInteraction !== "function") return null;
  const { buildPath, Command } = await import("@owlbear-rodeo/sdk");
  const geometry = await sceneGeometry(obr, [normalizedTargetId]);
  const target = geometry.byId.get(normalizedTargetId);
  const radiusPixels = radius / geometry.metersPerCell * geometry.dpi;
  if (!target?.position || !(radiusPixels > 0)) return null;
  const reference = buildPath()
    .commands(circleCommands(radiusPixels, Command))
    .fillRule("evenodd")
    .fillColor("#38bdf8")
    .fillOpacity(0.04)
    .strokeColor("#38bdf8")
    .strokeOpacity(0.8)
    .strokeWidth(Math.max(2, geometry.dpi * 0.025))
    .position(target.position)
    .locked(true)
    .disableHit(true)
    .layer("DRAWING")
    .name(label)
    .build();
  return obr.interaction.startItemInteraction([reference]);
}

function spatialMode({ contract = null, command = null } = {}) {
  return text(
    contract?.presentation?.targeting?.spatialRules?.mode
      || command?.resolution?.targeting?.spatial?.mode
      || command?.targeting?.spatialValidation?.mode,
  );
}

function isChainSpatial({ contract = null, command = null } = {}) {
  const mode = spatialMode({ contract, command });
  const rule = command?.resolution?.targeting?.rule;
  return mode === "primary-and-secondary-range"
    || rule?.spellId === CHAIN_LIGHTNING_TARGETING.spellId;
}

export async function getSpellAreaSpatialValidation(
  obr,
  { contract = null, session = {}, command = null, items = null } = {},
) {
  const spell = getSpellDefinition(
    contract?.spell?.id || command?.spell?.spellId,
  );
  const targetIds = uniqueSceneIds(
    command?.targeting?.targetIds || session?.targetIds,
  );
  const casterId = text(command?.spell?.casterId || session?.casterId);
  const passengerId = text(command?.teleport?.passengerId || session?.passengerId);
  const primaryId = text(
    command?.targeting?.primaryTargetId
      || session?.primaryTargetId,
  );
  if (isChainSpatial({ contract, command })) {
    const secondaryIds = targetIds.filter((id) => id !== primaryId);
    const geometry = await sceneGeometry(
      obr,
      [casterId, primaryId, ...secondaryIds],
    );
    const secondaryDistancesMeters = Object.fromEntries(secondaryIds.map((id) => [
      id,
      distanceBetween(primaryId, id, geometry),
    ]));
    const origin = !command || command.source?.kind === "cast"
      ? await spellRangeOrigin(obr, geometry, casterId, [primaryId],
        chainCastRule(command?.spell?.castContext || session.castContext).primaryRangeMeters, spell, items)
      : casterId;
    return {
      primaryDistanceMeters: distanceBetween(origin, primaryId, geometry),
      secondaryDistancesMeters,
    };
  }

  const contractSpatial = contract?.presentation?.targeting?.spatialRules;
  const teleportMode = text(contractSpatial?.mode) === "teleport"
    || !!command?.teleport?.spellId;
  if (teleportMode) {
    const teleportRule = getSpellTeleportRule(spell,session?.castContext || command?.spell?.castContext);
    const baseMeters=Number(contractSpatial?.maxMeters ?? teleportRule?.rangeMeters);
    const maxMeters=extendedTargetRange(spell,baseMeters,command?.spell?.castContext || session?.castContext);
    const passengerMaxMeters = Number(
      contractSpatial?.passengerMaxMeters ?? teleportRule?.passengerMaxDistanceMeters,
    );
    const preview = command?.placement?.preview
      || session?.placement?.preview
      || null;
    let destination = null;
    let destinationDistanceMeters = null;
    let passengerDistanceMeters = null;
    let passengerAdjacent = null;
    let passengerRelativeOffset = null;
    const readDestination = () => {
      try {
        return spellTeleportDestinationPosition(preview);
      } catch {
        return null;
      }
    };
    try {
      destination = readDestination();
      const geometry = await sceneGeometry(
        obr,
        [casterId, passengerId].filter(Boolean),
        items,
      );
      const casterGeometry = geometry.byId.get(casterId);
      const passengerGeometry = passengerId
        ? geometry.byId.get(passengerId)
        : null;
      destinationDistanceMeters = destination && casterGeometry
        ? gridRangeDistance(
          destination,
          casterGeometry.position,
          geometry.dpi,
          geometry.metersPerCell,
          { width: geometry.dpi, height: geometry.dpi },
          casterGeometry.size,
        ).distance
        : null;
      passengerDistanceMeters = passengerId
        ? distanceBetween(casterId, passengerId, geometry)
        : null;
      if (passengerId && teleportRule?.passenger?.adjacency === "grid-adjacent") {
        passengerAdjacent = sameFloor(floors(),casterId,passengerId) && spellTeleportGeometriesAdjacent(
          casterGeometry,
          passengerGeometry,
          geometry.dpi,
        );
        passengerRelativeOffset = spellTeleportRelativeOffset(
          casterGeometry?.position,
          passengerGeometry?.position,
        );
      }
    } catch {
      // Geometry is advisory here. If a live SDK read or a transient scene
      // shape prevents measurement, keep the RAW decision GM-assisted.
      destination = readDestination();
    }
    // A missing bounds/grid read means that the plugin cannot authoritatively
    // measure the point in this scene. Keep the RAW decision GM-assisted; only
    // a finite measured distance can be rejected automatically.
    const invalidDestination = destination !== null
      && Number.isFinite(destinationDistanceMeters)
      && (!(maxMeters > 0) || destinationDistanceMeters > maxMeters + 1e-6)
      // The GM's exception, given on the map (aoeTargetTool.js).
      && preview?.rangeOverride !== true;
    const passengerOutOfRange = Number.isFinite(passengerDistanceMeters)
      && (!(passengerMaxMeters > 0) || passengerDistanceMeters > passengerMaxMeters + 1e-6);
    const invalidPassengerIds = passengerId
      && (passengerAdjacent === false
        || (passengerAdjacent !== true && passengerOutOfRange))
      ? [passengerId]
      : [];
    return {
      mode: "teleport",
      destination,
      maxMeters,
      destinationDistanceMeters,
      invalidDestination,
      passengerId: passengerId || null,
      passengerMaxMeters,
      passengerDistanceMeters,
      passengerAdjacent,
      passengerRelativeOffset,
      invalidPassengerIds,
    };
  }
  if (text(contractSpatial?.mode) === "placement-range") {
    const placementPosition = session?.placement?.preview?.position
      || session?.placement?.position
      || null;
    const x = Number(placementPosition?.x);
    const y = Number(placementPosition?.y);
    const maximum = Number(contractSpatial?.maxMeters);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !(maximum > 0)) {
      return {
        mode: "placement-range",
        maxMeters: maximum,
        distancesMeters: {},
        invalidTargetIds: targetIds,
      };
    }
    const geometry = await sceneGeometry(obr, targetIds, items);
    const handPosition = { x, y };
    const handSize = { width: geometry.dpi, height: geometry.dpi };
    const distancesMeters = Object.fromEntries(targetIds.map((id) => {
      const target = geometry.byId.get(id);
      if (!target) return [id, null];
      const measured = gridRangeDistance(
        handPosition,
        target.position,
        geometry.dpi,
        geometry.metersPerCell,
        handSize,
        target.size,
      ).distance;
      return [id, measured];
    }));
    const invalidTargetIds = targetIds.filter((id) => {
      const distance = Number(distancesMeters[id]);
      return !Number.isFinite(distance) || distance > maximum + 1e-6;
    });
    return {
      mode: "placement-range",
      maxMeters: maximum,
      distancesMeters,
      invalidTargetIds,
    };
  }

  const rule = spell ? getSpellSaveWorkflowRule(spell.id) : null;
  const spatial = rule?.targeting?.spatial || spell?.targeting?.spatial;
  if (!spatial) return {};
  const geometry = await sceneGeometry(
    obr,
    [
      ...(spatial.mode === "caster-range" ? [casterId] : []),
      ...targetIds,
    ],
    items,
  );
  if (spatial.mode === "pairwise-distance") {
    const pairwiseDistancesMeters = [];
    for (let index = 0; index < targetIds.length; index += 1) {
      for (let nextIndex = index + 1; nextIndex < targetIds.length; nextIndex += 1) {
        const firstId = targetIds[index];
        const secondId = targetIds[nextIndex];
        pairwiseDistancesMeters.push({
          targetIds: [firstId, secondId],
          distanceMeters: distanceBetween(firstId, secondId, geometry),
        });
      }
    }
    return { pairwiseDistancesMeters };
  }
  if (spatial.mode === "caster-range") {
    const exceptions = new Set(uniqueSceneIds(command?.targeting?.rangeOverrideIds || session?.rangeOverrideIds));
    const origin = !command || command.source?.kind === "cast"
      ? await spellRangeOrigin(obr, geometry, casterId, targetIds.filter(id => !exceptions.has(id)),
        extendedTargetRange(spell,spatial.maxMeters,command?.spell?.castContext || session?.castContext),spell,items)
      : casterId;
    return {
      casterDistancesMeters: Object.fromEntries(targetIds.map((id) => [
        id,
        distanceBetween(origin, id, geometry),
      ])),
    };
  }
  return {};
}

export async function validateSpellUnifiedTargetSelection(
  obr,
  { contract = null, session = {}, targetIds = [] } = {},
) {
  const spatialRules = contract?.presentation?.targeting?.spatialRules;
  if (text(spatialRules?.mode) === "teleport") {
    const passengerId = text(session?.passengerId || targetIds[0]);
    const spatial = await getSpellAreaSpatialValidation(obr, {
      contract,
      session: { ...session, passengerId },
    });
    const invalidPassengerIds = Array.isArray(spatial?.invalidPassengerIds)
      ? spatial.invalidPassengerIds
      : [];
    return {
      valid: invalidPassengerIds.length === 0,
      errors: invalidPassengerIds.length
        ? [spatial?.passengerAdjacent === false
          ? "passenger-not-adjacent"
          : "passenger-out-of-range"]
        : [],
      invalidDistanceTargetIds: invalidPassengerIds,
      invalidPassengerIds,
    };
  }
  if (text(spatialRules?.mode) === "placement-range") {
    const normalizedTargetIds = uniqueSceneIds(targetIds);
    const spatial = await getSpellAreaSpatialValidation(obr, { contract, session });
    const invalidDistanceTargetIds = Array.isArray(spatial?.invalidTargetIds)
      ? spatial.invalidTargetIds
      : [];
    return {
      valid: invalidDistanceTargetIds.length === 0,
      errors: invalidDistanceTargetIds.length ? ["target-out-of-range"] : [],
      invalidDistanceTargetIds,
    };
  }
  if (text(spatialRules?.mode) === "caster-range") {
    const normalizedTargetIds = uniqueSceneIds(targetIds);
    const spatial = await getSpellAreaSpatialValidation(obr, {
      contract,
      session: {
        ...session,
        targetIds: normalizedTargetIds,
      },
    });
    const maximum = extendedTargetRange(getSpellDefinition(contract.spell.id),Number(spatialRules?.maxMeters),session?.castContext);
    const overridden = new Set(uniqueSceneIds(session?.rangeOverrideIds));
    const invalidDistanceTargetIds = normalizedTargetIds.filter((targetId) => {
      if (overridden.has(targetId)) return false;
      const distance = Number(spatial?.casterDistancesMeters?.[targetId]);
      return !(maximum > 0) || !Number.isFinite(distance) || distance > maximum + 1e-6;
    });
    return {
      valid: invalidDistanceTargetIds.length === 0,
      errors: invalidDistanceTargetIds.length ? ["target-out-of-range"] : [],
      invalidDistanceTargetIds,
    };
  }
  if (text(spatialRules?.mode) !== "primary-and-secondary-range") {
    // The range of the spell's text, also where a rule measures the targets from each other.
    const range = await validateSpellCasterRange(obr, {
      contract,
      session: { ...session, targetIds },
    });
    return {
      valid: range.valid,
      errors: range.errors,
      invalidDistanceTargetIds: range.invalidTargetIds,
    };
  }
  const normalizedTargetIds = uniqueSceneIds(targetIds);
  const primaryId = text(session?.primaryTargetId);
  const spatial = await getSpellAreaSpatialValidation(obr, {
    contract,
    session: {
      ...session,
      targetIds: normalizedTargetIds,
      primaryTargetId: primaryId,
    },
  });
  const rule = {
    ...CHAIN_LIGHTNING_TARGETING,
    primaryRangeMeters: Number(spatialRules.primaryRangeMeters)
      || CHAIN_LIGHTNING_TARGETING.primaryRangeMeters,
    secondaryRangeMeters: Number(spatialRules.secondaryRangeMeters)
      || CHAIN_LIGHTNING_TARGETING.secondaryRangeMeters,
  };
  return resolveChainLightningTargeting({
    spellId: rule.spellId,
    slotLevel: session?.slotLevel ?? contract?.presentation?.slot?.default,
    primaryId,
    secondaryIds: normalizedTargetIds.filter((id) => id !== primaryId),
    primaryDistanceMeters: spatial.primaryDistanceMeters,
    secondaryDistancesMeters: spatial.secondaryDistancesMeters,
    rule:chainCastRule(session?.castContext,rule),
    ignoreTargetLimit: session?.ignoreTargetLimit === true,
    rangeOverrideIds: session?.rangeOverrideIds,
  });
}

function finitePoint(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

async function validatePrismaticWallOccupiedPlacement(obr, {
  command = null,
  spell = null,
  items = [],
} = {}) {
  if (
    spell?.id !== "prismatic-wall"
    || command?.source?.kind !== "cast"
    || command?.placement?.status !== "confirmed"
  ) return { valid: true, errors: [] };
  const preview = command.placement.preview;
  const start = finitePoint(preview?.start);
  const end = finitePoint(preview?.end);
  const gridOrigin = finitePoint(preview?.gridOrigin);
  const dpi = Number(preview?.dpi);
  const choice = String(
    command?.placement?.ruleChoice
      || command?.spell?.choiceValue
      || "",
  ).trim();
  const rule = getSpellAreaRuleForPlacement(
    String(command?.placement?.ruleId || "prismatic-wall:cast").trim(),
    choice,
  );
  if (!rule || !start || !end || !gridOrigin || !Number.isFinite(dpi) || dpi <= 0) {
    return { valid: false, errors: ["placement-geometry-missing"] };
  }
  const shape = String(rule.geometry?.shape || "").trim();
  const area = shape === "circle"
    ? buildCircleArea(start, end, dpi, gridOrigin)
    : shape === "line"
      ? buildArea("line", start, end, dpi, gridOrigin, {
        widthSquares: Number(preview.widthSquares) || 1,
        widthAnchor: rule.geometry?.widthAnchor,
      })
      : null;
  if (!area || area.type !== shape) {
    return { valid: false, errors: ["placement-invalid"] };
  }
  const creatures = (Array.isArray(items) ? items : [])
    .filter((item) => item?.layer === "CHARACTER" && item?.id);
  const bounds = await Promise.all(creatures.map((item) =>
    obr?.scene?.items?.getItemBounds?.([item.id]).catch?.(() => null)
      || Promise.resolve(null)
  ));
  const occupied = creatures.some((item, index) => {
    const itemBounds = bounds[index];
    return !!itemBounds && areaHitsBounds(area, itemBounds);
  });
  return occupied
    ? { valid: false, errors: ["prismatic-wall-placement-occupied"] }
    : { valid: true, errors: [] };
}

export async function validateSpellAreaSceneSpatial(
  obr,
  { command = null, spell = null, items = [], targetIds = [], caster = null } = {},
) {
  const mode = text(command?.targeting?.mode);
  const liveIds = new Set((Array.isArray(items) ? items : [])
    .map((item) => text(item?.id))
    .filter(Boolean));
  if (mode === "geometric") {
    const placementIds = uniqueSceneIds(command?.placement?.targetIds);
    if (placementIds.some((id) => liveIds.size > 0 && !liveIds.has(id))) {
      return { valid: false, errors: ["target-missing"] };
    }
    if (command?.teleport?.spellId) {
      const passengerId = text(command.teleport.passengerId);
      if (passengerId && liveIds.size > 0 && !liveIds.has(passengerId)) {
        return { valid: false, errors: ["target-missing"] };
      }
      const spatial = await getSpellAreaSpatialValidation(obr, {
        command,
        spell,
        items,
      });
      if (!spatial?.destination) {
        return { valid: false, errors: ["teleport-destination-required"] };
      }
      if (spatial.invalidDestination) {
        return { valid: false, errors: ["teleport-destination-out-of-range"] };
      }
      if (spatial.invalidPassengerIds?.length) {
        return {
          valid: false,
          errors: [spatial.passengerAdjacent === false
            ? "passenger-not-adjacent"
            : "passenger-out-of-range"],
        };
      }
      return { valid: true, errors: [] };
    }
    if (command?.targeting?.areaAnchor === "primary-target") {
      const primaryId = text(command?.targeting?.primaryTargetId);
      const anchorTargetId = text(
        command?.placement?.anchorTargetId
          || command?.placement?.preview?.anchorTargetId,
      );
      if (!primaryId || !anchorTargetId) {
        return { valid: false, errors: ["placement-anchor-required"] };
      }
      if (anchorTargetId !== primaryId) {
        return { valid: false, errors: ["placement-anchor-mismatch"] };
      }
      if (liveIds.size > 0 && !liveIds.has(primaryId)) {
        return { valid: false, errors: ["target-missing"] };
      }
      if (placementIds.length && !placementIds.includes(primaryId)) {
        return { valid: false, errors: ["primary-not-selected"] };
      }
      const capturedOrigin = command?.placement?.preview?.anchorOrigin;
      if (capturedOrigin) {
        const geometry = await sceneGeometry(obr, [primaryId], items);
        const liveOrigin = geometry.byId.get(primaryId)?.position;
        const capturedX = Number(capturedOrigin.x);
        const capturedY = Number(capturedOrigin.y);
        if (liveOrigin
          && Number.isFinite(capturedX)
          && Number.isFinite(capturedY)
          && Math.hypot(liveOrigin.x - capturedX, liveOrigin.y - capturedY) > 1e-6) {
          return { valid: false, errors: ["placement-anchor-stale"] };
        }
      }
    }
    if (command?.targeting?.spatialValidation?.mode === "placement-range") {
      const invalidTargetIds = Array.isArray(command.targeting.spatialValidation.invalidTargetIds)
        ? command.targeting.spatialValidation.invalidTargetIds
        : [];
      return {
        valid: invalidTargetIds.length === 0,
        errors: invalidTargetIds.length ? ["target-out-of-range"] : [],
      };
    }
    const prismaticPlacement = await validatePrismaticWallOccupiedPlacement(obr, {
      command,
      spell,
      items,
    });
    if (!prismaticPlacement.valid) return prismaticPlacement;
    return { valid: true, errors: [] };
  }

  const spatial = await getSpellAreaSpatialValidation(obr, {
    command: {
      ...command,
      spell: {
        ...(command?.spell || {}),
        spellId: command?.spell?.spellId || spell?.id,
        casterId: command?.spell?.casterId || caster?.id,
      },
      targeting: {
        ...(command?.targeting || {}),
        targetIds: uniqueSceneIds(targetIds),
      },
      items,
    },
  });
  if (isChainSpatial({ command })) {
    const rule = chainCastRule(command?.spell?.castContext,{
      ...CHAIN_LIGHTNING_TARGETING,
      ...(command?.resolution?.targeting?.rule || {}),
    });
    const primaryId = text(command?.targeting?.primaryTargetId);
    const result = resolveChainLightningTargeting({
      spellId: rule.spellId,
      slotLevel: command?.spell?.slotLevel,
      primaryId,
      secondaryIds: uniqueSceneIds(targetIds).filter((id) => id !== primaryId),
      primaryDistanceMeters: spatial.primaryDistanceMeters,
      secondaryDistancesMeters: spatial.secondaryDistancesMeters,
      rule,
      ignoreTargetLimit: command?.targeting?.ignoreTargetLimit === true,
      rangeOverrideIds: command?.targeting?.rangeOverrideIds,
    });
    return { valid: result.valid, errors: [...result.errors] };
  }
  const workflowRule = spell ? twinnedSaveRule(getSpellSaveWorkflowRule(spell.id),command?.targeting?.twinnedSave) : null;
  const spellSpatial = !command?.targeting?.twinnedSave && spell?.targeting?.spatial && typeof spell.targeting.spatial === "object"
    ? spell.targeting.spatial
    : null;
  const targetingRule = workflowRule?.targeting?.spatial
    ? workflowRule
    : spellSpatial
      ? {
        spellId: spell.id,
        targeting: {
          ...(spell?.targeting && typeof spell.targeting === "object"
            ? spell.targeting
            : {}),
          spatial: spellSpatial,
        },
      }
      : null;
  // The range of the spell's text on a cast, unless the rule already measures it. A pairwise rule measures the targets
  // from each other; a zone trigger, an active action or a prepared resolution has no range from the caster to check.
  if (command?.source?.kind === "cast" && targetingRule?.targeting?.spatial?.mode !== "caster-range") {
    const beyond = await targetsBeyondCasterRange(obr, {
      castContext:command?.spell?.castContext,
      maxMeters: spellTargetRangeMeters(spell),
      spellId: spell?.id,
      casterId: command?.spell?.casterId || caster?.id,
      targetIds,
      items,
      rangeOverrideIds: command?.targeting?.rangeOverrideIds,
    });
    if (beyond.length) return { valid: false, errors: ["caster-range-exceeded"] };
  }
  if (!targetingRule) return { valid: true, errors: [] };
  const result = resolveSpellSaveTargeting({
    spellId: spell.id,
    rule: command?.source?.kind==="cast" && command.spell?.castContext?.distantSpell &&
      targetingRule.targeting.spatial.mode==="caster-range"
      ? {...targetingRule,targeting:{...targetingRule.targeting,spatial:{...targetingRule.targeting.spatial,
        maxMeters:extendedTargetRange(spell,targetingRule.targeting.spatial.maxMeters,command.spell.castContext)}}}
      : targetingRule,
    slotLevel: command?.spell?.slotLevel,
    targetIds: uniqueSceneIds(targetIds),
    choiceValue: command?.spell?.choiceValue,
    targetContexts: command?.targeting?.targetContexts || {},
    ignoreTargetLimit: command?.targeting?.ignoreTargetLimit === true,
    rangeOverrideIds: command?.targeting?.rangeOverrideIds,
    ...spatial,
  });
  return { valid: result.valid, errors: [...result.errors] };
}

export function buildSpellCatalogEntries() {
  return buildSpellUnifiedCatalogEntries();
}

function persistentRuleForGroup(group, spell) {
  if (spell?.boardToken) {
    return getSpellBoardTokenPlacementRule(spell.id);
  }
  if (group?.castContext?.mobileAura === true) {
    return getMobileAuraRule(spell?.id);
  }
  return getSpellAreaRules(spell?.id, { triggerType: "cast" })
    .find((rule) => rule?.kind === "zone") || null;
}

function persistentTriggers(rule, choice = "") {
  return (Array.isArray(rule?.zonePolicy?.triggers) ? rule.zonePolicy.triggers : [])
    // A trigger of another variant of the zone is not this one's.
    .filter((trigger) => !choice
      || !trigger?.requiresRuleChoices?.length
      || trigger.requiresRuleChoices.includes(choice))
    .map((trigger) => ({
      type: text(trigger?.type || trigger?.timing || trigger?.event),
      resolution: text(trigger?.resolution || trigger?.resolutionKind),
      label: text(trigger?.label || trigger?.data?.label),
    }))
    .filter((trigger) => trigger.type || trigger.label);
}

function persistentProjection(group, spell) {
  const rule = persistentRuleForGroup(group, spell);
  const kind = text(rule?.kind);
  if (!kind) return null;
  // A prepared cast has no zone yet: Symbol's glyph is only traced.
  if (kind === "zone" && text(group?.castContext?.phase) === "prepare") return null;
  const item = kind === "board-token"
    ? group?.boardToken
    : kind === "aura"
      ? group?.auraItem
      : group?.zoneRoot;
  const lifecyclePresent = group?.lifecyclePresent !== false;
  const itemPresent = !!item;
  return {
    kind,
    spellId: text(group?.spellId || spell?.id),
    instanceId: text(group?.instanceId),
    casterId: text(group?.casterId),
    slotLevel: Number.isInteger(Number(group?.castContext?.slotLevel))
      ? Number(group.castContext.slotLevel)
      : null,
    castContext: group?.castContext && typeof group.castContext === "object"
      ? { ...group.castContext }
      : {},
    ruleId: text(rule?.id),
    triggers: persistentTriggers(rule, text(group?.castContext?.choice)),
    lifecyclePresent,
    itemPresent,
    state: lifecyclePresent
      ? itemPresent ? "present" : "scene-item-missing"
      : itemPresent ? "lifecycle-missing" : "orphaned",
    itemId: text(item?.itemId || item?.id),
    token: kind === "board-token" ? item : null,
    tokens: kind === "board-token"
      ? cloneValue(group?.boardTokens || (item ? [item] : []))
      : [],
  };
}

function overviewActionsProjection(group, currentTurnKey = "", currentActorId = "") {
  const spell = getSpellDefinition(group?.spellId || group?.storedName);
  const targetIds = group?.targets instanceof Map
    ? [...group.targets.keys()]
    : [];
  const runtimeActions = getSpellOverviewActions({
    spell,
    castContext: group?.castContext,
    casterId: group?.casterId,
    targetIds,
    effectInstances: group?.effectInstances,
    zoneItemId: group?.zoneItemId,
    appliedAt: group?.appliedAt,
    currentTurnKey,
    currentActorId,
    pendingTermination: group?.pendingTermination,
  });
  const declarations = getSpellUnifiedActiveActionDeclarations(spell);
  const declarationsById = new Map(declarations.map((action) => [action.id, action]));
  const actions = runtimeActions.map((action) => {
    const declaration = declarationsById.get(text(action?.id));
    return {
      ...(declaration ? cloneValue(declaration) : {}),
      ...cloneValue(action),
      type: text(action?.type) || "manual",
      definition: cloneValue(declaration?.definition || action),
      available: !text(action?.unavailableReason),
      disabled: !!text(action?.unavailableReason),
      disabledReason: text(action?.unavailableReason),
    };
  });
  const actionIds = new Set(actions.map((action) => text(action?.id)));
  for (const declaration of declarations) {
    if (declaration.resolutionKind !== "zone-movement") continue;
    if (!group?.zoneItemId || actionIds.has(declaration.id)) continue;
    actions.push({
      ...cloneValue(declaration),
      type: "manual",
      available: true,
      disabled: false,
      disabledReason: "",
      definition: cloneValue(declaration.definition || declaration),
    });
  }
  return { spell, actions };
}

function overviewProjection(group, currentTurnKey = "", currentActorId = "") {
  const { spell, actions } = overviewActionsProjection(
    group,
    currentTurnKey,
    currentActorId,
  );
  const targetIds = group?.targets instanceof Map
    ? [...group.targets.keys()]
    : [];
  const context = {
    spellId: text(group?.spellId || spell?.id),
    instanceId: text(group?.instanceId),
    casterId: text(group?.casterId),
    casterName: text(group?.casterName),
    name: text(group?.name),
    storedName: text(group?.storedName || group?.name),
    castContext: cloneValue(group?.castContext || {}),
    summaryParts: getSpellSummaryParts(
      spell,
      "",
      cloneValue(group?.castContext || {}),
    ),
    semanticDetail: blinkSemanticDetail(group?.castContext || {}),
    terminalResolution: cloneValue(group?.castContext?.terminalResolution || null),
    pendingTermination: cloneValue(group?.pendingTermination || null),
    appliedAt: cloneValue(group?.appliedAt),
    targetIds: targetIds.map(text).filter(Boolean),
    targetNames: group?.targets instanceof Map ? [...group.targets.values()].map(text) : [],
    turns: Array.isArray(group?.turns) ? [...group.turns] : [],
    counters: Array.isArray(group?.counters) ? [...group.counters] : [],
    effectInstances: cloneValue(group?.effectInstances || []),
    zoneItemId: text(group?.zoneItemId),
    parentZoneId: text(group?.zoneItemId),
    sceneEpoch: currentSceneEpoch(),
    revision: Number.isInteger(Number(group?.revision)) ? Number(group.revision) : null,
    turnKey: text(currentTurnKey),
    concentration: group?.concentrating === true,
    concentrationRef: text(group?.concentrationRef || group?.instanceId || group?.storedName),
    uses: cloneValue(group?.uses || group?.castContext?.uses),
    turn: cloneValue(group?.turn || group?.castContext?.turn),
    round: cloneValue(group?.round || group?.castContext?.round),
  };
  const persistent = persistentProjection(group, spell);
  return {
    key: group.key,
    name: group.name,
    casterName: group.casterName,
    instanceId: text(group.instanceId),
    targetNames: context.targetNames,
    targetIds: context.targetIds,
    durationLabel: spellTurnsLabel(group.turns || [], group.counters || [], group.concentrating === true),
    concentrating: group.concentrating === true,
    prepared: actions.some((action) => action.type === "resolve"),
    actions,
    context,
    summaryParts: context.summaryParts,
    semanticDetail: context.semanticDetail,
    actionLabels: actions
      .filter((action) => action.type === "manual" || action.type === "resolve")
      .map((action) => action.buttonLabel || action.label)
      .filter(Boolean),
    zoneLabel: group.zoneItemId ? "Zona sul campo" : "",
    tokenLabel: group.boardToken
      ? "Pedina sul campo"
      : group.boardTokenRule
        ? "Pedina non posizionata"
        : "",
    persistent,
  };
}

export function reprojectSpellOverviewForInitiativeState(
  overview = [],
  initiativeState = {},
) {
  const currentTurnKey = currentInitiativeTurnKey(initiativeState);
  const currentActorId = currentInitiativeActorId(initiativeState);
  return (Array.isArray(overview) ? overview : []).map((entry) => {
    const context = entry?.context || {};
    const targetIds = Array.isArray(context.targetIds) ? context.targetIds : [];
    const targetNames = Array.isArray(context.targetNames) ? context.targetNames : [];
    const targets = new Map(targetIds.map((targetId, index) => [
      targetId,
      targetNames[index] || targetId,
    ]));
    const { actions } = overviewActionsProjection({
      spellId: context.spellId || entry?.spellId,
      storedName: context.storedName || entry?.name,
      casterId: context.casterId || entry?.casterId,
      targetIds,
      targets,
      effectInstances: context.effectInstances || entry?.effectInstances,
      zoneItemId: context.zoneItemId || entry?.zoneItemId,
      appliedAt: context.appliedAt,
      pendingTermination: context.pendingTermination,
      castContext: context.castContext,
    }, currentTurnKey, currentActorId);
    return {
      ...entry,
      prepared: actions.some((action) => action.type === "resolve"),
      actions,
      context: {
        ...context,
        turnKey: currentTurnKey,
      },
      actionLabels: actions
        .filter((action) => action.type === "manual" || action.type === "resolve")
        .map((action) => action.buttonLabel || action.label)
        .filter(Boolean),
    };
  });
}

export async function getSpellOverviewSnapshot(obr, sourceId = "") {
  const [items, appliedAt] = await Promise.all([
    getAllInitiativeCharacters(obr, sourceId),
    getAppliedAt(obr),
  ]);
  const boardTokenItems = await sceneApi(obr).getItems((item) => (
    item?.layer === "PROP" && !!item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]
  )).catch(() => []);
  const staticZoneItems = await sceneApi(obr).getItems((item) => (
    !!item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
  )).catch(() => []);
  const auraItems = await sceneApi(obr).getItems((item) => (
    !!item?.metadata?.[SPELL_AURA_META_KEY]
  )).catch(() => []);
  const boardTokenByInstance = new Map();
  for (const view of boardTokenItems.map((item) => spellBoardTokenView(item)).filter(Boolean)) {
    const list = boardTokenByInstance.get(view.instanceId) || [];
    list.push(view);
    boardTokenByInstance.set(view.instanceId, list);
  }
  const zoneRootByContext = new Map(
    staticZoneItems
      .filter((item) => item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.role === "root")
      .map((item) => {
        const metadata = item.metadata[SPELL_STATIC_ZONE_META_KEY];
        return [`${metadata.instanceId}\u0000${metadata.casterId}`, item];
      }),
  );
  const auraByInstance = new Map(
    auraItems
      .map((item) => [
        text(item?.metadata?.[SPELL_AURA_META_KEY]?.instanceId),
        item,
      ])
      .filter(([instanceId]) => instanceId),
  );
  const groups = spellOverviewGroups(items);
  const groupByInstance = new Map(
    groups
      .filter((group) => text(group?.instanceId))
      .map((group) => [text(group.instanceId), group]),
  );
  const syntheticGroups = [];
  for (const item of staticZoneItems) {
    const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY] || {};
    if (metadata.role !== "root") continue;
    const instanceId = text(metadata.instanceId);
    if (!instanceId || groupByInstance.has(instanceId)) continue;
    const spell = getSpellDefinition(metadata.spellId);
    syntheticGroups.push({
      key: `scene-zone:${instanceId}`,
      instanceId,
      storedName: text(spell?.displayName || metadata.spellId),
      spellId: text(metadata.spellId),
      castContext: metadata.ruleChoice ? { choice: metadata.ruleChoice } : null,
      appliedAt: null,
      name: spell?.displayName || metadata.spellId || "Zona senza lifecycle",
      casterId: text(metadata.casterId),
      casterName: items.find((candidate) => candidate.id === metadata.casterId)?.name
        || text(metadata.casterId)
        || "Non indicato",
      concentrating: false,
      targets: new Map(),
      turns: [],
      counters: [],
      effectInstances: [],
      lifecyclePresent: false,
    });
  }
  for (const views of boardTokenByInstance.values()) {
    const view = views[0];
    if (!view?.instanceId || groupByInstance.has(view.instanceId)) continue;
    const spell = getSpellDefinition(view.spellId);
    syntheticGroups.push({
      key: `scene-token:${view.instanceId}`,
      instanceId: view.instanceId,
      storedName: view.label,
      spellId: view.spellId,
      castContext: null,
      appliedAt: null,
      name: spell?.displayName || view.label || "Pedina senza lifecycle",
      casterId: view.casterId,
      casterName: items.find((candidate) => candidate.id === view.casterId)?.name
        || view.casterId
        || "Non indicato",
      concentrating: false,
      targets: new Map(),
      turns: [],
      counters: [],
      effectInstances: [],
      lifecyclePresent: false,
    });
  }
  return [...groups, ...syntheticGroups].map((group) => {
    group.boardTokens = boardTokenByInstance.get(group.instanceId) || [];
    group.boardToken = group.boardTokens[0] || null;
    group.boardTokenRule = getSpellDefinition(group.spellId || group.storedName)?.boardToken || null;
    group.zoneRoot = zoneRootByContext.get(
      `${group.instanceId}\u0000${group.casterId}`,
    ) || null;
    group.zoneItemId = group.zoneRoot?.id || group.boardToken?.itemId || "";
    group.auraItem = auraByInstance.get(group.instanceId) || null;
    return overviewProjection(
      group,
      appliedAt?.turnKey || "",
      appliedAt?.actorId || "",
    );
  });
}

export async function getPendingSpellZoneTriggers(
  obr,
  { spellId = "", casterId = "", activationId = "" } = {},
) {
  const items = await sceneApi(obr).getItems((item) => (
    !!item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
      || !!item?.metadata?.[SPELL_AURA_META_KEY]
  )).catch(() => []);
  const wantedSpellId = text(spellId);
  const wantedCasterId = text(casterId);
  const wantedActivationId = text(activationId);
  return pendingSpellZoneTriggerActivations(items).filter((activation) => (
    (!wantedSpellId || text(activation?.spellId) === wantedSpellId)
    && (!wantedCasterId || text(activation?.casterId) === wantedCasterId)
    && (!wantedActivationId || text(activation?.id || activation?.activationId) === wantedActivationId)
  ));
}

export function createSpellUnifiedPanelSceneProvider(obr, { sceneLifecycle = null } = {}) {
  let targetingReferenceCleanup = null;
  let targetingReferenceSequence = 0;
  const clearTargetingReference = () => {
    targetingReferenceSequence += 1;
    targetingReferenceCleanup?.();
    targetingReferenceCleanup = null;
  };
  const showTargetingReference = async (options = {}) => {
    const operation = sceneLifecycle?.capture?.({ operationId: "spell-panel-targeting-reference" }) || null;
    if (sceneLifecycle && !sceneLifecycle.isCurrent(operation)) return;
    clearTargetingReference();
    const requestSequence = targetingReferenceSequence;
    try {
      const interaction = await startSpellUnifiedTargetingReference(obr, options);
      if (sceneLifecycle && !sceneLifecycle.isCurrent(operation)) {
        interaction?.[1]?.();
        return;
      }
      if (requestSequence !== targetingReferenceSequence) {
        interaction?.[1]?.();
        return;
      }
      targetingReferenceCleanup = interaction?.[1] || null;
    } catch (error) {
      if (requestSequence === targetingReferenceSequence) {
        console.warn(
          "[spell-unified-panel] targeting reference:",
          error?.message || error,
        );
      }
    }
  };
  return {
    getCatalogEntries: () => buildSpellCatalogEntries(),
    getCasters: (sourceId = "") => getAllInitiativeCharacters(obr, sourceId),
    getTargetCandidates: (spellId = "") => getAllSpellTargetCandidates(obr, spellId),
    getTeleportPassengerCandidateIds: (casterId, candidates = []) => (
      getSpellTeleportPassengerCandidateIds(obr, { casterId, candidates })
    ),
    getContextOrSelectionIds: () => getContextOrSelectionIds(obr),
    getCardTargetIds: (sourceId, casters) => getCardTargetIds(obr, sourceId, casters),
    getAppliedAt: () => getAppliedAt(obr),
    getCasterConcentrations: (casterId) => getCasterConcentrations(obr, casterId),
    getActiveConcentration: (casterId, spell) => getActiveConcentration(obr, casterId, spell),
    getOverview: (sourceId = "") => getSpellOverviewSnapshot(obr, sourceId),
    getPendingZoneTriggers: (filters = {}) => getPendingSpellZoneTriggers(obr, filters),
    reprojectOverviewForInitiativeState: (overview, initiativeState) => (
      reprojectSpellOverviewForInitiativeState(overview, initiativeState)
    ),
    getAreaExecutionRuntime: () => ({
      sceneEpoch: sceneLifecycle?.currentEpoch?.() ?? currentSceneEpoch(),
      isCurrent: (epoch) => sceneLifecycle
        ? sceneLifecycle.isCurrent(sceneLifecycle.capture({}))
          && Number(epoch) === Number(sceneLifecycle.currentEpoch?.())
        : isCurrentSceneEpoch(epoch),
      getSpatialValidation: (input) => getSpellAreaSpatialValidation(obr, input),
      validateSpatial: (input) => validateSpellAreaSceneSpatial(obr, input),
      getInitiativeActorId: async () => (await getAppliedAt(obr))?.actorId || null,
    }),
    validateTargetSelection: (input) => validateSpellUnifiedTargetSelection(obr, input),
    validateCasterRange: (input) => validateSpellCasterRange(obr, input),
    showTargetingReference,
    clearTargetingReference,
    getSelection: () => Promise.resolve(obr?.player?.getSelection?.()).catch(() => []),
    setSelection: (ids, replace = true) => Promise.resolve(
      obr?.player?.select?.(uniqueSceneIds(ids), replace),
    ).catch(() => null),
    onSelectionChange: (callback) => {
      try {
        return obr?.player?.onChange?.((player) => {
          callback(uniqueSceneIds(player?.selection));
        }) || null;
      } catch {
        return null;
      }
    },
    onSceneItemsChange: (callback) => {
      let active = true;
      let unsubscribe = null;
      const fallback = () => {
        try {
          if (active) unsubscribe = obr?.scene?.items?.onChange?.(callback) || null;
        } catch {
          unsubscribe = null;
        }
      };
      void import("./sceneItemEvents.js").then(({ subscribeSceneItemChanges }) => {
        if (!active) return;
        unsubscribe = subscribeSceneItemChanges(callback) || null;
      }).catch(fallback);
      return () => {
        active = false;
        unsubscribe?.();
        unsubscribe = null;
      };
    },
    onInitiativeStateChange: (callback) => {
      if (typeof callback !== "function") return () => {};
      let active = true;
      let unsubscribe = null;
      let unsubscribeLifecycle = null;
      let subscriptionGeneration = 0;
      const watcher = createSceneMetadataKeyWatcher(
        STATE_KEY,
        initiativeTurnStateDigest,
      );
      const observe = (metadata, { seed = false, generation = subscriptionGeneration } = {}) => {
        if (!active || generation !== subscriptionGeneration) return;
        const operation = sceneLifecycle?.capture?.({
          operationId: "spell-panel-initiative-state",
        }) || null;
        if (sceneLifecycle && !sceneLifecycle.isCurrent(operation)) return;
        const observed = seed ? watcher.seed(metadata) : watcher.observe(metadata);
        if (!observed.changed) return;
        const state = observed.value && typeof observed.value === "object"
          ? cloneValue(observed.value)
          : {};
        callback(state);
      };
      const detach = () => {
        subscriptionGeneration += 1;
        unsubscribe?.();
        unsubscribe = null;
        watcher.reset();
      };
      const attach = () => {
        if (!active || unsubscribe || (sceneLifecycle && !sceneLifecycle.isReady?.())) return;
        const generation = ++subscriptionGeneration;
        try {
          unsubscribe = obr?.scene?.onMetadataChange?.((metadata) => {
            observe(metadata, { generation });
          }) || null;
        } catch {
          unsubscribe = null;
        }
        void Promise.resolve(obr?.scene?.getMetadata?.()).then((metadata) => {
          observe(metadata, { seed: true, generation });
        }).catch(() => {});
      };
      if (sceneLifecycle?.subscribe) {
        unsubscribeLifecycle = sceneLifecycle.subscribe((event) => {
          if (!active) return;
          if (event?.phase === "unavailable") {
            detach();
            return;
          }
          if (event?.phase === "ready") attach();
        });
      }
      attach();
      return () => {
        active = false;
        detach();
        unsubscribeLifecycle?.();
        unsubscribeLifecycle = null;
      };
    },
    targetCandidate: targetCandidate,
  };
}

export function spellCatalogSource() {
  return getSpellCatalog();
}
