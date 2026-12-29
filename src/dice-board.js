// The dice board's page (TD-10 of the VTT's docs/STUDIO_TIRADADI.md, TD-D13 (a)), in the host's transparent window
// over the map. The tray (dice-tray.js) and the others' rolls (diceRollHost.js) tell it what to show on
// DICE_BOARD_CHANNEL, in this window: the dice held in the hand while the pointer drags them out of the tray, their
// throw, the values once the server sends them, and the others' rolls at the place they were thrown. Resting, the dice
// keep the total beside them for a while, then fade away. Idle for a while, the page closes its window.
import OBR from "@owlbear-rodeo/sdk";
import { diceBoard, tableOpen, tableScreen } from "#platform";
import { diceRollDetail, normalizeDiceRollRecord, parseDiceFormula } from "./diceCore.js";
import { BOARD_HOLD_MS, BOARD_MIN_SPEED, BOARD_SQUARE_UNITS, BOARD_UNIT_SCREEN_PX, boardBox, boardMayLift, boardVisibilityAgain, boardTableUnitPx, boardPlace, boardLetGo, boardThrowParameters, boardThrowsFromHand, boardToMap, mapToBoard, normalizeBoardPlace } from "./diceBoardCore.js";
import { physicalDiceOf } from "./diceCore.js";
import { DICE_BOARD_CHANNEL, assignedCharacterName, diceRollHeading } from "./diceTrayCore.js";
import { diceService } from "./diceService.js";
import { diceRollPlaceholder } from "./diceServiceCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectDiceSoundsEnabled } from "./options/optionsSelectors.js";

// With no dice for this long, the window closes (a WebGL canvas over the whole map is not kept for nothing).
const IDLE_CLOSE_MS = 12000;

const host = diceBoard();
const canvas = document.getElementById("board");
let scene = null;
let sound = null;
let view = host?.view() ?? null;
const waiting = [];
const labels = new Map();
// TD-20: the record of each roll at rest, for who may take its dice from the map.
const records = new Map();
const me = { id: "", gm: false };
const pendingValues = new Map();
let idleTimer = null;

// TD-11: on the table's screen the label is read from a metre and a half away: its total about 9 mm high, measured on
// that screen (the table's page turns with the table, the label with it).
// Elsewhere it is half as big again as the page's text (TD-15: several players' rolls read at a glance).
const table = tableScreen();
document.body.style.setProperty("--label-zoom", table ? String(Math.min(5, Math.max(1, (table.pxPerMm * 9) / 14))) : "1.5");
// TD-15: the dice's size on this screen, whatever the zoom: their real size on the table's.
const unitScreenPx = table ? boardTableUnitPx(table.pxPerMm) : BOARD_UNIT_SCREEN_PX;

const send = (data) => void OBR.broadcast.sendMessage(DICE_BOARD_CHANNEL, data, { destination: "LOCAL" }).catch(() => {});

function placeLabels() {
  if (!scene || !view) return;
  for (const [id, label] of labels) {
    const at = label.point ?? scene.restingPoint(id);
    if (!at) continue;
    label.point = at;
    // Above the highest die (half a die is about 0,45 of a square: of the screen's dice, TD-15); under the lowest one
    // where the view has no room above (TD-14: the dice stop against its edges), and never past its sides.
    const gap = 0.45 * BOARD_SQUARE_UNITS * unitScreenPx;
    const top = mapToBoard(view, at);
    const screen = { x: top.x, y: top.y - gap };
    const height = label.node.getBoundingClientRect().height || 60;
    const below = screen.y - height - 6 < 4 && Number.isFinite(at.bottom);
    const place = below ? { x: top.x, y: mapToBoard(view, { x: at.x, y: at.bottom }).y + gap } : screen;
    const half = (label.node.getBoundingClientRect().width || 120) / 2;
    label.node.classList.toggle("below", below);
    label.node.style.left = `${Math.min(window.innerWidth - half - 4, Math.max(half + 4, place.x))}px`;
    // TD-21: never past the top or the bottom of the view either (dice spread from the top to the bottom edge).
    const y = below ? Math.min(window.innerHeight - height - 10, place.y) : Math.max(height + 10, place.y);
    label.node.style.top = `${y}px`;
  }
}

