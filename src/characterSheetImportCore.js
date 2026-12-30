// Character sheet import: a JSON block extracted from a character sheet (PDF, by hand or with an assistant)
// becomes sections the GM picks and applies to the sheet editor. Nothing is saved here: the editor's Salva
// stores what the GM kept. Names are matched in Italian or English through the catalogs; what is not
// recognised is reported, never guessed. HP stay out: they live in the token's canonical metadata.
// Loads the spell and class catalogs: import it only from the character sheet.
import { getSpellDefinition } from "./spells-srd.js";
import { CLASS_FEATURE_CLASSES, featBorrowedCandidates, getClassFeatureSubclasses } from "./classFeatureCatalog.js";
import { MAX_CHARACTER_CLASSES, sanitizeCharacterBuild } from "./classFeatureCore.js";
import { SPECIES, SUPERNATURAL_GIFTS, speciesDisplayName, supernaturalGiftDisplayName } from "./speciesTraitCore.js";
import { FEATS, FEAT_CANTRIPS, FEAT_DAMAGE_TYPES, FEAT_LONG_REACH_METERS, MAX_FEATS, MAX_FEAT_RITUALS, featChoiceSlots, featDisplayName,
  sanitizeFeats } from "./featCatalog.js";
import { DAMAGE_TYPES, sanitizeDamageDefenses, hasDamageDefenses } from "./damageDefensesCore.js";
import { ABILITY_KEYS, sanitizeAbilityModifiers, hasAbilityModifiers } from "./abilityModifiersCore.js";
import { MAX_QUICK_ACTIONS, MAX_QUICK_ACTION_ATTACKS, MAX_QUICK_ACTION_USES, sanitizeQuickAction } from "./quickActionsCore.js";
import { MAX_SPELLBOOK_SPELLS, sanitizeSpellbook } from "./spellbookCore.js";
import { normalizeSpeedMeters } from "./speedCheckCore.js";
import { importedMonsterActions, importedMonsterHitPoints, isMonsterStatblock, monsterImportConditionName, monsterImportRef, monsterImportSource }
  from "./monsterStatblockImportCore.js";
import { monsterLegendaryOf } from "./monsterLegendaryCore.js";
import { normalizeMonsterSize } from "./tokenSizeCore.js";

// In the order the import panel lists them.
export const SHEET_IMPORT_SECTIONS = Object.freeze([
  Object.freeze({ id: "classes", label: "Classi e livelli" }),
  Object.freeze({ id: "species", label: "Specie" }),
  Object.freeze({ id: "supernaturalGift", label: "Dono soprannaturale" }),
  // The feats (docs/STUDIO_TALENTI.md, lot F0): like the classes, the imported list replaces the sheet's.
  Object.freeze({ id: "feats", label: "Talenti" }),
  Object.freeze({ id: "stats", label: "Statistiche" }),
  Object.freeze({ id: "abilities", label: "Modificatori di caratteristica" }),
  Object.freeze({ id: "saves", label: "Tiri salvezza" }),
  Object.freeze({ id: "defenses", label: "Difese ai danni" }),
  Object.freeze({ id: "spells", label: "Incantesimi" }),
  // A monster's innate spells (attacchi dei mostri, fase 4, lotto 4): quick actions, free or with uses of their own.
  Object.freeze({ id: "innate", label: "Incantesimi innati" }),
  Object.freeze({ id: "attacks", label: "Attacchi" }),
  // A monster's stat block (attacchi dei mostri, lotto 4): its Multiattack, shown over the console's attacks.
  Object.freeze({ id: "multiattack", label: "Multiattacco" }),
  Object.freeze({ id: "notes", label: "Note" }),
]);

// The list sections can be added to the current list or replace it.
export const SHEET_IMPORT_LIST_SECTIONS = Object.freeze(["spells", "innate", "attacks"]);

export const SHEET_IMPORT_ABILITY_LABELS = Object.freeze({ str: "FOR", dex: "DES", con: "COS", int: "INT", wis: "SAG", cha: "CAR" });

export const SHEET_IMPORT_STAT_LABELS = Object.freeze({
  armorClass: "CA",
  speed: "Velocità",
  passivePerception: "Percezione passiva",
  passiveInsight: "Intuizione passiva",
  passiveInvestigation: "Indagare passiva",
  spellSaveDC: "CD incantesimi",
  spellAttackBonus: "Attacco incantesimi",
});

const STAT_KEYS = Object.freeze(Object.keys(SHEET_IMPORT_STAT_LABELS));

// Lower case, no accents, words separated by single spaces: "Scuola d'Invocazione" -> "scuola d invocazione".
function lookupKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function text(value) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

// "+7", "7", 7 -> 7; an ordinal mark or a note in brackets after the number is read past ("5°", "5th", "15 (cuoio)",
// "18 (+4)"); anything else ("1d8", "dieci") -> null.
function integer(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  const match = text(value).replace(",", ".")
    .match(/^([+\-−]?)\s*(\d+(?:\.\d+)?)\s*(?:°|º|ª|st|nd|rd|th)?\s*(?:\([^)]*\))?$/i);
  if (!match) return null;
  const number = Math.round(Number(match[2]));
  return match[1] === "-" || match[1] === "−" ? -number : number;
}

const ABILITY_ALIASES = Object.freeze({
  str: ["str", "for", "forza", "strength"],
  dex: ["dex", "des", "destrezza", "dexterity"],
  con: ["con", "cos", "costituzione", "constitution"],
  int: ["int", "intelligenza", "intelligence"],
  wis: ["wis", "sag", "saggezza", "wisdom"],
  cha: ["cha", "car", "carisma", "charisma"],
});
const ABILITY_BY_ALIAS = new Map(Object.entries(ABILITY_ALIASES)
  .flatMap(([key, aliases]) => aliases.map((alias) => [alias, key])));

