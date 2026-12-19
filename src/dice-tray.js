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
  DICE_BAR_WIDTH,
  DICE_TRAY_STATE_CHANNEL,
  DICE_TRAY_WIDTH,
  assignedCharacterName,
  diceCountsOf,
  diceEveningFileName,
  diceEveningRolls,
  diceEveningText,
  diceRollHeading,
  diceRollWhen,
  diceTrayHeight,
  formulaWithDie,
  readDiceSessionHistory,
  rememberDiceRoll,
} from "./diceTrayCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectDiceSoundsEnabled, selectDiceStyle } from "./options/optionsSelectors.js";
import { diceBoard, onTableOpenChange, tableOpen } from "#platform";
import { createDiceBoardClient } from "./diceBoardClient.js";
import { boardBox, boardDiceScale, boardPlace, boardThrowFromTray, boardThrowParameters } from "./diceBoardCore.js";
// The header moves the panel, as in the other panels of the plugin (the tracker opens it with openTrackedPopover).
import "./popoverDrag.js";
import { registerInPageMenu } from "./inPageMenus.js";

const POPOVER_ID = `${ID}/dice-tray`;
const DIE_BUTTONS = [4, 6, 8, 10, 12, 20, 100];
const STYLE_LABELS = Object.freeze({
  galaxy: "Galassia", gemstone: "Gemma", glass: "Vetro", iron: "Ferro",
  nebula: "Nebulosa", sunrise: "Alba", sunset: "Tramonto", walnut: "Noce",
  gold: "Oro antico", pearl: "Madreperla", crystal: "Cristallo", phosphor: "Fosforescente",
  marble: "Marmo", lava: "Lava", dragon: "Pelle di drago", ice: "Ghiaccio",
  petals: "Petali",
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
  const name = document.createElement("span");
  name.className = "die-name";
  name.textContent = `d${sides}`;
  button.append(picture, name);
  button.dataset.sides = String(sides);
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
  // The board loads the new style's dice for the hand.
  if (onBoard()) boardClient.post({ type: "keep", style: currentStyle });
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
  if (show) showHistory(false);
  barPanel(!styleMenu.hidden || !historyPanel.hidden);
}

function showHistory(show) {
  if (show) void openHistory();
  historyPanel.hidden = !show;
  historyToggle.setAttribute("aria-pressed", String(show));
  if (show) showStyleMenu(false);
  barPanel(!styleMenu.hidden || !historyPanel.hidden);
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
  // The bar: small, under «Tira», until the next roll.
  $("barScore").hidden = !result;
  $("barTotal").textContent = result ? String(result.total) : "";
  $("barDetail").textContent = result ? diceRollDetail(result) : "";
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
// toggle turns through «Pubblico», «Nascosto» and «Al tavolo» (a public roll of the GM does not reach the table);
// «Al tavolo» only while a table's window is connected (TD-17), when the host says so.
const GM_VISIBILITIES = Object.freeze([
  { value: "public", label: "Pubblico", audience: "per i giocatori", title: "Lo vedono i giocatori, non il tavolo" },
  { value: "hidden", label: "Nascosto", audience: "solo per te", title: "Il tiro resta solo sul tuo schermo" },
  { value: "table", label: "Al tavolo", audience: "per tutti", title: "Lo vedono i giocatori e il tavolo" },
]);
let gmCycles = false;
const gmVisibilities = () => (tableOpen() === false ? GM_VISIBILITIES.filter((item) => item.value !== "table") : GM_VISIBILITIES);

function renderGmVisibility(value) {
  const entry = GM_VISIBILITIES.find((item) => item.value === value) || GM_VISIBILITIES[0];
  hiddenToggle.dataset.visibility = entry.value;
  hiddenToggle.textContent = entry.label;
  hiddenToggle.title = entry.title;
  rollButton.textContent = `Tira\n${entry.audience}`;
  rollButton.setAttribute("aria-label", `Tira ${entry.audience}`);
  rollButton.title = entry.title;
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

// TD-10…TD-14 of the VTT (TD-D13, TD-D15–D18 (a)): the dice board. Where the host has one, this page is the dice
// bar, not a tray: the dice roll on the map. Two gestures:
// - a die of the bar pressed and dragged out of the window is a real die in the hand over the map; let go, it is thrown
//   with the gesture: that die alone if the hand is empty (a d20 with Vantaggio/Svantaggio if on), else the whole hand
//   with that die in it (TD-15, after the first trial). «Tira» dragged out throws the whole hand the same way;
// - a click on the dice puts them in the hand, «Tira» throws it on the map from the bottom of the view.
// The pointer stays this page's while it is held (setPointerCapture): its points go to the board through the host
// (pointOnBoard). The board simulates the hand and, at the release, gives back the dice's state, which the server keeps
// with the roll for the others' replay. On Owlbear, and if the board cannot draw here, the tray as always.
const hostBoard = diceBoard();
// TD-31: a die taken from the map and thrown again: its result in the bar too, once at rest.
const boardClient = hostBoard ? createDiceBoardClient({
  obr: OBR,
  board: hostBoard,
  onBroken: () => void enterTray(),
  onReady: () => backToBar(),
  onAgain: (id) => { scoreFor = id; showScore(null); },
  onRested: (id, record) => {
    if (scoreFor !== id) return;
    rememberDiceRoll(record);
    showScore(record);
  },
}) : null;
const onBoard = () => Boolean(boardClient) && boardClient.usable();
let grab = null;
// A press dragged out is a throw, not a click as well (the click lands on the pressed button, captured).
let suppressClickUntil = 0;
document.addEventListener("click", (event) => {
  if (performance.now() > suppressClickUntil) return;
  event.preventDefault();
  event.stopPropagation();
}, true);

const outsideWindow = (event) => event.clientX < 0 || event.clientY < 0 || event.clientX > window.innerWidth || event.clientY > window.innerHeight;

function takeSample(event) {
  const at = boardClient.pointOnBoard(window, { x: event.clientX, y: event.clientY });
  if (!at) return null;
  grab.samples.push({ x: at.x, y: at.y, t: performance.now() });
  if (grab.samples.length > 40) grab.samples.shift();
  return at;
}

// What a press takes: «Tira» the hand (the formula); a die of the bar the hand with that die in it, or that die alone
// when the hand is empty (TD-15).
function grabbedFormula(source) {
  if (source === rollButton) return { parsed: chosenFormula(), wholeHand: true };
  const sides = Number(source.dataset.sides);
  if (formula.value.trim()) {
    const text = diceCountsOf(formula.value)[sides] ? formula.value : formulaWithDie(formula.value, sides, 1);
    return { parsed: withModeIfItFits(parseDiceFormula(text)), wholeHand: true };
  }
  return { parsed: withModeIfItFits(parseDiceFormula(`1d${sides}`)), wholeHand: false };
}

// Vantaggio and Svantaggio where they fit (a single d20); a hand without one is thrown as it is.
function withModeIfItFits(parsed) {
  const mode = advantage.getAttribute("aria-pressed") === "true" ? "advantage" : disadvantage.getAttribute("aria-pressed") === "true" ? "disadvantage" : null;
  if (!parsed.ok || !mode) return parsed;
  const withMode = withAdvantage(parsed, mode);
  return withMode.ok ? withMode : parsed;
}

function startGrab(event) {
  if (!onBoard() || event.button !== 0 || rolling || grab) return;
  if (!boardClient.ready()) { boardClient.ensure(); return; }
  const source = event.currentTarget;
  const { parsed, wholeHand } = grabbedFormula(source);
  if (!parsed.ok) return;
  sound?.unlock();
  source.setPointerCapture(event.pointerId);
  grab = { pointerId: event.pointerId, source, parsed, id: globalThis.crypto.randomUUID(), samples: [], out: false, wholeHand };
  takeSample(event);
}

function moveGrab(event) {
  if (!grab || event.pointerId !== grab.pointerId) return;
  const at = takeSample(event);
  if (!at) return;
  if (!grab.out && outsideWindow(event)) {
    grab.out = true;
    document.body.classList.add("grabbing");
    boardClient.post({ type: "hold", id: grab.id, record: diceRollPlaceholder(grab.parsed, []), style: currentStyle, point: at });
  } else if (grab.out) {
    boardClient.post({ type: "move", id: grab.id, point: at });
  }
}

function endGrab(event) {
  if (!grab || event.pointerId !== grab.pointerId) return;
  const at = grab.out ? takeSample(event) : null;
  const ended = grab;
  grab = null;
  document.body.classList.remove("grabbing");
  if (!ended.out) return;
  suppressClickUntil = performance.now() + 400;
  // Back inside the window, or a gesture the browser took over: the dice go back.
  if (event.type === "pointercancel" || !outsideWindow(event)) {
    boardClient.post({ type: "drop", id: ended.id });
    return;
  }
  void releaseOnBoard(ended, at);
}

// The dice let go over the map: the board throws them from their state in the hand and gives it back; the server draws
// the values with it.
async function releaseOnBoard(ended, point) {
  if (rolling) { boardClient.post({ type: "drop", id: ended.id }); return; }
  rolling = true;
  rollButton.disabled = true;
  const style = currentStyle;
  const placeholder = diceRollPlaceholder(ended.parsed, []);
  const answer = boardClient.released(ended.id);
  boardClient.post({ type: "release", id: ended.id, point, record: placeholder, style });
  const released = await answer;
  if (!released?.throws || !released.place) {
    boardClient.post({ type: "drop", id: ended.id });
    rolling = false;
    rollButton.disabled = false;
    setDetail("Tiro non riuscito.", "error");
    return;
  }
  await rollWithServer(ended.parsed, { id: ended.id, throws: released.throws, place: released.place, style, wholeHand: ended.wholeHand });
}

// «Tira» on the board: the dice from the bottom of the view, towards its middle.
async function throwOnBoard(parsed) {
  if (rolling) return;
  rolling = true;
  rollButton.disabled = true;
  const id = globalThis.crypto.randomUUID();
  const style = currentStyle;
  const view = boardClient.view();
  const throwing = boardThrowFromTray(view);
  // TD-15: in the dice's units, of the same size on the screen at any zoom.
  const diceScale = boardDiceScale(view);
  const placeholder = diceRollPlaceholder(parsed, []);
  placeholder.throws = boardThrowParameters(physicalDiceOf(placeholder).length, throwing.velocity);
  const place = boardPlace({ origin: throwing.origin, dpi: view.dpi, box: boardBox(view, throwing, diceScale) });
  boardClient.post({ type: "throw", id, record: placeholder, place, style });
  await rollWithServer(parsed, { id, throws: placeholder.throws, place, style, wholeHand: true });
}

// The server draws the values of a throw already rolling on the board, and the board turns the dice to them. TD-30:
// the result shows once the board says the dice are at rest (a newer throw meanwhile keeps it off).
let scoreFor = null;
async function rollWithServer(parsed, { id, throws, place, style, wholeHand }) {
  scoreFor = id;
  if (wholeHand) resetFormula();
  else for (const toggle of [advantage, disadvantage]) toggle.setAttribute("aria-pressed", "false");
  showScore(null);
  setDetail(`Tiro: ${formatDiceFormula(parsed)}`);
  showHistory(false);
  showStyleMenu(false);
  try {
    const record = await diceService.roll({ parsed, throws, player, character: await characterName(), style, visibility: visibilityChosen(), board: place });
    boardClient.post({ type: "values", id, record });
    rememberDiceRoll(record);
    setDetail("");
    void boardClient.rested(id).then(() => { if (scoreFor === id) showScore(record); });
  } catch (error) {
    boardClient.post({ type: "failed", id });
    showScore(null);
    setDetail(`Tiro non riuscito: ${error?.message || error}`, "error");
  } finally {
    rolling = false;
    rollButton.disabled = false;
  }
}

// After a roll the tray starts from empty dice again, as in Owlbear Rodeo Dice; the GM's «Nascosto» stays (a mode).
function resetFormula() {
  formula.value = "";
  renderCounts();
  for (const toggle of [advantage, disadvantage]) toggle.setAttribute("aria-pressed", "false");
}

// ---- The dice bar (TD-12, TD-D16/D17 (a)) ----
// A narrow column: the style, the dice, the hand (the formula), Vantaggio, Svantaggio, the visibility, «Tira», the
// result, the history and the sounds. The style menu and the history open beside it: the window widens meanwhile.
const BAR_PANEL_WIDTH = 200;
let layout = "tray";

function enterBar() {
  layout = "bar";
  document.body.classList.add("bar");
  $("clearBoard").hidden = false;
  $("sidebar").insertBefore($("result"), $("sidebarTools"));
  $("sidebar").insertBefore($("controls"), $("result"));
  const loading = $("loading");
  if (loading) loading.hidden = true;
  void fitBar();
}

// 19/12: the board was only slow to load and the tray took its place meanwhile: now it answers, the dice go back on the
// map. Not under a roll in the tray: after it.
let barWaits = false;
function backToBar() {
  if (layout !== "tray" || !trayLoading || !onBoard()) return;
  barWaits = rolling;
  if (rolling) return;
  enterBar();
  void OBR.popover.setWidth(POPOVER_ID, DICE_BAR_WIDTH).catch(() => {});
}

// The window's height to the bar's, never past the view.
async function fitBar() {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (layout !== "bar") return;
  const viewHeight = await OBR.viewport.getHeight().catch(() => 800);
  const needed = $("shell").querySelector("header").offsetHeight + $("sidebar").scrollHeight + 6;
  void OBR.popover.setHeight(POPOVER_ID, Math.max(320, Math.min(Math.ceil(needed), (Number(viewHeight) || 800) - 80))).catch(() => {});
}

function barPanel(open) {
  if (layout !== "bar") return;
  document.body.classList.toggle("panel-open", open);
  void OBR.popover.setWidth(POPOVER_ID, open ? DICE_BAR_WIDTH + BAR_PANEL_WIDTH : DICE_BAR_WIDTH).catch(() => {});
}

// The tray's 3D box (on Owlbear, or where the board cannot draw).
async function loadTray() {
  const { createDiceTray } = await import("./diceScene.js");
  const canvas = $("tray");
  tray = await createDiceTray({ canvas, base: import.meta.env.BASE_URL || "/" });
  const fit = () => tray.resize(canvas.clientWidth, canvas.clientHeight);
  new ResizeObserver(fit).observe(canvas);
  fit();
  $("loading").remove();
}

// The board cannot draw here: back to the tray, with its 3D box.
let trayLoading = null;
async function enterTray() {
  if (layout === "tray" && (tray || trayLoading)) return trayLoading;
  const wasBar = layout === "bar";
  layout = "tray";
  document.body.classList.remove("bar", "panel-open");
  $("clearBoard").hidden = true;
  $("main").append($("result"), $("controls"));
  if (wasBar) {
    void OBR.popover.setWidth(POPOVER_ID, DICE_TRAY_WIDTH).catch(() => {});
    const viewHeight = await OBR.viewport.getHeight().catch(() => 800);
    void OBR.popover.setHeight(POPOVER_ID, diceTrayHeight(viewHeight)).catch(() => {});
  }
  // The 3D box loads once: it stays for a second time.
  trayLoading ??= loadTray();
  return trayLoading;
}

async function roll() {
  if (rolling) return;
  sound?.unlock();
  const parsed = chosenFormula();
  // The bar: on the map; a board closed meanwhile is opened again, one that does not answer leaves the dice in the
  // tray (TD-11).
  if (parsed.ok && layout === "bar") {
    if (boardClient.ready() || await boardClient.whenReady(8000)) {
      void throwOnBoard(parsed);
      return;
    }
    await enterTray();
  }
  if (!tray) return;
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
    if (barWaits) backToBar();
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
    const choices = gmVisibilities();
    const index = choices.findIndex((item) => item.value === hiddenToggle.dataset.visibility);
    renderGmVisibility(choices[(index + 1) % choices.length].value);
    return;
  }
  hiddenToggle.setAttribute("aria-pressed", String(hiddenToggle.getAttribute("aria-pressed") !== "true"));
});
rollButton.addEventListener("click", () => void roll());
// TD-13: a die of the bar, or «Tira», pressed and dragged out onto the map.
for (const source of [...dieButtons.values(), rollButton]) {
  source.addEventListener("pointerdown", startGrab);
  source.addEventListener("pointermove", moveGrab);
  source.addEventListener("pointerup", endGrab);
  source.addEventListener("pointercancel", endGrab);
}
historyToggle.addEventListener("click", () => showHistory(historyPanel.hidden));
// TD-15: the dice on the map of this screen taken away at once (they also fade by themselves).
$("clearBoard").addEventListener("click", () => { if (onBoard()) boardClient.post({ type: "clear" }); });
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
  if (!styleMenu.hidden || !historyPanel.hidden) {
    showStyleMenu(false);
    showHistory(false);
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
  // The bar where the host has a dice board. Its page loads with the bar, ready for the first throw, and stays while
  // the bar is open (it closes itself when idle, TD-11).
  const keep = () => { if (onBoard() && !document.hidden) boardClient.post({ type: "keep", style: currentStyle }); };
  if (onBoard()) {
    enterBar();
    keep();
    // Once the board is ready, its dice for the hand (the first «keep» finds it still loading).
    void boardClient.whenReady(8000).then((ready) => { if (ready) keep(); });
  }
  setInterval(keep, 4000);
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
  // TD-17: the table's window closed meanwhile: «Al tavolo» goes back to «Pubblico».
  onTableOpenChange((open) => {
    if (gmCycles && !open && hiddenToggle.dataset.visibility === "table") {
      renderGmVisibility("public");
      setDetail("Tavolo chiuso. Tiro pubblico.");
    }
  });
  player = { id: String(OBR.player.id || ""), connectionId: String(connectionId || ""), name: String(name || "") };
  diceService.onRoll((record) => {
    if (!historyPanel.hidden) renderHistory(record);
  });
  // The sounds load with the tray or the bar; the 3D code and the tray's assets with the tray only (three.js,
  // cannon-es and the Dice's models).
  const { createDiceSound } = await import("./diceSound.js");
  sound = createDiceSound({ base: import.meta.env.BASE_URL || "/" });
  if (layout === "tray") await enterTray();
  if (layout === "bar") void fitBar();
  formula.focus();
});
