// «Il gruppo» (docs/STUDIO_INFO_RAPIDE_PG.md, lot Q0): the key values of the party at a glance, for the GM only. One
// row per player character of the scene, in initiative or not (the members of «Riposo del gruppo»): AC, the passive
// Perception, Insight and Investigation, the spell save DC, the speed, the six saves and the state (HP, concentration,
// exhaustion, a form). Read only: nothing here writes.
import { coverSave } from "./psiWarrior.js";
import { companionSave } from "./rangerCompanion.js";
import { defensiveSave, wizardArmorClass } from "./wizardWarMagic.js";
import { stoneSave, stoneProficiency } from "./wizardStoneSave.js";
import { frostBonus } from "./runeKnight.js";
import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { ID } from "./constants.js";
import { groupRestMembers } from "./groupRestCore.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { derivedCharacterStats } from "./characterDerivedStatsCore.js";
import { CONCENTRATION_KEY } from "./concentrationSaveReminderCore.js";
import { activeTransformation, transformedCardView } from "./transformationFormsCore.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { FOLLOWS_CHARACTER_FIELD, actorProfileIdFromItem } from "./actorIdentityCore.js";

const META_KEY = `${ID}/meta`;
export const PARTY_GLANCE_POPOVER_ID = `${ID}/party-glance`;
export const PARTY_GLANCE_WIDTH = 604;
export const PARTY_GLANCE_SAVES = Object.freeze([
  ["str", "For"], ["dex", "Des"], ["con", "Cos"], ["int", "Int"], ["wis", "Sag"], ["cha", "Car"],
]);
export const PARTY_GLANCE_SORTS = Object.freeze(["name", "passivePerception"]);
// The passive scores and the ability their estimate reads (D7: 10 + the modifier, shown only as a hint).
const PASSIVES = Object.freeze([
  ["passivePerception", "wis"], ["passiveInsight", "wis"], ["passiveInvestigation", "int"],
]);

const finite = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
  ? null : Number(value));
const text = (value) => String(value ?? "").trim();

function portraitOf(item) {
  return tokenPortraitUrl(item) || null;
}

function concentrationNames(meta) {
  const value = meta?.[CONCENTRATION_KEY];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return [...new Set(Object.entries(value)
    .map(([key, entry]) => text(entry?.name || entry?.spellName || key))
    .filter(Boolean))];
}

// The saves the character is proficient in: the class tables' (characterDerivedStatsCore.js); for a sheet without a
// level, a save at least 2 above its modifier.
function proficientSaves(profile) {
  const derived = derivedCharacterStats(profile);
  if (derived) return new Set(derived.proficientSaves);
  const saves = new Set();
  for (const [key] of PARTY_GLANCE_SAVES) {
    const save = finite(profile?.savingThrows?.[key]);
    const modifier = abilityModifier(profile?.abilityModifiers, key);
    if (save !== null && modifier !== null && save - modifier >= 2) saves.add(key);
  }
  return saves;
}

// A token that never entered the tracker holds none of the plugin's data, not even its faction (an asset dragged from
// Owlbear's bar): a character on the CHARACTER layer without a faction may still be a PC of the party (29/11: «se i
// token sono fuori dall'iniziativa, la quick reference non si riempie»). These are the tokens to look up.
export function partyGlanceBareCandidates(items = []) {
  return (Array.isArray(items) ? items : []).filter((item) => item?.id && item.layer === "CHARACTER"
    && !text(item.metadata?.[META_KEY]?.attitude));
}

// Without the faction the actor archive remembers, a card is a character's when it has classes and is no stat block,
// or a recurring NPC's (decision F4 of docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md).
export function partyGlanceCardLooksLikeCharacter(profile) {
  if (profile?.[FOLLOWS_CHARACTER_FIELD] === true) return true;
  return Array.isArray(profile?.characterBuild) && profile.characterBuild.length > 0 && !profile[MONSTER_PROFILE_FIELD];
}

// The faction a bare member is read with: a recurring NPC is an ally, a character a PC.
export function partyGlanceBareFaction(profile) {
  return profile?.[FOLLOWS_CHARACTER_FIELD] === true ? "ally" : "pc";
}

