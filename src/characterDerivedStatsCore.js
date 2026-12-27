// The sheet's spell save DC, spell attack bonus and saving throws, computed from the class tables (PHB 2014), never typed
// (28/11, decisions of the user: the base is always automatic, the bonuses the tables do not know, a magic item's, go in
// «Altri bonus»; a multiclass character casts with the spellcasting class of most levels).
// - Proficiency bonus: from the total level, +2 at levels 1-4 up to +6 at 17-20 (proficiencyBonusForLevel).
// - Saving throws: the ability modifier, plus the proficiency bonus in the saves of the first class on the sheet (the
//   saves of a multiclass character are its first class's), Resilient's ability, Diamond Soul (monk 14: all) and
//   Slippery Mind (rogue 15: Wisdom); plus «Altri bonus» on every save.
// - Spell save DC 8 + proficiency + the spellcasting modifier, spell attack proficiency + the modifier: of the class with
//   spellcasting at its level (a paladin or a ranger from level 2, an Eldritch Knight or an Arcane Trickster from 3); plus
//   «Altri bonus».
// A value it cannot compute (no level, no modifier, no spellcasting class) stays as the sheet has it, typed or imported.
// A monster's sheet keeps its stat block's values.
import { ABILITY_MODIFIERS_FIELD, abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { FEATS_FIELD, sanitizeFeats } from "./featCatalog.js";
import { deepFeature, DEEP_IRON, IRON_MIND, gloomFeature } from "./rangerGloom.js";
import { COURT, SAMURAI, SAMURAI_SKILL } from "./classProgression.js";
import { RESILIENCE } from "./sorcererOptions.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";

export const PRIMAL_CHAMPION="barbaro-campione-primordiale";
function trained(profile,id,level) {
  return profile?.characterBuild?.some(c=>c.classId==="barbaro" && c.level>=level) &&
    (!profile.classFeaturesConfigured || profile.enabledClassFeatureIds?.includes(id));
}

// The two possible scores for a modifier differ by one. Never guess which is on the paper sheet.
export function barbarianScoreView(profile,scores=profile?.barbarianScores) {
  const available=!!trained(profile,PRIMAL_CHAMPION,20);
  const champion=available && scores?.champion===true;
  const result={available,champion};
  for (const key of ["str","con"]) {
    const score=Number(scores?.[key]);
    if (!Number.isInteger(score) || score<1 || score>30) continue;
    result[key]=champion && score<24 ? Math.min(24,score+4) : score;
    if (key==="con") result.hpBonus=20*(Math.floor(result.con/2)-Math.floor(score/2));
  }
  return result;
}

export function sanitizeBarbarianScores(profile,scores) {
  const view=barbarianScoreView(profile,scores);
  const clean={};
  for (const key of ["str","con"]) {
    if (view[key] && abilityModifier(profile.abilityModifiers,key)===Math.floor((view[key]-10)/2))
      clean[key]=Number(scores[key]);
  }
  if (view.champion && (clean.str || clean.con)) clean.champion=true;
  const before=Number(scores?.baseMax);
  if (clean.champion && clean.con && Number.isInteger(before) && before>=1 && before<=9999) clean.baseMax=before;
  return clean;
}

export function strengthCheckNote(profile) {
  if (!trained(profile,"barbaro-potenza-indomabile",18)) return "";
  const {str}=barbarianScoreView(profile,sanitizeBarbarianScores(profile,profile.barbarianScores));
  return "Potenza Indomabile · prove di Forza, minimo "+(str || "pari al punteggio di Forza");
}

export function sanitizeBarbarianEquipment(value) {
  return ["bare","shield","armor","heavy"].includes(value) ? value : "";
}

// Alternative base AC only. The table confirms no armor when equipment is unknown.
// The sheet already stores final AC and the token owns the final hit point maximum.
export function draconicAC(profile) {
  const classes=profile?.characterBuild ?? [];
  if (!classes.some(c=>c.classId==="stregone" && c.subclassId==="stregone-discendenza-draconica" && c.level>=1)
      || profile[MONSTER_PROFILE_FIELD] || (profile.classFeaturesConfigured && !profile.enabledClassFeatureIds?.includes(RESILIENCE))) return null;
  const barbarian=classes.some(c=>c.classId==="barbaro" || c.subclassId==="chierico-dominio-della-forgia") && profile.barbarianEquipment;
  const monk=classes.some(c=>c.classId==="monaco") && profile.monkEquipment;
  const dex=abilityModifier(profile.abilityModifiers,"dex");
  if (dex===null || monk==="armor" || ["heavy","armor"].includes(barbarian)) return null;
  const ac=13+dex+(barbarian==="shield" || monk==="shield" ? 2 : 0);
  return Number(profile.armorClass)>=ac ? null : ac;
}

export function barbarianAC(profile) {
  const classes = profile?.characterBuild ?? [];
  const first = classes.find(c => c.classId === "barbaro" || c.classId === "monaco");
  const equipment = sanitizeBarbarianEquipment(profile?.barbarianEquipment);
  if (first?.classId !== "barbaro" || profile[MONSTER_PROFILE_FIELD] ||
      !["bare","shield"].includes(equipment) ||
      (profile.classFeaturesConfigured && !profile.enabledClassFeatureIds?.includes("barbaro-difesa-senza-armatura"))) return null;
  const dex = abilityModifier(profile.abilityModifiers, "dex");
  const con = abilityModifier(profile.abilityModifiers, "con");
  return dex === null || con === null ? null : 10 + dex + con + (equipment === "shield" ? 2 : 0);
}

export function sanitizeMonkEquipment(value) {
  return ["martial","other","armor","shield"].includes(value) ? value : "";
}

// Suggestions only. The stored speed is always the total before spells and temporary effects.
export function monkStats(profile, baseMeters) {
  const classes = profile?.characterBuild ?? [];
  const monk = classes.findIndex(c => c.classId === "monaco");
  if (monk < 0 || profile[MONSTER_PROFILE_FIELD]) return null;
  const level = classes[monk].level;
  const equipment = sanitizeMonkEquipment(profile.monkEquipment);
  const unarmored = equipment === "martial" || equipment === "other";
  const barbarianFirst = classes.slice(0, monk).some(c => c.classId === "barbaro");
  const dex = abilityModifier(profile.abilityModifiers, "dex");
  const wis = abilityModifier(profile.abilityModifiers, "wis");
  const bonus = !unarmored || level < 2 ? 0 : 3 + 1.5 * Math.floor((level - 2) / 4);
  const base = String(baseMeters ?? "").trim() ? Number(baseMeters) : NaN;
  return {
    ac: unarmored && !barbarianFirst && dex !== null && wis !== null ? 10 + dex + wis : null,
    bonus, speed: bonus && base >= 0 && base + bonus <= 999 ? Math.round((base + bonus) * 10) / 10 : null,
    unarmored, barbarianFirst, surfaces: unarmored && level >= 9,
    increases: [4,8,12,16,19].filter(n => n <= level),
  };
}

export const OTHER_BONUSES_FIELD = "otherBonuses";
const SAVE_KEYS = ["str", "dex", "con", "int", "wis", "cha"];
const OTHER_BONUS_KEYS = ["spellSaveDC", "spellAttackBonus", "savingThrows"];

export const CLASS_SAVE_PROFICIENCIES = Object.freeze({
  barbaro: ["str", "con"], bardo: ["dex", "cha"], chierico: ["wis", "cha"], druido: ["int", "wis"],
  guerriero: ["str", "con"], ladro: ["dex", "int"], mago: ["int", "wis"], monaco: ["str", "dex"],
  paladino: ["wis", "cha"], ranger: ["str", "dex"], "ranger-revised": ["str", "dex"], stregone: ["con", "cha"],
  warlock: ["wis", "cha"],
});

// [ability, the class level spellcasting starts at, the subclass it needs].
const SPELLCASTING = Object.freeze({
  bardo: ["cha", 1], chierico: ["wis", 1], druido: ["wis", 1], mago: ["int", 1], stregone: ["cha", 1], warlock: ["cha", 1],
  paladino: ["cha", 2], ranger: ["wis", 2], "ranger-revised": ["wis", 2],
  guerriero: ["int", 3, "guerriero-cavaliere-mistico"], ladro: ["int", 3, "ladro-mistificatore-arcano"],
});

const RESILIENT = "resiliente";

function boundedInteger(value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : null;
}

// { spellSaveDC, spellAttackBonus, savingThrows }: integers, 0 when not given; the stored object keeps only what is not 0.
export function sanitizeOtherBonuses(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const clean = {};
  for (const key of OTHER_BONUS_KEYS) {
    const bonus = boundedInteger(source[key], -20, 20);
    if (bonus) clean[key] = bonus;
  }
  return clean;
}

function spellcastingClass(characterBuild) {
  let best = null;
  for (const entry of Array.isArray(characterBuild) ? characterBuild : []) {
    const casting = SPELLCASTING[entry?.classId];
    if (!casting) continue;
    const [ability, fromLevel, subclassId] = casting;
    if (Number(entry.level) < fromLevel || (subclassId && entry.subclassId !== subclassId)) continue;
    if (!best || Number(entry.level) > best.level) best = { classId: entry.classId, level: Number(entry.level), ability };
  }
  return best;
}

function proficientSaves(characterBuild, feats) {
  const build = Array.isArray(characterBuild) ? characterBuild : [];
  const saves = new Set(CLASS_SAVE_PROFICIENCIES[build[0]?.classId] || []);
  for (const feat of sanitizeFeats(feats)) if (feat.id === RESILIENT && SAVE_KEYS.includes(feat.ability)) saves.add(feat.ability);
  const levelOf = (classId) => Number(build.find((entry) => entry?.classId === classId)?.level) || 0;
  if (levelOf("monaco") >= 14) SAVE_KEYS.forEach((key) => saves.add(key));
  if (levelOf("ladro") >= 15) saves.add("wis");
  return saves;
}

function hasCourt(profile) {
  return profile?.characterBuild?.some(c=>c.classId==="guerriero" && c.subclassId===SAMURAI && c.level>=7)
    && (!profile.classFeaturesConfigured || new Set(profile.enabledClassFeatureIds).has(COURT));
}

// The build stores class order, not the dates each level was taken.
// Use that order when both seventh-level features grant the same proficiency.
function wisdomTraining(profile) {
  const sources=[];
  for (const row of profile.characterBuild || []) {
    if (row.classId==="guerriero" && hasCourt(profile)) sources.push(COURT);
    if (row.classId==="ranger-revised" && deepFeature(profile,DEEP_IRON,7)) sources.push(DEEP_IRON);
    if (row.classId==="ranger" && gloomFeature(profile,IRON_MIND,7)) sources.push(IRON_MIND);
  }
  return sources;
}

export function needsCourtSave(profile,source=COURT) {
  const index=wisdomTraining(profile).indexOf(source);
  return index>0 || index===0 && proficientSaves(profile.characterBuild,profile[FEATS_FIELD]).has("wis");
}

export function courtierPersuasion(profile) {
  if (!hasCourt(profile)) return null;
  const ids=new Set(profile.enabledClassFeatureIds);
  const proficient=ids.has(SAMURAI_SKILL+"-persuasione") || ids.has("warlock-suppliche-occulte-influenza-seducente");
  const wis=abilityModifier(profile.abilityModifiers,"wis"), cha=abilityModifier(profile.abilityModifiers,"cha");
  const proficiency=proficient ? proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild)) : 0;
  return {proficient,bonus:wis===null || cha===null ? null : cha+wis+proficiency};
}