// { "FOR": 3, "destrezza": "+2" } -> { str: 3, dex: 2 }; read(value) turns each value into a number.
function abilityValues(source, read) {
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  const values = {};
  for (const [rawKey, rawValue] of Object.entries(source)) {
    const key = ABILITY_BY_ALIAS.get(lookupKey(rawKey));
    const value = key ? read(rawValue) : null;
    if (key && value !== null && values[key] === undefined) values[key] = value;
  }
  return values;
}

function modifierFromScore(score) {
  return score === null ? null : Math.floor((score - 10) / 2);
}

// abilities: { str: 16 } (scores) or { str: { score: 16, modifier: 3 } }; abilityScores: scores;
// abilityModifiers: modifiers. A stated modifier wins over one computed from the score.
function importedAbilityModifiers(data) {
  const fromAbilities = abilityValues(data.abilities, (value) => (
    value && typeof value === "object"
      ? integer(value.modifier ?? value.mod) ?? modifierFromScore(integer(value.score ?? value.value))
      : modifierFromScore(integer(value))
  ));
  const fromScores = abilityValues(data.abilityScores, (value) => modifierFromScore(integer(value)));
  const fromModifiers = abilityValues(data.abilityModifiers, integer);
  const modifiers = sanitizeAbilityModifiers({ ...fromScores, ...fromAbilities, ...fromModifiers });
  return hasAbilityModifiers(modifiers) ? modifiers : null;
}

function importedSaves(data) {
  const saves = abilityValues(data.savingThrows ?? data.saves, (value) => {
    const bonus = integer(value && typeof value === "object" ? value.bonus ?? value.modifier : value);
    return bonus === null ? null : Math.max(-99, Math.min(99, bonus));
  });
  return Object.keys(saves).length
    ? Object.fromEntries(ABILITY_KEYS.map((key) => [key, saves[key] ?? null]))
    : null;
}

// 9, "9 m", "9,5 metri" -> metres; "30 ft", "30 piedi" -> 9 m (1,5 m every 5 feet).
function importedSpeed(value) {
  if (typeof value === "number") return normalizeSpeedMeters(value);
  const source = text(value).toLowerCase();
  const match = source.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const number = Number(match[1].replace(",", "."));
  // The unit may follow the number at once ("30ft").
  const feet = /(?:^|[\d\s.,])(ft|feet|foot|piedi|piede)\b|'/.test(source);
  return normalizeSpeedMeters(feet ? number * 0.3 : number);
}

// "speed": { "walk": "40 ft", "fly": "80 ft" }: walking is the card's speed.
function walkingSpeedOf(value) {
  return value && typeof value === "object" ? value.walk ?? value.camminare : value;
}

function importedStats(data) {
  const values = {
    armorClass: integer(data.armorClass ?? data.ac ?? data.ca),
    speed: importedSpeed(walkingSpeedOf(data.speed ?? data.velocita ?? data.velocità)),
    passivePerception: integer(data.passivePerception),
    passiveInsight: integer(data.passiveInsight),
    passiveInvestigation: integer(data.passiveInvestigation),
    spellSaveDC: integer(data.spellSaveDC ?? data.spellSaveDc),
    spellAttackBonus: integer(data.spellAttackBonus),
  };
  const limits = { armorClass: [0, 99], passivePerception: [0, 99], passiveInsight: [0, 99],
    passiveInvestigation: [0, 99], spellSaveDC: [0, 99], spellAttackBonus: [-99, 99] };
  const stats = {};
  for (const key of STAT_KEYS) {
    let value = values[key];
    if (value === null || value === undefined) continue;
    if (limits[key]) value = Math.max(limits[key][0], Math.min(limits[key][1], value));
    stats[key] = value;
  }
  return Object.keys(stats).length ? stats : null;
}

const CLASS_ENGLISH_NAMES = Object.freeze({
  barbarian: "barbaro", bard: "bardo", cleric: "chierico", druid: "druido", fighter: "guerriero",
  rogue: "ladro", wizard: "mago", monk: "monaco", paladin: "paladino", ranger: "ranger",
  sorcerer: "stregone", warlock: "warlock",
});
const CLASS_BY_KEY = new Map(CLASS_FEATURE_CLASSES.flatMap((entry) => [
  [lookupKey(entry.id), entry.id],
  [lookupKey(entry.name), entry.id],
]));
for (const [english, classId] of Object.entries(CLASS_ENGLISH_NAMES)) CLASS_BY_KEY.set(english, classId);

function resolveClassId(value) {
  return CLASS_BY_KEY.get(lookupKey(value)) || "";
}

// Exact name or id first; then the only subclass whose name contains, or is contained in, the given one.
function resolveSubclassId(classId, value) {
  const wanted = lookupKey(value);
  if (!wanted) return "";
  const subclasses = getClassFeatureSubclasses(classId);
  const exact = subclasses.find((entry) => lookupKey(entry.id) === wanted || lookupKey(entry.name) === wanted);
  if (exact) return exact.id;
  const partial = subclasses.filter((entry) => {
    const name = lookupKey(entry.name);
    return name.includes(wanted) || wanted.includes(name);
  });
  return partial.length === 1 ? partial[0].id : "";
}

