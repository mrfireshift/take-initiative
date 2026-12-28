import { ID } from "./constants.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { BLADESONG, bladeEquipmentBlocked } from "./wizardOptions.js";

// Natural and Pact slots of the same level remain separate choices.
export function songDefenseSlots(item) {
  const meta=item?.metadata?.[ID+"/meta"],card=meta?.initiativeCard;
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  if (!Array.isArray(effects) || !effects.some(c=>c?.active!==false && (c?.effectId===BLADESONG || c?.condition==="Melodia della Lama")) ||
      bladeEquipmentBlocked(card) || (card?.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(BLADESONG))) return [];
  return spellSlotStatus(card?.characterBuild,meta?.classFeatureState?.resources).filter(slot=>slot.current>0);
}

export function songDefenseInput(node, line, row, item, busy, perLevel, update) {
  const select=node("select","","inline-select");
  select.setAttribute("aria-label","Slot speso per "+row.label);
  const slots=songDefenseSlots(item);
  select.disabled=busy || !slots.length;
  const option=(value,label)=>{
    const choice=node("option",label);
    choice.value=value;
    select.appendChild(choice);
  };
  option("",slots.length?"Slot":"Slot esauriti");
  for (const slot of slots) option(slot.poolId,(slot.pact?"Patto ":"")+slot.level+"° (−"+slot.level*perLevel+")");
  const selected=slots.find(slot=>slot.level===Number(row.slotLevel) && slot.pact===(row.pact===true));
  select.value=selected?.poolId || "";
  if (!selected) {row.slotLevel="";delete row.pact;}
  select.addEventListener("change",()=>{
    const slot=slots.find(s=>s.poolId===select.value);
    row.slotLevel=slot?String(slot.level):"";
    if (slot?.pact) row.pact=true;
    else delete row.pact;
    update();
  });
  line.appendChild(select);
}
