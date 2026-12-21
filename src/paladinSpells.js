import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellcastingProgression, spellSlotMaximums } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { getSpellDefinition } from "./spells-srd.js";

export const paladinSpells=Object.freeze([
  // 1°
  "bless","xanathar-cerimonia","command",
  "phb2014-duello-obbligato","cure-wounds","detect-evil-and-good",
  "detect-magic","detect-poison-and-disease","divine-favor",
  "heroism","protection-from-evil-and-good","purify-food-and-drink",
  "phb2014-punizione-incandescente","shield-of-faith","phb2014-punizione-tonante",
  "phb2014-punizione-collerica",
  // 2°
  "aid","branding-smite","find-steed",
  "lesser-restoration","locate-object","magic-weapon",
  "protection-from-poison","zone-of-truth",
  // 3°
  "phb2014-aura-di-vitalita","phb2014-punizione-accecante","create-food-and-water",
  "legacy-crusaders-mantle","daylight","dispel-magic",
  "phb2014-arma-elementale","magic-circle","remove-curse",
  "revivify",
  // 4°
  "phb2014-aura-di-vita","phb2014-aura-di-purezza","banishment",
  "death-ward","xanathar-trova-cavalcatura-superiore","locate-creature",
  "phb2014-punizione-demoralizzante",
  // 5°
  "phb2014-punizione-esiliante","phb2014-cerchio-di-potere","phb2014-onda-distruttiva",
  "dispel-evil-and-good","geas","xanathar-arma-sacra",
  "raise-dead",
]);

export function paladinSpellStatus(profile) {
  const build=profile?.characterBuild || [];
  const paladin=build.find(row=>row.classId==="paladino" && row.level>=2);
  if (!paladin || !getEnabledClassFeatures(profile).some(f=>f.id==="paladino-incantesimi")) return null;
  const shared=build.some(row=>row!==paladin && (spellcastingProgression(row) || row.classId==="warlock"));
  const maximum=Object.keys(spellSlotMaximums([paladin]).slots).length;
  const [{limit}]=spellPreparationClasses([paladin],profile.abilityModifiers);
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const choices=paladinSpells.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const ready=spells.filter(s=>s.level && s.prepared && !s.granted && !s.known);
  const pending=shared && ready.some(s=>!s.bookClass);
  const prepared=ready.filter(s=>!shared || s.bookClass==="paladino");
  const check=prepared.filter(s=>!s.manual);
  const outside=check.filter(s=>!paladinSpells.includes(s.id)).map(s=>s.id);
  const tooHigh=check.filter(s=>s.level>maximum).map(s=>s.id);
  const count=prepared.length;
  const warnings=[];
  const names=ids=>ids.map(id=>getSpellDefinition(id).displayName).join(", ");
  if (pending) warnings.push("Libro condiviso. Assegna una classe ai preparati ancora da attribuire.");
  if (limit!==null && count>limit) warnings.push("Superato il limite di preparazione.");
  if (outside.length) warnings.push("Fuori lista del Paladino · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello del Paladino · "+names(tooHigh)+".");
  const summary="Paladino · "+count+"/"+(limit??"?")+" preparati fino al "+maximum+
    "°. Gli incantesimi del giuramento sono sempre pronti e non contano nel limite. "+
    "Puoi cambiare la preparazione dopo un riposo lungo. "+warnings.join(" ");
  return {count,limit,maximum,shared,choices,tooHigh,outside,warnings,summary};
}