// classes: [{ class, level, subclass }], or class/level/subclass at the top level for one class.
function importedClasses(data, unresolved) {
  const source = Array.isArray(data.classes)
    ? data.classes
    : data.class || data.classe ? [{ class: data.class ?? data.classe, level: data.level ?? data.livello, subclass: data.subclass ?? data.sottoclasse }] : [];
  const build = [];
  for (const entry of source) {
    const raw = entry && typeof entry === "object" ? entry : { class: entry };
    const name = text(raw.class ?? raw.classe ?? raw.name ?? raw.id);
    const classId = resolveClassId(name);
    if (!classId) {
      if (name) unresolved.push(`classe "${name}"`);
      continue;
    }
    const subclassName = text(raw.subclass ?? raw.sottoclasse);
    const subclassId = resolveSubclassId(classId, subclassName);
    if (subclassName && !subclassId) unresolved.push(`sottoclasse "${subclassName}"`);
    build.push({ classId, level: integer(raw.level ?? raw.livello) ?? 1, subclassId });
  }
  const clean = sanitizeCharacterBuild(build).slice(0, MAX_CHARACTER_CLASSES);
  return clean.length ? clean : null;
}

// species: "Elfo oscuro (drow)", "Hill Dwarf" or { name, ancestry | subrace | variant, source }. A name may be
// the species, one of its aliases or directly one of its options (ancestry, subrace, variant). A species in
// more than one manual (Volo and Mostri del Multiverso) takes the one named by source, else the first.
function speciesNameMatches(entry, key) {
  return [entry.id, entry.label, ...(entry.aliases || [])].some((name) => lookupKey(name) === key);
}

function speciesSourceMatches(entry, key) {
  return [entry.source, entry.sourceLabel, ...(entry.sourceAliases || [])].some((name) => lookupKey(name) === key);
}

function importedSpecies(data, unresolved) {
  const raw = data.species ?? data.specie ?? data.race ?? data.razza;
  if (raw === undefined || raw === null || raw === "") return null;
  const source = typeof raw === "object" ? raw : { name: raw };
  const name = text(source.name ?? source.id);
  const key = lookupKey(name);
  const optionName = source.ancestry ?? source.ascendenza ?? source.subrace ?? source.sottorazza ?? source.variant ?? source.variante;
  const bookName = text(source.source ?? source.manuale ?? source.book);
  const bookKey = lookupKey(bookName);
  const fromBook = (entries) => (bookKey ? entries.filter((entry) => speciesSourceMatches(entry, bookKey)) : entries);
  let candidates = SPECIES.filter((entry) => speciesNameMatches(entry, key));
  let ancestry = null;
  if (!candidates.length && key) {
    candidates = SPECIES.filter((entry) => entry.ancestries.some((choice) => speciesNameMatches(choice, key)));
  }
  if (bookKey && candidates.length && !fromBook(candidates).length) unresolved.push(`manuale "${bookName}" per la specie "${name}"`);
  // A subrace or variant narrows the versions to those that have it (the Volo aasimar, not the Sword Coast one).
  const ancestryName = lookupKey(optionName);
  const withOption = (entries) => (ancestryName ? entries.filter((entry) => entry.ancestries.some((choice) => speciesNameMatches(choice, ancestryName))) : []);
  const pool = fromBook(candidates).length ? fromBook(candidates) : candidates;
  const species = withOption(pool)[0] || pool[0];
  if (!species) {
    if (name) unresolved.push(`specie "${name}" (non ancora nel catalogo del plugin)`);
    return null;
  }
  if (!bookKey && candidates.length > 1 && withOption(candidates).length !== 1) {
    unresolved.push(`specie "${name}" presente in più manuali: usata ${species.sourceLabel} (indica source per cambiarla)`);
  }
  ancestry = species.ancestries.find((choice) => speciesNameMatches(choice, key)) || null;
  if (ancestryName) {
    ancestry = species.ancestries.find((entry) => speciesNameMatches(entry, ancestryName)) || null;
    if (!ancestry) unresolved.push(`${(species.optionLabel || "opzione").toLocaleLowerCase("it")} "${text(optionName)}"`);
  }
  return { id: species.id, ancestryId: ancestry?.id || "" };
}

// supernaturalGift: "Hollow One" or { name }, added to the species.
function importedSupernaturalGift(data, unresolved) {
  const raw = data.supernaturalGift ?? data.gift ?? data.dono ?? data.donoSoprannaturale;
  if (raw === undefined || raw === null || raw === "") return null;
  const name = text(typeof raw === "object" ? raw.name ?? raw.id : raw);
  const key = lookupKey(name);
  const gift = SUPERNATURAL_GIFTS.find((entry) => speciesNameMatches(entry, key));
  if (!gift) {
    if (name) unresolved.push(`dono soprannaturale "${name}"`);
    return null;
  }
  return { id: gift.id };
}

// feats (or talenti): names in Italian or in English, or { name, ability, damageType } (docs/STUDIO_TALENTI.md §4.6).
// The ability of a half feat only where it offers more than one; the type only for Elemental Adept. What is not
// recognised is reported, never guessed.
const FEAT_BY_KEY = new Map(FEATS.flatMap((feat) => [feat.id, feat.name, ...feat.aliases].map((name) => [lookupKey(name), feat])));

// A reach written in meters or feet: "3", "3 m", "10 ft", "10 piedi", 10 (a number from 5 up without its unit is in feet,
// as the stat blocks write it); 10 ft are 3 m. null when it cannot be read.
function importedReachMeters(value) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(m|metri|ft|feet|piedi)?\.?$/iu.exec(String(value ?? "").trim());
  if (!match) return null;
  const number = Number(match[1].replace(",", "."));
  const unit = String(match[2] || "").toLowerCase();
  const feet = unit ? ["ft", "feet", "piedi"].includes(unit) : number >= 5;
  return Math.round((feet ? number * 0.3 : number) * 10) / 10;
}

