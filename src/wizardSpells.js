import { getSpellDefinition } from "./spells-srd.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellbookGroupsForProfile, wizardSchoolBook } from "./spellbookCatalog.js";
import { wizardOptions, extraWizardSpells } from "./wizardSpellList.js";
import { sanitizeSpellbook } from "./spellbookCore.js";
import { wizardBookChoice } from "./wizardSpellUse.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { magicSchool } from "./barbarianWild.js";
import { featSpellcastingAbility } from "./featCatalog.js";
import { otherMinorIllusion } from "./subclassSpellsCatalog.js";
import { IMPROVED_ILLUSION, EMPOWERED_EVOCATION, EXTRA_WIZARD, WIZARD_FORMULAS } from "./wizardOptions.js";

export { extraWizardSpells };

// The shared list for Eldritch Knights and Arcane Tricksters already includes
// the optional entries through level four. Keep their choices unchanged.
export const wizardSpells=Object.freeze([
  ...wizardOptions.filter(id=>!extraWizardSpells.includes(id)),
  // Livello 5
  "animate-objects","arcane-hand","cloudkill","cone-of-cold",
  "conjure-elemental","contact-other-plane","creation","dominate-person",
  "dream","geas","hold-monster","legend-lore",
  "mislead","modify-memory","passwall","planar-binding",
  "telepathic-bond","scrying","seeming","telekinesis",
  "teleportation-circle","wall-of-force","wall-of-stone","xanathar-abilita-potenziata",
  "xanathar-alba","xanathar-colpo-del-vento-dacciaio","xanathar-controllare-venti","xanathar-danza-macabra",
  "xanathar-debilitazione","xanathar-flusso-di-energia-negativa","xanathar-immolazione","xanathar-muro-di-luce",
  "xanathar-passo-remoto","xanathar-richiamo-infernale","xanathar-scossa-sinaptica","xanathar-trasmutare-roccia",
  // Livello 6
  "chain-lightning","circle-of-death","contingency","create-undead",
  "disintegrate","eyebite","flesh-to-stone","freezing-sphere",
  "globe-of-invulnerability","guards-and-wards","instant-summons","irresistible-dance",
  "magic-jar","mass-suggestion","move-earth","phb2014-portale-arcano",
  "programmed-illusion","sunbeam","true-seeing","wall-of-ice",
  "xanathar-creare-omuncolo","xanathar-disperdere","xanathar-gabbia-dellanima","xanathar-investitura-del-ghiaccio",
  "xanathar-investitura-del-vento","xanathar-investitura-della-fiamma","xanathar-investitura-della-pietra","xanathar-prigione-mentale",
  "xanathar-trasformazione-di-tenser",
  // Livello 7
  "arcane-sword","delayed-blast-fireball","etherealness","finger-of-death",
  "forcecage","magnificent-mansion","mirage-arcane","plane-shift",
  "prismatic-spray","project-image","reverse-gravity","sequester",
  "simulacrum","symbol","teleport","xanathar-corona-di-stelle",
  "xanathar-parola-del-potere-dolore","xanathar-turbine",
  // Livello 8
  "antimagic-field","antipathy-sympathy","clone","control-weather",
  "demiplane","dominate-monster","feeblemind","incendiary-cloud",
  "maze","mind-blank","phb2014-telepatia","power-word-stun",
  "sunburst","xanathar-drago-illusorio","xanathar-fortezza-possente","xanathar-orrido-avvizzimento-di-abi-dalzim",
  "xanathar-oscurita-della-follia",
  // Livello 9
  "astral-projection","foresight","gate","imprisonment",
  "meteor-swarm","power-word-kill","prismatic-wall","shapechange",
  "time-stop","true-polymorph","weird","wish",
  "xanathar-invulnerabilita","xanathar-metamorfosi-di-massa","xanathar-urlo-psichico",
]);

// Use the book's explicit origin before inferring it from a single spellcasting class.
export function empoweredEvocation(card,id,otherSource=false) {
  if (!id || !card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-invocazione" && c.level>=10) ||
      (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(EMPOWERED_EVOCATION))) return null;
  const source=wizardOrigin(card,id,otherSource);
  if (!source || magicSchool(getSpellDefinition(id))!=="Invocazione") return null;
  const int=abilityModifier(card.abilityModifiers,"int");
  return {bonus:int===null ? null : Math.max(1,int),uncertain:source.uncertain};
}

