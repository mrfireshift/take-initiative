// FV-8 of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md (FV-D7, FV-D16, FV-D17 (a)): a token's effective senses, as the
// VTT's dynamic vision uses them: { darkvision?, blindsight?, tremorsense?, truesight?, devilsSight?, blind? }, ranges
// in metres (5 ft = 1,5 m). Worked out in the GM's window, the only one that reads the monsters' stat blocks and the
// whole cards, from:
// - a monster's stat block (its «Senses» and the trait Devil's Sight);
// - a character's species (the table below) and features (Devil's Sight, Blindsense);
// - the active effects: the spells Darkvision and True Seeing, Guardian of Nature's Primal Beast, the Sentinel's
//   Mortal Bulwark; the condition Blinded;
// - the GM's correction in the actor profile (`senses` on the card): a range given there replaces the worked one, 0
//   takes it away.
// Pure: no SDK, no DOM, no writes.
import { TRANSMUTER_STONE } from "./wizardOptions.js";
import { ID } from "./constants.js";
import { SHADOW_EYES } from "./sorcererOptions.js";
import { NIGHT_EYES } from "./clericOptions.js";
import { DEEP_MAGIC, UMBRAL } from "./rangerGloom.js";
import { STONE } from "./runeKnight.js";
import { VISAGE, AWAKENED } from "./monkOptions.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { SENSE_RANGES, SENSES_CARD_FIELD, sanitizeSensesCorrection } from "./tokenSensesCorrectionCore.js";

const META_KEY = `${ID}/meta`;
const SPELLS_FIELD = `${ID}/spells`;
const FEET_TO_METERS = 0.3;
export { SENSE_RANGES, SENSES_CARD_FIELD, sanitizeSensesCorrection };
export const BLINDED_CONDITION = "Accecato";

const metres = (feet) => Math.round(feet * FEET_TO_METERS * 100) / 100;

// The words of a stat block, in English and in Italian.
const SENSE_WORDS = Object.freeze([
  ["darkvision", /^(darkvision|scurovisione)$/i],
  ["blindsight", /^(blindsight|vista cieca)$/i],
  ["tremorsense", /^(tremorsense|percezione tellurica)$/i],
  ["truesight", /^(truesight|vista pura|visione del vero)$/i],
]);
const SENSE_PATTERN = /(darkvision|blindsight|tremorsense|truesight|scurovisione|vista cieca|percezione tellurica|vista pura|visione del vero)\s+(\d+(?:[.,]\d+)?)\s*(ft\.?|feet|piedi|m\b|metri)?/gi;

// "{@sense darkvision|XPHB} 60 ft." → "darkvision 60 ft.".
const plain = (text) => String(text ?? "").replace(/\{@\w+\s+([^|}]*)(?:\|[^}]*)?\}/g, "$1");

// The senses written in a text ("darkvision 60 ft., passive Perception 10", "scurovisione 18 m"): the longest of each.
export function parseSensesText(text) {
  const senses = {};
  for (const match of plain(text).matchAll(SENSE_PATTERN)) {
    const name = SENSE_WORDS.find(([, pattern]) => pattern.test(match[1].replace(/\s+/g, " ")))?.[0];
    const value = Number(match[2].replace(",", "."));
    if (!name || !(value > 0)) continue;
    const unit = String(match[3] || "ft").toLowerCase();
    const range = unit.startsWith("m") ? value : metres(value);
    if (range > (senses[name] ?? 0)) senses[name] = range;
  }
  return senses;
}