function importedFeats(data, unresolved) {
  const raw = data.feats ?? data.talenti;
  if (raw === undefined || raw === null || raw === "") return null;
  const feats = [];
  for (const value of Array.isArray(raw) ? raw : [raw]) {
    const source = value && typeof value === "object" ? value : { name: value };
    const name = text(source.name ?? source.nome ?? source.id);
    if (!name) continue;
    const feat = FEAT_BY_KEY.get(lookupKey(name));
    if (!feat) {
      unresolved.push(`talento "${name}"`);
      continue;
    }
    const entry = { id: feat.id };
    const abilityName = text(source.ability ?? source.caratteristica);
    const ability = ABILITY_BY_ALIAS.get(lookupKey(abilityName)) || "";
    if (feat.abilityChoices.length > 1 && feat.abilityChoices.includes(ability)) entry.ability = ability;
    else if (abilityName && !feat.abilityChoices.includes(ability)) unresolved.push(`caratteristica "${abilityName}" per ${feat.name}`);
    const typeName = text(source.damageType ?? source.tipoDiDanno ?? source.danno);
    const damageType = resolveDamageType(typeName);
    if (feat.choices.includes("damageType") && FEAT_DAMAGE_TYPES.some((type) => type.id === damageType)) entry.choice = { damageType };
    else if (typeName) unresolved.push(`tipo di danno "${typeName}" per ${feat.name}`);
    // Polearm Master's reach (lot F6-3, decision K3): 3 m (10 ft) with a glaive, a halberd or a pike; 1.5 m (5 ft) is the
    // default and saves nothing. Another value, or a reach for another feat, is reported.
    const reachText = text(source.reach ?? source.portata);
    if (reachText) {
      const reach = importedReachMeters(reachText);
      if (feat.choices.includes("reachMeters") && reach === FEAT_LONG_REACH_METERS) entry.choice = { ...(entry.choice || {}), reachMeters: reach };
      else if (!(feat.choices.includes("reachMeters") && reach === 1.5)) unresolved.push(`portata "${reachText}" per ${feat.name}`);
    }
    // The spells it lets choose (lot F3b), in their slots' order: a name outside a slot's list is reported, never moved.
    const slots = featChoiceSlots(feat.id);
    const spellNames = [source.spells ?? source.incantesimi ?? source.spell ?? source.incantesimo].flat().map(text).filter(Boolean);
    const spellIds = [];
    spellNames.forEach((spellName, index) => {
      const slot = slots[index];
      const spell = slot ? getSpellDefinition(spellName) : null;
      if (spell && slot.candidates.some((candidate) => candidate.spellId === spell.id)) spellIds.push(spell.id);
      else unresolved.push(`incantesimo "${spellName}" per ${feat.name}${slot ? ` (${slot.label})` : ": il talento non ne fa scegliere"}`);
    });
    if (spellIds.length === spellNames.length && spellIds.length) entry.choice = { ...(entry.choice || {}), spellIds };
    // Magic Initiate's class and the cantrips a feat lets choose (lot F3b-2): a class outside its list, a name that is no
    // cantrip of the catalog, or one more than it lets choose, is reported.
    const className = text(source.class ?? source.classe);
    if (className) {
      const classId = resolveClassId(className);
      if (feat.classChoices.includes(classId)) entry.choice = { ...(entry.choice || {}), classId };
      else unresolved.push(`classe "${className}" per ${feat.name}`);
    }
    const cantripNames = [source.cantrips ?? source.trucchetti ?? source.cantrip ?? source.trucchetto].flat().map(text).filter(Boolean);
    const cantripIds = [];
    for (const cantripName of cantripNames) {
      const spell = feat.cantrips ? getSpellDefinition(cantripName) : null;
      const known = spell && feat.cantripCandidates.some((cantrip) => cantrip.spellId === spell.id);
      // A cantrip of the catalog outside the feat's own list (lot F3b-3: Spell Sniper's, with an attack roll).
      const outside = spell && !known && FEAT_CANTRIPS.some((cantrip) => cantrip.spellId === spell.id);
      if (known && cantripIds.length < feat.cantrips) cantripIds.push(spell.id);
      else unresolved.push(`trucchetto "${cantripName}" per ${feat.name}${!feat.cantrips ? ": il talento non ne fa scegliere"
        : known ? ` (ne fa scegliere ${feat.cantrips})` : outside ? ` (fuori dalla lista: ${(feat.cantripLabel || "trucchetto").toLowerCase()})` : ""}`);
    }
    if (cantripIds.length) entry.choice = { ...(entry.choice || {}), cantripIds };
    // The rituals of Ritual Caster's book (lot F3b-4): any ritual of the catalog, each once. A spell that is none, or one
    // past the book's limit, is reported; one above half the character's level is the sheet's warning.
    const ritualNames = [source.rituals ?? source.rituali ?? source.ritual ?? source.rituale].flat().map(text).filter(Boolean);
    const ritualIds = [];
    for (const ritualName of ritualNames) {
      const spell = getSpellDefinition(ritualName);
      const ritual = spell && feat.ritualCandidates.some((candidate) => candidate.spellId === spell.id);
      if (ritual && ritualIds.includes(spell.id)) continue;
      if (ritual && ritualIds.length < MAX_FEAT_RITUALS) ritualIds.push(spell.id);
      else unresolved.push(`rituale "${ritualName}" per ${feat.name}${!feat.ritualCandidates.length ? ": il talento non ne fa scegliere"
        : ritual ? ` (oltre il limite di ${MAX_FEAT_RITUALS})` : spell ? " (non è un rituale)" : ""}`);
    }
    if (ritualIds.length) entry.choice = { ...(entry.choice || {}), ritualIds };
    // The options a feat borrows from a class (lot F9): a fighting style, an invocation, the metamagic options (lot F9-2),
    // by name. A name outside the feat's options, or one more than it lets choose, is reported.
    const optionNames = [source.options ?? source.opzioni ?? source.style ?? source.stile ?? source.invocation ?? source.supplica
      ?? source.metamagic ?? source.metamagia ?? source.maneuvers ?? source.manovre].flat().map(text).filter(Boolean);
    const candidates = featBorrowedCandidates(feat.id);
    const optionIds = [];
    for (const optionName of optionNames) {
      const option = candidates.find((candidate) => lookupKey(candidate.name) === lookupKey(optionName) || candidate.slug === lookupKey(optionName));
      if (option && !optionIds.includes(option.slug) && optionIds.length < (feat.borrowed?.count || 0)) optionIds.push(option.slug);
      else if (!option || !optionIds.includes(option.slug)) unresolved.push(`opzione "${optionName}" per ${feat.name}${!feat.borrowed ? ": il talento non ne fa scegliere"
        : option ? ` (ne fa scegliere ${feat.borrowed.count})` : ""}`);
    }
    if (optionIds.length) entry.choice = { ...(entry.choice || {}), optionIds };
    // The same feat written twice counts once; Elemental Adept twice only with two types.
    if (feats.some((other) => other.id === entry.id && (!feat.repeatable || other.choice?.damageType === entry.choice?.damageType))) continue;
    feats.push(entry);
  }
  if (feats.length > MAX_FEATS) unresolved.push(`${feats.length - MAX_FEATS} talenti oltre il limite di ${MAX_FEATS}`);
  return feats.length ? sanitizeFeats(feats) : null;
}

