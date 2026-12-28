import { GATE, GLOBE, SPHERE, WALL } from "./catalogueBarrier.js";
import {
  barrierSpells, barrierRoot, barrierPreview, brokenBarrier, farPortal, gateRotation, GATE_TURN,
} from "./catalogueBarrierFacts.js";
import { publicToken } from "./visualAudience.js";

const publicSubject = (item,allowObject=false) => item?.id && item.type === "IMAGE"
  && (item.layer === "CHARACTER" || allowObject && item.layer === "PROP") && !item.attachedTo && publicToken(item);
const same = (item, spell) => barrierSpells(item).some(s => s.spellId === spell.spellId
  && s.instanceId === spell.instanceId && s.casterId === spell.casterId);
const key = (api, instanceId) => api.room?.id && instanceId
  ? "ti-barrier:" + api.room.id + ":" + instanceId : null;

function pending(api, instanceId) {
  try {
    const name = key(api,instanceId);
    if (!name) return null;
    const cue = JSON.parse(localStorage.getItem(name));
    if (cue?.instanceId === instanceId && Number.isFinite(cue.until)
      && cue.until >= Date.now() && cue.until - Date.now() <= 60000) return cue;
    if (cue) localStorage.removeItem(name);
  } catch { /* The incantation can still end without the optional cue. */ }
  return null;
}

// A pending cause lives only in this GM's browser and room. Any actual end
// consumes it, even a save, an unrelated loss of concentration or a tick.
// A rejected command is not an end and cannot send a destructive visual.
export async function consumeBarrierBreak(api, entry, mutation, current) {
  if (![SPHERE,WALL].includes(entry.spellId) || mutation?.duplicate) return null;
  try {
    const cue = pending(api,entry.lifecycleId);
    if (!cue || !current()) return null;
    localStorage.removeItem(key(api,entry.lifecycleId));
    const args = brokenBarrier(entry,mutation,cue,Date.now());
    if (!args || await api.player.getRole() !== "GM" || await api.player.getId() !== cue.player) return null;
    const ids = [args.casterId, ...args.targetIds];
    const items = await api.scene.items.getItems(ids);
    if (!current() || !ids.every(id => publicSubject(items.find(t => t.id === id),id !== cue.source))) return null;
    return { ...args, partial:false };
  } catch { return null; }
}

export function excludedGlobe(spell, root, source, eventId) {
  const preview = barrierPreview(root);
  if (!eventId || spell?.spellId !== GLOBE || !publicSubject(source) || !publicToken(root)
      || barrierRoot([root],spell)?.id !== root.id || preview?.type !== "circle" || !(preview.radius > 0)) return null;
  const length = Math.hypot(source.position?.x - preview.start.x,source.position?.y - preview.start.y);
  if (!(length > preview.radius)) return null;
  return { eventId, lifecycleId:eventId, spellId:GLOBE, casterId:source.id, targetIds:[], zoneId:root.id,
    preview, persistent:false, facts:{ cue:"excluded", excluded:true } };
}

export function gateTurn(draft, spell, which, degrees) {
  if (spell?.spellId !== GATE || draft?.id !== spell.casterId || !same(draft,spell)
    || !["both","near","far"].includes(which) || !Number.isInteger(degrees)
    || !degrees || Math.abs(degrees) > 180) return false;
  const instanceId = spell.instanceId;
  // Leave the actual area, token facing and spell record untouched.
  draft.metadata[GATE_TURN] = {
    instanceId,
    near:gateRotation(draft,instanceId,false) + (which === "far" ? 0 : degrees),
    far:gateRotation(draft,instanceId,true) + (which === "near" ? 0 : degrees),
  };
  return true;
}

const labels = {
  [GATE]:"Portale Arcano · ruota",
  [GLOBE]:"Globo · conferma incantesimo escluso",
  [SPHERE]:"Sfera elastica · conferma Disintegrazione",
  [WALL]:"Muro di forza · conferma Disintegrazione",
};