// A monster's senses from its stat block record (monsterStatblockTextStore: { kind: "5etools", data } or { kind:
// "text", data }): its senses, and Devil's Sight among its traits (120 ft).
export function monsterSenses(record) {
  if (!record || typeof record !== "object") return {};
  if (record.kind === "text") {
    const text = String(record.data || "");
    const senses = parseSensesText((text.match(/^\s*(senses|sensi)\b.*$/im) || [""])[0] || text);
    if (/devil['’]s sight|vista del diavolo/i.test(text)) senses.devilsSight = 36;
    return senses;
  }
  const data = record.data && typeof record.data === "object" ? record.data : {};
  const senses = parseSensesText((Array.isArray(data.senses) ? data.senses : [data.senses]).filter(Boolean).join(", "));
  const traits = Array.isArray(data.trait) ? data.trait : [];
  if (traits.some((trait) => /devil['’]s sight/i.test(plain(trait?.name)))) senses.devilsSight = 36;
  return senses;
}

// The darkvision of the species (metres), by species id and, where it changes, by option ("id:option"); missing = none.
// The 2014 books, as the catalog (speciesTraitCore.js): 60 ft = 18 m, 120 ft (superior darkvision) = 36 m.
const DARKVISION_18 = [
  "nano", "elfo", "gnomo", "mezzelfo", "mezzorco", "tiefling", "aasimar-costa", "mezzelfo-variante", "tiefling-variante",
  "aasimar", "tabaxi", "bugbear", "goblin", "hobgoblin", "coboldo", "orco", "yuan-ti", "tiefling-stirpe", "eladrin",
  "elfo-marino", "shadar-kai", "ibrido-simic", "shifter", "elfo-pallido", "dragonide-wildemount", "leonin", "dhampir",
  "hexblood", "reborn", "aasimar-multiverso", "bugbear-multiverso", "coboldo-multiverso", "eladrin-multiverso",
  "elfo-marino-multiverso", "genasi-multiverso", "goblin-multiverso", "hobgoblin-multiverso", "orco-multiverso",
  "shadar-kai-multiverso", "shifter-multiverso", "tabaxi-multiverso", "tritone-multiverso", "yuan-ti-multiverso",
  "elfo-astrale", "plasmoide",
  // The dragonmarks of Eberron, by the species they mark: half-elf (Detection, Storm), half-orc (Finding), gnome
  // (Scribing), elf (Shadow), dwarf (Warding).
  "marchio-del-drago:scoperta", "marchio-del-drago:ritrovamento", "marchio-del-drago:scrittura",
  "marchio-del-drago:ombra", "marchio-del-drago:tempesta", "marchio-del-drago:protezione",
];
const DARKVISION_36 = ["elfo:drow", "duergar", "duergar-multiverso", "gnomo-profondita", "gnomo-profondita-multiverso", "owlin"];
export const SPECIES_DARKVISION = Object.freeze(Object.fromEntries([
  ...DARKVISION_18.map((id) => [id, 18]),
  ...DARKVISION_36.map((id) => [id, 36]),
]));

export function speciesDarkvision(species) {
  const id = String(species?.id || "").trim();
  if (!id) return 0;
  const option = String(species?.ancestryId || "").trim();
  return SPECIES_DARKVISION[option ? `${id}:${option}` : ""] ?? SPECIES_DARKVISION[id] ?? 0;
}

// The features that give a sense, by id.
const FEATURE_SENSES = Object.freeze({
  [STONE]: Object.freeze({ darkvision: 36 }),
  "warlock-suppliche-occulte-vista-del-diavolo": Object.freeze({ devilsSight: 36 }),
  // Blindsense: aware of the hidden and invisible within 10 ft, as a short blindsight on the map.
  "ladro-percezione-cieca": Object.freeze({ blindsight: 3 }),
  "paladino-stile-di-combattimento-blind-fighting": Object.freeze({ blindsight: 3 }),
  "ranger-stile-di-combattimento-blind-fighting": Object.freeze({ blindsight: 3 }),
  "guerriero-stile-di-combattimento-blind-fighting": Object.freeze({ blindsight: 3 }),
});

// A character's senses from its card: species and features.
export function characterSenses(card, { deafened = false } = {}) {
  if (!card || typeof card !== "object") return {};
  const senses = {};
  const darkvision = speciesDarkvision(card.species);
  if (darkvision) senses.darkvision = darkvision;
  let features = [];
  try { features = getEnabledClassFeatures(card); } catch { features = []; }
  for (const feature of features) {
    const id = feature?.sourceFeatureId || feature?.id;
    if (deafened && id === "ladro-percezione-cieca") continue;
    if (id===SHADOW_EYES) join(senses,{darkvision:36});
    if (id===NIGHT_EYES) join(senses,{darkvision:90});
    if (id===DEEP_MAGIC) join(senses,{darkvision:darkvision?darkvision+9:27});
    if (id===UMBRAL) join(senses,{darkvision:darkvision?darkvision+9:18});
    join(senses, FEATURE_SENSES[id]);
  }
  return senses;
}

// The active effects that give a sense: by spell (the spell's instance on the token) or by condition name.
const SPELL_SENSES = Object.freeze({
  darkvision: Object.freeze({ darkvision: 18 }),
  "true-seeing": Object.freeze({ truesight: 36 }),
});
const CONDITION_SENSES = Object.freeze({
  "baluardo dei mortali": Object.freeze({ truesight: 36 }),
});
const SUMMARY_SENSES = Object.freeze({
  "primal-beast-darkvision": Object.freeze({ darkvision: 18 }),
});

function conditionInstances(meta) {
  const value = meta?.conditions;
  const list = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return list.filter((instance) => instance && typeof instance === "object");
}

export function effectSenses(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const instances = conditionInstances(meta);
  const active = instances.filter((instance) => instance.active !== false);
  const spells = Array.isArray(item?.metadata?.[SPELLS_FIELD]) ? item.metadata[SPELLS_FIELD] : [];
  const spellOf = new Map(spells.map((spell) => [String(spell?.instanceId || ""), String(spell?.spellId || "")]));
  const senses = {};
  for (const instance of active) {
    if (instance.effectId===TRANSMUTER_STONE && instance.choiceId==="darkvision") join(senses,{darkvision:18});
    if (instance.effectId===NIGHT_EYES) join(senses,{darkvision:90});
    join(senses, SPELL_SENSES[spellOf.get(String(instance.parentEffectId || "")) || ""]);
    join(senses, CONDITION_SENSES[String(instance.condition || "").trim().toLocaleLowerCase("it")]);
    for (const part of Array.isArray(instance.summaryParts) ? instance.summaryParts : []) join(senses, SUMMARY_SENSES[String(part?.id || "")]);
  }
  // Astral Sight lasts with the visage. It sees through magical darkness as Devil’s Sight does.
  if (active.some(c=>c.sourceId===item.id && (c.effectId===VISAGE || c.effectId===AWAKENED))) {
    const enabled = new Set(getEnabledClassFeatures(meta.initiativeCard || {}).map(f=>f.id));
    if (enabled.has(VISAGE+"-vista-astrale") && active.some(c=>c.sourceId===item.id
      && (c.effectId===VISAGE || c.effectId===AWAKENED) && enabled.has(c.effectId))) senses.devilsSight=36;
  }
  if (hasEffectiveCondition(instances, BLINDED_CONDITION)) senses.blind = true;
  return senses;
}

function join(into, senses) {
  if (!senses) return into;
  for (const name of SENSE_RANGES) if (senses[name] > (into[name] ?? 0)) into[name] = senses[name];
  if (senses.blind === true) into.blind = true;
  return into;
}

// A token's senses ({ id, …senses }), or null when it has none. statblockOf(ref): the monster's stat block record.
export function tokenSensesOf(item, statblockOf = () => null, { excludeBlindsense = false } = {}) {
  const card = item?.metadata?.[META_KEY]?.initiativeCard;
  if (!card || typeof card !== "object") {
    const effects = effectSenses(item);
    return Object.keys(effects).length ? { id: String(item?.id || ""), ...effects } : null;
  }
  const senses = {};
  const ref = String(card.monster?.ref || "").trim();
  if (ref) join(senses, monsterSenses(statblockOf(ref)));
  const deafened = excludeBlindsense || hasEffectiveCondition(conditionInstances(item.metadata[META_KEY]), "Assordato");
  join(senses, characterSenses(card, { deafened }));
  const correction = sanitizeSensesCorrection(card[SENSES_CARD_FIELD]);
  for (const [name, range] of Object.entries(correction ?? {})) {
    if (range > 0) senses[name] = range; else delete senses[name];
  }
  join(senses, effectSenses(item));
  if (!item?.id || !Object.keys(senses).length) return null;
  return { id: String(item.id), ...senses };
}

// Hearing a position is not sight. The table still checks visibility and range for alternate senses.
export function canSeeForDodge(item) {
  if (!hasEffectiveCondition(conditionInstances(item?.metadata?.[META_KEY]), BLINDED_CONDITION)) return true;
  return !!tokenSensesOf(item, undefined, { excludeBlindsense: true })?.blindsight;
}

// The senses of the tokens of a scene, for offerSenses.
export function sceneTokenSenses(items = [], statblockOf = () => null) {
  return items
    .filter((item) => item?.layer === "CHARACTER" || item?.layer === "MOUNT")
    .map((item) => tokenSensesOf(item, statblockOf))
    .filter(Boolean);
}
