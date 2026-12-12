// The Online dice tray (docs/PIANO_DADI_ONLINE.md, lot D-3): a popover opened by the 🎲 of the tracker, Online room
// profile only. The dice service draws the values (diceServiceCore.js: the roller's browser on Owlbear, the host's
// server in the VTT with serverDice, TD-1 of the VTT's docs/STUDIO_TIRADADI.md), the 3D tray shows them
// (diceScene.js), simulating the throw while the values are on their way. The GM's hidden roll stays on this screen
// (on Owlbear) or with the GM (in the VTT); a player's roll «Al GM» (TD-2, the VTT only) goes to the GM alone. Every
// other roll goes to the other screens (lot D-4, diceRollHost.js).
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  DICE_ROLL_HISTORY_LIMIT,
  diceRollDetail,
  diceRollHistoryWith,
  diceThrowParameters,
  formatDiceFormula,
  parseDiceFormula,
  physicalDiceOf,
  withAdvantage,
} from "./diceCore.js";
import { diceRollPlaceholder } from "./diceServiceCore.js";
import { diceService } from "./diceService.js";
import { DICE_STYLE_KEYS, normalizeDiceStyle } from "./diceStyles.js";
import {
  DICE_TRAY_STATE_CHANNEL,
  assignedCharacterName,
  diceCountsOf,
  diceEveningFileName,
  diceEveningRolls,
  diceEveningText,
  diceRollHeading,
  diceRollWhen,
  formulaWithDie,
  readDiceSessionHistory,
  rememberDiceRoll,
} from "./diceTrayCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectDiceSoundsEnabled, selectDiceStyle } from "./options/optionsSelectors.js";
// The header moves the panel, as in the other panels of the plugin (the tracker opens it with openTrackedPopover).
import "./popoverDrag.js";
import { registerInPageMenu } from "./inPageMenus.js";

const POPOVER_ID = `${ID}/dice-tray`;
const DIE_BUTTONS = [4, 6, 8, 10, 12, 20, 100];
const STYLE_LABELS = Object.freeze({
  galaxy: "Galassia", gemstone: "Gemma", glass: "Vetro", iron: "Ferro",
  nebula: "Nebulosa", sunrise: "Alba", sunset: "Tramonto", walnut: "Noce",
});

const $ = (id) => document.getElementById(id);
const formula = $("formula");
const detail = $("detail");
const total = $("total");
const rollButton = $("roll");
const advantage = $("advantage");
const disadvantage = $("disadvantage");
const hiddenToggle = $("hidden");
const styleButton = $("styleButton");
const styleMenu = $("styleMenu");
const historyPanel = $("history");
const historyToggle = $("historyToggle");
const score = $("score");
const clearTray = $("clearTray");
const soundToggle = $("soundToggle");
// TD-5 of the VTT (TD-D8 (a)): «A mano», real dice rolled at the table, their values written here.
const manualButton = $("manual");
const manualPanel = $("manualPanel");
const manualList = $("manualList");
let manualParsed = null;

let tray = null;
let sound = null;
let rolling = false;
let player = { id: "", connectionId: "", name: "" };
let isGm = false;
let currentStyle = normalizeDiceStyle(null);

// The pictures of Owlbear Rodeo Dice (public/dice/previews): each die in each style.
const BASE = String(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
const previewUrl = (style, sides) => `${BASE}dice/previews/${style}/d${sides}.png`;

const styleChoices = new Map(DICE_STYLE_KEYS.map((key) => {
  const choice = document.createElement("button");
  choice.type = "button";
  choice.className = "style-choice";
  choice.setAttribute("role", "radio");
  const picture = document.createElement("img");
  picture.alt = "";
  picture.loading = "lazy";
  picture.src = previewUrl(key, 20);
  choice.append(picture, document.createTextNode(STYLE_LABELS[key] || key));
  choice.addEventListener("click", () => {
    chooseStyle(key);
    showStyleMenu(false);
  });
  $("styleList").append(choice);
  return [key, choice];
}));

const dieButtons = new Map(DIE_BUTTONS.map((sides) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "picture-button";
  button.title = `d${sides}: clic per aggiungerlo, clic destro per toglierlo`;
  button.setAttribute("aria-label", `d${sides}`);
  const picture = document.createElement("img");
  picture.alt = "";
  button.append(picture);
  button.addEventListener("click", () => editFormula(formulaWithDie(formula.value, sides, 1)));
  button.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    editFormula(formulaWithDie(formula.value, sides, -1));
  });
  $("dice").append(button);
  return [sides, button];
}));
renderStyle();