// A bare token read as a member: a copy with its faction and card, for the members' filter; the token itself is never
// written.
function withPartyFaction(item, profile) {
  const meta = item.metadata?.[META_KEY] || {};
  return { ...item, metadata: { ...(item.metadata || {}),
    [META_KEY]: { ...meta, attitude: partyGlanceBareFaction(profile), initiativeCard: meta.initiativeCard || profile || {} } } };
}

// Decision S5 of docs/STUDIO_STABILIZZARE_E_GRUPPO_DALLE_SCHEDE.md (30/11): the characters with no token in the scene,
// read from the actor archive's records of the room (kind "actor": the card, the hit points' registry, the play state
// with the remembered faction). Each becomes a virtual item, id «archive:<actor>», never written anywhere; the members'
// filter then keeps the PCs and the recurring allies, as for the tokens.
export const PARTY_GLANCE_ARCHIVE_PREFIX = "archive:";
export function partyGlanceArchiveItems(records = [], sceneItems = []) {
  const onBoard = new Set((Array.isArray(sceneItems) ? sceneItems : []).map((item) => actorProfileIdFromItem(item)).filter(Boolean));
  return (Array.isArray(records) ? records : [])
    .filter((record) => record?.kind === "actor" && text(record.id) && !onBoard.has(record.id))
    .map((record) => {
      const entry = record.sections?.card?.value?.entry;
      const profile = entry && typeof entry === "object" ? (entry.profile && typeof entry.profile === "object" ? entry.profile : entry) : {};
      const vitals = record.sections?.vitals?.value || {};
      const state = record.sections?.state?.value || {};
      const meta = {
        attitude: text(state.attitude),
        ...(Number.isFinite(Number(vitals.hp)) && vitals.hp !== null ? { hp: Number(vitals.hp) } : {}),
        ...(Number.isFinite(Number(vitals.hpMax)) && vitals.hpMax !== null ? { hpMax: Number(vitals.hpMax) } : {}),
        ...(Number(state.tempHp) > 0 ? { tempHp: Number(state.tempHp) } : {}),
        ...(state.deathSaves && typeof state.deathSaves === "object" ? { deathSaves: state.deathSaves } : {}),
        initiativeCard: { ...profile, actorProfileId: record.id },
      };
      return { id: `${PARTY_GLANCE_ARCHIVE_PREFIX}${record.id}`, name: text(record.name) || "Personaggio", layer: "CHARACTER",
        metadata: { [META_KEY]: meta } };
    });
}

/**
 * The rows of «Il gruppo», by name. items: the scene's items; profileOf(item): the character's card as the sheet reads
 * it (getInitiativeCard). In a form (Wild Shape, Polymorph) the AC and the saves are the form's, as the sheet shows
 * them (transformedCardView), and form names it.
 */
export function partyGlanceRows(items = [], { profileOf = () => ({}), bareCharacters = new Map() } = {}) {
  // bareCharacters: id → card of the PCs found by partyGlanceBareCandidates (the registry's card, read only).
  const bare = bareCharacters instanceof Map ? bareCharacters : new Map();
  const list = (Array.isArray(items) ? items : []).map((item) => (bare.has(item?.id) ? withPartyFaction(item, bare.get(item.id)) : item));
  const byId = new Map(list.filter((item) => item?.id).map((item) => [item.id, item]));
  return groupRestMembers(list).map((member) => {
    const item = byId.get(member.id);
    const meta = item?.metadata?.[META_KEY] || {};
    const own = (bare.has(member.id) ? bare.get(member.id) : profileOf(item)) || {};
    const transformation = activeTransformation(meta);
    const card = transformation ? transformedCardView(own, transformation) : own;
    const proficient = proficientSaves(own);
    if (stoneProficiency(meta)) proficient.add("con");
    const estimates = {};
    const passives = {};
    for (const [field, ability] of PASSIVES) {
      passives[field] = finite(own[field]);
      const modifier = abilityModifier(card.abilityModifiers, ability);
      estimates[field] = modifier === null ? null : 10 + modifier;
    }
    return {
      id: member.id,
      name: member.name,
      portrait: portraitOf(item),
      armorClass: wizardArmorClass(meta,finite(card.armorClass)),
      ...passives,
      estimates,
      spellSaveDC: finite(own.spellSaveDC),
      speed: finite(own.speed),
      saves: PARTY_GLANCE_SAVES.map(([key, label]) => ({
        key, label, value: defensiveSave(meta,coverSave(meta,key,frostBonus(meta,key,companionSave(meta,key,stoneSave(meta,key,finite(card.savingThrows?.[key]),card))))), proficient: proficient.has(key),
      })),
      tracked: member.tracked,
      hp: member.hp,
      hpMax: member.hpMax,
      tempHp: member.tempHp,
      down: member.down === true && !member.dead,
      dead: member.dead === true,
      concentration: concentrationNames(meta),
      exhaustion: Math.max(0, Math.floor(Number(own.exhaustion) || 0)),
      form: transformation ? text(transformation.form.name) || null : null,
      // Never in the tracker: its hit points are not on the token.
      outsideTracker: bare.has(member.id),
      // No token in the scene: read from the actor archive (S5).
      offScene: String(member.id).startsWith(PARTY_GLANCE_ARCHIVE_PREFIX),
    };
  });
}

