import { ID } from "./constants.js";
import { frostId } from "./catalogueFrost.js";

const key = ID + "/spells", metaKey = ID + "/meta";
const text = s => typeof s === "string" ? s.trim() : "";
const list = a => Array.isArray(a) ? a : [];
const spells = meta => meta?.[key] ?? meta?.spells;
const prepared = (entry,owner) => entry?.spellId === frostId && text(entry.instanceId)
  && (!entry.casterId || entry.casterId === owner) && entry.castContext?.phase === "prepare"
  && entry.castContext.readied !== true && entry.active !== false;
const holderOf = (entry,owner) => prepared(entry,owner)
  ? (entry.castContext.holder == null ? owner : text(entry.castContext.holder.id)) : "";
const heldId = of => "frost:held:" + of;
const lakeId = of => "frost:lake:" + of;

export function heldFrost(entry,owner) {
  const holder = holderOf(entry,owner);
  if (!holder || !owner) return;
  return { spellId:frostId, casterId:owner, targetIds:[holder], lifecycleId:heldId(entry.instanceId),
    facts:{ cue:"held",holder,of:entry.instanceId,restoring:true } };
}

export function holdsFrost(items,{ owner,of,holder }) {
  const meta = items.find(t => t.id === owner)?.metadata?.[metaKey];
  return !!holder && list(spells(meta)).some(e=>e?.instanceId === of && holderOf(e,owner) === holder);
}

function changeOf(mutation,owner,of) {
  if (!owner || !of || mutation?.status !== "applied" || mutation.duplicate) return;
  const changes = mutation.changes ?? mutation.commitResult?.changes ?? mutation.plan?.changes;
  const row = list(changes).find(c=>c.id === owner && Array.isArray(spells(c.before)) && Array.isArray(spells(c.after)));
  if (!row) return;
  const match = e => e?.instanceId === of;
  return { before:spells(row.before).find(match),after:spells(row.after).find(match) };
}

// La pillola è sempre sul mago, anche quando il globo passa di mano.
// Il passaggio e la nuova posa hanno pubblici separati. La seconda può
// essere ripresa anche da chi non ha visto partire il globo.
export function frostChanges(mutation,history) {
  const action = history?.causality;
  const owner = action?.actor?.id, of = action?.cause?.instanceId;
  if (action?.cause?.spellId !== frostId || !owner || !of) return [];
  const change = changeOf(mutation,owner,of);
  const event = heldFrost(change?.after,owner);
  if (!event) return [];
  const holder = event.facts.holder;
  const stamp = [of,mutation.commandId,holder].filter(Boolean).join(":");
  const facts = {cue:"held",holder,of};
  if (action.eventType === "prepare" && !change.before && holder === owner)
    return [{ ...event,eventId:stamp+":keep",facts }];
  const from = holderOf(change.before,owner);
  if (action.eventType !== "active-action" || action.action?.id !== "freezing-sphere-hand-over"
    || !from || from === holder || !mutation.commandId) return [];
  return [
    { spellId:frostId, casterId:owner, targetIds:[from,holder], eventId:stamp+":pass",
      lifecycleId:stamp+":pass",persistent:false,facts:{ ...facts,cue:"pass",from } },
    { ...event,eventId:stamp+":receive",facts:{ ...facts,received:true } },
  ];
}

const matchingArea = (command,context) => command?.spell?.spellId === frostId && context?.spellId === frostId
  && command.spell.casterId === context.casterId && command.placement?.status === "confirmed"
  && Number.isFinite(context.preview?.start?.x) && Number.isFinite(context.preview?.start?.y)
  && context.preview.start.x === command.placement.preview?.start?.x
  && context.preview.start.y === command.placement.preview?.start?.y;

