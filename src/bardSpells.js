import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { getSpellDefinition } from "./spells-srd.js";
import { sanitizeSpellbook } from "./spellbookCore.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { EXTRA_BARD, extraBardSpells } from "./bardOptions.js";
import { bardSpells } from "./bardSpellIds.js";

const known=[0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22];
export const BATTLE_MAGIC="bardo-collegio-del-valore-magia-da-battaglia";

export function knownBardSpell(profile,id) {
  if (!id || !profile?.characterBuild?.some(c=>c.classId==="bardo")) return false;
  const book=activeBardBook(profile);
  if (!book?.spellIds?.includes(id)) return false;
  const origin=book.classBySpell?.[id];
  if (origin) return origin==="bardo";
  // A shared book with unknown provenance can still be confirmed at the table.
  return spellbookCasters(profile.characterBuild).length===1 && !book.manualIds?.includes(id) &&
    (bardSpells.includes(id) || extraBardSpells.includes(id) && access(profile)?.extra===true);
}

const lore="bardo-collegio-della-sapienza-segreti-magici-aggiuntivi";
const secrets="bardo-segreti-magici";

// Use the spell level available at acquisition. A multiclass slot cannot unlock a higher pick.
const maximum=level=>Math.min(9,Math.ceil(level/2));
function access(profile) {
  const level=profile?.characterBuild?.find(row=>row.classId==="bardo")?.level;
  if (!level) return null;
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  if (!enabled.has("bardo-incantesimi")) return null;
  return {level,extra:enabled.has(EXTRA_BARD),tiers:[6,10,14,18].filter(n=>level>=n && enabled.has(n===6?lore:secrets))};
}

function secretChoices(book,tiers) {
  const active=new Map();
  for (const tier of tiers) {
    const picks=book.spellIds.filter(id=>book.bardSecrets?.[id]===tier &&
      getSpellDefinition(id)?.level<=maximum(tier));
    for (const id of picks.slice(0,2)) active.set(id,tier);
  }
  return active;
}

// A changed college or level leaves the pick in the editor. Independent grants still apply.
export function activeBardBook(profile) {
  const value=profile?.spellbook;
  if (!value?.bardSecrets) return value;
  const book=sanitizeSpellbook(value);
  const active=secretChoices(book,access(profile)?.tiers || []);
  return {...book,spellIds:book.spellIds.filter(id=>!book.bardSecrets?.[id] || active.has(id))};
}

export function bardSpellStatus(profile) {
  const bard=access(profile);
  if (!bard) return null;
  const {level,tiers}=bard;
  const book=sanitizeSpellbook(profile.spellbook);
  const shared=spellbookCasters(profile.characterBuild).length>1;
  const active=secretChoices(book,tiers);
  const warnings=[];
  const outside=[],tooHigh=[];
  let cantrips=0,count=0;
  for (const id of book.spellIds) {
    const spell=getSpellDefinition(id);
    if (!spell) continue;
    if (book.bardSecrets?.[id]) {
      if (!active.has(id)) warnings.push("Segreto non disponibile · "+spell.displayName+".");
      else if (active.get(id)!==6) count++;
      continue;
    }
    if (((shared || book.classBySpell?.[id]) && book.classBySpell?.[id]!=="bardo") || book.manualIds?.includes(id)) continue;
    if (spell.level===0) cantrips++;
    else count++;
    if (!bardSpells.includes(id) && !(bard.extra && extraBardSpells.includes(id))) outside.push(spell.displayName);
    if (spell.level>maximum(level)) tooHigh.push(spell.displayName);
  }
  if (cantrips>(level>=10?4:level>=4?3:2)) warnings.push("Troppi trucchetti da Bardo.");
  if (count>known[level]) warnings.push("Troppi incantesimi conosciuti da Bardo.");
  if (tooHigh.length) warnings.push("Oltre il livello del Bardo · "+tooHigh.join(", ")+".");
  if (outside.length) warnings.push("Fuori lista del Bardo · "+outside.join(", ")+".");
  const options=spell=>tiers.filter(n=>Number.isInteger(spell.level) && spell.level<=maximum(n) &&
    (active.get(spell.id)===n || [...active.values()].filter(t=>t===n).length<2));
  return {tiers,options,active,count,cantrips,warnings,summary:warnings.join(" ")};
}
