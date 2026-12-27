import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { druidCantrips } from "./rangerOptions.js";
import { EXTRA_DRUID,extraDruidSpells,LAND_CANTRIP } from "./druidOptions.js";

// PHB 2014 and Xanathar. The cantrips are also used by Druidic Warrior and Acolyte of Nature.
export const druidSpells=Object.freeze([
  ...druidCantrips,
  "xanathar-assorbire-elementi","animal-friendship","xanathar-legame-con-le-bestie","charm-person",
  "create-or-destroy-water","cure-wounds","detect-magic","detect-poison-and-disease",
  "xanathar-scossa-tellurica","entangle","faerie-fire","fog-cloud",
  "goodberry","healing-word","xanathar-coltello-di-ghiaccio","jump",
  "longstrider","purify-food-and-drink","xanathar-trabocchetto","speak-with-animals",
  "thunderwave","animal-messenger","barkskin","phb2014-percezione-delle-bestie",
  "darkvision","xanathar-diavoletto-di-polvere","xanathar-vincolo-della-terra","enhance-ability",
  "find-traps","flame-blade","flaming-sphere","gust-of-wind",
  "xanathar-spirito-guaritore","heat-metal","hold-person","lesser-restoration",
  "locate-animals-or-plants","locate-object","moonbeam","pass-without-trace",
  "protection-from-poison","xanathar-scritta-celeste","spike-growth","xanathar-vento-di-interdizione",
  "call-lightning","conjure-animals","daylight","dispel-magic",
  "xanathar-eruzione-terrestre","phb2014-morte-apparente","xanathar-frecce-infuocate","meld-into-stone",
  "plant-growth","protection-from-energy","sleet-storm","speak-with-plants",
  "xanathar-onda-di-marea","xanathar-muro-dacqua","water-breathing","water-walk",
  "wind-wall","blight","xanathar-charme-sui-mostri","confusion",
  "conjure-minor-elementals","conjure-woodland-beings","control-water","dominate-beast",
  "xanathar-anatema-elementale","freedom-of-movement","giant-insect","phb2014-rampicante-afferrante",
  "xanathar-guardiano-della-natura","hallucinatory-terrain","ice-storm","locate-creature",
  "polymorph","stone-shape","stoneskin","wall-of-fire",
  "xanathar-sfera-acquea","antilife-shell","awaken","commune-with-nature",
  "conjure-elemental","contagion","xanathar-controllare-venti","geas",
  "greater-restoration","insect-plague","xanathar-maelstrom","mass-cure-wounds",
  "planar-binding","reincarnate","scrying","xanathar-trasmutare-roccia",
  "tree-stride","wall-of-stone","xanathar-collera-della-natura","xanathar-ossa-della-terra",
  "conjure-fey","xanathar-boschetto-druidico","find-the-path","heal",
  "heroes-feast","xanathar-investitura-della-fiamma","xanathar-investitura-del-ghiaccio","xanathar-investitura-della-pietra",
  "xanathar-investitura-del-vento","move-earth","xanathar-interdizione-primordiale","sunbeam",
  "transport-via-plants","wall-of-thorns","wind-walk","fire-storm",
  "mirage-arcane","plane-shift","regenerate","reverse-gravity",
  "xanathar-turbine","animal-shapes","antipathy-sympathy","control-weather",
  "earthquake","feeblemind","sunburst","phb2014-tsunami",
  "foresight","shapechange","storm-of-vengeance","true-resurrection",
]);

export function druidSpellStatus(profile) {
  const build=profile?.characterBuild || [];
  const druid=spellPreparationClasses(build,profile?.abilityModifiers).find(c=>c.classId==="druido");
  if (!druid) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  if (!enabled.has("druido-incantesimi")) return null;
  const list=enabled.has(EXTRA_DRUID) ? [...druidSpells,...extraDruidSpells] : druidSpells;
  const maximum=Math.min(9,Math.ceil(druid.level/2));
  const shared=spellbookCasters(build).length>1;
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const assigned=spells.filter(s=>!s.granted && !s.known && s.prepared && (!shared || s.bookClass==="druido"));
  const count=assigned.filter(s=>s.level>0).length;
  const check=assigned.filter(s=>!s.manual);
  const cantrips=check.filter(s=>s.level===0).length;
  const cantripLimit=(druid.level>=10?4:druid.level>=4?3:2)+(enabled.has(LAND_CANTRIP)?1:0);
  const choices=list.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const outside=check.filter(s=>!list.includes(s.id)).map(s=>s.id);
  const tooHigh=check.filter(s=>s.level>maximum).map(s=>s.id);
  const names=ids=>ids.map(id=>getSpellDefinition(id).displayName).join(", ");
  const warnings=[];
  if (druid.limit!==null && count>druid.limit) warnings.push("Troppi incantesimi preparati da Druido.");
  if (cantrips>cantripLimit) warnings.push("Troppi trucchetti da Druido.");
  if (outside.length) warnings.push("Fuori lista del Druido · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello del Druido · "+names(tooHigh)+".");
  return {count,limit:druid.limit,maximum,choices,cantrips,cantripLimit,tooHigh,outside,warnings,summary:warnings.join(" ")};
}
