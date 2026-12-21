const guardian="barbaro-cammino-del-guardiano-ancestrale";
export const PROTECTORS=guardian+"-protettori-ancestrali";
export const CONSULT=guardian+"-consultare-gli-spiriti";
export const spiritSpells=["augury","clairvoyance"];

export function consultation(feature,spellId) {
  if (feature?.id!==CONSULT || !spiritSpells.includes(spellId)) return null;
  return {...feature,innateSpell:{spellId,slotLevel:spellId==="augury"?2:3,self:true,ability:"wis",
    note:"Senza componenti materiali. Un uso condiviso per riposo breve o lungo."}};
}

export function spiritDice(card) {
  const level=card?.characterBuild?.find(row=>row.classId==="barbaro")?.level;
  return level>=14 ? 4 : level>=10 ? 3 : 2;
}

export function spiritBlocker(meta,reactorId,reaction,context,records) {
  const conditions=Array.isArray(meta.conditions)?meta.conditions:meta.conditions?.instances;
  if (!conditions?.some(c=>c.active!==false && (c.effectId==="barbaro-ira" || c.condition==="Ira"))) return "Serve Ira attiva.";
  if (conditions.some(c=>c.active!==false && c.condition==="Accecato")) return "Serve un’altra creatura visibile.";
  if (reaction.targetId===reactorId) return "Spiriti Protettori richiede un’altra creatura.";
  const n=spiritDice(meta.initiativeCard);
  if (!Number.isInteger(reaction.amount) || reaction.amount<n || reaction.amount>6*n) return "Verifica il totale di "+n+"d6.";
  const find=id=>context?.items?.find(i=>i.id===id);
  const target=find(reaction.targetId);
  if (!target || (records && !records.some(r=>r.id===target.id && r.reactorId===reactorId && r.reactionId==="spirit-shield")))
    return "Verifica il bersaglio di Spiriti Protettori.";
  const meters=context.distance(find(reactorId),target);
  return Number.isFinite(meters) && meters<=9 ? "" : "Spiriti Protettori richiede una creatura visibile entro 9 m.";
}
