import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { spellPreparationClasses } from "./spellPreparationCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { ACOLYTE, natureCantrip } from "./clericNature.js";
import { druidCantrips } from "./rangerOptions.js";
import { clericSpells } from "./clericSpellList.js";
import { EXTRA_CLERIC,extraClericSpells } from "./clericOptions.js";

export { clericSpells };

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
