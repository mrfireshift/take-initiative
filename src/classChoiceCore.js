// PHB 2014, C1. Count the choices on the sheet, including supplements. Warnings never
// rewrite a saved build or prevent the GM from making an exception.
import { getAvailableClassFeatures, getClassFeatureDefinition } from "./classFeatureCatalog.js";
import { featChosenOptionIds, featGrantedSpells, ADEPT_ABILITIES } from "./featCatalog.js";
import { sanitizeCharacterBuild } from "./classFeatureCore.js";

import { ANCESTOR } from "./sorcererOptions.js";
import { KNOWLEDGE } from "./barbarianOptions.js";
import { CARVER } from "./runeKnight.js";
import { SWORD_STYLE } from "./bardSwords.js";
import { RANGER_STYLE } from "./rangerOptions.js";
import { IRON_MIND } from "./rangerGloom.js";
import { needsCourtSave } from "./characterDerivedStatsCore.js";
import { COURT, SAMURAI_SKILL, CAVALIER_SKILL, LORE, ARCANE_SHOT, STYLE, TECHNIQUE } from "./classProgression.js";
import { INVOCATIONS, PACT } from "./warlockOptions.js";
const DISCIPLINES = "monaco-via-dei-quattro-elementi-discipline-elementali";
const TOTEM = "barbaro-cammino-del-combattente-totemico";
const revisedStyle="ranger-revised-stile-di-combattimento";
const limits = new Map([
  [SWORD_STYLE,[3]],
  [revisedStyle,[2]],
  ["ranger-revised-conclave-del-cacciatore-preda-del-cacciatore",[3]],
  ["ranger-revised-conclave-del-cacciatore-tattiche-difensive",[7]],
  ["ranger-revised-conclave-del-cacciatore-multiattacco",[11]],
  ["ranger-revised-conclave-del-cacciatore-difesa-superiore-del-cacciatore",[15]],
  [INVOCATIONS, [2, 2, 5, 7, 9, 12, 15, 18]],
  [PACT, [3]],
  [LORE,[3]],
  [CARVER,[3,3,7,10,15]],
  [SAMURAI_SKILL,[3]],
  [COURT,[7]],[IRON_MIND,[7]],
  [CAVALIER_SKILL,[3]],
  [KNOWLEDGE,[3,10]],
  [ARCANE_SHOT,[3,3,7,10,15,18]],
  ["stregone-metamagia", [3, 3, 10, 17]],
  ["guerriero-stile-di-combattimento", [1]],
  [RANGER_STYLE,[2]],
  ["guerriero-maestro-di-battaglia-manovre", [3, 3, 3, 7, 7, 10, 10, 15, 15]],
  [DISCIPLINES, [3, 3, 6, 11, 17]],
  [TOTEM + "-spirito-totemico", [3]],
  [TOTEM + "-aspetto-della-bestia", [6]],
  [TOTEM + "-sintonia-totemica", [14]],
]);

const pactRequirements = {
  "della-lama": ["lama-assetata", "succhiavita", "arma-del-patto-migliorata", "punizione-occulta"],
  "del-tomo": ["libro-degli-antichi-segreti", "aspetto-della-luna", "dono-del-protettore", "scrittura-lontana"],
  "della-catena": ["voce-del-signore-delle-catene", "catene-di-carceri", "dono-degli-imperituri", "investitura-del-signore-delle-catene"],
  "del-talismano": ["castigo-del-talismano", "protezione-del-talismano", "legame-del-talismano"],
};
const blast = ["deflagrazione-agonizzante", "deflagrazione-respingente", "lancia-occulta", "lancia-della-letargia", "stretta-di-hadar"];

export function invocationRequirement(id, enabled, spells) {
  const name = id.slice(INVOCATIONS.length + 1);
  if (blast.includes(name) && !spells.has("eldritch-blast")) return "Deflagrazione occulta";
  for (const [pact, options] of Object.entries(pactRequirements)) {
    if (options.includes(name) && !enabled.has(PACT + "-patto-" + pact)) {
      const [article, noun] = pact.split("-");
      return "Patto " + article + " " + noun[0].toUpperCase() + noun.slice(1);
    }
  }
  if (["sortilegio-implacabile", "sortilegio-della-pazzia"].includes(name) &&
      !spells.has("phb2014-sortilegio") && !enabled.has("warlock-la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio")) {
    return "Sortilegio o un privilegio che maledica";
  }
  return "";
}

function invocationSpells(profile, enabled) {
  const spells = new Set([...(profile.spellbook?.spellIds || []), ...featGrantedSpells(profile).map(x => x.spellId)]);
  if (enabled.has(PACT + "-patto-del-tomo") && profile.spellbook?.pact?.cantrips?.includes("eldritch-blast")) {
    spells.add("eldritch-blast");
  }
  return spells;
}

