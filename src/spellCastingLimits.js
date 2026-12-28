import { getSpellDefinition } from "./spells-srd.js";
import { theftCastingBlock } from "./spellTheft.js";
import { wildCastBlock } from "./druidCasting.js";
import { ARCANE_DEFLECTION } from "./wizardOptions.js";

// Resuming an existing spell is not a new cast.
export function spellCastingLimit(meta,spellId,resuming="") {
  const stolen=theftCastingBlock(meta,spellId,resuming);
  if (stolen || resuming || !spellId) return stolen;
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  if (Array.isArray(effects) && effects.some(e=>e?.effectId===ARCANE_DEFLECTION &&
      e.active!==false && e.expiry?.remaining!==0) && getSpellDefinition(spellId)?.level>0)
    return "Deviazione Arcana · solo trucchetti fino alla fine del tuo prossimo turno.";
  return wildCastBlock(meta,spellId);
}
