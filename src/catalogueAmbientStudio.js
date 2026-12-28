// Synthetic examples only. Actual games use confirmedOutside after commit.
export function outsideSample(id, subject = "target-1", option = "") {
  const targets = Array.isArray(subject) ? subject : [subject];
  const applied = option === "saved" ? [] : targets;
  switch (id) {
    case "message": return { outside:true, applied, reply:option === "reply" };
    case "nondetection": return { outside:true, applied };
    case "scrying": return { outside:true, active:true };
    case "tiny-hut": return { outside:true, hut:true, view:option === "inside" ? "inside" : "outside" };
    case "prayer-of-healing": return { outside:true, healed:option === "noHeal" ? [] : targets };
    case "animal-friendship": return { outside:true, applied, charmed:applied,
      outcomes:Object.fromEntries(targets.map(t=>[t,option === "saved" ? "passed" : "failed"])) };
    default: return null;
  }
}

export function outsideOptions(id) {
  const choices = {
    message:[["","Voce e ricezione"],["reply","Risposta confermata"]],
    nondetection:[["","Protezione e promemoria privato"]],
    scrying:[["","Osservazione privata"]],
    "tiny-hut":[["","Vista esterna"],["inside","Vista interna"]],
    "prayer-of-healing":[["","Cura confermata"],["noHeal","Nessun PF recuperato"]],
    "animal-friendship":[["","Bestia affascinata"],["saved","TS riuscito"]],
  };
  return choices[id].map(([value,label]) => ({ value,label }));
}
