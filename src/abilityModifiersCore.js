// Modificatori di caratteristica salvati nel profilo card (initiativeCard.abilityModifiers).
// Dati puri: nessun SDK, nessuna scrittura di metadata.

export const ABILITY_MODIFIERS_FIELD = "abilityModifiers";
export const ABILITY_KEYS = Object.freeze(["str", "dex", "con", "int", "wis", "cha"]);

const MIN_MODIFIER = -5;
const MAX_MODIFIER = 10;

// Nomi usati dalle formule del catalogo (es. "max(1, modificatore_carisma)").
export const ABILITY_FORMULA_KEYS = Object.freeze({
  forza: "str",
  destrezza: "dex",
  costituzione: "con",
  intelligenza: "int",
  saggezza: "wis",
  carisma: "cha",
});

function optionalModifier(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(MIN_MODIFIER, Math.min(MAX_MODIFIER, Math.round(number)));
}

// Accetta l'oggetto del profilo o l'array compatto del registry Room.
export function sanitizeAbilityModifiers(value) {
  const source = Array.isArray(value)
    ? Object.fromEntries(ABILITY_KEYS.map((key, index) => [key, value[index]]))
    : value && typeof value === "object" ? value : {};
  return Object.fromEntries(ABILITY_KEYS.map((key) => [key, optionalModifier(source[key])]));
}

export function hasAbilityModifiers(value) {
  const modifiers = sanitizeAbilityModifiers(value);
  return ABILITY_KEYS.some((key) => modifiers[key] !== null);
}

// Il registry Room salva i sei valori come array, nell'ordine di ABILITY_KEYS.
export function compactAbilityModifiers(value) {
  const modifiers = sanitizeAbilityModifiers(value);
  return ABILITY_KEYS.map((key) => modifiers[key]);
}

export function abilityModifier(value, ability) {
  const key = ABILITY_FORMULA_KEYS[ability] || ability;
  return ABILITY_KEYS.includes(key) ? sanitizeAbilityModifiers(value)[key] : null;
}

export function totalCharacterLevel(characterBuild) {
  const source = Array.isArray(characterBuild) ? characterBuild : [];
  const total = source.reduce((sum, entry) => {
    const level = Math.round(Number(entry?.level));
    return Number.isFinite(level) && level > 0 ? sum + Math.min(20, level) : sum;
  }, 0);
  return Math.min(20, total);
}

export function proficiencyBonusForLevel(level) {
  const total = Math.min(20, Math.round(Number(level) || 0));
  return total > 0 ? 2 + Math.floor((total - 1) / 4) : null;
}

// CAP-TEMP, lotto T3d: il modificatore da incantatore che la card implica (non è salvato a parte): la CD meno 8 e la
// competenza, o il bonus di attacco meno la competenza. null se manca il livello o entrambi i valori.
export function spellcastingModifierFromProfile(profile) {
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile?.characterBuild));
  if (proficiency === null) return null;
  const known = (value) => value !== "" && value !== null && value !== undefined && Number.isFinite(Number(value));
  if (known(profile?.spellSaveDC)) return Math.round(Number(profile.spellSaveDC)) - 8 - proficiency;
  return known(profile?.spellAttackBonus) ? Math.round(Number(profile.spellAttackBonus)) - proficiency : null;
}

// CD 8 + competenza + modificatore: null se manca il livello o il modificatore.
export function abilitySaveDC(profile, ability) {
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile?.characterBuild));
  const modifier = abilityModifier(profile?.[ABILITY_MODIFIERS_FIELD], ability);
  if (proficiency === null || modifier === null) return null;
  return 8 + proficiency + modifier;
}

// Lotto BA3 di docs/STUDIO_GIOCO_ONLINE.md: il bonus al tiro che la scheda fa pensare per un'arma, proposto nella casella
// vuota dell'editor e salvato solo se il GM lo usa. Forza in mischia, Destrezza a distanza, più la competenza del livello
// totale e Tiro a distanza. Non conosce armi accurate o magiche. null se manca il
// livello o il modificatore.
export function weaponAttackBonusSuggestion(profile, range = "melee") {
  const ability = range === "ranged" ? "dex" : "str";
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile?.characterBuild));
  const modifier = abilityModifier(profile?.[ABILITY_MODIFIERS_FIELD], ability);
  if (proficiency === null || modifier === null) return null;
  const archery = range === "ranged" && hasArchery(profile);
  return { bonus: modifier + proficiency + (archery ? 2 : 0), ability, modifier, proficiency, ...(archery ? {archery:true} : {}) };
}

// The bonus to hit of a character's weapon whose «Bonus al tiro» is empty, for the attack console (19/12): the damage
// says the ability. A weapon of 1d8+3 in the hand of who has Dexterity +3 is thrust with Dexterity, a finesse one too.
// Strength first in melee, Dexterity first at range; plus the proficiency, and +2 at range with the Archery style chosen
// on the sheet. null when the damage matches neither (a magic weapon, Dueling, a cantrip written as an attack): no guess.
const WEAPON_DAMAGE_TYPES = new Set(["bludgeoning", "piercing", "slashing"]);
const ARCHERY_STYLE = /-stile-di-combattimento-tiro$/u;
function hasArchery(profile) {
  return (Array.isArray(profile?.enabledClassFeatureIds) && profile.enabledClassFeatureIds.some(id=>ARCHERY_STYLE.test(String(id))))
    || (Array.isArray(profile?.feats) && profile.feats.some(f=>f?.id==="rudimenti-da-guerriero" && f.choice?.optionIds?.[0]==="tiro"));
}
export function weaponAttackBonusFromDamage(profile, attack, archery = hasArchery(profile)) {
  const component = Array.isArray(attack?.components) ? attack.components[0] : null;
  if (!WEAPON_DAMAGE_TYPES.has(component?.type)) return null;
  const damage = /^\s*\d*d\d+\s*(?:([+\u2212-])\s*(\d+))?\s*$/iu.exec(String(component.formula || ""));
  if (!damage) return null;
  const flat = damage[2] ? Number(damage[2]) * (damage[1] === "+" ? 1 : -1) : 0;
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile?.characterBuild));
  if (proficiency === null) return null;
  const ranged = attack.range === "ranged";
  const ability = (ranged ? ["dex", "str"] : ["str", "dex"])
    .find((key) => abilityModifier(profile?.[ABILITY_MODIFIERS_FIELD], key) === flat);
  if (!ability) return null;
  return flat + proficiency + (ranged && archery ? 2 : 0);
}

// A single-class caster may override the spell DC directly on the card.
export function classSpellDC(profile,ability) {
  if(profile?.characterBuild?.length===1 && Number.isInteger(profile.spellSaveDC)) return profile.spellSaveDC;
  const dc=abilitySaveDC(profile,ability);
  return dc===null ? null : dc+(profile.otherBonuses?.spellSaveDC || 0);
}
