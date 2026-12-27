// A read-only view over the GM's decisions. No second log, inferred story
// events or snapshot of the combat tracker. Only an explicit library check
// reads the model catalogue. Placement will still validate it again.
import { decision } from "./workspace.js";
import { itinerary, highlights } from "./markers.js";
import { joinedReadings, priorReadings } from "./reading.js";
import { planApplies, modelWarning } from "./encounterCore.js";
import { alternative, availability } from "./arrivals.js";

// Show recorded dispatches, including a partial dispatch on another floor.
// Receipts are not proof that the tokens are still present on the map.
export function dispatchSummary(ws,id,reserve,at,title=row=>row.title) {
  const {rows,peer,elsewhere,receipts,stamp}=availability(ws.state,id,ws.state.cards[id].plan,reserve,at);
  const target=peer && ws.rows.get(peer.id);
  const name=target?.book.enabled && !target.old ? target.code||title(target) : "altra sezione";
  let label="";
  if (receipts.length) {
    const sent=receipts.reduce((n,r)=>n+r.ids.length,0);
    label=receipts.every(r=>r.signature===stamp) ?
      "Inviati · "+sent+"/"+rows.reduce((n,r)=>n+r.count,0) : "Posa precedente · "+sent;
  } else if (elsewhere.length) label="Già da "+name;
  else if (peer) label="Alternativa · "+name;
  return {rows,label};
}

function review(ws,base,card,models) {
  const issues=[];
  const story=decision(ws,base,"story"),combat=decision(ws,base,"combat");
  for (const [label,choice] of [["Testo",story],["Incontro",combat]]) {
    if (choice.status==="suspended") issues.push(label+" · fonte sospesa");
    if (choice.status==="review") issues.push(label+" · edizione da confermare");
  }
  if (card.locations?.some(p=>p.review)) issues.push("Punti da verificare sulla mappa");
  if (priorReadings(ws,base)?.pending) issues.push("Adattamenti della lettura da verificare");
  if (highlights(ws,base).some(m=>!m.active)) issues.push("Richiami sospesi");
  if (joinedReadings(ws,base,story.row).some(m=>!m.active)) issues.push("Brani sospesi nella lettura");
  const plan=card.plan;
  const source=ws.rows.get(plan?.source);
  if (plan) {
    if (!planApplies(plan,base,combat.row)) issues.push("Bozza da rivedere dopo il cambio di fonte o edizione");
    if (plan.rows.some(r=>!r.count)) issues.push("Quantità mancanti");
    if (plan.rows.some(r=>!r.key)) issues.push("Modelli da scegliere");
    if ([true,false].some(part=>alternative(ws.state,base.id,part)?.review)) issues.push("Presidio da ricollegare");
    if (models) {
      for (const member of plan.rows) {
        if (!member.key) continue;
        const warning=modelWarning(member,models.get(member.key));
        if (warning) issues.push(warning);
      }
    }
  }
  return {issues:[...new Set(issues)],source:source?.book.enabled?source:null};
}

export function sessionRecap(ws,models) {
  const result={fact:[],note:[],plan:[],review:[]};
  const library=models && new Map(models.map(m=>[m.key,m]));
  const sequence=itinerary(ws);
  const order=new Set([...sequence.filter(r=>ws.state.cards[r.id]?.star),
    ...ws.current,...sequence.filter(r=>r.old)]);
  for (const base of order) {
    const card=ws.state.cards[base.id];
    if (!card || !base.book.enabled) continue;
    const checks=base.old ? {issues:["Sezione presente solo in un’edizione precedente"],source:null}:review(ws,base,card,library);
    const item={base,card,...checks};
    if (card.fact?.trim()) result.fact.push(item);
    if (card.note?.trim()) result.note.push(item);
    if (card.plan) result.plan.push(item);
    if (checks.issues.length) result.review.push(item);
  }
  return result;
}