function showLabel(id, record) {
  const node = document.createElement("div");
  node.className = "board-label";
  const who = document.createElement("span");
  who.className = "who";
  who.textContent = diceRollHeading(record);
  const total = document.createElement("span");
  total.className = "total";
  total.textContent = String(record.total);
  const detail = document.createElement("span");
  detail.className = "detail";
  detail.textContent = diceRollDetail(record);
  node.append(who, total, detail);
  document.body.append(node);
  labels.set(id, { node, point: null });
  records.set(id, record);
  placeLabels();
  requestAnimationFrame(() => node.classList.add("shown"));
}

function dropLabel(id) {
  labels.get(id)?.node.remove();
  labels.delete(id);
  records.delete(id);
  refreshGrabAreas();
}

function rested(id, record) {
  showLabel(id, record);
  refreshGrabAreas();
  setTimeout(() => {
    labels.get(id)?.node.classList.remove("shown");
    const fading = scene?.fade(id);
    refreshGrabAreas();
    void fading?.then(() => { dropLabel(id); idleCheck(); });
  }, BOARD_HOLD_MS);
}

// ---- TD-20 (TD-D20 (a), TD-D21 (a)): a die at rest taken from the map and thrown again ----
// Each one takes their own dice, the GM anyone's. The host sends here the presses on the map over them (contract 1.40);
// the die is lifted into a hand where it lay, follows the pointer, and let go it is a new roll of that die, drawn by
// the server, in the history, seen by the others as their own rolls are.
const GRAB_RADIUS_UNITS = 0.16;
let lifting = null;

// TD-30: the record of a roll still rolling, once its values are known (a die may be caught then too).
const rollingRecords = new Map();
const recordOf = (id) => records.get(id) ?? rollingRecords.get(id);
const mayLift = (id) => boardMayLift(recordOf(id), me);

function refreshGrabAreas() {
  if (!scene || !view || typeof host?.setGrabAreas !== "function") return;
  const r = GRAB_RADIUS_UNITS * unitScreenPx;
  const areas = scene.liftable().filter((die) => mayLift(die.id)).map((die) => ({ ...mapToBoard(view, die), r }));
  try { host.setGrabAreas(areas); } catch {}
}


async function rollAgain(parsed, throws, place, style, visibility) {
  const [id, name, connectionId] = await Promise.all([
    OBR.player.getId().catch(() => ""), OBR.player.getName().catch(() => ""), OBR.player.getConnectionId().catch(() => ""),
  ]);
  let character = "";
  try { character = assignedCharacterName(await OBR.scene.items.getItems(), id); } catch {}
  return diceService.roll({ parsed, throws, player: { id, name, connectionId }, character, style, visibility, board: place });
}

function grabbed(event) {
  if (!scene || !view || !event || !Number.isFinite(event.x) || !Number.isFinite(event.y)) return;
  const point = boardToMap(view, event);
  if (event.type === "down") {
    if (lifting) return;
    const r = GRAB_RADIUS_UNITS * unitScreenPx;
    const nearest = scene.liftable()
      .filter((die) => mayLift(die.id))
      .map((die) => ({ ...die, distance: Math.hypot(mapToBoard(view, die).x - event.x, mapToBoard(view, die).y - event.y) }))
      .filter((die) => die.distance <= r)
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) return;
    const record = recordOf(nearest.id);
    const id = globalThis.crypto.randomUUID();
    const taken = scene.lift(nearest.id, [nearest.index], id, point);
    if (!taken) return;
    clearTimeout(idleTimer);
    if (taken.emptied) dropLabel(nearest.id);
    else { const label = labels.get(nearest.id); if (label) label.point = null; placeLabels(); }
    refreshGrabAreas();
    lifting = { id, sides: taken.sides, style: taken.style, visibility: boardVisibilityAgain(record, { gm: me.gm, tableOpen: tableOpen() === true }) };
    return;
  }
  if (!lifting) return;
  if (event.type === "move") { scene.move(lifting.id, point); return; }
  // "up", or "cancel": the die goes where it was let go.
  const { id, sides, style, visibility } = lifting;
  lifting = null;
  const held = scene.release(id, point);
  const parsed = parseDiceFormula(sides.map((count) => `1d${count}`).join("+"));
  if (!held || !parsed.ok) { scene.drop(id); idleCheck(); return; }
  const throws = boardThrowsFromHand(boardLetGo(held.dice));
  const place = boardPlace({ origin: held.origin, dpi: view.dpi, box: boardBox(view, { origin: held.origin }, scene.diceScale()) });
  if (!place) { scene.drop(id); idleCheck(); return; }
  const values = rollAgain(parsed, throws, place, style, visibility);
  values.catch((error) => console.warn("[dice-board] tiro di nuovo:", error?.message || error));
  // TD-31: the bar of this window shows its result too, once at rest.
  thrownAgain.add(id);
  send({ type: "again", id });
  void play(id, { ...diceRollPlaceholder(parsed, []), throws }, place, style, values);
}

