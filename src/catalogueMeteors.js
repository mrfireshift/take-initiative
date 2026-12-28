// Le Meteore di Melf si consumano nell'ordine in cui passano davanti al bersaglio.
// Una carica non identifica una posizione nell'orbita. Ogni finestra conserva
// quindi le proprie braci superstiti e aggiunge solo le mancanti.
import { ID } from "./constants.js";
import { fireScores } from "./fireScores.js";
import { emberTurn } from "./fireLayers.js";

export const meteors = "xanathar-minuscole-meteore-di-melf";
const phase = fireScores.find(s => s.id === meteors).phases.find(p => p.phase === "loop");
const revolution = phase.frames * 1000 / (phase.fps || 30);
const array = value => Array.isArray(value) ? value : [];
const spells = state => array(state?.spells ?? state?.[ID + "/spells"]);
const matches = (s, owner, id) => s?.spellId === meteors && id && s.instanceId === id && owner && s.casterId === owner;
const live = entry => entry?.effectId === phase.id && Number.isInteger(entry.ember) && !entry.leaving && !entry.departing;

function stock(spell) {
  const uses = spell?.castContext?.uses;
  if (uses?.key === "meteors" && Number.isInteger(uses.remaining) && uses.remaining > 0
    && Number.isInteger(uses.total) && uses.total >= 6 && uses.total <= 18 && !(uses.total % 2)
    && uses.remaining < uses.total) return uses;
}

export function refundedMeteor(before, spell, owner) {
  if (!matches(spell,owner,spell?.instanceId)) return false;
  const prior = stock(array(before).find(s => matches(s,owner,spell.instanceId)));
  const now = stock(spell);
  return !!prior && now?.total === prior.total && now.remaining > prior.remaining;
}

// Una scarica valida consuma una sola meteora, anche a terra senza bersagli.
// L'ultima elimina contemporaneamente la concentrazione e l'istanza del mago.
export function remainingMeteors(mutation, action) {
  if (action?.spellId !== meteors || action.actionId !== "melf-meteor"
    || mutation?.status !== "applied" || mutation.duplicate) return null;
  const { casterId,instanceId } = action;
  const row = array(mutation.changes ?? mutation.commitResult?.changes ?? mutation.plan?.changes).find(c => c.id === casterId);
  const own = state => spells(state).find(s => matches(s,casterId,instanceId));
  const prior = stock(own(row?.before));
  if (!prior || !row.after) return null;
  const next = own(row.after);
  if (!next && prior.remaining === 1) return 0;
  const now = stock(next);
  return now?.total === prior.total && now.remaining === prior.remaining-1 ? now.remaining : null;
}

export function missingMeteors(lifecycle, shown) {
  const count = lifecycle?.facts?.embers;
  if (lifecycle?.spellId !== meteors || !Number.isInteger(count) || count < 1 || count > 17) return 0;
  return Math.max(0, count - new Set(shown.filter(live).map(entry => entry.ember)).size);
}

function bearing(entry, at) {
  const elapsed = Math.max(0, at - (entry.playAt ?? entry.localStart ?? at));
  return (entry.turn || 0) + 360 * ((elapsed % revolution) / revolution);
}

// Al rimborso conserva lo sfasamento corrente, senza far ripartire le
// accensioni. Gli indici superstiti possono essere discontinui.
export function restoredMeteors(layers, missing, entries, at) {
  const parent = entries.find(live);
  const delta = parent ? bearing(parent,at)-emberTurn(parent.ember) : 0;
  return layers.slice(0,missing).map(layer => ({ ...layer, rotation:emberTurn(layer.ember)+delta }));
}

export function nearestMeteor(entries, layer, at) {
  const burning = entries.filter(live);
  // Una finestra appena rientrata può già mostrare il numero successivo al tiro.
  if (Number.isInteger(layer.embers) && burning.length <= layer.embers) return;
  const distance = entry => Math.abs((((bearing(entry,at) - layer.release) % 360) + 540) % 360 - 180);
  return burning.sort((a,b) => distance(a)-distance(b))[0];
}

// fire-family/008/src/confronto.py, brace(). Il dardo parte dalla brace
// scelta per quella finestra, non da una circonferenza sullo sfondo.
export function launchMeteor(layer, entry, at) {
  const { hearth,reach,flight } = layer;
  if (!hearth || !Number.isFinite(reach) || !flight?.to) return;
  const radians = bearing(entry,at)*Math.PI/180;
  const from = { x:hearth.x+reach*Math.cos(radians), y:hearth.y+reach*Math.sin(radians) };
  layer.flight = { ...flight,from };
  layer.center = from;
  layer.rotation = Math.atan2(flight.to.y-from.y,flight.to.x-from.x)*180/Math.PI;
}

// La sagoma d'uscita è la stessa per tutte le braci. Il numero e l'angolo
// vengono dalle immagini ancora visibili, anche per gli slot superiori al 3°.
export function meteorEnd(layers, burning, at, spent) {
  const sample = layers[0];
  if (!sample || spent) return [];
  return burning.filter(live).map(entry => ({ ...sample, ember:entry.ember, rotation:bearing(entry,at) }));
}

// Un tiro verso un bersaglio nascosto non viene trasmesso a tutti. Dopo il
// tempo di avvio, allinea soltanto il numero di braci del lanciatore visibile.
// Non dedurre né comunicare a chi assiste la destinazione del tiro.
export function meteorObserver({ schedule, pending, entries, leave, rehydrate }) {
  let known = new Map(), scene;
  const check = (id, value) => {
    if (known.get(id) !== value) return;
    if (pending(id)) return schedule(() => check(id,value), 400);
    const loops = entries(id).filter(e => live(e) && e.attachmentId === value.owner);
    if (loops.length < value.left) rehydrate();
    for (const extra of loops.slice(value.left)) leave(extra,100);
  };
  return (items, epoch) => {
    if (!Array.isArray(items)) return;
    if (scene !== epoch) { known.clear(); scene = epoch; }
    const next = new Map();
    for (const item of items) {
      const owner = item.id;
      for (const spell of spells(item.metadata?.[ID + "/meta"])) {
        if (!matches(spell,owner,spell?.instanceId)) continue;
        const id = spell.instanceId, left = stock(spell)?.remaining;
        if (!left) continue;
        const prior = known.get(id);
        if (prior?.owner === owner && prior.left === left) { next.set(id,prior); continue; }
        const value = { owner,left };
        next.set(id,value);
        // Al primo aggiornamento successivo al rientro la finestra può
        // avere già ridisegnato i cicli, anche senza una fotografia prima.
        if (prior?.owner === owner || entries(id).some(e=>live(e) && e.attachmentId===owner))
          schedule(() => check(id,value),900);
      }
    }
    known = next;
  };
}
