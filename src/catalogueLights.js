// Party 002 B. A light is anchored only after the GM identifies its prop.
// The spell, the physical move and the vision radius remain owned by the game.
import { ID } from "./constants.js";
import { publicToken } from "./visualAudience.js";

export const DANCING = "dancing-lights";
export const LIGHTS = ID + "/dancingLightsVisual";
const effects = token => token?.metadata?.[ID + "/meta"]?.[ID + "/spells"];
const active = (token, id) => !!id && Array.isArray(effects(token)) &&
  effects(token).some(s => s?.instanceId === id && s.spellId === DANCING && s.casterId === token.id);
const usable = item => item?.type === "IMAGE" && ["PROP","CHARACTER"].includes(item.layer) && publicToken(item);
const distinct = ids => Array.isArray(ids) && ids.length > 0 && ids.length <= 4
  && ids.every(id => typeof id === "string" && id.length > 0 && id.length <= 256) && new Set(ids).size === ids.length;

export function dancingState(items, owner, instanceId) {
  const caster = items.find(item => item.id === owner);
  const state = caster?.metadata?.[LIGHTS];
  if (!state || state.instanceId !== instanceId || !active(caster, instanceId)
    || !["wisp","figure"].includes(state.shape) || !distinct(state.ids)
    || (state.shape === "figure" && state.ids.length !== 1)) return null;
  // Do not turn hidden objects into public targets. Preserve the original
  // phase of each visible wisp when one of the others disappears.
  const slots = state.ids.map((id,i)=>({id,i})).filter(({id})=>usable(items.find(item=>item.id===id)));
  return slots.length ? { shape:state.shape, slots } : null;
}

export function lightsSignature(items) {
  const refs = [];
  for (const token of items) {
    const id = token?.metadata?.[LIGHTS]?.instanceId;
    if (!id) continue;
    const state = dancingState(items,token.id,id);
    if (state) refs.push([token.id,id,state]);
  }
  return refs.length ? JSON.stringify(refs) : "";
}

export function dancingLayers({ score, effects, mode, targets, facts, dpi, gridScale }) {
  const state = facts?.lights;
  if (mode === "end" || !state || !Array.isArray(state.slots)) return [];
  const phase = score.phases.find(p => p.rule === state.shape);
  if (!phase || !distinct(state.slots.map(s=>s?.id)) || (state.shape === "figure" && state.slots.length !== 1)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  return state.slots.flatMap(({ id, i }) => {
    const target = targets.find(t => t.id === id);
    if (!target || !Number.isInteger(i) || i < 0 || i > 3) return [];
    return [{ effectId:phase.id, effect:effects[phase.id], kind:"circle", anchor:"target",
      persistent:true, center:target.center, radius:cell/2, scale:1, delay:0, layer:"ATTACHMENT",
      targetId:id, attachedTo:"target", wisp:{ shape:state.shape, slot:i },
      ...(i ? { offsetMs:i * 13 * 1000 / 30 } : {}) }];
  });
}

export function appendDancingControls(list, token, current, api) {
  const spell = effects(token)?.find(s=>s?.spellId===DANCING && s.casterId===token.id);
  if (!spell?.instanceId) return;
  const { instanceId } = spell;
  const row = document.createElement("div"), shape = document.createElement("select");
  const hint = document.createElement("small"), button = document.createElement("button");
  row.className = "rest-actions";
  shape.setAttribute("aria-label","Forma delle Luci danzanti");
  shape.add(new Option("Da una a quattro luci","wisp"));
  shape.add(new Option("Forma umanoide","figure"));
  shape.add(new Option("Spegni solo i VFX","off"));
  button.type = "button";
  button.dataset.spellCue = DANCING;
  button.textContent = "Luci danzanti · conferma";
  hint.textContent = "Solo VFX · seleziona gli oggetti o le pedine che rappresentano le luci.";
  button.onclick = async () => {
    if (!current()) return;
    button.disabled = true;
    try {
      const value = shape.value;
      const ids = value === "off" ? [] : await api.player.getSelection();
      if (value !== "off" && (!distinct(ids) || (value === "figure" && ids.length !== 1)))
        throw Error(value === "figure" ? "Seleziona un solo oggetto." : "Seleziona da uno a quattro oggetti.");
      const items = await api.scene.items.getItems([...new Set([token.id,...ids])]);
      if (ids.some(id=>!usable(items.find(t=>t.id===id)))) throw Error("Seleziona solo oggetti o pedine visibili.");
      if (!current() || await api.player.getRole() !== "GM" || !current()) return;
      await api.scene.items.updateItems([token.id], ([owner]) => {
        if (!active(owner,instanceId)) throw Error("Luci danzanti è terminato.");
        if (value === "off") delete owner.metadata[LIGHTS];
        else owner.metadata[LIGHTS] = { instanceId, shape:value, ids };
      });
    } catch (e) { hint.textContent = e.message || "Verifica la selezione."; }
    finally { button.disabled = false; }
  };
  row.append(shape,button,hint);
  list.append(row);
}
