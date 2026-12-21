import { getSpellDefinition } from "./spells-srd.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellcastingProgression, spellbookCasters, spellSlotMaximums } from "./spellSlotCore.js";
import { subclassGrantedSpells } from "./subclassSpellsCatalog.js";
import { DRUIDIC_FOCUS } from "./rangerOptions.js";
import { ADDITIONAL, extraRangerSpells, rangerSpells } from "./rangerSpellOptions.js";

export function rangerSpellStatus(profile) {
  const build=profile.characterBuild || [];
  const ranger=build.find(row=>row.classId==="ranger" && row.level>=2);
  if (!ranger) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  if (!enabled.has("ranger-incantesimi")) return null;
  const shared=build.some(row=>row!==ranger && (spellcastingProgression(row) || row.classId==="warlock"));
  const limit=1+Math.ceil(ranger.level/2);
  const maximum=Object.keys(spellSlotMaximums([ranger]).slots).length;
  const allowed=new Set(rangerSpells);
  if (enabled.has(ADDITIONAL)) for (const id of extraRangerSpells) allowed.add(id);
  const book=profile.spellbook || {};
  const granted=new Set(subclassGrantedSpells(profile).map(s=>s.spellId));
  const saved=new Set(book.spellIds || []);
  const casters=spellbookCasters(build);
  const assigned=id=>casters.includes(book.classBySpell?.[id]);
  const known=[...saved].filter(id=>!assigned(id) || book.classBySpell[id]==="ranger").filter(id=>!granted.has(id) && !book.manualIds?.includes(id) && getSpellDefinition(id)?.level>0);
  const outside=known.filter(id=>!allowed.has(id));
  const tooHigh=known.filter(id=>getSpellDefinition(id).level>maximum);
  const choices=[...allowed].filter(id=>!saved.has(id) && !granted.has(id) && getSpellDefinition(id)?.level<=maximum);
  const warnings=[];
  const names=ids=>ids.map(id=>getSpellDefinition(id).displayName).join(", ");
  const pending=shared && known.some(id=>!assigned(id));
  if (pending) warnings.push("Libro condiviso. Verifica quali scelte appartengono al Ranger.");
  else if (known.length>limit) warnings.push("Superato il limite di incantesimi conosciuti.");
  if (outside.length) warnings.push("Fuori lista del Ranger · "+names(outside)+".");
  if (tooHigh.length) warnings.push("Oltre il livello del Ranger · "+names(tooHigh)+".");
  const count=known.length;
  const summary="Ranger · "+(pending?"limite "+limit:count+"/"+limit)+" incantesimi fino al "+maximum+
    "°. Esclusi trucchetti, concessioni di archetipo e aggiunte manuali. "+
    (enabled.has(DRUIDIC_FOCUS)?"Puoi usare un focus druidico per le componenti sostituibili. ":"")+warnings.join(" ");
  return {count,limit,maximum,shared,choices,tooHigh,outside,warnings,summary};
}