const DAMAGE_TYPE_BY_KEY = new Map(DAMAGE_TYPES.flatMap((entry) => [
  [lookupKey(entry.id), entry.id],
  [lookupKey(entry.label), entry.id],
]));
// The singular and the usual Italian forms that differ from the labels.
for (const [alias, id] of Object.entries({
  contundente: "bludgeoning", perforante: "piercing", tagliente: "slashing", necrotico: "necrotic",
  psichico: "psychic", radioso: "radiant", forza: "force", veleno: "poison", tuono: "thunder",
  fulmine: "lightning", fuoco: "fire", acido: "acid", freddo: "cold",
})) {
  if (!DAMAGE_TYPE_BY_KEY.has(alias)) DAMAGE_TYPE_BY_KEY.set(alias, id);
}

function resolveDamageType(value) {
  return DAMAGE_TYPE_BY_KEY.get(lookupKey(value)) || "";
}

function importedDefenses(data, unresolved) {
  const source = data.damageDefenses && typeof data.damageDefenses === "object" ? data.damageDefenses : data;
  const lists = {
    resistances: source.resistances ?? source.resistenze,
    immunities: source.immunities ?? source.immunita ?? source.immunità,
    vulnerabilities: source.vulnerabilities ?? source.vulnerabilita ?? source.vulnerabilità,
  };
  const defenses = {};
  for (const [list, values] of Object.entries(lists)) {
    defenses[list] = (Array.isArray(values) ? values : []).map((value) => {
      const type = resolveDamageType(value);
      if (!type && text(value)) unresolved.push(`tipo di danno "${text(value)}"`);
      return type;
    }).filter(Boolean);
  }
  const clean = sanitizeDamageDefenses(defenses);
  return hasDamageDefenses(clean) ? clean : null;
}

// An innate spell's casting level can be higher than its printed level.
function importedSpell(raw, name, bookLevel) {
  for (const id of [raw.spellId, raw.id]) {
    const spell = id && getSpellDefinition(id);
    if (spell && spell.id === text(id)) return spell;
  }
  const spell = getSpellDefinition(name);
  if (!spell || lookupKey(spell.displayName) !== lookupKey(name)) return spell;
  const other = getSpellDefinition(name + " (Tasha)");
  if (other?.source !== "tasha" || other.id === spell.id || lookupKey(other.displayName) !== lookupKey(name)) return spell;
  const source = lookupKey(raw.source ?? raw.fonte);
  if (source === "tasha" || source === "tce") return other;
  if (["srd", "phb", "phb2014"].includes(source)) return spell;
  const base = integer(raw.baseLevel ?? bookLevel);
  return [spell, other].find(entry => entry.level === base) || null;
}

