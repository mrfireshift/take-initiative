import { getSpellDefinition } from "./spells-srd.js";
import { spellcastingProgression, spellbookCasters, spellSlotMaximums } from "./spellSlotCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

import { wizardOptions } from "./wizardSpellList.js";
export { wizardOptions };
const wizard=new Set(wizardOptions);
const optional=new Set(["augury","divination","speak-with-dead","enhance-ability"]);
const known=[3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
const schools={
  guerriero:["abjuration","evocation","Abiurazione","Invocazione"],
  ladro:["enchantment","illusion","Ammaliamento","Illusione"],
};

export function thirdCasterStatus(profile) {
  const build=profile.characterBuild || [];
  const thirds=build.filter(entry=>spellcastingProgression(entry)==="third");
  if (!thirds.length) return [];
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  const book=profile.spellbook || {};
  const casters=spellbookCasters(build);
  return thirds.filter(entry=>enabled.has(entry.subclassId+"-incantesimi")).map(entry=>{
    const {classId,level}=entry, rogue=classId==="ladro";
    const ids=[...new Set(book.spellIds || [])].filter(id=>!book.manualIds?.includes(id) &&
      (!casters.includes(book.classBySpell?.[id]) || book.classBySpell[id]===classId));
    const selected=ids.map(getSpellDefinition).filter(Boolean);
    const name=rogue?"Mistificatore Arcano":"Cavaliere Mistico";
    const allowed=schools[classId];
    const cantrips=(rogue?3:2)+(level>=10?1:0), spells=known[level-3];
    const maximum=Object.keys(spellSlotMaximums([entry]).slots).length;
    const open=[3,8,14,20].filter(n=>level>=n).length;
    const cantripCount=selected.filter(s=>!s.level).length;
    const spellCount=selected.length-cantripCount;
    const other=selected.filter(s=>s.level && !allowed.includes(s.school || s.italianReference?.school)).length;
    const warnings=[];
    if (casters.length>1 && ids.some(id=>!casters.includes(book.classBySpell?.[id])))
      warnings.push("Libro condiviso. Verifica quali scelte appartengono alla sottoclasse.");
    if (rogue && !ids.includes("mage-hand")) warnings.push("Includi Mano Magica.");
    if (other>open) warnings.push("Troppe scelte di scuola libera.");
    if (spellCount>spells || cantripCount>cantrips) warnings.push("Superato il limite di incantesimi o trucchetti.");
    const flag=(predicate,label)=>{
      const names=selected.filter(predicate).map(s=>s.displayName || s.name);
      if (names.length) warnings.push(label+" · "+names.join(", ")+".");
    };
    flag(s=>s.level>maximum,"Oltre il livello consentito");
    flag(s=>s.level<=4 && !wizard.has(s.id),"Fuori lista del Mago");
    flag(s=>optional.has(s.id),"Verifica le opzioni del Mago di Tasha con il DM");
    return {name,cantripCount,cantrips,spellCount,spells,other,open,maximum,warnings,
      summary:name+" · trucchetti "+cantripCount+"/"+cantrips+" · incantesimi "+spellCount+"/"+spells+
        " fino al "+maximum+"° · fuori da "+allowed.slice(2).join(" e ")+" "+other+"/"+open+
        ". Escluse le aggiunte manuali. "+warnings.join(" ")};
  });
}