function renderStyle() {
  $("styleImage").src = previewUrl(currentStyle, 20);
  styleButton.title = `Stile dei dadi: ${STYLE_LABELS[currentStyle] || currentStyle}`;
  for (const [sides, button] of dieButtons) button.querySelector("img").src = previewUrl(currentStyle, sides);
  for (const [key, choice] of styleChoices) choice.setAttribute("aria-checked", String(key === currentStyle));
}

function chooseStyle(key) {
  currentStyle = normalizeDiceStyle(key);
  renderStyle();
  void runtimeOptionsService.updateLocal((current) => ({
    ...current,
    tools: { ...(current.tools || {}), diceStyle: currentStyle },
  })).catch((error) => console.warn("[dice-tray] stile non salvato:", error?.message || error));
}

// MN-3: the style menu also closes at a press outside it (in the tray or outside its window) and at Escape.
registerInPageMenu({
  isOpen: () => !styleMenu.hidden,
  close: (options) => {
    showStyleMenu(false);
    if (options?.focus) styleButton.focus();
  },
  inside: [styleMenu, styleButton],
});

// The style menu and the history share the tray's space: one at a time.
function showStyleMenu(show) {
  styleMenu.hidden = !show;
  styleButton.setAttribute("aria-expanded", String(show));
  if (show) { showHistory(false); showManual(false); }
}

function showHistory(show) {
  if (show) void openHistory();
  historyPanel.hidden = !show;
  historyToggle.setAttribute("aria-pressed", String(show));
  if (show) { showStyleMenu(false); showManual(false); }
}

function showManual(show) {
  manualPanel.hidden = !show;
  if (!show) manualParsed = null;
}

function renderCounts() {
  const counts = diceCountsOf(formula.value);
  for (const [sides, button] of dieButtons) {
    button.querySelector(".count")?.remove();
    if (!counts[sides]) continue;
    const badge = document.createElement("span");
    badge.className = "count";
    badge.textContent = String(counts[sides]);
    button.append(badge);
  }
}

function editFormula(text) {
  formula.value = text;
  renderCounts();
  setDetail("");
}

// The result over the tray; the × empties the tray.
function showScore(result) {
  score.hidden = !result;
  total.textContent = result ? String(result.total) : "";
  $("breakdown").textContent = result ? diceRollDetail(result) : "";
}

function emptyTray() {
  tray?.clear();
  showScore(null);
  clearTray.hidden = true;
  setDetail("");
}

function setDetail(text, tone = "") {
  detail.textContent = text;
  detail.dataset.tone = tone;
}

function setMode(button) {
  for (const toggle of [advantage, disadvantage]) {
    toggle.setAttribute("aria-pressed", String(toggle === button && toggle.getAttribute("aria-pressed") !== "true"));
  }
}

// TD-3 of the VTT: with the host's dice the history is the campaign's, read from the server in pages and kept here
// while the tray is open (it survives a reload: it is read again); else the session's, as before.
let campaignHistory = null;
let historyLoading = false;

async function openHistory() {
  if (!diceService.historyFromServer()) {
    campaignHistory = null;
    renderHistory();
    return;
  }
  if (historyLoading) return;
  historyLoading = true;
  try {
    const page = await diceService.history({ limit: DICE_ROLL_HISTORY_LIMIT });
    campaignHistory = { rolls: page.rolls, more: page.more };
  } catch (error) {
    console.warn("[dice-tray] storico:", error?.message || error);
    campaignHistory = campaignHistory || { rolls: [], more: false, error: true };
  } finally {
    historyLoading = false;
  }
  renderHistory();
}

async function moreHistory() {
  const oldest = campaignHistory?.rolls?.at(-1);
  if (!oldest?.n || historyLoading) return;
  historyLoading = true;
  $("historyMore").disabled = true;
  try {
    const page = await diceService.history({ before: oldest.n, limit: DICE_ROLL_HISTORY_LIMIT });
    campaignHistory = { rolls: [...campaignHistory.rolls, ...page.rolls.filter((record) => !campaignHistory.rolls.some((entry) => entry.id === record.id))], more: page.more };
  } catch (error) {
    console.warn("[dice-tray] storico:", error?.message || error);
  } finally {
    historyLoading = false;
    $("historyMore").disabled = false;
  }
  renderHistory();
}

