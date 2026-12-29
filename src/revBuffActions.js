import { ID } from "./constants.js";

const actions = new Map([
  ["resistance", { cue:"spend", label:"Resistenza · d4 speso sul TS" }],
  ["feather-fall", { cue:"ground", label:"Caduta morbida · atterraggio" }],
  ["foresight", { cue:"danger", label:"Previsione · pericolo imminente" }],
]);

export function buffActions(item) {
  const pills = item?.metadata?.[ID+"/meta"]?.[ID+"/spells"];
  if (!item?.id || !Array.isArray(pills)) return [];
  return pills.flatMap(p => {
    const action = actions.get(p?.spellId);
    if (!action || !p.instanceId || !p.casterId || p.active === false || p.castContext?.phase === "prepare") return [];
    return [{ ...action, spellId:p.spellId, instanceId:p.instanceId, casterId:p.casterId,
      targetId:item.id, conc:p.conc === true }];
  });
}

// Use the tracker’s target-scoped termination. A second falling creature and
// the second holder of a twinned d4 must keep their own benefit.
export function buffOperations({ cue, instanceId, targetId, casterId, conc }) {
  if (!["ground","spend"].includes(cue) || !instanceId || !targetId || !casterId) return [];
  const targetIds = [targetId];
  return [
    ...(conc ? [{ type:"concentration:break-targets",casterIds:[casterId],reference:instanceId,targetIds }] : []),
    { type:"spell:remove-instance",instanceId,targetIds },
  ];
}

const contains = (list,a) => Array.isArray(list) && list.some(s=>s.instanceId===a.instanceId &&
  s.spellId===a.spellId && s.casterId===a.casterId && s.active!==false);

export function buffRemoved(action,result) {
  if (result?.status !== "applied" || result.duplicate || result.committed === false) return false;
  const change = (result.changes || result.commitResult?.changes || []).find(c=>c.id===action.targetId);
  return contains(change?.before?.spells,action) && !contains(change?.after?.spells,action);
}

export function buffEvent({ spellId, casterId, targetId, cue }, eventId) {
  return { spellId,casterId,targetIds:[targetId],eventId,lifecycleId:eventId,persistent:false,facts:{cue} };
}

// A logged attack is a danger even on a miss. Never guess its outcome
// from movement, pending attacks or incoming HP changes.
export function buffDanger(item,attack,eventId,result) {
  if (!eventId || result?.status !== "applied" || result.duplicate || result.committed === false ||
    !["hit","critical","miss"].includes(attack?.outcome)) return null;
  const action = buffActions(item).find(a=>a.cue==="danger");
  return action ? buffEvent(action,eventId+":foresight:"+item.id) : null;
}
