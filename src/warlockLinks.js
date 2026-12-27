import { damageDefenseFor, componentDamageAfterDefense } from "./damageDefensesCore.js";
import { INVOCATIONS } from "./warlockOptions.js";

export const PROTECT = INVOCATIONS + "-dono-del-protettore";
export const INVEST = INVOCATIONS + "-investitura-del-signore-delle-catene";
export const REBUKE = INVOCATIONS + "-castigo-del-talismano";
export const WRITING = INVOCATIONS + "-scrittura-lontana";

export function signed(data, field, id, limit) {
  const values = data[field];
  const names = Array.isArray(values) ? values.slice(0, limit) : [values];
  return !!id && data.links?.some(link => link.id === id && link.field === field && names.includes(link.name)) === true;
}

// The GM confirms the triggering event. Never infer identity from display names.
export function pactIntervention({ featureId, pact, targetId, hp, damage, distance, defenses, ward }) {
  const { data, limit } = pact;
  if (featureId === PROTECT) {
    if (!signed(data,"protected",targetId,limit)) throw new Error("Seleziona un firmatario collegato alla pagina del Dono.");
    if (hp !== 0) throw new Error("Il firmatario deve essere a 0 PF e ancora vivo.");
    return { mode:"heal", amount:1 };
  }
  if (featureId === INVEST) {
    if (!signed(data,"familiar",targetId,limit)) throw new Error("Seleziona il famiglio collegato.");
    if (!Number.isSafeInteger(damage) || damage <= 0) throw new Error("Inserisci il danno intero prima della resistenza.");
    return { mode:"damage", amount:Math.floor((ward?.remaining ?? damage) / 2) };
  }
  if (featureId !== REBUKE) throw new Error("Supplica non valida.");
  if (!signed(data,"wearer",data.links?.find(l=>l.field==="wearer")?.id,limit)) throw new Error("Collega il portatore in Modifica → Incantesimi.");
  if (!Number.isFinite(distance) || distance > 9) throw new Error("L’attaccante deve essere entro 9 m dal warlock.");
  return { mode:"damage", amount:componentDamageAfterDefense(ward?.remaining ?? limit,"full",damageDefenseFor(defenses,"psychic")) };
}