function idleCheck() {
  clearTimeout(idleTimer);
  if (scene?.count()) return;
  idleTimer = setTimeout(() => {
    if (!scene?.count()) host?.close();
  }, IDLE_CLOSE_MS);
}

const soundHooks = () => (sound ? { onPrepare: (sounds) => sound?.prepare(sounds), onImpact: (impact) => void sound?.play(impact) } : {});

// A throw: its dice roll at once from where they were let go; the values come from the server meanwhile (or are in
// the record already, for the others' rolls).
// TD-30: in every case the tray hears when the throw is over («rested»): it shows the result then. TD-31: for a die
// thrown again from here, with the record (the tray did not ask the server for it).
const thrownAgain = new Set();
async function play(id, record, place, style, values = null) {
  let final = null;
  clearTimeout(idleTimer);
  if (values) void Promise.resolve(values).then((final) => { if (final) rollingRecords.set(id, final); }, () => {});
  else rollingRecords.set(id, record);
  try {
    const shown = await scene.throw(id, record, { place, style, values, ...soundHooks() });
    if (shown === null) { idleCheck(); return; }
    final = values ? await values : record;
    rested(id, final);
  } catch (error) {
    scene.drop(id);
    if (error?.message) console.warn("[dice-board] lancio:", error.message);
    idleCheck();
  } finally {
    rollingRecords.delete(id);
    send(thrownAgain.delete(id) && final ? { type: "rested", id, record: final } : { type: "rested", id });
  }
}

// The values of the roll `id`, which the tray sends once the server answers («values» or «failed»).
function expectValues(id, start) {
  let resolve;
  let reject;
  const values = new Promise((ok, ko) => { resolve = ok; reject = ko; });
  values.catch(() => {});
  pendingValues.set(id, { resolve, reject });
  start(values);
}

function handle(data) {
  if (!data || typeof data !== "object" || typeof data.id !== "string" && !["hello", "keep", "clear"].includes(data.type)) return;
  if (!scene && (data.type === "keep" || data.type === "clear")) return;
  const at = (point) => (view && point && Number.isFinite(point.x) && Number.isFinite(point.y) ? boardToMap(view, point) : null);
  switch (data.type) {
    case "hello":
      send({ type: "ready" });
      return;
    case "keep":
      // The bar is open: no idle closing meanwhile; its style's dice ready for the hand.
      idleCheck();
      if (typeof data.style === "string") void scene.preload(data.style);
      return;
    case "hold": {
      const point = at(data.point);
      if (point) { clearTimeout(idleTimer); void scene.hold(data.id, data.record, data.style, point); }
      return;
    }
    case "move": {
      const point = at(data.point);
      if (point) scene.move(data.id, point);
      return;
    }
    case "drop":
      scene.drop(data.id);
      idleCheck();
      return;
    case "clear":
      // TD-15: «Togli i dadi dalla mappa» of the bar: every roll on this screen fades now, with its label.
      for (const id of scene.thrown()) {
        labels.get(id)?.node.classList.remove("shown");
        void scene.fade(id).then(() => { dropLabel(id); idleCheck(); });
      }
      refreshGrabAreas();
      return;
    case "release": {
      // TD-14: the dice let go roll at once from their state in the hand; the tray gets that state for the server (the
      // others replay it), then sends the values.
      const point = at(data.point);
      if (!point || !data.record || !view) return;
      const held = scene.release(data.id, point);
      const origin = held?.origin ?? point;
      const throws = held ? boardThrowsFromHand(boardLetGo(held.dice)) : boardThrowParameters(physicalDiceOf(data.record).length, { x: 0, z: -BOARD_MIN_SPEED });
      const place = boardPlace({ origin, dpi: view.dpi, box: boardBox(view, { origin }, scene.diceScale()) });
      if (!place) { scene.drop(data.id); send({ type: "released", id: data.id, throws: null, place: null }); return; }
      send({ type: "released", id: data.id, throws, place });
      expectValues(data.id, (values) => void play(data.id, { ...data.record, throws }, place, data.style, values));
      return;
    }
    case "throw": {
      const place = normalizeBoardPlace(data.place);
      if (!place || !data.record) return;
      expectValues(data.id, (values) => void play(data.id, data.record, place, data.style, values));
      return;
    }
    case "values": {
      const record = normalizeDiceRollRecord(data.record);
      const waitingValues = pendingValues.get(data.id);
      pendingValues.delete(data.id);
      if (record) waitingValues?.resolve(record);
      else waitingValues?.reject(new Error(""));
      return;
    }
    case "failed":
      pendingValues.get(data.id)?.reject(new Error(""));
      pendingValues.delete(data.id);
      return;
    case "replay": {
      const record = normalizeDiceRollRecord(data.record);
      if (record?.board) void play(data.id, record, record.board, record.style);
      return;
    }
    default:
  }
}

