import { activeTransformation } from "./transformationFormsCore.js";
import { druidSpells } from "./druidSpells.js";
import { THOUSAND_FORMS,EXTRA_DRUID,extraDruidSpells } from "./druidOptions.js";
import { subclassGrantedSpells } from "./subclassSpellsCatalog.js";

// Mechanical flags only. The SRD component strings are not in the runtime book.
// The test checks the flags against the source catalogs, including the circle spells.
const material=new Set([
  "mending","resistance","shillelagh","phb2014-frusta-di-spine",
  "xanathar-infestazione","animal-friendship","xanathar-legame-con-le-bestie","create-or-destroy-water",
  "detect-poison-and-disease","goodberry","xanathar-coltello-di-ghiaccio","jump",
  "longstrider","animal-messenger","barkskin","darkvision",
  "xanathar-diavoletto-di-polvere","enhance-ability","flame-blade","flaming-sphere",
  "gust-of-wind","heat-metal","hold-person","locate-animals-or-plants",
  "locate-object","moonbeam","pass-without-trace","spike-growth",
  "xanathar-eruzione-terrestre","phb2014-morte-apparente","sleet-storm","xanathar-onda-di-marea",
  "xanathar-muro-dacqua","water-breathing","water-walk","wind-wall",
  "confusion","conjure-woodland-beings","control-water","freedom-of-movement",
  "hallucinatory-terrain","ice-storm","locate-creature","polymorph",
  "stone-shape","wall-of-fire","xanathar-sfera-acquea","conjure-elemental",
  "insect-plague","xanathar-maelstrom","xanathar-trasmutare-roccia","wall-of-stone",
  "move-earth","sunbeam","wall-of-thorns","wind-walk",
  "regenerate","reverse-gravity","xanathar-turbine","antipathy-sympathy",
  "control-weather","earthquake","feeblemind","sunburst",
  "foresight","enlarge-reduce","fire-shield","cone-of-cold",
  "flesh-to-stone","flame-strike","slow","spider-climb",
  "lightning-bolt","passwall","darkness","acid-arrow",
  "stinking-cloud","invisibility","haste","dream",
  "web","gaseous-form","gentle-repose","animate-dead",
]);
const costlyOrConsumed=new Set([
  "xanathar-trabocchetto","stoneskin","awaken","greater-restoration",
  "planar-binding","reincarnate","scrying","xanathar-boschetto-druidico",
  "find-the-path","heroes-feast","plane-shift","shapechange",
  "true-resurrection","protection-from-evil-and-good","augury","continual-flame",
  "tasha-evocare-bestia","revivify","tasha-evoca-folletto","divination",
  "tasha-evoca-elementale","symbol",
]);

export function beastSpells(profile,level) {
  const has=id=>!profile?.classFeaturesConfigured || profile.enabledClassFeatureIds?.includes(id);
  if (level<18 || !has("druido-incantesimi-bestiali")) return ()=>"In Forma Selvatica non puoi lanciare incantesimi.";
  const archdruid=level>=20 && has("druido-arcidruido");
  const extra=profile?.classFeaturesConfigured && has(EXTRA_DRUID);
  const known=new Set(subclassGrantedSpells(profile).filter(g=>g.classId==="druido").map(g=>g.spellId));
  if (has(THOUSAND_FORMS) && profile?.characterBuild?.some(c=>c.classId==="druido" && c.subclassId==="druido-circolo-della-luna" && c.level>=14))
    known.add("alter-self");
  return id=>{
    const origin=profile?.spellbook?.classBySpell?.[id];
    if (!known.has(id) && (origin && origin!=="druido" || !druidSpells.includes(id) && !(extra && extraDruidSpells.includes(id))))
      return "Incantesimi Bestiali permette solo incantesimi da Druido.";
    if (costlyOrConsumed.has(id) || !archdruid && material.has(id))
      return "In Forma Selvatica non puoi fornire le componenti materiali di questo incantesimo.";
    return "";
  };
}

export function wildCastBlock(meta,id) {
  if (!id || !meta?.conditions) return "";
  const kind=activeTransformation(meta)?.template.kind;
  if (kind!=="wild-shape" && kind!=="elemental-wild-shape") return "";
  const card=meta.initiativeCard;
  const level=card?.characterBuild?.find?.(c=>c.classId==="druido")?.level || 0;
  return beastSpells(card,level)(id);
}
