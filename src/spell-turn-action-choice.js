import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { spellAreaOriginWithinRange } from "./spellAreaPlacementCore.js";
import { initializePopoverDrag } from "./popoverDrag.js";

const CHANNEL = `${ID}/spell-turn-prompt-action`;
const META_KEY = `${ID}/meta`;
const params = new URLSearchParams(globalThis.location?.search || "");

// Ogni popover è un realm SDK autonomo: le API OBR non sono affidabili finché
// questo frame non ha completato OBR.onReady(). Il DOM può essere costruito
// subito, ma scene/player/broadcast/popover vengono usati solo dopo questo gate.
const sdkReady = new Promise((resolve) => {
  void OBR.onReady(() => resolve(true));
});

function decodeRequest() {
  try {
    const inline = params.get("request");
    if (inline) return JSON.parse(inline);
    const requestKey = String(params.get("requestKey") || "").trim();
    if (!requestKey) return null;
    return JSON.parse(localStorage.getItem(requestKey) || "null");
  } catch {
    return null;
  }
}

function popoverId(instanceId) {
  const explicit = String(params.get("popoverId") || "").trim();
  if (explicit) return explicit;
  return `${ID}/spell-turn-action-choice/${String(instanceId || "").trim()}`;
}

function actionCopy(action = {}) {
  const id = String(action.actionId || action.action?.id || "");
  if (id === "maximilian-earth-grasp-grab") {
    return "TS For · Trattenuto (al tavolo)";
  }
  if (id === "maximilian-earth-grasp-crush") {
    return "2d6 contundenti · metà su superato";
  }
  if (id === "arcane-hand-clenched") {
    return "Attacco in mischia · 4d8 forza";
  }
  if (id === "arcane-hand-grasping") {
    return "Presa al tavolo · Afferrato";
  }
  if (id === "arcane-hand-crush") {
    return "2d6 + mod contundenti · afferrato";
  }
  if (id === "arcane-hand-forceful") {
    return "Contesa di Forza · spinta al tavolo";
  }
  if (id === "arcane-hand-interposing") {
    return "Mezza copertura contro il bersaglio";
  }
  if (id === "eyebite-saved") {
    return "Immune a questo lancio";
  }
  if (id === "eyebite-asleep") {
    return "Privo di sensi";
  }
  if (id === "eyebite-panicked") {
    return "Spaventato";
  }
  if (id === "eyebite-sickened") {
    return "Svant. attacchi e prove";
  }
  if (id === "spirit-shroud-mark-hit") {
    return "No recupero PF";
  }
  if (id === "telekinesis-maintain") {
    return "Ripeti la contesa";
  }
  if (id === "telekinesis-retarget") {
    return "Nuova creatura, nuova contesa";
  }
  if (id === "control-winds-gusts") {
    return "Svant. a distanza · controvento costo ×2";
  }
  if (id === "control-winds-downdraft") {
    return "Svant. a distanza · TS For in volo";
  }
  if (id === "control-winds-updraft") {
    return "Cadute dimezzate · salti +3 m";
  }
  if (id === "control-winds-pause") {
    return "Mantieni la concentrazione";
  }
  return String(action.action?.detail || "");
}

