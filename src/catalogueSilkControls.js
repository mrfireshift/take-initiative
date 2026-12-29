import { hostClock } from "#platform";
import { ID } from "./constants.js";
import { PREPARE_AHEAD_MS, SHORT_CLIP_LEAD_MS } from "./animationClockCore.js";
import { cutFrame, validCell, web } from "./catalogueSilk.js";
import { burnedCells, silkCells, silkRoot } from "./catalogueSilkFacts.js";

function webs(token) {
  const meta = token?.metadata?.[ID + "/meta"];
  const spells = [...Object.values(meta?.[ID + "/concentration"] || {}),
    ...(Array.isArray(meta?.[ID + "/spells"]) ? meta[ID + "/spells"] : [])];
  return new Set(spells.filter(s=>s?.spellId === web && s.instanceId && s.active !== false
    && (!s.casterId || s.casterId === token.id)).map(s=>s.instanceId));
}

function matching(root,casterId,instanceId) {
  const z = silkRoot(root);
  return z?.spellId === web && z.instanceId === instanceId && z.casterId === casterId;
}

// Store only the visual stencil on this particular root. The area, triggers,
// saves, occupants, HP and terrain remain under the control of the table.
export function markCell(root,casterId,instanceId,index,start) {
  if (!matching(root,casterId,instanceId)) return false;
  const holes = burnedCells(root,instanceId);
  if (index === null) {
    if (!holes.length) return false;
    delete root.metadata[silkCells];
    return true;
  }
  if (!validCell(index) || holes.includes(index) || !Number.isFinite(start)) return false;
  const previous = root.metadata[silkCells];
  const cutAt = {};
  for (const k of holes) {
    const at = previous?.cutAt?.[k];
    if (Number.isFinite(at) && at > start - PREPARE_AHEAD_MS) cutAt[k] = at;
  }
  cutAt[index] = start + cutFrame * 1000 / 30;
  root.metadata[silkCells] = { instanceId, holes:[...holes,index], cutAt };
  return true;
}

export async function changeWeb({api,send,current,casterId,instanceId,index}) {
  if (!current() || await api.player.getRole() !== "GM") return;
  const items = await api.scene.items.getItems();
  const caster = items.find(t=>t.id === casterId);
  const root = items.find(t=>matching(t,casterId,instanceId));
  if (!current() || !root || !webs(caster).has(instanceId)) return;
  const clock = hostClock();
  const start = clock ? clock() + SHORT_CLIP_LEAD_MS : Date.now();
  let changed = false;
  await api.scene.items.updateItems([root.id],([draft])=>{
    changed = current() && markCell(draft,casterId,instanceId,index,start);
  });
  if (!changed || index === null) return changed;
  // A metadata update may have redrawn the GM's sheet. The cue belongs to the
  // committed root, not to the lifetime of the button that started the action.
  const [committed] = await api.scene.items.getItems([root.id]);
  if (!matching(committed,casterId,instanceId) || !burnedCells(committed,instanceId).includes(index)) return;
  const eventId = crypto.randomUUID();
  const result = await send({spellId:web,casterId,zoneId:root.id,targetIds:[],eventId,
    lifecycleId:eventId,persistent:false,facts:{cue:"burn",zoneOf:instanceId,index,
      ...(clock ? {silkStart:start} : {})}});
  if (!result?.sent) throw Error("Casella aggiornata, animazione non disponibile.");
  return true;
}

export function appendSilkControls(list,token,current,{api,send}) {
  for (const instanceId of webs(token)) {
    const row = document.createElement("div"), pick = document.createElement("select");
    const burn = document.createElement("button"), reset = document.createElement("button");
    const hint = document.createElement("small");
    row.className = "rest-actions";
    pick.dataset.silkCell = burn.dataset.silkBurn = reset.dataset.silkReset = instanceId;
    pick.setAttribute("aria-label","Casella di Ragnatela incendiata");
    pick.title = "Da sinistra in alto, per righe";
    for (let k=0;k<16;k++) pick.add(new Option("Riga "+(1+Math.floor(k/4))+" · colonna "+(1+k%4),String(k)));
    burn.type = reset.type = "button";
    burn.textContent = "Ragnatela · brucia casella";
    reset.textContent = "Ripristina tela";
    hint.textContent = "Solo VFX · conferma la casella incendiata al tavolo.";
    const apply = async index => {
      burn.disabled = reset.disabled = true;
      try {
        const done = await changeWeb({api,send,current,casterId:token.id,instanceId,index});
        if (current()) hint.textContent = done ? (index === null ? "Tela ripristinata." : "Casella bruciata.")
          : "Nessuna variazione. Controlla la casella e la zona.";
      } catch (error) {
        if (current()) hint.textContent = error.message || "Verifica la Ragnatela.";
      } finally {
        burn.disabled = reset.disabled = false;
      }
    };
    burn.onclick = () => apply(Number(pick.value));
    reset.onclick = () => apply(null);
    row.append(pick,burn,reset,hint);
    list.appendChild(row);
  }
}