// «Tiri della serata» (GM): the evening's rolls in a text file. With the server, the pages back to the evening's start.
async function exportEvening() {
  const button = $("historyExport");
  button.disabled = true;
  try {
    let rolls = [];
    if (diceService.historyFromServer()) {
      let page = await diceService.history({ limit: 200 });
      rolls = page.rolls;
      for (let round = 0; page.more && round < 25 && diceEveningRolls(rolls).length === rolls.length; round += 1) {
        page = await diceService.history({ before: rolls.at(-1).n, limit: 200 });
        rolls = [...rolls, ...page.rolls];
      }
    } else {
      rolls = readDiceSessionHistory();
    }
    const evening = diceEveningRolls(rolls);
    if (!evening.length) return;
    const url = URL.createObjectURL(new Blob([diceEveningText(evening, diceRollDetail)], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = diceEveningFileName(evening);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    setDetail(`Esportazione non riuscita: ${error?.message || error}`, "error");
  } finally {
    button.disabled = false;
  }
}

// The rolls this screen may see, newest first. `arrived` is a roll just received, which the background's host may not
// have written yet in the session's history.
function renderHistory(arrived = null) {
  const list = $("historyList");
  let history;
  if (campaignHistory) {
    if (arrived) campaignHistory = { ...campaignHistory, rolls: diceRollHistoryWith(campaignHistory.rolls, arrived, Number.MAX_SAFE_INTEGER) };
    history = campaignHistory.rolls;
  } else {
    history = arrived ? diceRollHistoryWith(readDiceSessionHistory(), arrived) : readDiceSessionHistory();
  }
  $("historyTitle").textContent = campaignHistory ? "Tiri della campagna" : "Tiri della sessione";
  $("historyMore").hidden = !campaignHistory?.more;
  $("historyExport").hidden = !isGm || !history.length;
  list.replaceChildren(...history.map((record) => {
    const item = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = diceRollHeading(record);
    const value = document.createElement("span");
    value.className = "total";
    value.textContent = String(record.total);
    const line = document.createElement("span");
    line.className = "formula";
    line.textContent = `${record.formula} · ${diceRollWhen(record.at)}`;
    item.append(who, value, line);
    return item;
  }));
  if (!list.children.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = campaignHistory?.error ? "Storico non disponibile." : campaignHistory ? "Nessun tiro." : "Nessun tiro in questa sessione.";
    list.append(empty);
  }
}

async function characterName() {
  try { return assignedCharacterName(await OBR.scene.items.getItems(), player.id); } catch { return ""; }
}

// Lot D-5: the impact sounds, unless this browser turned them off.
function soundsOn() {
  return soundToggle.getAttribute("aria-pressed") === "true";
}

function soundHooks() {
  if (!sound || !soundsOn()) return {};
  return { onPrepare: (sounds) => sound.prepare(sounds), onImpact: (impact) => void sound.play(impact) };
}

function renderSoundToggle(on) {
  soundToggle.setAttribute("aria-pressed", String(on));
  soundToggle.querySelector(".sound-on").setAttribute("display", on ? "inline" : "none");
  soundToggle.querySelector(".sound-off").setAttribute("display", on ? "none" : "inline");
  soundToggle.title = on ? "Suoni dei dadi: attivi" : "Suoni dei dadi: spenti";
}

// The toggle under the tray: the GM's «Nascosto», a player's «Al GM» (TD-2 of the VTT). With the table (TD-4), the GM's
// toggle turns through «Pubblico», «Nascosto» and «Al tavolo» (a public roll of the GM does not reach the table).
const GM_VISIBILITIES = Object.freeze([
  { value: "public", label: "Pubblico", title: "Lo vedono i giocatori, non il tavolo" },
  { value: "hidden", label: "Nascosto", title: "Il tiro resta solo sul tuo schermo" },
  { value: "table", label: "Al tavolo", title: "Lo vedono i giocatori e il tavolo" },
]);
let gmCycles = false;

function renderGmVisibility(value) {
  const entry = GM_VISIBILITIES.find((item) => item.value === value) || GM_VISIBILITIES[0];
  hiddenToggle.dataset.visibility = entry.value;
  hiddenToggle.textContent = entry.label;
  hiddenToggle.title = entry.title;
  hiddenToggle.setAttribute("aria-pressed", String(entry.value !== "public"));
}

function visibilityChosen() {
  if (hiddenToggle.hidden) return "public";
  if (gmCycles) return hiddenToggle.dataset.visibility || "public";
  if (hiddenToggle.getAttribute("aria-pressed") !== "true") return "public";
  return isGm ? "hidden" : "gm";
}

// The formula as the tray reads it, with Vantaggio or Svantaggio.
function chosenFormula() {
  const mode = advantage.getAttribute("aria-pressed") === "true"
    ? "advantage"
    : disadvantage.getAttribute("aria-pressed") === "true" ? "disadvantage" : null;
  return withAdvantage(parseDiceFormula(formula.value), mode);
}

// After a roll the tray starts from empty dice again, as in Owlbear Rodeo Dice; the GM's «Nascosto» stays (a mode).
function resetFormula() {
  formula.value = "";
  renderCounts();
  for (const toggle of [advantage, disadvantage]) toggle.setAttribute("aria-pressed", "false");
}

// «A mano»: one field a die of the formula, from 1 to its sides.
function openManual() {
  if (rolling || !tray) return;
  const parsed = chosenFormula();
  if (!parsed.ok) {
    setDetail(parsed.error, "error");
    return;
  }
  manualList.replaceChildren(...parsed.groups.flatMap((group, index) => Array.from({ length: group.count }, () => {
    const label = document.createElement("label");
    label.className = "manual-die";
    const name = document.createElement("span");
    name.textContent = `${group.sign < 0 ? "-" : ""}d${group.sides}`;
    const input = document.createElement("input");
    Object.assign(input, { type: "number", min: "1", max: String(group.sides), step: "1", inputMode: "numeric", required: true });
    input.dataset.group = String(index);
    input.setAttribute("aria-label", `Valore del d${group.sides}`);
    label.append(name, input);
    return label;
  })));
  showHistory(false);
  showStyleMenu(false);
  manualPanel.hidden = false;
  manualParsed = parsed;
  setDetail("");
  manualList.querySelector("input")?.focus();
}

// «Registra»: the values go as a roll (the server keeps them in the VTT); the dice are laid on them, with no throw.
async function registerManual(event) {
  event.preventDefault();
  if (rolling || !tray || !manualParsed) return;
  const parsed = manualParsed;
  const values = parsed.groups.map(() => []);
  let wrong = null;
  for (const input of manualList.querySelectorAll("input")) {
    const value = Number(input.value);
    const fits = input.value.trim() !== "" && Number.isInteger(value) && value >= 1 && value <= Number(input.max);
    input.setAttribute("aria-invalid", String(!fits));
    if (!fits) wrong ??= input;
    values[Number(input.dataset.group)]?.push(value);
  }
  if (wrong) {
    wrong.focus();
    return;
  }
  rolling = true;
  rollButton.disabled = true;
  manualButton.disabled = true;
  const style = currentStyle;
  try {
    const record = await diceService.roll({
      parsed,
      values,
      throws: diceThrowParameters(physicalDiceOf(diceRollPlaceholder(parsed, [])).length),
      player,
      character: await characterName(),
      style,
      visibility: visibilityChosen(),
    });
    showManual(false);
    resetFormula();
    rememberDiceRoll(record);
    clearTray.hidden = false;
    setDetail(`A mano: ${formatDiceFormula(parsed)}`);
    showScore(record);
    await tray.roll(record, { style, still: true }).catch((error) => console.warn("[dice-tray] dadi a mano:", error?.message || error));
  } catch (error) {
    setDetail(`Tiro non riuscito: ${error?.message || error}`, "error");
  } finally {
    rolling = false;
    rollButton.disabled = false;
    manualButton.disabled = false;
  }
}

async function roll() {
  if (rolling || !tray) return;
  sound?.unlock();
  const parsed = chosenFormula();
  if (!parsed.ok) {
    setDetail(parsed.error, "error");
    return;
  }
  rolling = true;
  rollButton.disabled = true;
  const style = currentStyle;
  // The throw is the roller's, the values the service's: the scene simulates the throw while they arrive.
  const placeholder = diceRollPlaceholder(parsed, []);
  placeholder.throws = diceThrowParameters(physicalDiceOf(placeholder).length);
  const pending = diceService.roll({
    parsed,
    throws: placeholder.throws,
    player,
    character: await characterName(),
    style,
    visibility: visibilityChosen(),
  });
  // Awaited below, through the scene and after it: never an unhandled rejection meanwhile.
  pending.catch(() => {});
  resetFormula();
  showManual(false);
  showScore(null);
  clearTray.hidden = false;
  setDetail(`Tiro: ${formatDiceFormula(parsed)}`);
  showHistory(false);
  showStyleMenu(false);
  try {
    const shown = await tray.roll(placeholder, { style, values: pending, ...soundHooks() });
    const record = await pending;
    rememberDiceRoll(record);
    // An emptied tray keeps its result off.
    if (shown) showScore(record);
  } catch (error) {
    showScore(null);
    setDetail(`Tiro non riuscito: ${error?.message || error}`, "error");
  } finally {
    rolling = false;
    rollButton.disabled = false;
  }
}

formula.addEventListener("input", () => { renderCounts(); setDetail(""); });
formula.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    void roll();
  }
});
$("clear").addEventListener("click", () => editFormula(""));
clearTray.addEventListener("click", emptyTray);
advantage.addEventListener("click", () => setMode(advantage));
disadvantage.addEventListener("click", () => setMode(disadvantage));
hiddenToggle.addEventListener("click", () => {
  if (gmCycles) {
    const index = GM_VISIBILITIES.findIndex((item) => item.value === hiddenToggle.dataset.visibility);
    renderGmVisibility(GM_VISIBILITIES[(index + 1) % GM_VISIBILITIES.length].value);
    return;
  }
  hiddenToggle.setAttribute("aria-pressed", String(hiddenToggle.getAttribute("aria-pressed") !== "true"));
});
rollButton.addEventListener("click", () => void roll());
manualButton.addEventListener("click", () => (manualPanel.hidden ? openManual() : showManual(false)));
$("manualForm").addEventListener("submit", (event) => void registerManual(event));
$("manualCancel").addEventListener("click", () => showManual(false));
historyToggle.addEventListener("click", () => showHistory(historyPanel.hidden));
$("historyMore").addEventListener("click", () => void moreHistory());
$("historyExport").addEventListener("click", () => void exportEvening());
styleButton.addEventListener("click", () => showStyleMenu(styleMenu.hidden));
soundToggle.addEventListener("click", () => {
  const on = !soundsOn();
  renderSoundToggle(on);
  if (on) sound?.unlock();
  void runtimeOptionsService.updateLocal((current) => ({
    ...current,
    tools: { ...(current.tools || {}), diceSounds: on },
  })).catch((error) => console.warn("[dice-tray] suoni non salvati:", error?.message || error));
});
const close = () => void OBR.popover.close(POPOVER_ID).catch(() => {});
$("close").addEventListener("click", close);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!styleMenu.hidden || !historyPanel.hidden || !manualPanel.hidden) {
    showStyleMenu(false);
    showHistory(false);
    showManual(false);
  } else if (event.target !== formula) close();
});

