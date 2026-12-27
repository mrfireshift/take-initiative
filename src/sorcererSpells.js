import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { getSpellDefinition } from "./spells-srd.js";
import { clericSpells } from "./clericSpellList.js";
import { divineMagicGrant } from "./subclassSpellsCatalog.js";
import { sanitizeSpellbook } from "./spellbookCore.js";
import { DIVINE_MAGIC, EXTRA_SORCERER,extraSorcererSpells } from "./sorcererOptions.js";

// PHB 2014 and Xanathar, in spell level order.
export const sorcererSpells=Object.freeze([
  "acid-splash","phb2014-interdizione-alle-lame","chill-touch","xanathar-controllare-fiamme","xanathar-creare-falo",
  "dancing-lights","fire-bolt","phb2014-amicizia","xanathar-morsa-del-gelo","xanathar-folata",
  "xanathar-infestazione","light","mage-hand","mending","message",
  "minor-illusion","xanathar-modellare-terra","poison-spray","prestidigitation","ray-of-frost",
  "xanathar-modellare-acqua","shocking-grasp","xanathar-rombo-di-tuono","true-strike","xanathar-assorbire-elementi",
  "burning-hands","xanathar-catapulta","xanathar-dardo-di-caos","charm-person","phb2014-globo-cromatico",
  "color-spray","comprehend-languages","detect-magic","disguise-self","xanathar-scossa-tellurica",
  "expeditious-retreat","false-life","feather-fall","fog-cloud","xanathar-coltello-di-ghiaccio",
  "jump","mage-armor","magic-missile","phb2014-raggio-di-infermita","shield",
  "silent-image","sleep","thunderwave","phb2014-dardo-stregato","xanathar-vampa-di-aganazzar",
  "alter-self","blindness-deafness","blur","phb2014-nube-di-pugnali","phb2014-corona-di-follia",
  "darkness","darkvision","detect-thoughts","xanathar-soffio-del-drago","xanathar-diavoletto-di-polvere",
  "xanathar-vincolo-della-terra","enhance-ability","enlarge-reduce","gust-of-wind","hold-person",
  "invisibility","knock","levitate","xanathar-stretta-della-terra-di-maximilian","xanathar-aculeo-mentale",
  "mirror-image","misty-step","phb2014-allucinazione-di-forza","xanathar-pirotecnica","scorching-ray",
  "see-invisibility","xanathar-lama-dombra","shatter","xanathar-sciame-di-palle-di-neve-di-snilloc","spider-climb",
  "suggestion","xanathar-vento-di-interdizione","web","blink","xanathar-sonnellino",
  "clairvoyance","counterspell","daylight","dispel-magic","xanathar-nemici-in-abbondanza",
  "xanathar-eruzione-terrestre","fear","fireball","xanathar-frecce-infuocate","fly",
  "gaseous-form","haste","hypnotic-pattern","lightning-bolt","major-image",
  "xanathar-minuscole-meteore-di-melf","protection-from-energy","sleet-storm","slow","stinking-cloud",
  "xanathar-passo-del-tuono","xanathar-onda-di-marea","tongues","xanathar-muro-dacqua","water-breathing",
  "water-walk","banishment","blight","xanathar-charme-sui-mostri","confusion",
  "dimension-door","dominate-beast","greater-invisibility","ice-storm","polymorph",
  "xanathar-fulgore-nauseante","stoneskin","xanathar-sfera-della-tempesta","xanathar-sfera-al-vetriolo","wall-of-fire",
  "xanathar-sfera-acquea","animate-objects","cloudkill","cone-of-cold","xanathar-controllare-venti",
  "creation","dominate-person","xanathar-debilitazione","xanathar-passo-remoto","hold-monster",
  "xanathar-immolazione","insect-plague","seeming","xanathar-abilita-potenziata","xanathar-scossa-sinaptica",
  "telekinesis","teleportation-circle","xanathar-muro-di-luce","wall-of-stone","phb2014-portale-arcano",
  "chain-lightning","circle-of-death","disintegrate","eyebite","globe-of-invulnerability",
  "xanathar-investitura-della-fiamma","xanathar-investitura-del-ghiaccio","xanathar-investitura-della-pietra","xanathar-investitura-del-vento","mass-suggestion",
  "xanathar-prigione-mentale","move-earth","xanathar-disperdere","sunbeam","true-seeing",
  "xanathar-corona-di-stelle","delayed-blast-fireball","etherealness","finger-of-death","fire-storm",
  "plane-shift","xanathar-parola-del-potere-dolore","prismatic-spray","reverse-gravity","teleport",
  "xanathar-turbine","xanathar-orrido-avvizzimento-di-abi-dalzim","dominate-monster","earthquake","incendiary-cloud",
  "power-word-stun","sunburst","gate","xanathar-metamorfosi-di-massa","meteor-swarm",
  "power-word-kill","xanathar-urlo-psichico","time-stop","wish",
]);
const known=[0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15];

export function replaceDivineSpell(profile,spellId) {
  const grant=divineMagicGrant(profile);
  if (!grant?.canReplace(spellId) || !sorcererSpellStatus(profile)?.choices.includes(spellId)) return null;
  const book=sanitizeSpellbook(profile.spellbook);
  const {affinity,original,spellId:old}=grant;
  const origin=book.classBySpell?.[old];
  // An imported grant can also be listed as known. Leave another caster's copy alone.
  if (!book.manualIds?.includes(old) && (origin==="stregone" || (!origin && spellbookCasters(profile.characterBuild).length===1)))
    book.spellIds=book.spellIds.filter(id=>id!==old);
  return sanitizeSpellbook({...book,divineMagic:spellId===original ? null : {affinity,spellId}});
}

export function sorcererSpellStatus(profile) {
  const build=profile?.characterBuild || [];
  const level=build.find(c=>c.classId==="stregone")?.level;
  if (!known[level]) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  if (!enabled.has("stregone-incantesimi")) return null;
  const base=enabled.has(EXTRA_SORCERER) ? [...sorcererSpells,...extraSorcererSpells] : sorcererSpells;
  const list=enabled.has(DIVINE_MAGIC) ? [...new Set([...base,...clericSpells])] : base;
  const maximum=Math.min(9,Math.ceil(level/2));
  const shared=spellbookCasters(build).length>1;
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const assigned=spells.filter(s=>!s.granted && !s.manual && (!shared || s.bookClass==="stregone"));
  const count=assigned.filter(s=>s.level>0).length;
  const cantrips=assigned.filter(s=>s.level===0).length;
  const cantripLimit=level>=10?6:level>=4?5:4;
  const limit=known[level];
  const choices=list.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const outside=assigned.filter(s=>!list.includes(s.id)).map(s=>s.id);
  const tooHigh=assigned.filter(s=>s.level>maximum).map(s=>s.id);
  const names=ids=>ids.map(id=>getSpellDefinition(id).displayName).join(", ");
  const warnings=[];
  if (count>limit) warnings.push("Troppi incantesimi conosciuti da Stregone.");
  if (cantrips>cantripLimit) warnings.push("Troppi trucchetti da Stregone.");
  if (outside.length) warnings.push("Fuori lista dello Stregone · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello dello Stregone · "+names(tooHigh)+".");
  return {count,limit,maximum,choices,cantrips,cantripLimit,tooHigh,outside,warnings,summary:warnings.join(" ")};
}
