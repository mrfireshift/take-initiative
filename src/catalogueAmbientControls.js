import { ID } from "./constants.js";
import { resolveOutside } from "./catalogueAmbientFacts.js";
import { appendSensor } from "./catalogueAmbientSensorControls.js";

// The existing spell record belongs to the addressee. A reply is a new
// private visual cue, never inferred from elapsed time or the turn change.
export async function confirmedReply(api, current, recipientId, spell) {
  const { spellId, casterId, instanceId } = spell || {};
  if (spellId !== "message" || !casterId || !instanceId || !recipientId || casterId === recipientId || !current()) return null;
  const call = { spellId, casterId, targetIds:[recipientId], lifecycleId:instanceId,
    eventId:instanceId + ":reply", persistent:false, facts:{ applied:[recipientId], reply:true } };
  const confirmed = await resolveOutside(api,call);
  if (!confirmed || await api.player.getRole() !== "GM" || !current()) return null;
  return call;
}

export function appendOutsideControls(list, token, current, { api, send }) {
  const effects = token?.metadata?.[ID + "/meta"]?.[ID + "/spells"];
  for (const spell of Array.isArray(effects) ? effects : []) {
    if (spell?.spellId === "scrying") appendSensor(list,token,current,api,spell);
    if (spell?.spellId !== "message" || !spell.instanceId || !spell.casterId || spell.active === false
        || !spell.appliedAt || spell.appliedAt.actorId || spell.appliedAt.turnKey) continue;
    const row = document.createElement("div"), button = document.createElement("button"), hint = document.createElement("small");
    row.className = "rest-actions";
    button.type = "button";
    button.dataset.spellCue = "message-reply";
    button.textContent = "Messaggio · conferma risposta";
    hint.textContent = "Solo VFX fuori iniziativa. Conferma se la creatura ha risposto" +
      (spell.casterName ? " a " + spell.casterName : "") + ".";
    button.onclick = async () => {
      if (!current() || button.disabled) return;
      button.disabled = true;
      let sent = false;
      try {
        const event = await confirmedReply(api,current,token.id,spell);
        if (!event) throw Error("Controlla l’effetto attivo e l’ordine di iniziativa.");
        const result = await send(event);
        if (!result?.sent) throw Error("Animazione non disponibile.");
        sent = true;
        hint.textContent = "Risposta confermata.";
      } catch (error) {
        hint.textContent = error.message;
      } finally {
        button.disabled = sent;
      }
    };
    row.append(button,hint);
    list.appendChild(row);
  }
}
