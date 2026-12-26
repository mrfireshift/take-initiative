// A dispatch is one confirmed set of complete rows, scoped to a scene.
// No turn numbers, initiative members or hit points are owned by this file.
import {sourceHash} from "../sourceHash.js";

const endpoint=(id,reserve)=>id+(reserve?"/reserve":"/start");
const where=({id,reserve})=>endpoint(id,reserve);
const linkedPair=(state,id,reserve)=>state.alternatives?.find(pair=>pair.some(end=>where(end)===endpoint(id,reserve)));
const same=(a,b)=>a.id===b.id && a.reserve===b.reserve;
const sent=(card,reserve,at)=>card?.receipts?.filter(r=>r.scene===at?.scene && r.reserve===reserve)??[];
export const groupRows=(plan,reserve)=>plan?.rows.filter(m=>m.reserve===reserve)??[];

// Quantities or a change of source affect the meaning of the choice.
// A renewed portrait or revision of the same model does not reorder the rows.
function signature(plan,reserve) {
  const members=groupRows(plan,reserve);
  if (!members.length) return "";
  return sourceHash(JSON.stringify([plan.base,plan.source,plan.digest,plan.index,plan.party,
    members.map(r=>[r.name,r.book,r.count,r.key])]));
}

export function validAlternatives(pairs,owned) {
  if (pairs==null) return true;
  if (!Array.isArray(pairs) || pairs.length>owned.size) return false;
  const seen=new Set();
  for (const pair of pairs) {
    if (!Array.isArray(pair) || pair.length!==2) return false;
    for(const entry of pair) {
      if (!entry || !owned.has(entry.id) || typeof entry.reserve!=="boolean" ||
          typeof entry.signature!=="string" || !/^[0-9a-f]{64}$/.test(entry.signature) || seen.has(where(entry))) return false;
      seen.add(where(entry));
    }
    if (pair[0].id===pair[1].id) return false;
  }
  return true;
}

export function validSlots(receipt) {
  if (receipt.slots==null && receipt.signature==null) return true; // originally the whole group
  return Array.isArray(receipt.slots) && receipt.slots.length>0 && receipt.slots.length<=64 &&
    new Set(receipt.slots).size===receipt.slots.length && receipt.slots.every(i=>Number.isInteger(i) && i>=0 && i<64) &&
    typeof receipt.signature==="string" && /^[0-9a-f]{64}$/.test(receipt.signature);
}

export function alternative(state,id,reserve) {
  const pair=linkedPair(state,id,reserve);
  if (!pair) return null;
  const peer=pair.find(e=>e.id!==id);
  const review=pair.some(e=>signature(state.cards[e.id]?.plan,e.reserve)!==e.signature);
  return {...peer,review};
}

export function pairGroups(state,current,peer) {
  if (same(current,peer) || current.id===peer.id) throw Error("Scegli una sezione diversa.");
  const pair=[current,peer].map(({id,reserve})=>{
    const stamp=signature(state.cards[id]?.plan,reserve);
    if (!stamp) throw Error("Salva prima entrambi i gruppi.");
    return {id,reserve,signature:stamp};
  });
  const old=linkedPair(state,current.id,current.reserve);
  const other=linkedPair(state,peer.id,peer.reserve);
  if (other && old!==other || old && !old.some(e=>same(e,peer))) throw Error("Scollega prima l’alternativa esistente.");
  if (old) state.alternatives.splice(state.alternatives.indexOf(old),1);
  (state.alternatives??=[]).push(pair);
}

export function unpair(state,id,reserve) {
  const old=linkedPair(state,id,reserve);
  if (old) state.alternatives.splice(state.alternatives.indexOf(old),1);
}

export function availability(state,id,plan,reserve,at) {
  const stamp=signature(plan,reserve);
  const rows=groupRows(plan,reserve);
  const receipts=sent(state.cards[id],reserve,at);
  const peer=alternative(state,id,reserve);
  const elsewhere=peer?sent(state.cards[peer.id],peer.reserve,at):[];
  const review=!!peer && (peer.review || linkedPair(state,id,reserve).find(e=>e.id===id).signature!==stamp);
  const done=new Set(receipts.flatMap(r=>r.slots??[]));
  const complete=receipts.some(r=>!r.slots || r.signature!==stamp);
  const pending=complete ? [] : rows.map((_,i)=>i).filter(i=>!done.has(i));
  const reason=elsewhere.length?"L’altro gruppo è già entrato in questa scena.":
    review?"Verifica l’alternativa dopo la modifica della bozza.":
    !pending.length && receipts.length?"Gruppo già inviato. Verifica le pedine sulla mappa.":"";
  return {rows,stamp,receipts,peer,elsewhere,review,pending,reason};
}

export function claim(state,id,plan,reserve,at,requested) {
  const available=availability(state,id,plan,reserve,at);
  if (available.reason) throw Error(available.reason);
  const slots=requested??available.pending;
  if (!Array.isArray(slots) || !slots.length || new Set(slots).size!==slots.length ||
      slots.some(i=>!available.pending.includes(i))) throw Error("Controlla le righe. Alcune potrebbero essere già sulla mappa.");
  return {members:slots.map(i=>available.rows[i]),slots:[...slots],signature:available.stamp};
}

// While only some rows have entered, their ordinal numbers must keep their
// meaning even after a restart. Confirmed model refreshes remain possible.
export function checkRosterEdit(card,plan) {
  if (!card?.plan || !card.receipts?.length) return;
  for (const reserve of [false,true]) {
    const before=signature(card.plan,reserve);
    if (before===signature(plan,reserve)) continue;
    for (const scene of new Set(card.receipts.map(r=>r.scene))) {
      const receipts=sent(card,reserve,{scene});
      if (!receipts.length || receipts.some(r=>r.signature!==before || !r.slots)) continue;
      const used=new Set(receipts.flatMap(r=>r.slots));
      if (used.size<groupRows(card.plan,reserve).length) throw Error("Gruppo entrato in parte. Completa gli arrivi o verifica le pose prima di cambiare le righe.");
    }
  }
}
