import { ID } from "./constants.js";
import { getSpellDefinition } from "./spells-srd.js";
import { magicSchool } from "./barbarianWild.js";
import { twinContract } from "./metamagicTwinned.js";

const split="mago-scuola-di-ammaliamento-ammaliamento-condiviso";
export function canSplitEnchantment(card,spell,session,targeting) {
  if (!card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-ammaliamento" && c.level>=10)
    || (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(split))) return false;
  if (session?.phase!=="cast" || session.activeActionId || session.triggerRuntime || !spell ||
      spell.level<1 || magicSchool(spell)!=="Ammaliamento") return false;
  const level=session.slotLevel ?? spell.level;
  const limit=targeting?.limit;
  return Number.isInteger(level) && level>=spell.level && level<=9 && limit?.maximum===1 &&
    !(limit.additionalPerSlotAbove>0 && level>(limit.baseSlot ?? spell.level));
}

// The second creature is optional. No extra cast, no sorcery points.
export function splitEnchantmentContract(contract,caster,session) {
  const card=caster?.metadata?.[ID+"/meta"]?.initiativeCard;
  if (!card || !contract?.spell?.id || !canSplitEnchantment(card,getSpellDefinition(contract.spell.id),
      session,contract.presentation?.targeting)) return contract;
  return twinContract(contract,{split:true});
}