// Only the GM sees these controls. Recheck both the role and the spell
// instance at the moment of use, in case the popup outlived its scene.
export function appendBarrierControls(list, token, current, { api, send }) {
  for (const spell of barrierSpells(token)) {
    const { spellId, instanceId, casterId } = spell;
    if (!casterId || (spellId !== SPHERE && casterId !== token.id)) continue;
    const row = document.createElement("div"), button = document.createElement("button");
    const hint = document.createElement("small");
    row.className = "rest-actions";
    button.type = "button";
    button.dataset.spellCue = "barrier-" + spellId;
    button.textContent = labels[spellId];
    const gate = spellId === GATE, globe = spellId === GLOBE;
    let which, degrees;
    if (gate) {
      which = document.createElement("select");
      which.setAttribute("aria-label","Varchi da ruotare");
      which.add(new Option("Entrambi","both"));
      which.add(new Option("Primo","near"));
      which.add(new Option("Secondo","far"));
      degrees = document.createElement("input");
      Object.assign(degrees,{ type:"number", min:"-180", max:"180", step:"1", value:"90" });
      degrees.setAttribute("aria-label","Gradi di rotazione in senso orario");
      row.append(which,degrees);
    }
    const reset = () => {
      button.textContent = labels[spellId];
      hint.textContent = gate ? "Solo VFX · da −180 a 180 gradi. Positivi in senso orario."
        : globe ? "Seleziona in mappa chi ha lanciato dall’esterno una magia esclusa dal globo."
        : "Seleziona chi ha lanciato il raggio. Dopo la conferma rimuovi tu l’effetto entro un minuto.";
    };
    const armed = () => {
      button.textContent = "Annulla conferma · " + (spellId === WALL ? "Muro di forza" : "Sfera elastica");
      hint.textContent = "Usa × o Termina entro un minuto. Il raggio appare solo alla rimozione.";
    };
    let cancel = !gate && !globe && pending(api,instanceId)?.owner === token.id;
    if (cancel) armed(); else reset();
    button.onclick = async () => {
      if (!current()) return;
      button.disabled = true;
      try {
        if (await api.player.getRole() !== "GM" || !current()) return;
        if (cancel) {
          localStorage.removeItem(key(api,instanceId));
          cancel = false;
          reset();
          return;
        }
        const ids = gate ? [] : await api.player.getSelection();
        if (!gate && ids?.length !== 1) throw Error("Seleziona in mappa un solo lanciatore.");
        const player = await api.player.getId();
        const items = await api.scene.items.getItems();
        const owner = items.find(t => t.id === token.id);
        const root = barrierRoot(items,spell);
        if (!current()) return;
        if (!same(owner,spell) || (spellId !== SPHERE && !root?.id))
          throw Error("L’effetto non è più attivo.");
        if (gate) {
          if (which.value !== "near" && !farPortal(items,root))
            throw Error("Apri il secondo portale o scegli solo il primo.");
          let changed = false;
          await api.scene.items.updateItems([casterId], drafts => {
            if (current()) changed = gateTurn(drafts[0],spell,which.value,Number(degrees.value));
          });
          if (!changed) throw Error("Verifica il portale e i gradi di rotazione.");
          hint.textContent = "Orientamento aggiornato.";
          return;
        }
        const source = items.find(t => t.id === ids[0]);
        if (!publicSubject(source)) throw Error("Seleziona un lanciatore visibile.");
        if (globe) {
          const cue = excludedGlobe(spell,root,source,"globe:" + crypto.randomUUID());
          if (!cue) throw Error("Verifica la posizione esterna e la visibilità del globo.");
          const result = await send(cue);
          hint.textContent = result?.sent ? "Contatto inviato." : "Contatto non inviato.";
          return;
        }
        if (spellId === SPHERE && (!publicSubject(owner,true) || owner.id === source.id))
          throw Error("Il bersaglio deve essere visibile e distinto dal lanciatore.");
        const name = key(api,instanceId);
        if (!name || !player) throw Error("Stanza o giocatore non disponibile.");
        localStorage.setItem(name,JSON.stringify({ spellId, instanceId, casterId, player,
          owner:owner.id, source:source.id, until:Date.now()+60000 }));
        cancel = true;
        armed();
      } catch (error) {
        hint.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
    row.append(button,hint);
    list.appendChild(row);
  }
}