OBR.onReady(async () => {
  // The toolbar's 🎲 toggles the tray: it asks whether the tray is open, the tray answers.
  OBR.broadcast.onMessage(DICE_TRAY_STATE_CHANNEL, (event) => {
    if (event?.data?.type !== "ping" || !event.data.id) return;
    void OBR.broadcast.sendMessage(DICE_TRAY_STATE_CHANNEL, { type: "pong", id: event.data.id }, { destination: "LOCAL" }).catch(() => {});
  });
  await startRuntimeOptions().catch(() => {});
  try { currentStyle = normalizeDiceStyle(runtimeOptionsService.get(selectDiceStyle)); } catch {}
  renderStyle();
  try { renderSoundToggle(runtimeOptionsService.get(selectDiceSoundsEnabled) !== false); } catch {}
  const [role, name, connectionId] = await Promise.all([
    OBR.player.getRole().catch(() => "PLAYER"),
    OBR.player.getName().catch(() => ""),
    OBR.player.getConnectionId().catch(() => ""),
  ]);
  isGm = role === "GM";
  // TD-2 of the VTT: the same toggle is the GM's «Nascosto» and, with the host's dice, a player's «Al GM».
  if (!isGm) {
    hiddenToggle.textContent = "Al GM";
    hiddenToggle.title = "Lo vedete solo tu e il GM";
  }
  hiddenToggle.hidden = !isGm && !diceService.canRollToGm();
  gmCycles = isGm && diceService.canRollToTable();
  if (gmCycles) renderGmVisibility("public");
  manualButton.hidden = !diceService.canRollManual();
  player = { id: String(OBR.player.id || ""), connectionId: String(connectionId || ""), name: String(name || "") };
  diceService.onRoll((record) => {
    if (!historyPanel.hidden) renderHistory(record);
  });
  // The 3D code and the assets load with the tray only (three.js, cannon-es and the Dice's models).
  const [{ createDiceTray }, { createDiceSound }] = await Promise.all([import("./diceScene.js"), import("./diceSound.js")]);
  const canvas = $("tray");
  sound = createDiceSound({ base: import.meta.env.BASE_URL || "/" });
  tray = await createDiceTray({ canvas, base: import.meta.env.BASE_URL || "/" });
  const fit = () => tray.resize(canvas.clientWidth, canvas.clientHeight);
  new ResizeObserver(fit).observe(canvas);
  fit();
  $("loading").remove();
  formula.focus();
});
