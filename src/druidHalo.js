import { ID } from "./constants.js";
import { symbiosisOf } from "./druidSporeAttack.js";
import { classSpellDC } from "./abilityModifiersCore.js";

export const HALO="druido-circolo-delle-spore-alone-di-spore";
export { SPREAD } from "./druidOptions.js";

export function haloDice(source,round) {
  const card=source?.metadata?.[ID+"/meta"]?.initiativeCard;
  const level=card?.characterBuild?.find(c=>c.classId==="druido")?.level;
  if (!(level>=2)) return null;
  const count=symbiosisOf(source,round)?2:1;
  const sides=level>=14?10:level>=10?8:level>=6?6:4;
  return {dice:count+"d"+sides,min:count,max:count*sides,dc:classSpellDC(card,"wis")};
}