// spells: ["Palla di fuoco", { name: "Shield", pinned: true }] or by level, { "0": [...], "1": [...] };
// cantrips: a list of its own, added first.
function importedSpells(data, unresolved) {
  const entries = [];
  const collect = (value, level) => {
    if (Array.isArray(value)) entries.push(...value.map(entry => ({ entry, level })));
    else if (value && typeof value === "object") {
      for (const [key, list] of Object.entries(value)) collect(list, /^[0-9]$/.test(key) ? Number(key) : level);
    }
  };
  collect(data.cantrips ?? data.trucchetti);
  collect(data.spells ?? data.incantesimi);
  const spellIds = [];
  const pinnedIds = [];
  const unpreparedIds = [];
  const classBySpell={},bardSecrets={};
  for (const { entry, level } of entries) {
    const raw = entry && typeof entry === "object" ? entry : { name: entry };
    const name = text(raw.catalogLabel ?? raw.name ?? raw.nome ?? raw.spellId ?? raw.id);
    if (!name) continue;
    const spell = importedSpell(raw, name, raw.level ?? raw.livello ?? level);
    if (!spell) {
      unresolved.push(`incantesimo "${name}"`);
      continue;
    }
    if (!spellIds.includes(spell.id)) spellIds.push(spell.id);
    if (raw.classId) classBySpell[spell.id]=raw.classId;
    if (raw.bardSecretLevel) bardSecrets[spell.id]=raw.bardSecretLevel;
    if (raw.pinned === true && !pinnedIds.includes(spell.id)) pinnedIds.push(spell.id);
    // A spell in the book but not prepared today (a wizard's spellbook): spellPreparationCore.js.
    if (raw.prepared === false && !unpreparedIds.includes(spell.id)) unpreparedIds.push(spell.id);
  }
  if (spellIds.length > MAX_SPELLBOOK_SPELLS) unresolved.push(`${spellIds.length - MAX_SPELLBOOK_SPELLS} incantesimi oltre il limite di ${MAX_SPELLBOOK_SPELLS}`);
  const spellbook = sanitizeSpellbook({ spellIds, pinnedIds, unpreparedIds, classBySpell, bardSecrets });
  return spellbook.spellIds.length ? spellbook : null;
}

// innateSpells: [{ name, perDay, level }], no perDay for "at will" (a monster's stat block, fase 4, lotto 4). Each one a
// spell quick action cast without a slot: "Gratuito" at will, "Usi propri" with perDay uses (back at the long rest); level
// (the 2024 "level 5 version", fase 3 lotto 6) is the level it is cast at. A cantrip at will needs no slot anyway: it goes
// to the book (cantrips), where the console's Cantrips tab finds it.
function importedInnateSpells(data, unresolved) {
  const source = Array.isArray(data.innateSpells) ? data.innateSpells : [];
  const actions = [];
  const cantrips = [];
  const overflow = [];
  for (const entry of source) {
    const raw = entry && typeof entry === "object" ? entry : { name: entry };
    const name = text(raw.catalogLabel ?? raw.name ?? raw.nome ?? raw.spellId ?? raw.id);
    if (!name) continue;
    const spell = importedSpell(raw, name);
    if (!spell) {
      unresolved.push(`incantesimo "${name}"`);
      continue;
    }
    const perDay = integer(raw.perDay);
    const castLevel = integer(raw.level ?? raw.livello);
    // "Entangling Plants (Recharge 5–6)": free, with the recharge the console counts.
    const recharge = perDay ? null : integer(raw.recharge ?? raw.ricarica);
    if (!perDay && !recharge && spell.level === 0) {
      if (!cantrips.includes(spell.id)) cantrips.push(spell.id);
      continue;
    }
    if (actions.some((action) => action.spellId === spell.id)) continue;
    if (actions.length >= MAX_QUICK_ACTIONS) {
      overflow.push(spell.displayName || spell.name);
      continue;
    }
    const action = sanitizeQuickAction({ id: "import", kind: "spell", label: spell.displayName || spell.name, spellId: spell.id,
      launchMode: "auto", targetMode: "selection", applyAutomations: true,
      ...(castLevel && spell.level > 0 && castLevel > spell.level && castLevel <= 9 ? { slotLevel: castLevel } : {}),
      ...(perDay ? { cost: "uses", uses: Math.min(MAX_QUICK_ACTION_USES, Math.max(1, perDay)) } : { cost: "free" }),
      ...(recharge ? { recharge } : {}) });
    if (!action) continue;
    const { id: _id, ...draft } = action;
    actions.push(draft);
  }
  if (overflow.length) unresolved.push(`incantesimi innati oltre il limite di ${MAX_QUICK_ACTIONS} azioni rapide: ${overflow.join(", ")}`);
  return { actions: actions.length ? actions : null, cantrips };
}

// The same entries as the Attacks import (label, range, components: [{ type, formula }], or a cantrip
// source); the damage type may also be written in Italian.
function importedAttacks(data, unresolved) {
  const source = Array.isArray(data.attacks ?? data.attacchi) ? data.attacks ?? data.attacchi : [];
  const attacks = [];
  let invalid = 0;
  for (const entry of source) {
    if (!entry || typeof entry !== "object") {
      invalid += 1;
      continue;
    }
    const components = Array.isArray(entry.components)
      ? entry.components.map((component) => ({ ...component, type: resolveDamageType(component?.type) }))
      : entry.components;
    const attack = sanitizeQuickAction({ ...entry, label: entry.label ?? entry.name ?? entry.nome, components, id: "import", kind: "attack" });
    if (!attack) {
      invalid += 1;
      continue;
    }
    const { id: _id, ...draft } = attack;
    attacks.push(draft);
  }
  if (invalid) unresolved.push(`${invalid} ${invalid === 1 ? "attacco non valido" : "attacchi non validi"}`);
  if (attacks.length > MAX_QUICK_ACTION_ATTACKS) unresolved.push(`${attacks.length - MAX_QUICK_ACTION_ATTACKS} attacchi oltre il limite di ${MAX_QUICK_ACTION_ATTACKS}`);
  return attacks.length ? attacks.slice(0, MAX_QUICK_ACTION_ATTACKS) : null;
}

/**
 * Reads a pasted block. Returns { error, name, sections, unresolved }: sections holds only what the block
 * contains (classes, species, stats, abilities, saves, defenses, spells, attacks, notes), unresolved the
 * names the catalogs did not recognise. A block is never thrown on.
 * A monster's stat block ("kind": "monster", or a list of actions) also returns monster ({ source }) and hitPoints
 * ({ average, formula } or null): its actions are the attacks, its Multiattack a section of its own.
 */
