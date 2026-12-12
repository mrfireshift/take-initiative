import assert from "node:assert/strict";
import test from "node:test";
import {
  BOARD_MAX_SPEED,
  BOARD_MIN_SPEED,
  BOARD_SQUARE_UNITS,
  boardBox,
  boardFrustum,
  boardPlace,
  boardSeesPoint,
  boardThrowFromGesture,
  boardThrowFromTray,
  boardThrowParameters,
  boardToMap,
  boardUnitPx,
  mapToBoard,
  normalizeBoardPlace,
} from "../src/diceBoardCore.js";
import { createDiceRollRecord, normalizeDiceRollRecord, parseDiceFormula, rollDiceFormula } from "../src/diceCore.js";
import { createDiceService, diceRecordFromServerRoll, serverDiceRequest } from "../src/diceServiceCore.js";
import { createDefaultLocalOptions } from "../src/options/optionsDefaults.js";
import { normalizeLocalOptions } from "../src/options/optionsNormalize.js";
import { resolveOptions } from "../src/options/optionsResolve.js";
import { selectDiceBoardEnabled } from "../src/options/optionsSelectors.js";

// TD-10 of the VTT's docs/STUDIO_TIRADADI.md (TD-D13 (a)): the dice thrown from the tray onto the map.
const view = { x: 100, y: 50, scale: 0.5, dpi: 150, width: 1200, height: 800 };

test("TD-10: un dado è grande come un dado vero sulla casella; mappa e tabellone si convertono con la vista", () => {
  // A d20 (0.27 of the scene) is about 0.8 of a square.
  assert.ok(Math.abs(0.27 / BOARD_SQUARE_UNITS - 0.8) < 0.03);
  assert.equal(boardUnitPx(150), 150 / BOARD_SQUARE_UNITS);
  const map = boardToMap(view, { x: 400, y: 250 });
  assert.deepEqual(map, { x: 600, y: 400 });
  assert.deepEqual(mapToBoard(view, map), { x: 400, y: 250 });
  // The camera's frustum is the view, in scene units (up is the world's -z).
  const frustum = boardFrustum(view);
  const unit = boardUnitPx(150);
  assert.ok(Math.abs(frustum.left - (-200 / unit)) < 1e-9);
  assert.ok(Math.abs(frustum.right - (2200 / unit)) < 1e-9);
  assert.ok(Math.abs(frustum.top - (100 / unit)) < 1e-9);
  assert.ok(Math.abs(frustum.bottom - (-1500 / unit)) < 1e-9);
  assert.equal(boardSeesPoint(view, { x: 600, y: 400 }), true);
  assert.equal(boardSeesPoint(view, { x: 5000, y: 400 }), false);
  assert.equal(boardSeesPoint(view, { x: -199, y: 400 }, 24), false);
  assert.equal(boardSeesPoint(view, null), false);
});

test("TD-10: il gesto dà il punto di rilascio e la velocità degli ultimi 100 ms, dentro i limiti", () => {
  const samples = [{ x: 0, y: 0, t: 0 }, { x: 10, y: 400, t: 500 }, { x: 110, y: 400, t: 550 }, { x: 210, y: 400, t: 600 }];
  const throwing = boardThrowFromGesture(samples, view);
  assert.deepEqual(throwing.origin, boardToMap(view, { x: 210, y: 400 }));
  // 200 px of the board in 100 ms, along x only.
  assert.equal(throwing.velocity.z, 0);
  const expected = Math.min(BOARD_MAX_SPEED, (200 / view.scale / boardUnitPx(150)) / 0.1);
  assert.ok(Math.abs(throwing.velocity.x - expected) < 1e-3);
  // A flick too fast is held back, a still pointer throws gently up the screen.
  const fast = boardThrowFromGesture([{ x: 0, y: 0, t: 0 }, { x: 5000, y: 0, t: 20 }], view);
  assert.ok(Math.abs(Math.hypot(fast.velocity.x, fast.velocity.z) - BOARD_MAX_SPEED) < 1e-3);
  const still = boardThrowFromGesture([{ x: 300, y: 300, t: 0 }, { x: 300, y: 300, t: 80 }], view);
  assert.deepEqual(still.velocity, { x: 0, z: -BOARD_MIN_SPEED });
  assert.equal(boardThrowFromGesture([], view), null);
  // «Tira»: from the bottom middle of the view, up.
  const fromTray = boardThrowFromTray(view);
  assert.ok(mapToBoard(view, fromTray.origin).y > view.height / 2);
  assert.ok(fromTray.velocity.z < 0);
});

