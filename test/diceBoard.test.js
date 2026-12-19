import assert from "node:assert/strict";
import test from "node:test";
import {
  BOARD_BOX_LIMIT,
  BOARD_HAND_GAP,
  BOARD_HAND_HEIGHT,
  BOARD_LET_GO_SPIN,
  BOARD_MAX_SPEED,
  BOARD_UNIT_SCREEN_PX,
  boardDiceScale,
  boardTableUnitPx,
  BOARD_MIN_SPEED,
  BOARD_SQUARE_UNITS,
  boardBox,
  boardFrustum,
  boardHandPlaces,
  boardHandPull,
  boardLetGo,
  boardMayLift,
  boardPlace,
  boardReplayHere,
  boardVisibilityAgain,
  boardSeesPoint,
  boardThrowFromGesture,
  boardThrowFromTray,
  boardThrowParameters,
  boardThrowsFromHand,
  boardToMap,
  boardUnitPx,
  mapToBoard,
  normalizeBoardPlace,
} from "../src/diceBoardCore.js";
import { createDiceRollRecord, normalizeDiceRollRecord, parseDiceFormula, rollDiceFormula } from "../src/diceCore.js";
import { createDiceService, diceRecordFromServerRoll, serverDiceRequest } from "../src/diceServiceCore.js";
import { createDefaultLocalOptions } from "../src/options/optionsDefaults.js";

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

