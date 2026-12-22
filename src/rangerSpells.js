import { getSpellDefinition } from "./spells-srd.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellcastingProgression, spellbookCasters, spellSlotMaximums } from "./spellSlotCore.js";
import { subclassGrantedSpells } from "./subclassSpellsCatalog.js";
import { DRUIDIC_FOCUS } from "./rangerOptions.js";
import { ADDITIONAL, extraRangerSpells, rangerSpells } from "./rangerSpellOptions.js";

export function rangerSpellStatus(profile,previous=null) {
  const build=profile.characterBuild || [];
  const ranger=build.find(row=>["ranger","ranger-revised"].includes(row.classId) && row.level>=2);
  if (!ranger) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  const ua=ranger.classId==="ranger-revised";
  if (!enabled.has(ranger.classId+"-incantesimi")) return null;
  const shared=build.some(row=>row!==ranger && (spellcastingProgression(row) || row.classId==="warlock"));
  const limit=1+Math.ceil(ranger.level/2);
  const maximum=Object.keys(spellSlotMaximums([ranger]).slots).length;
  const allowed=new Set(rangerSpells);
  if (!ua && enabled.has(ADDITIONAL)) for (const id of extraRangerSpells) allowed.add(id);
  const book=profile.spellbook || {};
  const granted=new Set(subclassGrantedSpells(profile).map(s=>s.spellId));
  const saved=new Set(book.spellIds || []);
  const casters=spellbookCasters(build);
  const assigned=id=>casters.includes(book.classBySpell?.[id]);
  const known=[...saved].filter(id=>!assigned(id) || book.classBySpell[id]===ranger.classId).filter(id=>!granted.has(id) && !book.manualIds?.includes(id) && getSpellDefinition(id)?.level>0);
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
  const before=ua && previous && rangerSpellStatus(previous);
  const gained=before?.classId===ranger.classId ? Math.max(0,ranger.level-before.level) : 0;
  const old=before?.known || [];
  const removed=old.filter(id=>!saved.has(id)).length;
  const replacements=gained>removed?known.filter(id=>old.includes(id) && (!shared || assigned(id))):[];
  if (gained && removed>gained) warnings.push("Verifica le sostituzioni UA · al massimo una per livello acquisito.");
  const summary=(ua?"Ranger Revised · ":"Ranger · ")+(pending?"limite "+limit:count+"/"+limit)+" incantesimi fino al "+maximum+
    "°. Esclusi trucchetti, concessioni di archetipo e aggiunte manuali. "+
    (enabled.has(DRUIDIC_FOCUS)?"Puoi usare un focus druidico per le componenti sostituibili. ":"")+warnings.join(" ");
  return {classId:ranger.classId,level:ranger.level,known,replacements,count,limit,maximum,shared,choices,tooHigh,outside,warnings,summary};
}

export function revisedSpellChange(profile,previous,spellId,replace="") {
  const status=rangerSpellStatus(profile,previous);
  if (status?.classId!=="ranger-revised" || !status.choices.includes(spellId) ||
      (replace ? !status.replacements.includes(replace) : status.count>=status.limit))
    throw new Error("Verifica livello, classe e numero di incantesimi conosciuti.");
  const book=profile.spellbook || {};
  const classBySpell={...book.classBySpell,[spellId]:status.classId};
  if (replace) delete classBySpell[replace];
  return {...book,spellIds:[...(book.spellIds || []).filter(id=>id!==replace),spellId],classBySpell};
}