OBR.broadcast.onMessage(DICE_BOARD_CHANNEL, (event) => {
  if (!scene) waiting.push(event?.data);
  else handle(event?.data);
});

OBR.onReady(async () => {
  if (!host) return;
  try {
    await startRuntimeOptions().catch(() => {});
    const [{ createDiceBoard }, soundModule] = await Promise.all([
      import("./diceScene.js"),
      import("./diceSound.js").catch(() => null),
    ]);
    // The tray can mute or re-enable impacts while this same board stays open.
    if (soundModule) runtimeOptionsService.subscribe(selectDiceSoundsEnabled, (enabled) => {
      if (enabled === false) {
        sound?.dispose();
        sound = null;
        return;
      }
      sound ||= soundModule.createDiceSound({ base: import.meta.env.BASE_URL || "/" });
      sound.unlock();
    });
    const created = await createDiceBoard({
      canvas,
      base: import.meta.env.BASE_URL || "/",
      // TD-30: the dice of a throw still rolling may be caught: where they are, at every frame.
      onPlayed: () => refreshGrabAreas(),
      // TD-19: dice another throw moved: their label follows them, and where they may be taken.
      onMoved: (ids) => {
        for (const id of ids) { const label = labels.get(id); if (label) label.point = null; }
        placeLabels();
        refreshGrabAreas();
      },
    });
    const fit = () => created.resize(canvas.clientWidth, canvas.clientHeight);
    new ResizeObserver(fit).observe(canvas);
    fit();
    view = host.view();
    created.setDiceSize(unitScreenPx);
    created.setView(view);
    host.onViewChange((next) => {
      view = next;
      created.setView(next);
      placeLabels();
      refreshGrabAreas();
    });
    scene = created;
    const [id, role] = await Promise.all([OBR.player.getId().catch(() => ""), OBR.player.getRole().catch(() => "PLAYER")]);
    me.id = id;
    me.gm = role === "GM";
    if (typeof host.onGrab === "function") host.onGrab(grabbed);
    // Test hook: what the board shows.
    window.__diceBoard = {
      count: () => created.count(),
      inspect: () => created.inspect(),
      frames: () => created.frameStats(),
      labels: () => [...labels.values()].map((label) => ({ text: label.node.textContent, left: label.node.style.left, top: label.node.style.top, size: Math.round(label.node.getBoundingClientRect().height) })),
      liftable: () => created.liftable().filter((die) => mayLift(die.id)).map((die) => ({ ...die, board: mapToBoard(view, die) })),
    };
    for (const data of waiting.splice(0)) handle(data);
    send({ type: "ready" });
    idleCheck();
  } catch (error) {
    // TD-11: no WebGL here (or the page failed): the tray and the notice take the dice back.
    console.warn("[dice-board] avvio:", error?.message || error);
    send({ type: "broken" });
  }
});
