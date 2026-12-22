import { ANIMAL,animalLink } from "./revisedBond.js";
import { ID } from "./constants.js";
import { primalDead } from "./rangerPrimalDeath.js";
import { companionFeature, companionOf } from "./rangerCompanionLink.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
const owner=item=>!!meta(item)?.rangerCompanion?.key ||
  meta(item)?.classFeatureState?.instances?.some(i=>i.featureId===ANIMAL || companionFeature(i.featureId));

export function affectsCompanion({before,after}) {
  const a=before?.item,b=after?.item;
  // Do not write after a drag, damage, an order, a change to Dodge or the
  // automatic recalculation itself. The dispatcher has already compared fields.
  if (!owner(a) && !owner(b) && !animalLink(meta(a)) && !animalLink(meta(b)) && !companionOf(meta(a)) && !companionOf(meta(b)) &&
    !meta(a)?.actorProfileId && !meta(b)?.actorProfileId) return false;
  if (!a || !b) return true;
  if (meta(b)?.rangerCompanion?.form && !primalDead(meta(a)) && primalDead(meta(b))) return true;
  return ["actorProfileId","rangerCompanion","initiativeCard"].some(field=>
    before.metadataSignatures?.[field]!==after.metadataSignatures?.[field]);
}

export function mountCompanionSync({subscribeItems,subscribeEpoch,getItems,current,isCurrent,sync}) {
  let timer,stopped=false,pending=false,running=false;
  async function check() {
    if (stopped || running) return;
    const epoch=current();
    running=true;
    pending=false;
    try {
      const items=await getItems(epoch);
      for (const ranger of items.filter(owner)) {
        if (stopped || !isCurrent(epoch)) return;
        try { await sync(ranger.id,epoch); }
        catch (error) { console.warn("[compagno]",error.message); }
      }
    } catch (error) { console.warn("[compagno]",error.message); }
    finally { running=false; if (pending && !stopped) schedule(); }
  }
  function schedule() {
    pending=true;
    clearTimeout(timer);
    timer=setTimeout(check,250);
  }
  const offItems=subscribeItems(event=>{
    if (event.changedRecords?.some(affectsCompanion)) schedule();
  });
  const offEpoch=subscribeEpoch(({phase})=>{ if (phase==="ready") schedule(); });
  schedule();
  return ()=>{stopped=true;clearTimeout(timer);offItems();offEpoch();};
}