export function parseCharacterSheetImport(value) {
  let data;
  try {
    data = JSON.parse(String(value ?? ""));
  } catch {
    return { error: "Blocco non leggibile: incolla il JSON così com'è.", name: "", sections: {}, unresolved: [] };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Il blocco deve essere un oggetto JSON con i dati della scheda.", name: "", sections: {}, unresolved: [] };
  }
  const unresolved = [];
  const notes = text(data.notes ?? data.note).slice(0, 280);
  const innate = importedInnateSpells(data, unresolved);
  const monster = isMonsterStatblock(data)
    ? importedMonsterActions(data, { resolveDamageType, resolveAbility: (value) => ABILITY_BY_ALIAS.get(lookupKey(value)) || "", unresolved })
    : null;
  const candidates = {
    classes: importedClasses(data, unresolved),
    species: importedSpecies(data, unresolved),
    supernaturalGift: importedSupernaturalGift(data, unresolved),
    feats: importedFeats(data, unresolved),
    stats: importedStats(data),
    abilities: importedAbilityModifiers(data),
    saves: importedSaves(data),
    defenses: importedDefenses(data, unresolved),
    spells: importedSpells({ ...data, cantrips: [...innate.cantrips.map((id) => ({ name: id })), ...asArray(data.cantrips ?? data.trucchetti)] }, unresolved),
    innate: innate.actions,
    attacks: monster ? (monster.attacks.length ? monster.attacks : null) : importedAttacks(data, unresolved),
    multiattack: monster?.multiattack || null,
    notes: notes || null,
  };
  const sections = Object.fromEntries(Object.entries(candidates).filter(([, section]) => section !== null));
  const error = Object.keys(sections).length ? "" : "Nel blocco non c'è nessun dato della scheda riconosciuto.";
  const scores={...abilityValues(data.abilityScores,integer),...abilityValues(data.abilities,value=>
    integer(value && typeof value==="object" ? value.score ?? value.value : value))};
  const barbarianScores={};
  for (const key of ["str","con"]) {
    const score=scores[key];
    if (score>=1 && score<=30 && modifierFromScore(score)===sections.abilities?.[key]) barbarianScores[key]=score;
  }
  return { error, name: text(data.name ?? data.nome).slice(0, 80), sections, unresolved,
    ...(!monster && Object.keys(barbarianScores).length ? {barbarianScores} : {}),
    ...(monster ? { monster: { source: monsterImportSource(data), ...(monsterImportRef(data) ? { ref: monsterImportRef(data) } : {}),
      ...monsterDefensesOf(data), ...monsterSpeedsOf(data) },
      hitPoints: importedMonsterHitPoints(data), legendary: monsterLegendaryOf(data), tokenSize: monsterTokenSizeOf(data, unresolved) } : {}) };
}

// A monster's size, for its token on the map: "large", "Grande" or "L". What it does not know is said, not guessed.
function monsterTokenSizeOf(data, unresolved) {
  const value = data.size ?? data.taglia ?? data.dimensione;
  if (value === undefined || value === null || value === "") return null;
  const size = normalizeMonsterSize(value);
  if (!size) unresolved.push(`taglia «${text(value).slice(0, 40)}»`);
  return size || null;
}

// A monster's conditions immunities and Evasion (fase 5, lotto 2): the plugin's condition names, in English or Italian
// ("frightened", "Spaventato"); exhaustion as "indebolimento"; an unknown name kept as written.
function monsterDefensesOf(data) {
  const names = (Array.isArray(data.conditionImmunities) ? data.conditionImmunities : [])
    .map((name) => text(name)).filter(Boolean)
    .map((name) => (/^(exhaustion|indebolimento)$/i.test(name) ? "indebolimento" : monsterImportConditionName(name) || name).toLocaleLowerCase("it"));
  return { ...(names.length ? { conditionImmunities: names } : {}), ...(data.evasion === true ? { evasion: true } : {}),
    ...monsterNonmagicalDefensesOf(data) };
}

// Which of its damage defenses hold only against nonmagical weapons: damageDefenses.nonmagical, a list of types among its
// resistances and immunities; nonmagicalExcept, the materials that get through ("silvered", "argento").
const NONMAGICAL_MATERIALS = new Map(Object.entries({ silvered: "silvered", silver: "silvered", argento: "silvered",
  adamantine: "adamantine", adamantio: "adamantine" }));
function monsterNonmagicalDefensesOf(data) {
  const source = data.damageDefenses && typeof data.damageDefenses === "object" ? data.damageDefenses : data;
  const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
  const types = asList(source.nonmagical ?? source.nonMagici ?? source.nonMagiche).map((value) => resolveDamageType(value)).filter(Boolean);
  if (!types.length) return {};
  const except = asList(source.nonmagicalExcept ?? source.nonMagiciTranne).map((value) => NONMAGICAL_MATERIALS.get(lookupKey(value))).filter(Boolean);
  return { nonmagicalDefenses: { types, ...(except.length ? { except } : {}) } };
}

// A monster's speeds beyond walking (velocità dei mostri, lotto 1), in "speeds" or in an object "speed": metres or feet as
// the card's speed, in English or Italian; hover ("stazionario") with its flying speed.
const MONSTER_SPEED_KEYS = Object.freeze({ fly: ["fly", "volare", "volo"], swim: ["swim", "nuotare", "nuoto"],
  climb: ["climb", "scalare", "scalata"], burrow: ["burrow", "scavare", "scavo"] });
