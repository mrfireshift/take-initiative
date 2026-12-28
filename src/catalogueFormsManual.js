import { ID } from "./constants.js";

// Only outcomes left to the GM. Existing tokens, no summons, no mutation.
// Choose the larger footprint from the table if the token still has its old size.
const insect = "giant-insect", size = "enlarge-reduce", pure = "true-polymorph";
const cues = [
  [insect, "Centopiedi giganti", "wingless", 10],
  [insect, "Ragni giganti", "wingless", 3],
  [insect, "Vespe giganti", "winged", 5],
  [insect, "Scorpione gigante", "wingless", 1],
  [insect, "Insetti · ritorno", "", 10, true],
  [size, "Oggetto · ingrandimento", "enlarge", 1],
  [size, "Oggetto · fine ingrandimento", "enlarge", 1, true],
  [size, "Oggetto · riduzione", "reduce", 1],
  [size, "Oggetto · fine riduzione", "reduce", 1, true],
  [pure, "Metamorfosi pura · da oggetto a creatura", "object", 1],
  [pure, "Metamorfosi pura · da creatura a oggetto", "object", 1],
  [pure, "Metamorfosi pura · dissoluzione con oggetto", "object", 1, true],
].map(([spellId, label, choice, max, end], index) => ({ index, spellId, label, choice, max, end }));

const metadata = token => token?.metadata?.[ID + "/meta"] || {};
function insectTracker(caster) {
  const spells = metadata(caster)[ID + "/spells"];
  return Array.isArray(spells) && spells.find(s => s?.spellId === insect && s.casterId === caster.id
    && s.instanceId && s.active !== false && s.castContext?.phase !== "prepare")?.instanceId;
}

export function manualFormChoices(caster, known) {
  const tracker = insectTracker(caster);
  return cues.filter(c => c.spellId === insect ? tracker || (c.end && known.has(insect)) : known.has(c.spellId))
    .map(c => ({ ...c, ...(c.spellId === insect ? { tracker } : {}) }));
}

// The click attests the actual outcome. Verify the scene selection again before
// sending. A manual return owns no spell lifecycle and cannot end anyone's loop.
export function confirmedForms(caster, known, prior, targets, span, key) {
  if (!caster?.id || !key || !Number.isInteger(span) || span < 0 || span > 4) return [];
  const cue = manualFormChoices(caster, known).find(c => c.index === prior?.index && c.tracker === prior.tracker);
  if (!cue || !targets.length || targets.length > cue.max || new Set(targets.map(t => t?.id)).size !== targets.length) return [];
  if (targets.some(t => !t?.id || t.id === caster.id || t.attachedTo || t.type !== "IMAGE" || t.visible === false ||
    !["PROP", "CHARACTER"].includes(t.layer) || (cue.spellId === size && t.layer !== "PROP") ||
    (cue.spellId === pure && metadata(t).conditions?.instances?.some(c =>
      c?.active !== false && c?.mechanics?.transformation?.kind === pure)))) return [];
  return targets.map(({ id }, index) => ({
    spellId: cue.spellId, casterId: caster.id, targetIds: [id], persistent: false,
    eventId: key + ":" + index, lifecycleId: key + ":" + index,
    mode: cue.end ? "end" : "start",
    facts: { forms: [{ id, choice: cue.choice, span, index, count: targets.length }] },
  }));
}

export function appendFormControls(list, caster, current, { api, known, send }) {
  const choices = manualFormChoices(caster, known(caster));
  if (!choices.length) return;
  const row = document.createElement("div");
  row.className = "rest-actions";
  const menu = document.createElement("select"), footprint = document.createElement("select");
  menu.setAttribute("aria-label", "Cambio di forma confermato dal GM");
  footprint.setAttribute("aria-label", "Sagoma maggiore in caselle");
  menu.add(new Option("Esito confermato…", ""));
  for (const c of choices) menu.add(new Option(c.label, String(c.index)));
  footprint.add(new Option("Sagoma in mappa", "0"));
  for (let n = 1; n <= 4; n++) footprint.add(new Option(n === 1 ? "1 casella" : n + " caselle", String(n)));
  const button = document.createElement("button"), hint = document.createElement("small");
  button.type = "button";
  button.dataset.spellCue = "manual-form";
  button.textContent = "Mostra animazione";
  button.disabled = true;
  hint.textContent = "Solo VFX · seleziona gli esemplari o l’oggetto in mappa.";
  menu.onchange = () => { button.disabled = !menu.value; };
  button.onclick = async () => {
    const chosen = choices.find(c => String(c.index) === menu.value);
    if (!chosen || !current()) return;
    button.disabled = menu.disabled = footprint.disabled = true;
    try {
      const ids = await api.player.getSelection();
      if (!ids?.length || ids.length > chosen.max)
        throw Error(chosen.max === 1 ? "Seleziona un solo soggetto." : "Seleziona da 1 a " + chosen.max + " esemplari.");
      const items = await api.scene.items.getItems([caster.id, ...ids]);
      const byId = new Map(items.map(item => [item.id, item]));
      const live = byId.get(caster.id);
      if (!live || await api.player.getRole() !== "GM" || !current()) return;
      const events = confirmedForms(live, known(live), chosen, ids.map(id => byId.get(id)),
        Number(footprint.value), "manual-form:" + crypto.randomUUID());
      if (!events.length) throw Error("Verifica l’effetto e i soggetti visibili selezionati.");
      const sent = await Promise.all(events.map(send));
      const count = sent.filter(result => result?.sent).length;
      hint.textContent = chosen.label + " · animazioni inviate " + count + " su " + events.length;
      menu.value = "";
    } catch (error) {
      hint.textContent = error.message;
    } finally {
      menu.disabled = footprint.disabled = false;
      button.disabled = !menu.value;
    }
  };
  row.append(menu, footprint, button, hint);
  list.appendChild(row);
}
