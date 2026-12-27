// Shared by the book, the spell panel and attacks. No spell catalog in the cost path.
import { spellbookCasters } from "./spellSlotCore.js";
import { wizardOptions, extraWizardSpells } from "./wizardSpellList.js";
import { EXTRA_WIZARD, MASTERY, SIGNATURE, signaturePools } from "./wizardOptions.js";

export function wizardBookChoice(card,id,level) {
  const book=card?.spellbook;
  if (!id || ![1,2,3].includes(level) || !book?.spellIds?.includes(id) || book.manualIds?.includes(id)) return null;
  const wizard=card.characterBuild?.find(c=>c.classId==="mago");
  if (!(wizard?.level>=(level===3?20:18))) return null;
  const active=key=>card.classFeaturesConfigured===true ? card.enabledClassFeatureIds?.includes(key) : key!==EXTRA_WIZARD;
  if (!active("mago-incantesimi") || !active(level===3?SIGNATURE:MASTERY)) return null;
  const origin=book.classBySpell?.[id];
  if (origin ? origin!=="mago" : spellbookCasters(card.characterBuild).length!==1) return null;
  if (extraWizardSpells.includes(id) ? !active(EXTRA_WIZARD) : !wizardOptions.includes(id)) return null;
  if (level===3) return {signature:[1,2].find(n=>book.signature?.[n]===id) || 0};
  return {mastery:book.mastery?.[level]===id};
}

export function wizardCastBenefit(card,id,level,resources) {
  if (!card?.spellbook?.mastery && !card?.spellbook?.signature) return null;
  const choice=wizardBookChoice(card,id,level);
  if (choice?.mastery && !card.spellbook.unpreparedIds?.includes(id)) return {label:"Maestria",pool:null};
  const pool=signaturePools[choice?.signature-1];
  if (!pool || (resources?.[pool.id]?.current ?? 1)<=0) return null;
  return {label:"Incantesimo Personale",pool};
}