test("TD-14: le sponde sono i bordi della vista di chi tira, almeno una casella oltre il rilascio", () => {
  const unit = boardUnitPx(150);
  const frustum = boardFrustum(view);
  const middle = { origin: boardToMap(view, { x: 600, y: 400 }) };
  const box = boardBox(view, middle);
  const ox = middle.origin.x / unit;
  const oz = middle.origin.y / unit;
  assert.ok(Math.abs(box.cx - box.halfX - (frustum.left - ox)) < 1e-3, "sponda sinistra al bordo");
  assert.ok(Math.abs(box.cx + box.halfX - (frustum.right - ox)) < 1e-3, "sponda destra al bordo");
  assert.ok(Math.abs(box.cz - box.halfZ - (-frustum.top - oz)) < 1e-3, "sponda in alto al bordo");
  assert.ok(Math.abs(box.cz + box.halfZ - (-frustum.bottom - oz)) < 1e-3, "sponda in basso al bordo");
  // Let go on the edge of the view: still a square of room.
  const edge = boardBox(view, { origin: boardToMap(view, { x: 1200, y: 400 }) });
  assert.ok(edge.cx + edge.halfX >= BOARD_SQUARE_UNITS - 1e-3);
  // A view zoomed far out: the walls within the limit the record keeps.
  const far = boardBox({ ...view, scale: 0.01 }, { origin: { x: 0, y: 0 } });
  assert.ok(far.halfX <= BOARD_BOX_LIMIT && Math.abs(far.cx) <= BOARD_BOX_LIMIT);
  assert.ok(normalizeBoardPlace(boardPlace({ origin: { x: 0, y: 0 }, dpi: 150, box: far })));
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

test("TD-12: niente più scelta «Mappa / Vassoio» (TD-D16 (a))", () => {
  assert.equal("diceBoard" in createDefaultLocalOptions().tools, false);
});

test("TD-14: il lancio dalla mano: lo stato dei dadi al rilascio, con il tetto alla velocità, arrotondato come nel record", () => {
  const throws = boardThrowsFromHand([
    { position: { x: 0.123456, y: 0.05, z: -0.1 }, velocity: { x: 30, y: 0, z: 40 }, angularVelocity: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: 0, w: 2 } },
    { position: { x: 0, y: 0.6, z: 0 }, velocity: { x: 0, y: -1, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 } },
  ]);
  assert.equal(throws.length, 2);
  // 50 a second held to the ceiling, the direction kept.
  assert.ok(Math.abs(Math.hypot(throws[0].velocity.x, throws[0].velocity.z) - BOARD_MAX_SPEED) < 1e-3);
  assert.ok(Math.abs(throws[0].velocity.x / throws[0].velocity.z - 0.75) < 1e-3);
  assert.equal(throws[0].position.x, 0.1235);
  assert.equal(throws[0].position.y, 0.2, "sopra la mappa");
  assert.deepEqual(throws[0].rotation, { x: 0, y: 0, z: 0, w: 1 });
  // A die let go still: it simply drops.
  assert.deepEqual(throws[1].velocity, { x: 0, y: -1, z: 0 });
  assert.deepEqual(throws[1].rotation, { x: 0, y: 0, z: 0, w: 1 });
  // The record keeps them as they are: the thrower's dice and the others' replay start alike.
  const record = normalizeDiceRollRecord({ id: "r9", formula: "2d6", groups: [{ sides: 6, sign: 1, dice: [{ value: 1 }, { value: 2 }] }], modifier: 0, total: 3, throws, at: 1 });
  assert.deepEqual(record.throws, throws);
});

test("TD-14: la mano: una molla verso il puntatore che regge i dadi; i dadi attorno al suo centro", () => {
  // At its place and still, a die is only held up.
  const still = boardHandPull({ x: 1, y: BOARD_HAND_HEIGHT, z: 2 }, { x: 0, y: 0, z: 0 }, { x: 1, y: BOARD_HAND_HEIGHT, z: 2 });
  assert.deepEqual(still, { x: 0, y: 19.62, z: 0 });
  // Away from it, pulled back; moving, held back.
  assert.ok(boardHandPull({ x: 0, y: BOARD_HAND_HEIGHT, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: BOARD_HAND_HEIGHT, z: 0 }).x > 0);
  assert.ok(boardHandPull({ x: 0, y: BOARD_HAND_HEIGHT, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 0, y: BOARD_HAND_HEIGHT, z: 0 }).x < 0);
  assert.deepEqual(boardHandPlaces(1), [{ x: 0, z: 0 }]);
  // TD-21: never jammed against one another, with few dice or many.
  for (const count of [2, 3, 5, 6, 7, 12, 20, 60]) {
    const places = boardHandPlaces(count);
    assert.equal(places.length, count);
    for (const [index, place] of places.entries()) {
      for (const other of places.slice(index + 1)) assert.ok(Math.hypot(place.x - other.x, place.z - other.z) >= BOARD_HAND_GAP - 1e-3, `${count} dadi: non si toccano`);
    }
  }
});

test("TD-21: la mano in alto; i dadi lasciati girano e si allargano, e rotolano sulla mappa", () => {
  assert.ok(BOARD_HAND_HEIGHT >= 1.2, "il doppio di prima");
  let seed = 0;
  const nextUnit = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const still = boardLetGo([
    { position: { x: 0.2, y: 1.2, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    { position: { x: -0.2, y: 1.2, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0.5, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    { position: { x: 0, y: 1.2, z: 0 }, velocity: { x: 3, y: 0, z: 0 }, angularVelocity: { x: 0, y: 30, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  ], { nextUnit });
  // Each spreads from the middle: the one on the right to the right, the one on the left to the left.
  assert.ok(still[0].velocity.x > 0.4 && still[1].velocity.x < -0.4);
  for (const die of still.slice(0, 2)) {
    const spin = Math.hypot(die.angularVelocity.x, die.angularVelocity.y, die.angularVelocity.z);
    assert.ok(spin >= BOARD_LET_GO_SPIN[0] - 1e-9 && spin <= BOARD_LET_GO_SPIN[1] + 1e-9, "gira abbastanza");
  }
  // A die already turning fast keeps its spin; the gesture's speed is kept.
  assert.deepEqual(still[2].angularVelocity, { x: 0, y: 30, z: 0 });
  assert.ok(still[2].velocity.x >= 3 - 1e-9);
  assert.deepEqual(still[0].rotation, { x: 0, y: 0, z: 0, w: 1 });
  // In the record as the thrower rolled them (boardThrowsFromHand rounds them).
  assert.equal(boardThrowsFromHand(still).length, 3);
  assert.deepEqual(boardLetGo(null), []);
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

test("19/12: il tiro di un altro fuori dalla propria vista rotola sulla mappa, non nel vassoio", () => {
  const box = { cx: 0, cz: 0, halfX: 2, halfZ: 2 };
  const record = { id: "a", total: 12, throws: [{ position: { x: 0, y: 0, z: 0 } }], board: boardPlace({ origin: { x: 600, y: 400 }, dpi: 150, box }) };
  assert.equal(boardReplayHere(record, view, 1), record, "in vista: nello stesso punto, lo stesso lancio");
  const away = { ...record, board: boardPlace({ origin: { x: 90000, y: 400 }, dpi: 150, box }) };
  for (const other of [away, { ...record, board: undefined }]) {
    const here = boardReplayHere(other, view, 2);
    assert.equal(boardSeesPoint(view, here.board, 24), true);
    assert.equal(here.total, 12, "il risultato è quello del tiro");
    assert.equal(here.throws.length, 2);
    assert.ok(normalizeBoardPlace(here.board));
  }
  assert.equal(boardReplayHere(away, null, 1), null);
  assert.equal(boardReplayHere(away, { ...view, width: 0 }, 1), null);
});

test("19/12: un tabellone lento a caricarsi si usa appena risponde; uno che non sa disegnare mai", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  const calls = [];
  const client = createDiceBoardClient({ obr: world.obr, board: world.board, onBroken: () => calls.push("broken"), onReady: () => calls.push("ready") });
  client.post({ type: "replay", id: "a" }, { lost: () => calls.push("lost a") });
  for (let k = 0; k < 64; k += 1) t.mock.timers.tick(250);
  assert.deepEqual(calls, ["lost a", "broken"]);
  assert.equal(client.usable(), false);
  client.post({ type: "replay", id: "b" }, { lost: () => calls.push("lost b") });
  assert.equal(calls.at(-1), "lost b");
  world.answer({ type: "ready" });
  assert.equal(calls.at(-1), "ready");
  assert.equal(client.usable(), true);
  client.post({ type: "replay", id: "c" });
  assert.equal(world.sent.at(-1).id, "c");
  world.answer({ type: "broken" });
  world.answer({ type: "ready" });
  assert.equal(client.usable(), false);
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
  assert.match(tray, /boardClient\.ready\(\) \|\| await boardClient\.whenReady\(8000\)/);
  // The open bar keeps the board (it closes itself when idle); a board that cannot draw brings the tray back.
  assert.match(tray, /boardClient\.post\(\{ type: "keep", style: currentStyle \}\)/);
  assert.match(tray, /onBroken: \(\) => void enterTray\(\)/);
  const page = readFileSync(new URL("../dice-tray.html", import.meta.url), "utf8");
  assert.match(page, /body\.bar \.picture-button, body\.bar #roll \{[^}]*touch-action: none/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /send\(\{ type: "broken" \}\)/);
  assert.match(board, /table\.pxPerMm \* 9/);
});

test("TD-12/TD-13/TD-15: la barra dei dadi; un dado trascinato è quel dado, o la mano se ha dadi; «Tira» trascinato è la mano", async () => {
  const { readFileSync } = await import("node:fs");
  const tray = readFileSync(new URL("../src/dice-tray.js", import.meta.url), "utf8");
  // The bar where the host has a board, the tray's 3D box only otherwise.
  assert.match(tray, /if \(onBoard\(\)\) \{\n    enterBar\(\);/);
  assert.match(tray, /if \(layout === "tray"\) await enterTray\(\);/);
  // The dice and «Tira» are taken; a die is itself (a d20 with Vantaggio), «Tira» the formula.
  assert.match(tray, /for \(const source of \[\.\.\.dieButtons\.values\(\), rollButton\]\)/);
  assert.match(tray, /if \(source === rollButton\) return \{ parsed: chosenFormula\(\), wholeHand: true \};/);
  assert.match(tray, /if \(formula\.value\.trim\(\)\) \{\n    const text = diceCountsOf\(formula\.value\)\[sides\] \? formula\.value : formulaWithDie\(formula\.value, sides, 1\);/);
  assert.match(tray, /parseDiceFormula\(`1d\$\{sides\}`\)\), wholeHand: false/);
  // The click after a drag is not a die added as well.
  assert.match(tray, /suppressClickUntil = performance\.now\(\) \+ 400;/);
  // The board gives back the dice's state for the server.
  assert.match(tray, /boardClient\.post\(\{ type: "release", id: ended\.id, point, record: placeholder, style \}\)/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /boardThrowsFromHand\(boardLetGo\(held\.dice\)\)/);
  assert.match(board, /send\(\{ type: "released", id: data\.id, throws, place \}\)/);
  const tool = readFileSync(new URL("../src/diceTrayTool.js", import.meta.url), "utf8");
  assert.match(tool, /width: bar \? DICE_BAR_WIDTH : DICE_TRAY_WIDTH/);
});

test("TD-14: il client riceve dal tabellone lo stato dei dadi lasciati, o niente dopo il tempo", async () => {
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  const client = createDiceBoardClient({ obr: world.obr, board: world.board });
  const answer = client.released("r1", 200);
  world.answer({ type: "released", id: "r2", throws: [], place: null });
  world.answer({ type: "released", id: "r1", throws: [1], place: { x: 1 } });
  assert.deepEqual(await answer, { type: "released", id: "r1", throws: [1], place: { x: 1 } });
  assert.equal(await client.released("r3", 20), null);
  client.stop();
});

test("TD-30: il client sa quando i dadi di un tiro sono fermi, o va avanti dopo il tempo", async () => {
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  const client = createDiceBoardClient({ obr: world.obr, board: world.board });
  let done = false;
  const rest = client.rested("r1", 5000).then(() => { done = true; });
  world.answer({ type: "rested", id: "r2" });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(done, false);
  world.answer({ type: "rested", id: "r1" });
  await rest;
  assert.equal(done, true);
  await client.rested("r3", 20);
  client.stop();
});

test("TD-30: il risultato nella barra a dadi fermi; un dado si prende anche mentre rotola", async () => {
  const { readFileSync } = await import("node:fs");
  const tray = readFileSync(new URL("../src/dice-tray.js", import.meta.url), "utf8");
  assert.match(tray, /boardClient\.rested\(id\)\.then\(\(\) => \{ if \(scoreFor === id\) showScore\(record\); \}\)/);
  assert.doesNotMatch(tray, /rememberDiceRoll\(record\);\n    showScore\(record\);\n    setDetail\(""\);/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /\} finally \{\n    rollingRecords\.delete\(id\);\n    send\(thrownAgain\.delete\(id\) && final \? \{ type: "rested", id, record: final \} : \{ type: "rested", id \}\);/);
  assert.match(board, /onPlayed: \(\) => refreshGrabAreas\(\)/);
  const scene = readFileSync(new URL("../src/diceScene.js", import.meta.url), "utf8");
  assert.match(scene, /if \(!roll\.done && !\(roll\.playing && roll\.real\)\) continue;/);
  assert.match(scene, /if \(roll\.caught\?\.has\(objects\[index\]\)\) return;/);
});

test("TD-31: il client avvisa la barra di un dado rilanciato dalla mappa e del suo risultato a dadi fermi", async () => {
  const { createDiceBoardClient } = await import("../src/diceBoardClient.js");
  const world = fakeBoardWorld();
  const seen = [];
  const client = createDiceBoardClient({ obr: world.obr, board: world.board, onAgain: (id) => seen.push(["again", id]), onRested: (id, record) => seen.push(["rested", id, record.total]) });
  world.answer({ type: "again", id: "g1" });
  world.answer({ type: "rested", id: "x" });
  world.answer({ type: "rested", id: "g1", record: { total: 7 } });
  assert.deepEqual(seen, [["again", "g1"], ["rested", "g1", 7]]);
  const { readFileSync } = await import("node:fs");
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /thrownAgain\.add\(id\);\n  send\(\{ type: "again", id \}\);/);
  assert.match(board, /send\(thrownAgain\.delete\(id\) && final \? \{ type: "rested", id, record: final \} : \{ type: "rested", id \}\)/);
  client.stop();
});

test("TD-15: i dadi della stessa misura sullo schermo a ogni zoom; sul tavolo della loro misura vera", () => {
  for (const scale of [0.25, 0.6, 1, 2.5]) {
    const zoomed = { ...view, scale };
    const diceScale = boardDiceScale(zoomed);
    // One scene unit of the dice is BOARD_UNIT_SCREEN_PX on the screen.
    assert.ok(Math.abs(diceScale * boardUnitPx(zoomed.dpi) * scale - BOARD_UNIT_SCREEN_PX) < 1e-6);
    // The walls in the dice's units: the same screen, the same box.
    const box = boardBox(zoomed, { origin: boardToMap(zoomed, { x: 600, y: 400 }) }, diceScale);
    assert.ok(Math.abs(box.halfX - view.width / BOARD_UNIT_SCREEN_PX / 2) < 1e-3, `zoom ${scale}`);
    // A flick of the same speed on the screen throws as fast.
    const flick = boardThrowFromGesture([{ x: 300, y: 300, t: 0 }, { x: 420, y: 300, t: 100 }], zoomed, diceScale);
    assert.ok(Math.abs(flick.velocity.x - 1200 / BOARD_UNIT_SCREEN_PX) < 1e-3);
  }
  // A d20 (0.27 of a unit) 20 mm on a table's screen of 4 px a millimetre.
  assert.ok(Math.abs(boardTableUnitPx(4) * 0.27 - 80) < 1e-6);
  assert.equal(boardTableUnitPx(undefined), BOARD_UNIT_SCREEN_PX);
});

test("TD-15: «Togli i dadi dalla mappa» e l'etichetta più grande", async () => {
  const { readFileSync } = await import("node:fs");
  const tray = readFileSync(new URL("../src/dice-tray.js", import.meta.url), "utf8");
  assert.match(tray, /boardClient\.post\(\{ type: "clear" \}\)/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  assert.match(board, /case "clear":\n[^]*?for \(const id of scene\.thrown\(\)\)/);
  assert.match(board, /: "1\.5"\);/);
  const page = readFileSync(new URL("../dice-tray.html", import.meta.url), "utf8");
  assert.match(page, /id="clearBoard"/);
  assert.match(page, /body\.bar \.die-name \{ display: inline;/);
});

test("TD-17: «Al tavolo» del GM solo con la finestra del tavolo collegata (contratto 1.39)", async () => {
  const { CONTRACT_MAJOR } = await import("../src/platform/vtt/hostContractCore.js");
  const vtt = await import("../src/platform/vtt/index.js");
  const listeners = new Set();
  let open = false;
  const host = {
    contractVersion: `${CONTRACT_MAJOR}.39`, sdk: {}, capabilities: { tableDice: true, serverDice: true },
    tableOpen: () => open,
    onTableOpenChange: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
  };
  const had = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const previous = globalThis.window;
  Object.defineProperty(globalThis, "window", { value: { __tivttHost: host }, configurable: true, writable: true });
  try {
    assert.equal(vtt.tableOpen(), false);
    const heard = [];
    const stop = vtt.onTableOpenChange((value) => heard.push(value));
    open = true;
    for (const listener of listeners) listener(true);
    assert.equal(vtt.tableOpen(), true);
    assert.deepEqual(heard, [true]);
    stop();
    assert.equal(listeners.size, 0);
    // A host of 1.38: not known, «Al tavolo» as before.
    globalThis.window.__tivttHost = { ...host, tableOpen: undefined, onTableOpenChange: undefined };
    assert.equal(vtt.tableOpen(), null);
  } finally {
    if (had) Object.defineProperty(globalThis, "window", { value: previous, configurable: true, writable: true });
    else delete globalThis.window;
  }
  const { readFileSync } = await import("node:fs");
  const tray = readFileSync(new URL("../src/dice-tray.js", import.meta.url), "utf8");
  assert.match(tray, /tableOpen\(\) === false \? GM_VISIBILITIES\.filter\(\(item\) => item\.value !== "table"\)/);
  assert.match(tray, /onTableOpenChange\(\(open\) => \{\s*if \(gmCycles && !open && hiddenToggle\.dataset\.visibility === "table"\) \{\s*renderGmVisibility\("public"\);\s*setDetail\("Tavolo chiuso\. Tiro pubblico\."\);/);
  assert.match(tray, /value: "public", label: "Pubblico", audience: "per i giocatori"/);
  assert.match(tray, /value: "hidden", label: "Nascosto", audience: "solo per te"/);
  assert.match(tray, /value: "table", label: "Al tavolo", audience: "per tutti"/);
});

test("TD-20: chi può prendere i dadi dalla mappa, e chi vede il tiro di nuovo", () => {
  const aria = { playerId: "aria" };
  assert.equal(boardMayLift(aria, { id: "aria", gm: false }), true);
  assert.equal(boardMayLift(aria, { id: "bruno", gm: false }), false);
  assert.equal(boardMayLift(aria, { id: "", gm: false }), false);
  assert.equal(boardMayLift({ playerId: "" }, { id: "", gm: false }), false);
  assert.equal(boardMayLift(aria, { id: "gm", gm: true }), true, "il GM prende i dadi di tutti (TD-D21 (a))");
  assert.equal(boardMayLift(undefined, { id: "aria", gm: true }), false);
  assert.equal(boardVisibilityAgain({}, { gm: false }), "public");
  assert.equal(boardVisibilityAgain({ toGm: true }, { gm: false }), "gm");
  assert.equal(boardVisibilityAgain({ toGm: true }, { gm: true }), "hidden");
  assert.equal(boardVisibilityAgain({ hidden: true }, { gm: true }), "hidden");
  assert.equal(boardVisibilityAgain({ toTable: true }, { gm: true, tableOpen: true }), "table");
  assert.equal(boardVisibilityAgain({ toTable: true }, { gm: true, tableOpen: false }), "public");
});

test("TD-19/TD-20: i tiri si urtano, i dadi fermi si prendono dalla mappa (contratto 1.40)", async () => {
  const { readFileSync } = await import("node:fs");
  const scene = readFileSync(new URL("../src/diceScene.js", import.meta.url), "utf8");
  // The dice at rest are in the new throw's world, the rolls still rolling are obstacles on their course.
  assert.match(scene, /function simulate\(dice, throws, box = TRAY_BOX, maxSeconds = MAX_SECONDS, others = \[\]\)/);
  assert.match(scene, /type: Body\.KINEMATIC/);
  assert.match(scene, /simulate\(dice, throws, box, BOARD_MAX_SECONDS, others\)/);
  // A die knocked over turns back to its value.
  assert.match(scene, /faceSymmetry\(entry, real\.value, upFaceValue\(entry, quaternion\)\)/);
  assert.match(scene, /return \{ setView,[^}]*liftable, lift,/);
  const board = readFileSync(new URL("../src/dice-board.js", import.meta.url), "utf8");
  // Only with a host of 1.40.
  assert.match(board, /typeof host\?\.setGrabAreas !== "function"/);
  assert.match(board, /if \(typeof host\.onGrab === "function"\) host\.onGrab\(grabbed\)/);
  assert.match(board, /diceService\.roll\(\{ parsed, throws, player: \{ id, name, connectionId \}, character, style, visibility, board: place \}\)/);
});

test("TD-25: Lava, Fosforescente, Madreperla e Cristallo si muovono, a 30 fotogrammi al secondo, e mai con il movimento ridotto", async () => {
  const { readFileSync } = await import("node:fs");
  const scene = readFileSync(new URL("../src/diceScene.js", import.meta.url), "utf8");
  const assets = JSON.parse(readFileSync(new URL("../src/diceAssets.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.fromEntries(Object.entries(assets.styles).filter(([, style]) => style.animation).map(([key, style]) => [key, style.animation])),
    { pearl: "shimmer", crystal: "shimmer", phosphor: "pulse", lava: "flow" });
  // The glow runs on the die's own points (no seams between the faces), one clock for every die.
  assert.match(scene, /vDiePoint = position;/);
  assert.match(scene, /totalEmissiveRadiance \*= 0\.08 \+ 1\.25 \* pow\(diceFlow\(vDiePoint, uDiceTime\), 1\.6\)/);
  assert.match(scene, /totalEmissiveRadiance \+= diceRainbow\(vDiePoint, uDiceTime\) \* DICE_SHIMMER/);
  assert.match(scene, /export function animateDiceMaterials\(seconds\)/);
  // The board keeps drawing while such a die is on it, slower when nothing else moves; reduced motion stops it.
  assert.match(scene, /const styleMoving = \(\) => !prefersReducedMotion\(\) && \[\.\.\.rolls\.values\(\)\]\.some\(\(roll\) => roll\.objects\.some\(\(object\) => object\.animated\)\);/);
  assert.match(scene, /else if \(styleMoving\(\)\) schedule\(STYLE_FRAME_MS\);/);
  assert.match(scene, /const STYLE_FRAME_MS = 33;/);
});
