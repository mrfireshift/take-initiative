// The spells a subclass gives (PHB 2014 and supplements): domain, circle and oath spells, the spells of the
// rangers' and sorcerers' subclasses. They are always prepared, or always known, and never count against the
// number of spells the character prepares or knows. A warlock's patron only widens the list the warlock chooses
// from: its spells are suggestions, never added by themselves. Derived from the class build on every read: the
// spellbook never stores them.
import { BLESSED, blessedCantrips } from "./paladinOptions.js";
import { clericSpells } from "./clericSpellList.js";
import { SHADOW_EYES, DIVINE_MAGIC, divineAffinitySpells } from "./sorcererOptions.js";
import { STAR_MAP } from "./druidOptions.js";
import { DRUIDIC_WARRIOR, druidicChoices } from "./rangerOptions.js";
import { getAdditionalSubclassSpellEntries, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { warlockSpellOptions } from "./warlockOptions.js";
import { getSpellDefinition } from "./spells-srd.js";
import { spellSlotMaximums } from "./spellSlotCore.js";

// The names of the class tables that the spell catalog writes another way.
const SUBCLASS_SPELL_ALIASES = Object.freeze({
  "Crescita di Spuntoni": "spike-growth",
  "Sfera Elastica di Otiluke": "resilient-sphere",
  "Legame Telepatico di Rary": "telepathic-bond",
  "Tocco Vampirico": "vampiric-touch",
  "Guscio Antivita": "antilife-shell",
  "Potenziare Caratteristica": "enhance-ability",
  "Tentacoli Neri di Evard": "black-tentacles",
  "Risata Incontenibile di Tasha": "hideous-laughter",
  "Evoca Elementale (solo acqua)": "tasha-evoca-elementale",
  "Mano di Bigby (come tentacolo)": "arcane-hand",
});

const GRANTING_CLASSES = new Set(["chierico", "druido", "paladino", "ranger", "ranger-revised", "stregone"]);
const SUGGESTING_CLASSES = new Set(["warlock"]);

export function subclassSpellId(name) {
  const alias = SUBCLASS_SPELL_ALIASES[String(name || "").trim()];
  return alias || getSpellDefinition(name)?.id || "";
}

function subclassSpells(profile, classes) {
  const spells = [];
  for (const entry of Array.isArray(profile?.characterBuild) ? profile.characterBuild : []) {
    const classId = String(entry?.classId || "").trim();
    if (!classes.has(classId)) continue;
    const { subclass, entries } = getAdditionalSubclassSpellEntries(profile, classId);
    for (const spell of entries) {
      const spellId = subclassSpellId(spell.name);
      if (!spellId || spells.some((known) => known.spellId === spellId)) continue;
      const restriction = spell.name === "Evoca Elementale (solo acqua)" ? "solo acqua" : "";
      spells.push({ spellId, classId, source: subclass?.name || "", classLevel: spell.level,
        ...(restriction ? { restriction } : {}) });
    }
  }
  return spells;
}

// A cleric spell learnt in place of the affinity spell still belongs to the sorcerer.
export function divineMagicGrant(profile) {
  const level=profile?.characterBuild?.find?.(c=>c.classId==="stregone" && c.subclassId==="stregone-anima-divina")?.level;
  if (!level) return null;
  const features=getEnabledClassFeatures(profile);
  const selected=features.find(f=>f.parentFeatureId===DIVINE_MAGIC);
  const affinity=selected?.id.slice(DIVINE_MAGIC.length+1);
  const original=divineAffinitySpells[affinity];
  if (!original || !features.some(f=>f.id===DIVINE_MAGIC)) return null;
  const choice=profile.spellbook?.divineMagic;
  const canReplace=id=>{
    if (level<2 || !clericSpells.includes(id)) return false;
    const spellLevel=getSpellDefinition(id)?.level;
    return spellLevel>0 && spellLevel<=Math.min(9,Math.ceil(level/2));
  };
  const spellId=choice?.affinity===affinity && canReplace(choice.spellId) ? choice.spellId : original;
  return {spellId,affinity,original,canReplace,source:"Magia Divina · "+selected.name};
}

// The spells the subclasses of the build give for good, up to the class level reached:
// [{ spellId, classId, source, classLevel }].
export function subclassGrantedSpells(profile) {
  const spells=subclassSpells(profile, GRANTING_CLASSES);
  if (profile?.characterBuild?.some?.(c=>c.classId==="stregone" && c.subclassId==="stregone-magia-delle-ombre" && c.level>=3)
      && !spells.some(s=>s.spellId==="darkness") && getEnabledClassFeatures(profile).some(f=>f.id===SHADOW_EYES))
    spells.push({spellId:"darkness",classId:"stregone",source:"Occhi dell’Oscuro",classLevel:3});
  const divine=divineMagicGrant(profile);
  if (divine && !spells.some(s=>s.spellId===divine.spellId))
    spells.push({spellId:divine.spellId,classId:"stregone",source:divine.source,classLevel:1});
  if (profile?.characterBuild?.some?.(c=>c.subclassId==="druido-circolo-delle-stelle")) {
    const map=getEnabledClassFeatures(profile).find(f=>f.id===STAR_MAP);
    if (map) for (const spellId of ["guidance","guiding-bolt"]) {
      if (!spells.some(s=>s.spellId===spellId))
        spells.push({spellId,classId:"druido",source:map.name,classLevel:map.minimumLevel});
    }
  }
  if (profile?.characterBuild?.some?.(c=>c.classId==="ranger" && c.level>=3)) {
    for (const f of getEnabledClassFeatures(profile)) {
      if (!f.innateSpell?.rangerFreeCast || spells.some(s=>s.spellId===f.innateSpell.spellId)) continue;
      spells.push({spellId:f.innateSpell.spellId,classId:"ranger",source:f.innateSpell.rangerFreeCast,classLevel:f.minimumLevel});
    }
  }
  if (profile?.blessedCantrips?.length && getEnabledClassFeatures(profile).some(f=>f.id===BLESSED)) {
    for (const spellId of blessedCantrips(profile.blessedCantrips))
      if (!spells.some(s=>s.spellId===spellId)) spells.push({spellId,classId:"paladino",source:"Guerriero Benedetto",classLevel:2});
  }
  if (profile?.rangerTraining?.cantrips && getEnabledClassFeatures(profile).some(f=>f.id===DRUIDIC_WARRIOR)) {
    for (const spellId of druidicChoices(profile.rangerTraining))
      if (!spells.some(s=>s.spellId===spellId)) spells.push({spellId,classId:"ranger",source:"Guerriero Druidico",classLevel:2});
  }
  if (profile?.characterBuild?.some?.(row=>row.classId==="guerriero" || ["chierico-dominio-della-luce","chierico-dominio-della-tomba"].includes(row.subclassId))) {
    for (const feature of getEnabledClassFeatures(profile)) {
      if (feature.grantedCantrip && !spells.some(s=>s.spellId===feature.grantedCantrip))
        spells.push({spellId:feature.grantedCantrip,classId:feature.classId,source:feature.classId==="chierico"?(feature.grantedCantrip==="light"?"Dominio della Luce":"Dominio della Tomba"):"Arciere Arcano",classLevel:feature.minimumLevel});
    }
  }
  return spells;
}

// The spells a warlock's patron adds to the list the warlock chooses from. Their table goes by spell level, not
// by class level: only those the warlock can cast with its Pact Magic slots.
export function subclassSuggestedSpells(profile) {
  const pactLevel = spellSlotMaximums(profile?.characterBuild).pact?.level || 0;
  const spells = subclassSpells(profile, SUGGESTING_CLASSES)
    .filter((spell) => (getSpellDefinition(spell.spellId)?.level ?? 99) <= pactLevel);
  const warlock = profile?.characterBuild?.find?.(entry => entry.classId === "warlock");
  if (!warlock || !pactLevel) return spells;
  for (const { spellId, source } of warlockSpellOptions(getEnabledClassFeatures(profile), warlock.subclassId)) {
    const level = getSpellDefinition(spellId)?.level;
    if (!Number.isInteger(level) || spells.some(s => s.spellId === spellId)) continue;
    const minimum = Math.max(1, 2 * level - 1);
    if (warlock.level >= minimum) spells.push({ spellId, source, classId: "warlock", classLevel: minimum });
  }
  return spells;
}