test("TD-10: le sponde stanno attorno al rilascio, avanti nel verso del lancio, dentro la vista", () => {
  const middle = { origin: boardToMap(view, { x: 600, y: 400 }), velocity: { x: 4, z: 0 } };
  const box = boardBox(view, middle);
  assert.ok(box.cx > 0, "avanti nel verso del lancio");
  assert.ok(box.cx - box.halfX < -BOARD_SQUARE_UNITS + 1e-9 && box.cx + box.halfX > BOARD_SQUARE_UNITS);
  // Near the right edge of the view the box stops at it.
  const edge = { origin: boardToMap(view, { x: 1150, y: 400 }), velocity: { x: 4, z: 0 } };
  const near = boardBox(view, edge);
  const unit = boardUnitPx(150);
  const rightEdgeUnits = boardFrustum(view).right - edge.origin.x / unit;
  assert.ok(near.cx + near.halfX <= Math.max(BOARD_SQUARE_UNITS, rightEdgeUnits) + 1e-3);
  // The dice start held together, with the gesture's velocity.
  const throws = boardThrowParameters(3, { x: 4, z: 0 }, { nextUint32: (() => { let n = 1; return () => (n = (n * 1103515245 + 12345) >>> 0); })() });
  assert.equal(throws.length, 3);
  for (const start of throws) {
    assert.ok(Math.abs(start.position.x) <= 0.22 && Math.abs(start.position.z) <= 0.22);
    assert.ok(start.velocity.x > 2.5 && Math.abs(start.velocity.z) < 0.5);
  }
});

test("TD-10: il posto del tiro va nei dati del server e torna nel record; un posto storto non c'è", async () => {
  const place = boardPlace({ origin: { x: 600.123, y: 400 }, dpi: 150, box: { cx: 1, cz: 0, halfX: 2, halfZ: 2 } });
  assert.deepEqual(place, { x: 600.12, y: 400, dpi: 150, box: { cx: 1, cz: 0, halfX: 2, halfZ: 2 } });
  for (const bad of [null, { x: 1, y: 2, dpi: 150 }, { x: Number.NaN, y: 0, dpi: 150, box: place.box }, { ...place, dpi: -1 }, { ...place, box: { ...place.box, halfX: 0 } }]) {
    assert.equal(normalizeBoardPlace(bad), null);
  }
  const parsed = parseDiceFormula("1d20");
  const request = serverDiceRequest({ parsed, throws: [], board: place });
  assert.deepEqual(request.data.board, place);
  const record = diceRecordFromServerRoll({ n: 1, id: "r1", at: 1, uid: "p1", connection: "c1", visibility: "public", groups: [{ sides: 20, sign: 1, dice: [{ value: 7, kept: true }] }], modifier: 0, total: 7, data: request.data });
  assert.deepEqual(record.board, place);
  assert.equal(normalizeDiceRollRecord({ ...record, board: { x: "a" } }).board, undefined);
  // A roll in the tray carries no place.
  assert.equal(createDiceRollRecord({ id: "r2", result: rollDiceFormula(parsed), throws: [] }).board, undefined);
  // The service sends it with the host's dice.
  const requests = [];
  const service = createDiceService({ sdk: {}, serverDice: () => ({ roll: async (sent) => { requests.push(sent); return { n: 2, id: "r3", at: 1, uid: "p1", connection: "c1", visibility: "public", groups: [{ sides: 20, sign: 1, dice: [{ value: 3, kept: true }] }], modifier: 0, total: 3, data: sent.data }; }, onRoll: () => () => {} }) });
  const thrown = await service.roll({ parsed, throws: [], board: place });
  assert.deepEqual(requests[0].data.board, place);
  assert.deepEqual(thrown.board, place);
});