// What the tables give the sheet: null for a monster's sheet or without a level. Each value null when it cannot be
// computed (its modifier missing, no spellcasting class).
export function derivedCharacterStats(profile) {
  if (!profile || typeof profile !== "object" || profile[MONSTER_PROFILE_FIELD]) return null;
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
  if (proficiency === null) return null;
  const modifiers = profile[ABILITY_MODIFIERS_FIELD];
  const other = sanitizeOtherBonuses(profile[OTHER_BONUSES_FIELD]);
  const saves = proficientSaves(profile.characterBuild, profile[FEATS_FIELD]);
  for (const source of wisdomTraining(profile)) {
    const ids=new Set(profile.enabledClassFeatureIds);
    const key=saves.has("wis") ? ["int","cha"].find(k=>ids.has(source+"-"+k)) : "wis";
    if (key) saves.add(key);
  }
  const savingThrows = Object.fromEntries(SAVE_KEYS.map((key) => {
    const modifier = abilityModifier(modifiers, key);
    return [key, modifier === null ? null : modifier + (saves.has(key) ? proficiency : 0) + (other.savingThrows || 0)];
  }));
  const caster = spellcastingClass(profile.characterBuild);
  const castingModifier = caster ? abilityModifier(modifiers, caster.ability) : null;
  return {
    proficiency,
    proficientSaves: SAVE_KEYS.filter((key) => saves.has(key)),
    savingThrows,
    spellcasting: caster && castingModifier !== null ? { classId: caster.classId, ability: caster.ability, modifier: castingModifier } : null,
    spellSaveDC: caster && castingModifier !== null ? 8 + proficiency + castingModifier + (other.spellSaveDC || 0) : null,
    spellAttackBonus: caster && castingModifier !== null ? proficiency + castingModifier + (other.spellAttackBonus || 0) : null,
  };
}

// The profile with the values the tables give in place of the stored ones (the others as they are). Every reader of the
// sheet's DC and saves reads these: the card writes them with the profile (initiativeCards.js).
export function withDerivedCharacterStats(profile) {
  const derived = derivedCharacterStats(profile);
  if (!derived) return profile;
  const savingThrows = { ...(profile.savingThrows || {}) };
  for (const key of SAVE_KEYS) if (derived.savingThrows[key] !== null) savingThrows[key] = derived.savingThrows[key];
  return {
    ...profile,
    ...(derived.spellSaveDC !== null ? { spellSaveDC: Math.min(99, Math.max(0, derived.spellSaveDC)) } : {}),
    ...(derived.spellAttackBonus !== null ? { spellAttackBonus: Math.min(99, Math.max(-99, derived.spellAttackBonus)) } : {}),
    savingThrows,
  };
}
