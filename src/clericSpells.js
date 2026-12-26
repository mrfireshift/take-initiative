import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { ACOLYTE, natureCantrip } from "./clericNature.js";
import { druidCantrips } from "./rangerOptions.js";
import { clericCantrips } from "./paladinOptions.js";
import { EXTRA_CLERIC,extraClericSpells } from "./clericOptions.js";

// PHB 2014 and Xanathar. The same cantrip list is used for Blessed Warrior.
export const clericSpells=Object.freeze([
  ...clericCantrips,
  "bane","bless","xanathar-cerimonia","command",
  "create-or-destroy-water","cure-wounds","detect-evil-and-good","detect-magic",
  "detect-poison-and-disease","guiding-bolt","healing-word","inflict-wounds",
  "protection-from-evil-and-good","purify-food-and-drink","sanctuary","shield-of-faith",
  "aid","augury","blindness-deafness","calm-emotions",
  "continual-flame","enhance-ability","find-traps","gentle-repose",
  "hold-person","lesser-restoration","locate-object","prayer-of-healing",
  "protection-from-poison","silence","spiritual-weapon","warding-bond",
  "zone-of-truth","animate-dead","beacon-of-hope","bestow-curse",
  "clairvoyance","create-food-and-water","daylight","dispel-magic",
  "phb2014-morte-apparente","glyph-of-warding","xanathar-trasferimento-di-vita","magic-circle",
  "mass-healing-word","meld-into-stone","protection-from-energy","remove-curse",
  "revivify","sending","speak-with-dead","spirit-guardians",
  "tongues","water-walk","banishment","control-water",
  "death-ward","divination","freedom-of-movement","guardian-of-faith",
  "locate-creature","stone-shape","commune","contagion",
  "xanathar-alba","dispel-evil-and-good","flame-strike","geas",
  "greater-restoration","hallow","xanathar-arma-sacra","insect-plague",
  "legend-lore","mass-cure-wounds","planar-binding","raise-dead",
  "scrying","blade-barrier","create-undead","find-the-path",
  "forbiddance","harm","heal","heroes-feast",
  "planar-ally","true-seeing","word-of-recall","conjure-celestial",
  "divine-word","etherealness","fire-storm","plane-shift",
  "regenerate","resurrection","symbol","xanathar-tempio-degli-dei",
  "antimagic-field","control-weather","earthquake","holy-aura",
  "astral-projection","gate","mass-heal","true-resurrection",
]);

export function clericSpellStatus(profile) {
  const build=profile?.characterBuild || [];
  const cleric=spellPreparationClasses(build,profile?.abilityModifiers).find(c=>c.classId==="chierico");
  if (!cleric) return null;
  const enabled=getEnabledClassFeatures(profile);
  if (!enabled.some(f=>f.id==="chierico-incantesimi")) return null;
  const list=enabled.some(f=>f.id===EXTRA_CLERIC) ? [...clericSpells,...extraClericSpells] : clericSpells;
  const maximum=Math.min(9,Math.ceil(cleric.level/2));
  const shared=spellbookCasters(build).length>1;
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const assigned=spells.filter(s=>!s.granted && !s.known && s.prepared && (!shared || s.bookClass==="chierico"));
  const count=assigned.filter(s=>s.level>0).length;
  const check=assigned.filter(s=>!s.manual);
  const acolyte=enabled.some(f=>f.id===ACOLYTE);
  const known=check.filter(s=>s.level===0).map(s=>s.id);
  const extra=acolyte && natureCantrip(known);
  const available=acolyte && (!extra || list.includes(extra)) ? [...new Set([...list,...druidCantrips])] : list;
  const choices=available.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const cantrips=known.length-(extra?1:0);
  const outside=check.filter(s=>s.id!==extra && !list.includes(s.id)).map(s=>s.id);
  const tooHigh=check.filter(s=>s.level>maximum).map(s=>s.id);
  const warnings=[];
  const names=ids=>ids.map(id=>getSpellDefinition(id).displayName).join(", ");
  if (cleric.limit!==null && count>cleric.limit) warnings.push("Troppi incantesimi preparati da Chierico.");
  if (cantrips>(cleric.level>=10?5:cleric.level>=4?4:3)) warnings.push("Troppi trucchetti da Chierico.");
  if (outside.length) warnings.push("Fuori lista del Chierico · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello del Chierico · "+names(tooHigh)+".");
  return {count,limit:cleric.limit,maximum,choices,cantrips,tooHigh,outside,warnings,summary:warnings.join(" ")};
}
