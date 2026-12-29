import { carryingTrinket } from "./phantom.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { getConditionInstances } from "./conditions.js";
import {
  DEATH_SAVE_OUTCOME_LABELS,
  DEATH_SAVE_OUTCOMES,
  deathDeferred,
  deathSaveDisplayState,
  isDeadByDeathSaves,
  isStableByDeathSaves,
  readDeathSaves,
} from "./deathSaveCore.js";
import { lazyModule } from "./lazyModule.js";
import { normalizeReminderResolution } from "./reminderResolutionCore.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { perfBootPage } from "./perfProbe.js";

perfBootPage(OBR);
// The GM's outcome buttons only: not needed before the notice's first paint.
const loadReminderResolution = lazyModule(() => import("./reminderResolution.js"));

// The death save of the PC at 0 HP whose turn starts (deathSaveNoticeHost.js): its tally read live from the token,
// the GM's four outcomes through the same reminder resolution as the other reminders, the same card without buttons
// on the table screen. It closes on its own once the roll is written.
const POPOVER_ID = `${ID}/death-save-notice`;
// The GM's × closes the same death save on the table screen too (lot L20): left there, it waited for a roll the GM
// had decided not to record.
const DISMISS_CHANNEL = `${ID}/death-save-notice-dismiss`;
// Syncs the GM's "Nascondi esito ai giocatori" checkbox to remote Table/Player screens in real time.
const HIDE_CHANNEL = `${ID}/death-save-notice-hide`;
const HIDE_STORAGE_KEY = `${ID}/death-save-hide-outcome`;
const META_KEY = `${ID}/meta`;
const RESOLVED_CLOSE_MS = 3500;
const PLAYER_HIDE_SYNC_WAIT_MS = 100;
const SVG_NS = "http://www.w3.org/2000/svg";
const $ = (id) => document.getElementById(id);
const notice = (() => {
  try { return JSON.parse(new URLSearchParams(window.location.search).get("payload") || "{}").notice || null; }
  catch { return null; }
})();
const target = Array.isArray(notice?.targets) ? notice.targets[0] : notice?.target || null;
const activationId = String(notice?.activationId || "").trim();
let resolving = false;
let closing = false;
let autoCloseScheduled = false;
let pageRole = "PLAYER";
let hideOutcome = false;
let lastItem = null;

function readSavedHidePreference() {
  try { return localStorage.getItem(HIDE_STORAGE_KEY) === "1"; }
  catch { return false; }
}

function saveHidePreference(value) {
  try { localStorage.setItem(HIDE_STORAGE_KEY, value ? "1" : "0"); }
  catch {}
}

function close() {
  if (closing) return;
  closing = true;
  void OBR.popover.close(POPOVER_ID).catch(() => {});
}

function createSkullSvg() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", "M12 2a8 8 0 0 0-8 8c0 2.7 1.3 5.1 3.4 6.5V19a1.5 1.5 0 0 0 1.5 1.5h1.1v-2h1.3v2h1.4v-2H14v2h1.1a1.5 1.5 0 0 0 1.5-1.5v-2.5A7.98 7.98 0 0 0 20 10a8 8 0 0 0-8-8Zm-3.2 9.8a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4Zm3.2 2.4-1.2-1.8h2.4L12 14.2Zm3.2-2.4a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4Z");
  svg.append(path);
  return svg;
}

function renderMarks(node, count, className, veiled = false) {
  node.replaceChildren(...[0, 1, 2].map((index) => {
    const mark = document.createElement("span");
    if (veiled) {
      mark.className = `mark ${className} veiled`;
      mark.textContent = "?";
      return mark;
    }
    const active = index < count;
    mark.className = `mark ${className}${active ? " on" : ""}`;
    if (className === "failure" && active) mark.append(createSkullSvg());
    return mark;
  }));
}

function broadcastHideState() {
  if (pageRole !== "GM" || !activationId) return;
  void OBR.broadcast.sendMessage(
    HIDE_CHANNEL,
    { type: "hide-state", activationId, hidden: hideOutcome },
    { destination: "REMOTE" },
  ).catch(() => {});
}

// The token as it is now: the tally, and whether the roll of this turn is already written.
function renderToken(item) {
  if (!item) return;
  lastItem = item;
  const meta = item?.metadata?.[META_KEY] || {};
  const instances = getConditionInstances(meta.conditions || {});
  const { successes, failures } = readDeathSaves(meta);
  const dead = isDeadByDeathSaves(instances);
  const stable = isStableByDeathSaves(instances);
  const revived = !dead && Number(meta.hp) > 0;
  const deferred = deathDeferred(meta, instances);
  const resolved = !!meta.reminderResolutions && Object.prototype.hasOwnProperty.call(meta.reminderResolutions, activationId);
  const display = deathSaveDisplayState({
    role: pageRole,
    hideOutcome,
    successes,
    failures,
    dead,
    stable,
    revived,
    deferred,
    resolved,
    carryingTrinket: carryingTrinket(meta),
  });
  const card = $("card");
  renderMarks($("successes"), display.shownSuccesses, "success", display.veiled);
  renderMarks($("failures"), display.shownFailures, "failure", display.veiled);
  if (display.veiled) card.dataset.veiled = "true";
  else delete card.dataset.veiled;
  if (display.cardResult) card.dataset.result = display.cardResult;
  else delete card.dataset.result;
  $("d20Label").textContent = display.veiled ? "?" : display.cardResult === "revived" ? "20" : "d20";
  if (!resolving || display.shouldAutoClose) $("status").textContent = display.statusText;
  if (display.shouldAutoClose) {
    for (const button of document.querySelectorAll("#outcomes button")) button.disabled = true;
    if (!autoCloseScheduled) {
      autoCloseScheduled = true;
      window.setTimeout(close, RESOLVED_CLOSE_MS);
    }
  }
}