test("TD-10: l'opzione locale «Mappa / Vassoio», sulla mappa senza scelta", () => {
  assert.equal(createDefaultLocalOptions().tools.diceBoard, true);
  assert.equal(normalizeLocalOptions({ tools: { diceBoard: false } }).tools.diceBoard, false);
  assert.equal(normalizeLocalOptions({ tools: { diceBoard: "boh" } }).tools.diceBoard, true);
  assert.equal(selectDiceBoardEnabled(resolveOptions({ local: { tools: { diceBoard: false } } })), false);
  assert.equal(selectDiceBoardEnabled(resolveOptions({})), true);
});

// A fake host board and broadcast for the client.
function fakeBoardWorld() {
  const listeners = [];
  const sent = [];
  const board = { open: () => { board.opened += 1; board.isOpenNow = true; return true; }, close: () => { board.isOpenNow = false; }, isOpen: () => board.isOpenNow, view: () => view, pointOnBoard: () => null, onViewChange: () => () => {}, opened: 0, isOpenNow: false };
  const obr = {
    broadcast: {
      sendMessage: async (channel, data) => { sent.push(data); },
      onMessage: (channel, listener) => { listeners.push(listener); return () => {}; },
    },
  };
  const answer = (data) => listeners.forEach((listener) => listener({ data }));
  return { board, obr, sent, answer };
}

test("TD-11: il client apre il tabellone, tiene i messaggi finché è pronto, poi li manda", async () => {
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  const client = createDiceBoardClient({ obr: world.obr, board: world.board });
  assert.equal(client.ready(), false);
  client.post({ type: "replay", id: "a" });
  assert.equal(world.board.opened, 1);
  assert.deepEqual(world.sent.map((data) => data.type), ["hello"]);
  world.answer({ type: "ready" });
  assert.equal(client.ready(), true);
  assert.deepEqual(world.sent.map((data) => data.type), ["hello", "replay"]);
  client.post({ type: "replay", id: "b" });
  assert.deepEqual(world.sent.at(-1), { type: "replay", id: "b" });
  assert.equal(await client.whenReady(50), true);
  // Closed by its page when idle: opened again, ready once it answers.
  world.board.close();
  assert.equal(client.ready(), false);
  const again = client.whenReady(1000);
  assert.equal(world.board.opened, 2);
  world.answer({ type: "ready" });
  assert.equal(await again, true);
  client.stop();
});

test("TD-11: un tabellone che non sa disegnare non si usa più; i messaggi tenuti tornano al riquadro", async () => {
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  let brokenCalls = 0;
  const client = createDiceBoardClient({ obr: world.obr, board: world.board, onBroken: () => { brokenCalls += 1; } });
  const lost = [];
  client.post({ type: "replay", id: "a" }, { lost: () => lost.push("a") });
  world.answer({ type: "broken" });
  assert.deepEqual(lost, ["a"]);
  assert.equal(brokenCalls, 1);
  assert.equal(client.usable(), false);
  assert.equal(client.ready(), false);
  assert.equal(world.board.isOpen(), false, "la finestra si chiude");
  client.post({ type: "replay", id: "b" }, { lost: () => lost.push("b") });
  assert.deepEqual(lost, ["a", "b"]);
  assert.equal(client.ensure(), false);
  assert.equal(world.board.opened, 1, "non si riapre");
  client.stop();
});

test("TD-11: il tavolo riceve i tiri sul tabellone, il vassoio lancia sul tabellone solo se è pronto", async () => {
  const { readFileSync } = await import("node:fs");
  const host = readFileSync(new URL("../src/diceRollHost.js", import.meta.url), "utf8");
  assert.doesNotMatch(host, /record\.board \|\| tableScreen\(\)/);
  assert.match(host, /lost: \(\) => showNotice\(record\)/);
  const tray = readFileSync(new URL("../src/dice-tray.js", import.meta.url), "utf8");
  assert.match(tray, /onBoard\(\) && \(boardClient\.ready\(\) \|\| await boardClient\.whenReady\(2000\)\)/);
  // The open tray keeps the board (it closes itself when idle).
  assert.match(tray, /boardClient\.post\(\{ type: "keep" \}\)/);
  assert.match(tray, /!boardClient\.ready\(\)/);
  const page = readFileSync(new URL("../dice-tray.html", import.meta.url), "utf8");
  assert.match(page, /#roll\.grabbable \{[^}]*touch-action: none/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /send\(\{ type: "broken" \}\)/);
  assert.match(board, /table\.pxPerMm \* 9/);
});