function monsterSpeedsOf(data) {
  const speed = data.speed ?? data.velocita ?? data.velocità;
  const source = data.speeds ?? data.velocitaAltre ?? (speed && typeof speed === "object" ? speed : null);
  if (!source || typeof source !== "object") return {};
  const speeds = {};
  for (const [mode, keys] of Object.entries(MONSTER_SPEED_KEYS)) {
    const meters = importedSpeed(source[keys.find((key) => source[key] !== undefined)]);
    if (meters > 0) speeds[mode] = meters;
  }
  if (!Object.keys(speeds).length) return {};
  return { speeds, ...(source.hover === true || source.stazionario === true ? { hover: true } : {}) };
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  return value && typeof value === "object" ? Object.values(value).flat() : [];
}

function signed(value) {
  return value >= 0 ? `+${value}` : String(value);
}

const DEFENSE_LIST_LABELS = Object.freeze({ resistances: "Res.", immunities: "Imm.", vulnerabilities: "Vuln." });

// One line per section, for the import panel.
export function sheetImportSectionSummary(id, section, { classNameOf = (classId) => classId, subclassNameOf = () => "", spellNameOf = (spellId) => spellId } = {}) {
  if (!section) return "";
  if (id === "classes") {
    return section.map((entry) => {
      const subclass = entry.subclassId ? subclassNameOf(entry.classId, entry.subclassId) : "";
      return `${classNameOf(entry.classId)} ${entry.level}${subclass ? ` (${subclass})` : ""}`;
    }).join(" / ");
  }
  if (id === "supernaturalGift") return supernaturalGiftDisplayName(section);
  if (id === "feats") {
    const names = section.map(featDisplayName);
    return `${names.length} ${names.length === 1 ? "talento" : "talenti"}: ${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""}`;
  }
  if (id === "species") {
    const species = SPECIES.find((entry) => entry.id === section.id);
    const ancestry = species?.ancestries.find((entry) => entry.id === section.ancestryId);
    if (ancestry) return ancestry.damageLabel ? `${species.label} (${ancestry.label.toLocaleLowerCase("it")})` : speciesDisplayName(section);
    return `${species?.label || section.id}${species?.ancestries.length ? ` · ${species.optionLabel.toLocaleLowerCase("it")} da scegliere` : ""}`;
  }
  if (id === "stats") {
    return STAT_KEYS.filter((key) => section[key] !== undefined).map((key) => {
      const value = key === "speed" ? `${String(section[key]).replace(".", ",")} m` : key === "spellAttackBonus" ? signed(section[key]) : section[key];
      return `${SHEET_IMPORT_STAT_LABELS[key]} ${value}`;
    }).join(" · ");
  }
  if (id === "abilities" || id === "saves") {
    return ABILITY_KEYS.filter((key) => section[key] !== null && section[key] !== undefined)
      .map((key) => `${SHEET_IMPORT_ABILITY_LABELS[key]} ${signed(section[key])}`).join(" · ");
  }
  if (id === "defenses") {
    return Object.entries(DEFENSE_LIST_LABELS)
      .filter(([list]) => section[list]?.length)
      .map(([list, label]) => `${label} ${section[list].map((type) => DAMAGE_TYPES.find((entry) => entry.id === type)?.label || type).join(", ")}`)
      .join(" · ");
  }
  if (id === "spells") {
    const names = section.spellIds.map(spellNameOf);
    return `${names.length} ${names.length === 1 ? "incantesimo" : "incantesimi"}: ${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""}`;
  }
  if (id === "attacks") {
    return `${section.length} ${section.length === 1 ? "attacco" : "attacchi"}: ${section.map((attack) => attack.label).join(", ")}`;
  }
  if (id === "innate") {
    return section.map((action) => `${action.label}${action.slotLevel ? ` (${action.slotLevel}°)` : ""} ${action.cost === "uses" ? `${action.uses}/giorno` : action.recharge ? `ricarica ${action.recharge === 6 ? "6" : `${action.recharge}–6`}` : "a volontà"}`).join(", ");
  }
  if (id === "notes" || id === "multiattack") return section.length > 60 ? `${section.slice(0, 60)}…` : section;
  return "";
}

// The book after an import: "add" keeps the current spells and adds the missing ones, "replace" keeps only
// the imported ones. Favourites survive when their spell is still in the book; an imported spell takes the
// preparation the block gives it (prepared unless "prepared": false).
export function mergeImportedSpellbook(current, imported, mode = "add") {
  const base = sanitizeSpellbook(current);
  const incoming = sanitizeSpellbook(imported);
  // The "Aggiunto manualmente" marks survive like favourites: on a spell still in the book (sanitizeSpellbook drops
  // the others).
  const manualIds = [...(incoming.manualIds || []), ...(base.manualIds || [])];
  const classBySpell = { ...base.classBySpell, ...incoming.classBySpell };
  const bardSecrets = { ...base.bardSecrets, ...incoming.bardSecrets };
  const wizard={mastery:{...base.mastery,...incoming.mastery},signature:{...base.signature,...incoming.signature}};
  if (mode === "replace") {
    return sanitizeSpellbook({
      classBySpell, bardSecrets, ...wizard,
      spellIds: incoming.spellIds,
      pinnedIds: [...incoming.pinnedIds, ...base.pinnedIds],
      unpreparedIds: incoming.unpreparedIds || [],
      manualIds,
    });
  }
  const importedIds = new Set(incoming.spellIds);
  return sanitizeSpellbook({
    classBySpell, bardSecrets, ...wizard,
    spellIds: [...base.spellIds, ...incoming.spellIds],
    pinnedIds: [...base.pinnedIds, ...incoming.pinnedIds],
    unpreparedIds: [...(base.unpreparedIds || []).filter((id) => !importedIds.has(id)), ...(incoming.unpreparedIds || [])],
    manualIds,
  });
}