function point(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function itemCenter(bounds, item) {
  const center = point(bounds?.center);
  if (center) return center;
  const min = point(bounds?.min);
  const max = point(bounds?.max);
  return min && max
    ? { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 }
    : point(item?.position);
}

function conditionInstances(value) {
  if (Array.isArray(value)) return value;
  return Array.isArray(value?.instances) ? value.instances : [];
}

function baseActorId(value) {
  return String(value || "").trim().replace(/::p\d+$/u, "");
}

function selectedEyebiteTargetId(selection = [], targets = []) {
  const exact = new Set((Array.isArray(targets) ? targets : [])
    .map((item) => String(item?.id || "").trim())
    .filter(Boolean));
  const byActor = new Map((Array.isArray(targets) ? targets : [])
    .map((item) => [baseActorId(item?.id), String(item?.id || "").trim()])
    .filter(([actorId, itemId]) => actorId && itemId));
  for (const value of Array.isArray(selection) ? selection : []) {
    const selectedId = String(value || "").trim();
    if (exact.has(selectedId)) return selectedId;
    const mapped = byActor.get(baseActorId(selectedId));
    if (mapped) return mapped;
  }
  return "";
}


function itemHasExcludedEyebiteEffect(item, request) {
  const effectIds = new Set(
    (Array.isArray(request?.actions) ? request.actions : [])
      .flatMap((payload) => [
        ...(Array.isArray(payload?.action?.excludedTargetEffectIds)
          ? payload.action.excludedTargetEffectIds
          : []),
        ...(Array.isArray(payload?.action?.rejectActiveEffectIds)
          ? payload.action.rejectActiveEffectIds
          : []),
      ])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  );
  if (!effectIds.size) return false;
  const conditions = conditionInstances(item?.metadata?.[META_KEY]?.conditions);
  return conditions.some((instance) => (
    String(instance?.parentEffectId || "").trim() === String(request?.instanceId || "").trim()
    && effectIds.has(String(instance?.effectId || "").trim())
  ));
}

async function eyebiteTargets(request) {
  const items = await OBR.scene.items.getItems().catch(() => []);
  const wantedCasterId = baseActorId(request?.casterId);
  const declaredCandidates = (Array.isArray(request?.candidateTargets) ? request.candidateTargets : [])
    .map((entry) => ({
      id: String(entry?.id || "").trim(),
      name: String(entry?.name || "").trim() || "Token",
    }))
    .filter((entry) => entry.id);
  const declaredIds = new Set(declaredCandidates.map((entry) => entry.id));
  const byId = new Map((Array.isArray(items) ? items : []).map((item) => [item?.id, item]));
  const liveCandidates = (Array.isArray(items) ? items : []).filter((item) => (
    item?.layer === "CHARACTER"
    && baseActorId(item?.id) !== wantedCasterId
    && !itemHasExcludedEyebiteEffect(item, request)
    && (!declaredIds.size || declaredIds.has(String(item?.id || "").trim()))
  ));
  const liveCandidateIds = new Set(liveCandidates.map((item) => String(item?.id || "").trim()));
  const candidates = declaredCandidates.length
    ? declaredCandidates
      .filter((entry) => !byId.has(entry.id) || liveCandidateIds.has(entry.id))
      .map((entry) => byId.get(entry.id) || entry)
    : liveCandidates;
  if (!candidates.length) return [];

  const caster = items.find((item) => item?.id === request?.casterId)
    || items.find((item) => baseActorId(item?.id) === wantedCasterId);
  if (!caster) return candidates;

  const [casterBounds, dpi, scale] = await Promise.all([
    OBR.scene.items.getItemBounds([caster.id]).catch(() => null),
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const casterOrigin = itemCenter(casterBounds, caster);
  if (!casterOrigin) return candidates;

  const unrestricted = request?.targetSelectionMode === "free";
  const declaredRange = (Array.isArray(request?.actions) ? request.actions : [])
    .map((payload) => payload?.action?.range)
    .find((range) => Number(range?.value) > 0 && range?.unit === "m");
  const range = unrestricted ? null : (declaredRange || { value: 18, unit: "m" });
  const filtered = [];
  for (const item of candidates) {
    const liveItem = byId.get(item.id) || item;
    const bounds = byId.has(item.id)
      ? await OBR.scene.items.getItemBounds([item.id]).catch(() => null)
      : null;
    const origin = itemCenter(bounds, liveItem);
    if (unrestricted || !origin || spellAreaOriginWithinRange({
      origin,
      casterOrigin,
      range,
      dpi,
      scale: scale?.parsed || scale,
    })) filtered.push(liveItem);
  }
  // Se il frame del popover riceve geometria incoerente/temporaneamente
  // incompleta, non nascondiamo tutti i target: il commit resta il gate
  // autoritativo per i 18 m quando il chooser dichiara una distanza RAW.
  return filtered.length ? filtered : candidates;
}

const listId = params.get("listId") || undefined;
const root = document.getElementById("app");
const single = decodeRequest();
root.dataset.popoverId = listId || popoverId(single?.instanceId);
initializePopoverDrag(root);

if (!listId) {
  mountChoice(root, single);
} else {
  const template = root.cloneNode(true);
  root.classList.add("turn-list");
  root.querySelector("#close").remove();
  root.querySelector("footer").remove();
  const panel = root.querySelector(".panel");
  panel.replaceChildren();
  const entries = new Map();
  let sequence = 0;
  function show(choices) {
    const ids = new Set(choices.map((choice) => choice.instanceId));
    for (const [id, entry] of entries) {
      if (ids.has(id)) continue;
      entry.destroy();
      entry.row.remove();
      entries.delete(id);
    }
    const heading = root.querySelector("#title");
    heading.textContent = choices.length === 1 ? "Azione di turno" : `Azioni di turno · ${choices.length}`;
    const caster = root.querySelector("#subtitle");
    caster.textContent = choices[0]?.casterName || "";
    caster.hidden = !caster.textContent;
    for (const choice of choices) {
      if (entries.has(choice.instanceId)) continue;
      const row = document.createElement("section");
      row.className = "turn-choice";
      row.append(...template.cloneNode(true).children);
      row.querySelector(".header-copy").removeAttribute("data-drag-handle");
      row.querySelector(".header-copy").removeAttribute("draggable");
      row.querySelector(".header-copy").removeAttribute("title");
      row.querySelector(".drag-grip").remove();
      for (const node of row.querySelectorAll("[id]")) {
        node.dataset.field = node.id;
        node.removeAttribute("id");
      }
      const target = row.querySelector('[data-field="target"]');
      target.id = "turn-target-" + ++sequence;
      row.querySelector("label").htmlFor = target.id;
      row.dataset.order = String(choice.listIndex ?? sequence);
      const next = Array.from(panel.children).find((child) => Number(child.dataset.order) > Number(row.dataset.order));
      panel.insertBefore(row, next || null);
      entries.set(choice.instanceId, { row, destroy: mountChoice(row, choice) });
    }
  }
  void sdkReady.then(() => {
    OBR.broadcast.onMessage(CHANNEL, ({ data }) => {
      if (data?.type === "choice-list" && data.listId === listId) show(data.choices);
    });
    return OBR.broadcast.sendMessage(CHANNEL, { type: "choice-list-ready", listId }, { destination: "LOCAL" });
  });
}

function mountChoice(app, request) {
  const field = (name) => app.querySelector(listId ? `[data-field="${name}"]` : "#" + name);
  let disposed = false;
  let unsubscribeMessage = null;
  function syncEyebiteTargetFromSelection(selection, targets) {
    const targetId = selectedEyebiteTargetId(selection, targets);
    if (!targetId || busy || disposed) return;
    targetSelect.value = targetId;
    setStatus("");
    setDirectBusy(false);
  }
  const title = field("title");
  const subtitle = field("subtitle");
  const hint = field("hint");
  const actions = field("actions");
  const close = field("close");
  const targetField = field("targetField");
  const targetSelect = field("target");
  const status = field("status");
  let busy = false;
  let directButtons = [];
  let unsubscribePlayer = null;
  let selectionPollTimer = null;
  let selectionPollBusy = false;

  const choiceId = listId ? `${ID}/spell-turn-action-choice/${request.instanceId}` : app.dataset.popoverId;

  function setStatus(message = "", error = false) {
    status.textContent = String(message || "");
    status.hidden = !message;
    status.dataset.kind = error ? "error" : "";
  }

  function setDirectBusy(value) {
    busy = value === true;
    targetSelect.disabled = busy;
    for (const button of directButtons) button.disabled = busy || !targetSelect.value;
  }

  async function renderEyebiteDirect() {
    await sdkReady;
    const freeTargetSelection = request?.targetSelectionMode === "free";
    // A single action is the main button, and the hint says what it does; several are the list.
    const compact = freeTargetSelection || (Array.isArray(request.actions) && request.actions.length === 1);
    app.dataset.mode = compact ? "compact" : "direct";
    hint.textContent = request?.choiceHint || "";
    hint.hidden = !hint.textContent;
    targetField.hidden = false;
    const targets = await eyebiteTargets(request);
    if (disposed) return;
    targetSelect.replaceChildren(new Option("Seleziona il bersaglio", ""));
    for (const item of targets) {
      targetSelect.appendChild(new Option(String(item?.name || "").trim() || "Token", item.id));
    }
    const requestedTargetId = String(request?.selectedTargetId || "").trim();
    if (requestedTargetId && targets.some((item) => item.id === requestedTargetId)) {
      targetSelect.value = requestedTargetId;
    } else if (targets.length === 1) targetSelect.value = targets[0].id;

    for (const payload of Array.isArray(request.actions) ? request.actions : []) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = compact ? "action action--compact" : "action";
      button.dataset.actionId = String(payload.actionId || "").trim();
      const strong = document.createElement("strong");
      strong.textContent = payload.action?.buttonLabel || payload.action?.label || payload.actionId;
      button.append(strong);
      if (payload.action?.detail) button.title = String(payload.action.detail);
      if (!compact) {
        const detailText = actionCopy(payload);
        if (detailText) {
          const detail = document.createElement("span");
          detail.textContent = detailText;
          button.append(detail);
        }
      }
      button.addEventListener("click", async () => {
        const targetId = String(targetSelect.value || "").trim();
        if (!targetId || busy) return;
        await sdkReady;
        setDirectBusy(true);
        setStatus("Applico l'effetto…");
        await OBR.broadcast.sendMessage(
          CHANNEL,
          {
            type: "apply-choice-action",
            ...(listId ? { listId } : {}),
            instanceId: request.instanceId,
            actionId: payload.actionId,
            targetId,
            turnKey: request.turnKey,
          },
          { destination: "LOCAL" },
        );
      });
      directButtons.push(button);
      actions.append(button);
    }
    targetSelect.addEventListener("change", () => setDirectBusy(false));
    setDirectBusy(false);
    if (!targets.length) {
      setStatus(
        request?.targetSelectionMode === "free"
          ? "Nessun bersaglio disponibile."
          : "Nessun bersaglio valido entro 18 m.",
        true,
      );
    }

    // La selection OBR è un enhancement post-render: non deve mai bloccare la
    // costruzione del chooser. onChange è affiancato da un polling leggero, lo
    // stesso pattern già usato dai popup Effects/Quick HP, perché alcuni frame
    // non ricevono sempre il change event della selection.
    unsubscribePlayer?.();
    unsubscribePlayer = OBR.player.onChange((player) => {
      if (Array.isArray(player?.selection)) {
        syncEyebiteTargetFromSelection(player.selection, targets);
      }
    });
    const refreshSelection = async () => {
      if (selectionPollBusy) return;
      selectionPollBusy = true;
      try {
        const selection = await OBR.player.getSelection();
        syncEyebiteTargetFromSelection(selection, targets);
      } catch {} finally {
        selectionPollBusy = false;
      }
    };
    if (selectionPollTimer) window.clearInterval(selectionPollTimer);
    selectionPollTimer = window.setInterval(() => { void refreshSelection(); }, 150);
    void refreshSelection();
  }

  function renderLegacyChoice() {
    const compact = Array.isArray(request?.actions) && request.actions.length === 1;
    app.dataset.spell = String(request?.spellId || "").trim();
    if (compact) app.dataset.mode = "compact";
    hint.textContent = request?.choiceHint || "";
    hint.hidden = !hint.textContent;
    for (const payload of Array.isArray(request?.actions) ? request.actions : []) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.actionId = String(payload.actionId || "").trim();
      button.className = compact ? "action action--compact" : "action";
      const strong = document.createElement("strong");
      strong.textContent = payload.action?.buttonLabel || payload.action?.label || payload.actionId;
      button.append(strong);
      if (payload.action?.detail) button.title = String(payload.action.detail);
      if (!compact) {
        const detailText = actionCopy(payload);
        if (detailText) {
          const detail = document.createElement("span");
          detail.textContent = detailText;
          button.append(detail);
        }
      }
      button.addEventListener("click", async () => {
        button.disabled = true;
        await sdkReady;
        await OBR.broadcast.sendMessage(
          CHANNEL,
          {
            type: "select-action",
            ...(listId ? { listId } : {}),
            instanceId: request.instanceId,
            actionId: payload.actionId,
            turnKey: request.turnKey,
          },
          { destination: "LOCAL" },
        );
      });
      actions.append(button);
    }
  }

  if (!request) {
    title.textContent = "Azione";
    hint.textContent = "Contesto non disponibile.";
    hint.hidden = false;
    setStatus("Contesto azione non disponibile.", true);
  }

  if (request) {
    title.textContent = request.spellName || request.spellId || "Azione";
    subtitle.textContent = String(request.casterName || "").trim();
    subtitle.hidden = !!listId || !subtitle.textContent;
    if (listId) {
      close.title = `Chiudi · ${title.textContent}`;
      close.setAttribute("aria-label", close.title);
      app.setAttribute("aria-label", title.textContent);
    }
    if (request.spellId === "eyebite" || request.targetSelection === true) {
      void renderEyebiteDirect();
    } else {
      renderLegacyChoice();
    }
  }

  void sdkReady.then(() => {
    if (disposed) return;
    unsubscribeMessage = OBR.broadcast.onMessage(CHANNEL, (event) => {
      const data = event?.data || {};
      if (String(data.instanceId || "") !== String(request?.instanceId || "")) return;
      if (String(data.turnKey || "") !== String(request?.turnKey || "")) return;
      if (data.type === "sync-choice-target") {
        const targetId = String(data.targetId || "").trim();
        if (targetId && [...targetSelect.options].some((option) => option.value === targetId)) {
          targetSelect.value = targetId;
          setStatus("");
          setDirectBusy(false);
        }
        return;
      }
      if (data.type === "active-action-complete") {
        const actionId = String(data.actionId || "").trim();
        for (const button of actions.querySelectorAll("button")) {
          if (String(button.dataset.actionId || "").trim() === actionId) {
            button.disabled = false;
          }
        }
        return;
      }
      if (data.type !== "choice-action-error") return;
      setStatus(data.message || "Impossibile applicare l'effetto.", true);
      setDirectBusy(false);
      const actionId = String(data.actionId || "").trim();
      for (const button of actions.querySelectorAll("button")) {
        if (!actionId || String(button.dataset.actionId || "").trim() === actionId) {
          button.disabled = false;
        }
      }
    });
  });

  let dismissing = false;
  function dismissChoice(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    event?.stopImmediatePropagation?.();
    if (dismissing) return;
    dismissing = true;
    close.disabled = true;
    const id = choiceId;

    // La chiusura autoritativa avviene nel controller host, che possiede il
    // runtime del popover. La self-close resta come fallback visivo.
    void sdkReady.then(async () => {
      await OBR.broadcast.sendMessage(
        CHANNEL,
        {
          type: "dismiss-choice",
          ...(listId ? { listId } : {}),
          popoverId: id,
          instanceId: request?.instanceId,
          turnKey: request?.turnKey,
        },
        { destination: "LOCAL" },
      ).catch(() => {});
      if (listId) return;
      void OBR.popover.close(id).catch((error) => {
        console.warn("[spell-turn-choice] close:", error?.message || error);
      });
    });
  }
  // pointerdown rende la X indipendente dall'eventuale gesture di drag HTML5;
  // click resta come fallback per tastiera/accessibilità.
  close.addEventListener("pointerdown", dismissChoice, { capture: true });
  close.addEventListener("click", dismissChoice);

  function destroy() {
    disposed = true;
    unsubscribePlayer?.();
    unsubscribeMessage?.();
    if (selectionPollTimer) window.clearInterval(selectionPollTimer);
    selectionPollTimer = null;
    window.removeEventListener("beforeunload", destroy);
  }
  window.addEventListener("beforeunload", destroy);
  return destroy;
}