export function wizardOrigin(card,id,otherSource=false) {
  const book=card.spellbook,origin=book?.classBySpell?.[id];
  if (origin && origin!=="mago" || !origin && (otherSource || book?.pact?.cantrips?.includes(id) || featSpellcastingAbility(card,id))) return null;
  if (!wizardSpells.includes(id) && !(extraWizardSpells.includes(id) && card.enabledClassFeatureIds?.includes(EXTRA_WIZARD))) return null;
  return {uncertain:!origin && spellbookCasters(card.characterBuild).length>1};
}

export function wizardSpellStatus(profile) {
  const build=profile?.characterBuild;
  const wizard=spellPreparationClasses(build,profile?.abilityModifiers).find(c=>c.classId==="mago");
  if (!wizard) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  if (!enabled.has("mago-incantesimi")) return null;
  const list=enabled.has(EXTRA_WIZARD) ? [...wizardSpells,...extraWizardSpells] : wizardSpells;
  const maximum=Math.min(9,Math.ceil(wizard.level/2));
  const shared=spellbookCasters(build).length>1;
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const assigned=spells.filter(s=>!s.manual && !s.granted && (!shared || s.bookClass==="mago"));
  const cantrips=assigned.filter(s=>s.level===0).length;
  const extraCantrip=enabled.has(IMPROVED_ILLUSION) && otherMinorIllusion(profile,enabled);
  const cantripLimit=(wizard.level>=10?5:wizard.level>=4?4:3)+(extraCantrip?1:0);
  const choices=list.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const outside=assigned.filter(s=>!list.includes(s.id)).map(s=>s.id);
  const tooHigh=assigned.filter(s=>s.level>maximum).map(s=>s.id);
  const names=ids=>ids.map(id=>getSpellDefinition(id)?.displayName || id).join(", ");
  const warnings=[];
  if (cantrips>cantripLimit) warnings.push("Troppi trucchetti da Mago.");
  if (outside.length) warnings.push("Fuori lista del Mago · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello del Mago · "+names(tooHigh)+".");
  return {limit:wizard.limit,maximum,choices,cantrips,cantripLimit,tooHigh,outside,warnings,summary:warnings.join(" ")};
}

export function wizardBookFields(profile) {
  profile={...profile,spellbook:wizardSchoolBook(profile)};
  const spells=spellbookGroupsForProfile(profile).flatMap(g=>g.spells)
    .filter(s=>!s.granted && wizardBookChoice(profile,s.id,s.level));
  const fields=[];
  for (const key of ["mastery","signature"]) for (const n of [1,2]) {
    const pair=profile.spellbook?.[key];
    const level=key==="mastery"?n:3;
    const options=spells.filter(s=>s.level===level && (level!==3 || s.id!==pair?.[3-n]));
    if (!options.length) continue;
    const label=level===3?"Personale "+n:"Maestria "+level+"°";
    fields.push({key,n,label,options,value:options.some(s=>s.id===pair?.[n])?pair[n]:""});
  }
  return fields;
}

export function wizardFormulas(profile) {
  if (!getEnabledClassFeatures(profile).some(f=>f.id===WIZARD_FORMULAS)) return null;
  const status=wizardSpellStatus(profile);
  if (!status) return null;
  const casterCount=spellbookCasters(profile.characterBuild).length;
  const origins=profile.spellbook?.classBySpell;
  const from=spellbookGroupsForProfile(profile).flatMap(g=>g.spells)
    .filter(s=>s.level===0 && !s.granted && !s.manual &&
      (s.bookClass==="mago" || (casterCount===1 && !origins?.[s.id])))
    .map(s=>s.id);
  const to=status.choices.filter(id=>getSpellDefinition(id).level===0);
  return from.length && to.length ? {from,to} : null;
}

export function changeWizardCantrip(profile,from,to) {
  const options=wizardFormulas(profile);
  if (!options?.from.includes(from) || !options.to.includes(to)) return null;
  const book=sanitizeSpellbook(profile.spellbook);
  const replace=id=>id===from?to:id;
  return sanitizeSpellbook({...book,spellIds:book.spellIds.map(replace),pinnedIds:book.pinnedIds.map(replace),
    classBySpell:{...book.classBySpell,[to]:"mago"}});
}