// The descriptor an Undo re-arms the reminder from (the same shape the shared reminder popover writes).
function historyReplay() {
  const resolution = notice?.resolution;
  const activation = resolution?.activation;
  const compactResolution = normalizeReminderResolution(resolution, { targetId: target?.id, activation });
  if (!activationId || !target?.id || !compactResolution) return null;
  return {
    type: "reminder",
    owner: "effect-save",
    activationId,
    targetId: target.id,
    descriptor: {
      activationId,
      targetId: target.id,
      notice: {
        activationId,
        ...(notice.turnKey ? { turnKey: String(notice.turnKey).slice(0, 300) } : {}),
        timing: "turn-start",
        effectName: "TS contro la morte",
        spellName: "TS contro la morte",
        kind: "effect-reminder",
        eyebrow: "TS contro la morte",
        ...(notice.saveLabel ? { saveLabel: String(notice.saveLabel).slice(0, 160) } : {}),
        targets: [{ id: target.id, name: String(target.name || "Token").slice(0, 100) }],
        resolution: compactResolution,
      },
    },
  };
}

async function resolve(outcome) {
  if (resolving) return;
  resolving = true;
  for (const button of document.querySelectorAll("#outcomes button")) button.disabled = true;
  $("status").textContent = "Registrazione…";
  try {
    const { resolveReminder } = await loadReminderResolution();
    const result = await resolveReminder({
      notice: {
        activationId,
        spellName: "TS contro la morte",
        kind: notice.kind || "effect-reminder",
        targets: [{ id: target.id, name: target.name || "Token" }],
        resolution: notice.resolution,
      },
      outcome,
      sceneEpoch: currentSceneEpoch(),
      historyReplay: historyReplay(),
    });
    if (result.status === "applied" || result.status === "already-resolved") {
      $("status").textContent = result.message || `Registrato: ${DEATH_SAVE_OUTCOME_LABELS[outcome]}.`;
      if (!autoCloseScheduled) {
        autoCloseScheduled = true;
        window.setTimeout(close, RESOLVED_CLOSE_MS);
      }
      return;
    }
    $("status").textContent = result.message || "Il TS non è più valido.";
  } catch (error) {
    $("status").textContent = String(error?.message || "Registrazione non riuscita.");
  }
  resolving = false;
  for (const button of document.querySelectorAll("#outcomes button")) button.disabled = false;
}

function renderOutcomes() {
  const node = $("outcomes");
  const order = [DEATH_SAVE_OUTCOMES.SUCCESS, DEATH_SAVE_OUTCOMES.FAILURE, DEATH_SAVE_OUTCOMES.NAT20, DEATH_SAVE_OUTCOMES.NAT1];
  node.replaceChildren(...order.map((outcome) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.outcome = outcome;
    button.textContent = DEATH_SAVE_OUTCOME_LABELS[outcome];
    button.addEventListener("click", () => void resolve(outcome));
    return button;
  }));
  node.hidden = false;
}

$("close").addEventListener("click", () => {
  if (pageRole === "GM" && activationId) {
    void OBR.broadcast.sendMessage(DISMISS_CHANNEL, { activationId }, { destination: "REMOTE" }).catch(() => {});
  }
  close();
});
$("hideOutcome").addEventListener("change", () => {
  hideOutcome = $("hideOutcome").checked;
  saveHidePreference(hideOutcome);
  broadcastHideState();
});
$("name").textContent = String(target?.name || "Personaggio");
if (target?.portrait) $("portrait").src = target.portrait;
else $("portrait").closest(".portrait").hidden = true;
renderMarks($("successes"), 0, "success", false);
renderMarks($("failures"), 0, "failure", false);

OBR.onReady(async () => {
  if (!activationId || !target?.id) { close(); return; }
  // The token is read while the role is asked; the outcome buttons still appear as soon as the role is known.
  const itemRead = OBR.scene.items.getItems([target.id]).catch(() => []);
  OBR.broadcast.onMessage(DISMISS_CHANNEL, (event) => {
    if (String(event?.data?.activationId || "") === activationId) close();
  });
  let resolveHideSync = null;
  const hideSyncPromise = new Promise((done) => { resolveHideSync = done; });
  OBR.broadcast.onMessage(HIDE_CHANNEL, (event) => {
    const data = event?.data || {};
    if (String(data.activationId || "") !== activationId) return;
    if (data.type === "hide-sync-request" && pageRole === "GM") {
      broadcastHideState();
      return;
    }
    if (data.type === "hide-state" && pageRole !== "GM") {
      hideOutcome = data.hidden === true;
      resolveHideSync?.();
      if (lastItem) renderToken(lastItem);
    }
  });
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  pageRole = role;
  // Close button and outcome controls belong to the GM only; the table screen watches cleanly without ×.
  $("close").hidden = role !== "GM";
  if (role === "GM" && notice.resolution) {
    hideOutcome = readSavedHidePreference();
    $("hideOutcome").checked = hideOutcome;
    $("hideRow").hidden = false;
    renderOutcomes();
    broadcastHideState();
  } else if (role !== "GM") {
    void OBR.broadcast.sendMessage(
      HIDE_CHANNEL,
      { type: "hide-sync-request", activationId },
      { destination: "REMOTE" },
    ).catch(() => {});
    await Promise.race([
      hideSyncPromise,
      new Promise((done) => window.setTimeout(done, PLAYER_HIDE_SYNC_WAIT_MS)),
    ]);
  }
  const [item] = await itemRead;
  if (!item) { close(); return; }
  renderToken(item);
  OBR.scene.items.onChange((items) => {
    const current = items.find((entry) => entry.id === target.id);
    if (!current) { close(); return; }
    renderToken(current);
  });
});
