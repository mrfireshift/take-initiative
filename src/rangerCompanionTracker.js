import { ID } from "./constants.js";
import { companionOf } from "./rangerCompanionLink.js";
import { companionLinkValid } from "./rangerCommands.js";

const meta=item=>item?.metadata?.[ID+"/meta"];

export function rangerTrackerCompanions(items,{isGM=false}={}) {
  const rows=new Map();
  const byId=new Map(items.map(item=>[item.id,item]));
  for (const beast of items) {
    const pet=meta(beast),link=companionOf(pet);
    if (!link || (!isGM && beast.visible===false)) continue;
    const ranger=byId.get(link.sourceId),owner=meta(ranger);
    const bond=owner?.classFeatureState?.instances?.find(i=>i.instanceId===link.parentEffectId);
    if (!owner?.inInitiative || !bond || !companionLinkValid(ranger,beast,bond)) continue;
    rows.set(ranger.id,{
      rangerBeast:true, casterId:ranger.id, itemId:beast.id, instanceId:bond.instanceId,
      label:beast.name || owner.rangerCompanion.name || "Bestia",
      iconUrl:beast.image?.url || "/attacks.svg",hp:pet.hp,hpMax:pet.hpMax,
      attitude:pet.attitude, actorCard:isGM,actorActions:isGM,
    });
  }
  return rows;
}

// Off-initiative items can change without triggering an initiative entry update.
// Ignore motion so dragging a beast doesn't rebuild the tracker every frame.
function rowState(record) {
  const item=record?.item || record,m=meta(item),link=companionOf(m);
  if (link) return [item.id,item.name,item.visible,item.layer,item.attachedTo,item.image?.url,
    m.hp,m.hpMax,m.attitude,m.rangerSummon,link];
  if (m?.rangerCompanion) return [item.id,m.inInitiative,m.rangerCompanion,
    m.classFeatureState?.instances?.find(i=>i.instanceId===m.rangerCompanion.key)];
  return null;
}

export function rangerTrackerChanged(event) {
  if (event?.changedRecords?.length) return event.changedRecords.some(({before,after})=>
    JSON.stringify(rowState(before))!==JSON.stringify(rowState(after)));
  return [...(event?.items || []),...(event?.removedItems || [])].some(rowState);
}