// La scelta dell'acqua rimane nel runtime visivo della singola operazione.
// Il deposito è scritto con lo stesso storico dell'area e ha una vita
// diversa dalla pillola che si chiude proprio al lancio.
export function frostDeposit(command,context,water,state) {
  if (!water || !matchingArea(command,context) || !context.lifecycleId || context.zoneId
    || water.casterId !== context.casterId || water.phase !== command.spell.phase
    || water.x !== context.preview.start.x || water.y !== context.preview.start.y) return;
  if (command.source?.kind === "prepared-resolution") {
    if (water.phase !== "resolve" || !water.of || water.of !== command.source.parentInstanceId
      || water.of !== context.lifecycleId) return;
  } else if (command.source?.kind !== "cast" || water.phase !== "cast") return;
  const round = list(state?.order).length && Number.isInteger(state?.round) && state.round > 0 ? state.round : 0;
  return { ...context, lifecycleId:lakeId(context.lifecycleId),facts:{ lake:true,round } };
}

// Dopo l'applicazione dell'area, prima dell'unica emissione. Cancellare
// manualmente un globo o il solo raggiungimento del decimo round non
// passa da questo comando. Il titolare si legge dal commit, mai dal campo
// eventualmente superato del pannello.
export function launchedFrost(context,command,mutation,withLake) {
  if (!matchingArea(command,context) || !context.lifecycleId || mutation?.duplicate) return null;
  const of = context.lifecycleId;
  const resolved = command.source?.kind === "prepared-resolution";
  if (resolved) {
    if (command.spell.phase !== "resolve" || of !== command.source.parentInstanceId) return null;
  } else if (command.source?.kind !== "cast" || command.spell.phase !== "cast") return null;
  const owner = context.casterId;
  const change = resolved && changeOf(mutation,owner,of);
  const holder = resolved && holderOf(change?.before,owner);
  if (resolved && (!holder || change.after)) return null;
  const recipients = context.targetIds || [];
  const eventId = [of, command.commandId || mutation?.commandId, "burst"].filter(Boolean).join(":");
  return { ...context,eventId,lifecycleId:withLake ? lakeId(of) : eventId,
    targetIds:holder && holder !== owner ? [...new Set([...recipients,holder])] : recipients,
    facts:{ ...context.facts,recipients, ...(holder ? {holder} : {}), ...(withLake ? {lake:true} : {}) } };
}

// Unica ripresa locale dopo annullamento, scambio o scadenza. La presenza
// di una lastra non identifica un occupante dell'area né un nuovo bersaglio.
export function frostObserver() {
  let round, epoch, signature, ice;
  const reset = () => { round=epoch=signature=undefined; ice=false; };
  function observe(items,current) {
    if (!Array.isArray(items)) return false;
    if (epoch !== current) { reset(); epoch=current; }
    const before = signature, rows = [];
    ice=false;
    for (const item of items) {
      const meta=item?.metadata?.[metaKey];
      if (!meta) continue;
      for (const row of list(meta[key])) if (prepared(row,item.id))
        rows.push([item.id,row.instanceId,holderOf(row,item.id)]);
      for (const row of list(meta.vfxGround)) if (row?.spellId === frostId) {
        rows.push([item.id,row.id,row.frozenAt]);
        if (row.frozenAt) ice=true;
      }
    }
    signature=rows.length ? JSON.stringify(rows.sort()) : "";
    return signature !== (before || "");
  }
  function tick(state) {
    const next=state?.round;
    const changed=round !== next;
    round=next;
    return changed && ice;
  }
  function reconcile(live,shown) {
    const byId=new Map(live.filter(x=>x.spellId===frostId).map(x=>[x.lifecycleId,x]));
    const out=[];
    for (const [id,rows] of shown) {
      if (!id.startsWith("frost:held:") && !id.startsWith("frost:lake:")) continue;
      const active=byId.get(id);
      if (!active || (active.facts?.cue==="held" && !rows.some(row=>row.attachmentId===active.facts.holder)))
        out.push({id,refresh:!!active});
    }
    return out;
  }
  return { reset,observe,tick,reconcile };
}
