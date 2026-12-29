import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { emitMatchedSpellVisual, emitMatchedSpellVisualEnd } from "./embersMatchedVisualRenderer.js";
import { getInitiativeCard } from "./initiativeCards.js";
import { spellbookGroupsForProfile } from "./spellbookCatalog.js";
import { appendDancingControls } from "./catalogueLights.js";
import { appendOutsideControls } from "./catalogueAmbientControls.js";
import { appendGroundControls } from "./catalogueGroundControls.js";
import { appendSilkControls } from "./catalogueSilkControls.js";
import { appendNatureControls } from "./revNatureControls.js";
import { appendBarrierControls } from "./catalogueBarrierControls.js";
import { appendFormControls } from "./catalogueFormsManual.js";
import { appendRevBuffControls } from "./revBuffControls.js";

const field = ID + "/lightVisual";
const effects = token => token?.metadata?.[ID + "/meta"]?.[ID + "/spells"] || [];

const CONTROL_FLAMES = "xanathar-controllare-fiamme";
const FLAME_ACTIONS = [["extend", "Estendi"], ["swell", "Divampa"], ["douse", "Spegni"], ["shape", "Dai forma"]];

// Control Flames leaves nothing on the map: whoever knows it shows on the flame selected what the caster did to it.
function appendFlameControls(list, token, current) {
  if (!spellbookGroupsForProfile(getInitiativeCard(token)).some(({ spells }) => spells.some(({ id }) => id === CONTROL_FLAMES))) return;
  const row = document.createElement("div");
  row.className = "rest-actions";
  const hint = document.createElement("small");
  hint.textContent = "Controllare fiamme · solo VFX · seleziona l’oggetto o la pedina in fiamme.";
  for (const [cue, label] of FLAME_ACTIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.spellCue = `${CONTROL_FLAMES}:${cue}`;
    button.textContent = label;
    button.onclick = async () => {
      button.disabled = true;
      try {
        const ids = await OBR.player.getSelection();
        const [target] = ids?.length === 1 ? await OBR.scene.items.getItems(ids) : [];
        if (!target || target.id === token.id || target.type !== "IMAGE" || !["PROP","CHARACTER"].includes(target.layer)
          || target.visible === false) throw Error("Seleziona un oggetto o una pedina visibile.");
        if (await OBR.player.getRole() !== "GM" || !current()) return;
        const eventId = crypto.randomUUID();
        const result = await emitMatchedSpellVisual({ spellId: CONTROL_FLAMES, casterId: token.id, targetIds: [target.id],
          eventId, lifecycleId: eventId, facts: { cue }, persistent: false });
        if (!result?.sent) throw Error("Animazione non disponibile.");
        hint.textContent = `Controllare fiamme · ${label} · ${target.name}`;
      } catch (error) {
        hint.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
    row.append(button);
  }
  row.append(hint);
  list.appendChild(row);
}

// The explicitly labelled landing and d4 commands end the individual benefit.
// The other visual controls only confirm at-table facts.
export function appendUtilityControls(list, token, current) {
  appendRevBuffControls(list, token, current, { api:OBR, send:emitMatchedSpellVisual });
  appendDancingControls(list, token, current, OBR);
  appendOutsideControls(list, token, current, { api:OBR, send:emitMatchedSpellVisual });
  appendGroundControls(list, token, current, OBR);
  appendSilkControls(list, token, current, { api: OBR, send: emitMatchedSpellVisual });
  appendNatureControls(list, token, current, { api: OBR, send: emitMatchedSpellVisual });
  appendFlameControls(list, token, current);
  appendBarrierControls(list, token, current, { api: OBR, send: emitMatchedSpellVisual });
  appendFormControls(list, token, current, {
    api: OBR, send: emitMatchedSpellVisual,
    known: item => new Set(spellbookGroupsForProfile(getInitiativeCard(item)).flatMap(group => group.spells.map(spell => spell.id))),
  });
  for (const effect of effects(token)) {
    const { spellId, instanceId, casterId } = effect;
    if (!instanceId || !casterId || !["light","guidance","detect-magic","shield"].includes(spellId)) continue;
    if (spellId === "guidance" && token.metadata[ID + "/guidanceSpent"] === instanceId) continue;
    const source = token.metadata[field];
    const linked = spellId === "light" && source?.instanceId === instanceId;
    const row = document.createElement("div");
    row.className = "rest-actions";
    const hint = document.createElement("small");
    hint.textContent = spellId === "shield" ? "Solo VFX · seleziona l’aggressore se Scudo ha fermato un attacco. Dardi automatici."
      : spellId === "light" ? "Solo VFX · conferma l’oggetto o chi lo porta dopo l’eventuale TS."
      : spellId === "guidance" ? "Solo VFX · rimuovi il beneficio usato dal tracker."
      : "Solo lanciatore e GM · conferma azione, magia visibile e barriere.";
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.spellCue = spellId;
    button.textContent = spellId === "shield" ? "Conferma parata" : spellId === "guidance" ? "Guida · d4 speso"
      : spellId === "detect-magic" ? "Mostra aura sulla selezione"
      : linked ? source.covered ? "Scopri Luce" : "Copri Luce" : "Accendi Luce sulla selezione";
    button.onclick = async () => {
      button.disabled = true;
      try {
        const ids = linked ? [source.targetId] : spellId === "guidance" ? [token.id] : await OBR.player.getSelection();
        if (ids?.length !== 1) throw Error("Seleziona un oggetto o una creatura.");
        const items = await OBR.scene.items.getItems([...new Set([token.id, casterId, ids[0]])]);
        const target = items.find(t => t.id === ids[0]);
        const caster = items.find(t => t.id === casterId);
        const owner = items.find(t => t.id === token.id);
        if (!caster || !effects(owner).some(e => e.instanceId === instanceId && e.spellId === spellId)) throw Error("Effetto terminato.");
        if (!target || target.type !== "IMAGE" || !["PROP","CHARACTER"].includes(target.layer)
          || target.visible === false) throw Error("Seleziona una pedina o un oggetto visibile.");
        if (spellId === "detect-magic") {
          const [dpi, grid] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
          const scale = grid?.parsed || grid;
          const range = scale?.multiplier > 0 ? dpi * (/^m/i.test(scale.unit) ? 9 : 30) / scale.multiplier : dpi * 6;
          if (!(Math.hypot(caster.position.x-target.position.x, caster.position.y-target.position.y) <= range))
            throw Error("Fuori dal raggio di 9 m.");
        }
        if (await OBR.player.getRole() !== "GM" || !current()) return;
        const event = { spellId, casterId, targetIds: ids, lifecycleId: instanceId, eventId: crypto.randomUUID() };
        if (spellId === "light") {
          const state = { instanceId, targetId: target.id, covered: !!linked && !source.covered };
          await OBR.scene.items.updateItems([token.id], records => {
            const item = records[0];
            if (effects(item).some(s => s.instanceId === instanceId)) item.metadata[field] = state;
          });
          if (state.covered) return;
          event.facts = { cue: "kindle" };
        } else if (spellId === "shield") {
          if (caster.id === target.id) throw Error("Seleziona l’aggressore.");
          event.facts = { cue: "parry" };
          event.persistent = false;
        } else if (spellId === "guidance") {
          if (owner.metadata[ID + "/guidanceSpent"] === instanceId) return;
          await OBR.scene.items.updateItems([token.id], records => {
            if (effects(records[0]).some(s => s.instanceId === instanceId))
              records[0].metadata[ID + "/guidanceSpent"] = instanceId;
          });
          await emitMatchedSpellVisualEnd(event);
          event.lifecycleId = event.eventId;
          event.facts = { cue: "spend" };
          event.persistent = false;
        } else {
          event.eventId = instanceId + ":reveal:" + target.id;
          event.facts = { cue: "reveal" };
        }
        const result = await emitMatchedSpellVisual(event);
        if (!result?.sent) throw Error("Animazione non disponibile.");
        hint.textContent = "Solo animazione · " + target.name;
      } catch (error) {
        hint.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
    row.append(button, hint);
    list.appendChild(row);
  }
}
