import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellcastingProgression, spellSlotMaximums } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { getSpellDefinition } from "./spells-srd.js";

import { EXTRA_PALADIN, extraPaladinSpells } from "./paladinOptions.js";
import { paladinSpells } from "./paladinSpellIds.js";
export { paladinSpells };

export function paladinSpellStatus(profile) {
  const build=profile?.characterBuild || [];
  const paladin=build.find(row=>row.classId==="paladino" && row.level>=2);
  if (!paladin) return null;
  const enabled=getEnabledClassFeatures(profile);
  if (!enabled.some(f=>f.id==="paladino-incantesimi")) return null;
  const list=enabled.some(f=>f.id===EXTRA_PALADIN) ? [...paladinSpells,...extraPaladinSpells] : paladinSpells;
  const shared=build.some(row=>row!==paladin && (spellcastingProgression(row) || row.classId==="warlock"));
  const maximum=Object.keys(spellSlotMaximums([paladin]).slots).length;
  const [{limit}]=spellPreparationClasses([paladin],profile.abilityModifiers);
  const spells=spellbookGroupsForProfile(profile).flatMap(group=>group.spells);
  const present=new Set(spells.map(s=>s.id));
  const choices=list.filter(id=>!present.has(id) && getSpellDefinition(id)?.level<=maximum);
  const ready=spells.filter(s=>s.level && s.prepared && !s.granted && !s.known);
  const pending=shared && ready.some(s=>!s.bookClass);
  const prepared=ready.filter(s=>!shared || s.bookClass==="paladino");
  const check=prepared.filter(s=>!s.manual);
  const outside=check.filter(s=>!list.includes(s.id)).map(s=>s.id);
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