export function adeptWarnings(entry, profile) {
  if (entry?.id !== "adepto-occulto") return [];
  const [slug] = featChosenOptionIds(entry);
  if (!slug) return [];
  const warnings = [];
  if (!ADEPT_ABILITIES.includes(entry.ability)) warnings.push("Scegli la caratteristica della supplica.");
  const build = sanitizeCharacterBuild(profile.characterBuild);
  const selected = new Set(profile.enabledClassFeatureIds || []);
  const enabled = new Set(getAvailableClassFeatures(build).filter(f => selected.has(f.id)).map(f => f.id));
  const id = INVOCATIONS + "-" + slug;
  if (enabled.has(id)) warnings.push("Supplica già scelta come warlock.");
  const needed = invocationRequirement(id, enabled, invocationSpells(profile, enabled));
  if (needed) warnings.push("La supplica richiede " + needed + ".");
  if (!build.some(row => row.classId === "warlock") && invocationRequirement(id, new Set(), new Set())) {
    warnings.push("Una supplica con prerequisiti richiede un livello da warlock.");
  }
  return warnings;
}

// Keep historical choices in the profile. Only the cantrip grants a spell.
export function sheetFeatureOption(feature) {
  if (feature.parentFeatureId===ANCESTOR) return false;
  const parent=feature.parentFeatureId;
  if (parent===LORE) return !!feature.grantedCantrip;
  return ![SAMURAI_SKILL,CAVALIER_SKILL,KNOWLEDGE].includes(parent);
}

export function classChoiceStatus(profile) {
  const build = sanitizeCharacterBuild(profile?.characterBuild);
  const available = getAvailableClassFeatures(build);
  const ids = new Set(profile?.enabledClassFeatureIds || []);
  const enabled = new Set(available.filter(f => ids.has(f.id)).map(f => f.id));
  const result = new Map();
  for (const [parent, levels] of limits) {
    if (parent===KNOWLEDGE && !enabled.has(parent)) continue;
    const group = available.find(f => f.id === parent);
    if (!group) continue;
    const entry = build.find(row => row.classId === group.classId);
    let limit = levels.filter(level => level <= entry.level).length;
    if (parent === "guerriero-stile-di-combattimento" && entry.subclassId === "guerriero-campione" && entry.level >= 10) limit++;
    const chosen = available.filter(f => f.parentFeatureId === parent && enabled.has(f.id) && (parent!==LORE || sheetFeatureOption(f)));
    const count = chosen.length;
    const warnings = [];
    if (count < limit) warnings.push(limit - count === 1 ? "Manca 1 scelta." : "Mancano " + (limit - count) + " scelte.");
    if (count > limit) warnings.push("Scelte in eccesso: " + (count - limit) + ".");
    if ([COURT,IRON_MIND].includes(parent) && !needsCourtSave({...profile,classFeaturesConfigured:true},parent)) {
      if (!count) continue;
      limit=0;
      warnings.splice(0,warnings.length,"Scegli un TS alternativo solo se sei già competente in Saggezza.");
    }
    if (parent===RANGER_STYLE || parent===revisedStyle || parent===SWORD_STYLE) for (const f of chosen) {
      const slug=f.id.slice(parent.length+1);
      const duplicate=[...enabled].some(id=>id!==f.id && id.endsWith("-stile-di-combattimento-"+slug))
        || profile.feats?.some?.(feat=>feat.id==="rudimenti-da-guerriero" && featChosenOptionIds(feat).includes(slug));
      if (duplicate) warnings.push(f.name+" già scelto. Seleziona un altro stile.");
    }
    if (parent===STYLE && enabled.has(TECHNIQUE)) {
      const picked=available.filter(f=>f.parentFeatureId===TECHNIQUE && enabled.has(f.id));
      if (picked.length!==1) warnings.push("Scegli una manovra per Tecnica Superiore.");
    }
    if (parent === DISCIPLINES) {
      for (const id of ids) {
        if (!id.startsWith(DISCIPLINES + "-") || enabled.has(id)) continue;
        const option = getClassFeatureDefinition(id);
        if (option?.minimumLevel > entry.level) warnings.push(option.name + " richiede il livello " + option.minimumLevel + " da Monaco.");
      }
    }
    if (parent === DISCIPLINES && entry.level < 6 && !enabled.has(DISCIPLINES + "-sintonia-elementale")) {
      warnings.push("Fino al 5° livello includi Sintonia Elementale.");
    }
    if (parent === INVOCATIONS) {
      const spells = invocationSpells(profile, enabled);
      for (const f of chosen) {
        const needed = invocationRequirement(f.id, enabled, spells);
        if (needed) warnings.push(f.name + " richiede " + needed + ".");
      }
    }
    result.set(parent, { count, limit, warnings });
  }
  return result;
}