// By name, or by passive Perception from the highest (the ones without it last, by name).
export function sortPartyGlanceRows(rows = [], sort = "name") {
  const list = [...(Array.isArray(rows) ? rows : [])];
  const byName = (left, right) => String(left.name).localeCompare(String(right.name), "it");
  if (sort !== "passivePerception") return list.sort(byName);
  return list.sort((left, right) => {
    const a = left.passivePerception;
    const b = right.passivePerception;
    if (a === null && b === null) return byName(left, right);
    if (a === null) return 1;
    if (b === null) return -1;
    return b - a || byName(left, right);
  });
}

// «Chi se ne accorge?» (D6): the number the GM types, a whole number from 1 to 99, else null.
export function partyGlanceThreshold(value) {
  const raw = text(value);
  if (!/^\d{1,2}$/.test(raw)) return null;
  const number = Number(raw);
  return number >= 1 ? number : null;
}

// true: the passive Perception reaches the number; false: it does not; null: no number, or no passive Perception.
export function partyGlanceNotices(row, threshold) {
  if (threshold === null || threshold === undefined || row?.passivePerception === null || row?.passivePerception === undefined) {
    return null;
  }
  return row.passivePerception >= threshold;
}

export function signedNumber(value) {
  const number = finite(value);
  if (number === null) return "—";
  return number > 0 ? `+${number}` : number < 0 ? `−${Math.abs(number)}` : "+0";
}

// The speed in metres, Italian decimals: 9 → "9 m", 7.5 → "7,5 m".
export function speedText(value) {
  const number = finite(value);
  return number === null ? "—" : `${String(number).replace(".", ",")} m`;
}

// The state under the saves (D4): HP, form, concentration, exhaustion; [] when nothing is worth saying but the HP.
export function partyGlanceStateParts(row) {
  const parts = [];
  if (row?.dead) parts.push("Morto");
  else if (row?.outsideTracker) parts.push("mai entrato nel tracker: PF non sul token");
  else if (row?.tracked) {
    parts.push(`PF ${row.hp}/${row.hpMax}${row.tempHp > 0 ? ` +${row.tempHp}` : ""}`);
    if (row.down) parts.push("a 0 PF");
  }
  if (row?.form) parts.push(`in forma di ${row.form}`);
  if (row?.concentration?.length) parts.push(`Conc.: ${row.concentration.join(", ")}`);
  if (row?.exhaustion > 0) parts.push(`Indebolimento ${row.exhaustion}`);
  return parts;
}

// The title of a passive score's cell (D7): the estimate when the sheet has none, never in the cell itself.
export function partyGlancePassiveTitle(row, field, label) {
  const value = row?.[field];
  if (value !== null && value !== undefined) return `${label}: ${value}`;
  const estimate = row?.estimates?.[field];
  return estimate === null || estimate === undefined
    ? `${label}: non scritta nella scheda`
    : `${label}: non scritta nella scheda (stima ≈ ${estimate}, 10 + modificatore, senza competenza)`;
}
