import { ID } from "./constants.js";
import { PROJECTED_WARD, abjurerLevel } from "./wizardOptions.js";
import { wardAdjustment, wardState } from "./wizardWard.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { REACTION_USED_CONDITION } from "./reactionTrackerCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"];

export function projectableWard(item) {
  if (abjurerLevel(meta(item)?.initiativeCard,PROJECTED_WARD)<6 || !canSeeForDodge(item)) return null;
  const ward=wardState(item);
  return ward?.current>0 ? ward : null;
}

export function wardRecipient(item,target,distance) {
  if (!target || target.id===item.id || (meta(item)?.actorProfileId && meta(item).actorProfileId===meta(target)?.actorProfileId)) return false;
  const meters=distance?.(item,target);
  return Number.isFinite(meters) && meters>=0 && meters<=9;
}

// One adjustment even if the same area also depleted the abjurer's own ward.
// Read the actual reduction after the save, never charge the full offered amount.
export function applyProjectedWards(operations,items,reactions,records,spends=operations) {
  const seen=new Set();
  for (const reaction of reactions || []) {
    if (reaction.reactionId!=="projected-ward") continue;
    const {reactorId:id,targetId}=reaction;
    const item=items.find(i=>i.id===id);
    const ward=projectableWard(item);
    const spent=spends?.some(op=>op.type==="condition:add" && op.conditionName===REACTION_USED_CONDITION && op.targetIds?.includes(id));
    if (!spent || seen.has(id) || !ward || reaction.amount!==ward.current || targetId===id)
      return "Verifica la reazione e i PF dell’Interdizione Proiettata.";
    seen.add(id);
    const rows=records.filter(r=>r.reactionId==="projected-ward" && r.reactorId===id && r.id===targetId);
    const take=rows[0]?.amount;
    if (rows.length!==1 || !Number.isInteger(take) || take<=0)
      return "Verifica il bersaglio e i danni da assorbire con Interdizione Proiettata.";
    const own=operations.find(op=>op.sourceId===id && Object.hasOwn(op,"expectedWard"));
    const left=own ? own.adjustment.current : ward.current;
    if (take>left || (own && own.expectedWard!==ward.expectedWard))
      return "Interdizione insufficiente per entrambi. Rimuovi la proiezione e verifica i danni al Mago.";
    const adjustment = own || wardAdjustment(item,ward,left-take,"project");
    adjustment.adjustment.current = left-take;
    // The same adjustment can include self damage and a confirmed reduction for an ally.
    adjustment.projectedWard = { targetId, amount: take };
    if (!own) operations.push(adjustment);
  }
  return "";
}
