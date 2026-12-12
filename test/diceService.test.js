import assert from "node:assert/strict";
import test from "node:test";
import {
  diceThrowParameters,
  parseDiceFormula,
  physicalDiceOf,
  withAdvantage,
} from "../src/diceCore.js";
import {
  createDiceService,
  diceRecordFromServerRoll,
  diceRollPlaceholder,
  serverDiceRequest,
} from "../src/diceServiceCore.js";
import { DICE_LAST_ROLL_KEY, DICE_ROLL_CHANNEL } from "../src/diceTrayCore.js";

// TD-1 of the VTT's docs/STUDIO_TIRADADI.md: the dice service. On Owlbear (no host's dice) the roller's browser draws
// and broadcasts as before; in the VTT with serverDice the host's server draws, and the browser never draws instead.

function fakeSdk() {
  const sent = [];
  const metadata = [];
  const listeners = new Map();
  return {
    sent, metadata, listeners,
    broadcast: {
      sendMessage: async (channel, data, options) => { sent.push({ channel, data, options }); },
      onMessage: (channel, listener) => { listeners.set(channel, listener); return () => listeners.delete(channel); },
    },
    player: { setMetadata: async (value) => { metadata.push(value); } },
  };
}

const player = { id: "p1", connectionId: "c1", name: "Mario" };
const parsedOf = (text, mode = null) => withAdvantage(parseDiceFormula(text), mode);
const throwsOf = (parsed) => diceThrowParameters(physicalDiceOf(diceRollPlaceholder(parsed, [])).length);

test("TD-1 su Owlbear: il browser estrae, manda il tiro agli altri e lo lascia nei metadata; il nascosto resta qui", async () => {
  const sdk = fakeSdk();
  const service = createDiceService({ sdk });
  const parsed = parsedOf("1d20+2d100+3", "advantage");
  const record = await service.roll({ parsed, throws: throwsOf(parsed), player, character: "Eroe", style: "walnut" });
  assert.equal(record.playerId, "p1");
  assert.equal(record.formula, "2d20kh1+2d100+3");
  assert.equal(record.throws.length, 6);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(sdk.sent.map((entry) => [entry.channel, entry.data.id, entry.options.destination]), [[DICE_ROLL_CHANNEL, record.id, "REMOTE"]]);
  assert.equal(sdk.metadata[0][DICE_LAST_ROLL_KEY].id, record.id);
  const hidden = await service.roll({ parsed, throws: throwsOf(parsed), player, visibility: "hidden" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(hidden.hidden, true);
  assert.equal(sdk.sent.length, 1);
  assert.equal(sdk.metadata.length, 1);
  // The others' rolls arrive on the broadcast, checked.
  const heard = [];
  service.onRoll((roll) => heard.push(roll.id));
  sdk.listeners.get(DICE_ROLL_CHANNEL)({ data: record });
  sdk.listeners.get(DICE_ROLL_CHANNEL)({ data: { id: "bad id!" } });
  assert.deepEqual(heard, [record.id]);
  await assert.rejects(service.roll({ parsed: parseDiceFormula("1d7") }), /d7/);
});

function fakeServer({ fail = null } = {}) {
  const requests = [];
  const listeners = new Set();
  let n = 0;
  return {
    requests, listeners,
    async roll(request) {
      requests.push(request);
      if (fail) throw new Error(fail);
      n += 1;
      const groups = request.groups.map((group) => ({
        sides: group.sides, sign: group.sign, ...(group.keep ? { keep: group.keep } : {}),
        dice: Array.from({ length: group.count }, (_, index) => ({ value: group.values ? group.values[index] : Math.min(group.sides, index + 2), kept: !group.keep || index >= group.count - group.keep.count })),
      }));
      const total = groups.reduce((sum, group) => sum + group.sign * group.dice.filter((die) => die.kept).reduce((s, die) => s + die.value, 0), 0) + request.modifier;
      return { n, id: `srv-${n}`, at: 1000 + n, uid: "p1", role: "player", name: "Mario (registro)", connection: "c1", visibility: request.visibility, groups, modifier: request.modifier, total, data: request.data, ...(request.groups.some((group) => group.values) ? { manual: true } : {}) };
    },
    onRoll(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

test("TD-1 nel VTT: la richiesta strutturata va al server, il record viene dai suoi valori; niente broadcast", async () => {
  const sdk = fakeSdk();
  const server = fakeServer();
  const service = createDiceService({ sdk, serverDice: () => server });
  const parsed = parsedOf("1d20-1d4+5", "disadvantage");
  const throws = throwsOf(parsed);
  const record = await service.roll({ parsed, throws, player, character: "Eroe", style: "galaxy" });
  assert.deepEqual(server.requests[0], {
    groups: [{ sides: 20, count: 2, sign: 1, keep: { mode: "low", count: 1 } }, { sides: 4, count: 1, sign: -1 }],
    modifier: 5,
    visibility: "public",
    data: { formula: "2d20kl1-1d4+5", throws, style: "galaxy", character: "Eroe", playerName: "Mario" },
  });
  assert.equal(record.id, "srv-1");
  assert.equal(record.playerName, "Mario (registro)", "il nome del giocatore è quello del registro della campagna");
  assert.equal(record.character, "Eroe");
  assert.equal(record.style, "galaxy");
  assert.deepEqual(record.throws, throws);
  assert.equal(record.total, 3 - 2 + 5);
  assert.equal(sdk.sent.length, 0, "nel VTT il tiro lo consegna il server");
  // TD-3: a screen that opens later reads the server's history; nothing goes in the player's metadata.
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.metadata.length, 0);
  // The GM's hidden roll asks for the hidden visibility.
  const hidden = await service.roll({ parsed, throws, player: { id: "gm", name: "GM" }, visibility: "hidden" });
  assert.equal(server.requests[1].visibility, "hidden");
  assert.equal(hidden.hidden, true);
  assert.equal(record.n, 1);
});

test("TD-1 nel VTT: un tiro rifiutato o senza risposta fallisce con il motivo e il browser non estrae al suo posto", async () => {
  const sdk = fakeSdk();
  const service = createDiceService({ sdk, serverDice: () => fakeServer({ fail: "Il server non risponde." }) });
  const parsed = parsedOf("1d20");
  await assert.rejects(service.roll({ parsed, throws: throwsOf(parsed), player }), /server non risponde/);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.sent.length, 0);
  assert.equal(sdk.metadata.length, 0);
});

test("TD-1 nel VTT: onRoll ascolta i tiri del server, già nel formato del vassoio", () => {
  const sdk = fakeSdk();
  const server = fakeServer();
  const service = createDiceService({ sdk, serverDice: () => server });
  const heard = [];
  const stop = service.onRoll((record) => heard.push(record));
  assert.equal(sdk.listeners.size, 0, "nessun broadcast ascoltato");
  const roll = { n: 4, id: "r-4", at: 5, uid: "gm", role: "gm", connection: "cg", visibility: "hidden", groups: [{ sides: 100, sign: 1, dice: [{ value: 100, kept: true }] }], modifier: 0, total: 100, data: { formula: "1d100", playerName: "GM", throws: [] } };
  for (const listener of server.listeners) listener(roll);
  for (const listener of server.listeners) listener({ id: "?" });
  assert.equal(heard.length, 1);
  assert.equal(heard[0].hidden, true);
  assert.equal(heard[0].playerName, "GM");
  assert.equal(heard[0].connectionId, "cg");
  stop();
  assert.equal(server.listeners.size, 0);
});

test("TD-1: i dadi in attesa dei valori hanno le forme e i lanci giusti; un tiro senza formula nei dati la ricava", () => {
  const parsed = parsedOf("2d100+1d6kh1");
  const placeholder = diceRollPlaceholder(parsed, []);
  assert.deepEqual(physicalDiceOf(placeholder).map((die) => die.percentile || die.sides), ["tens", "units", "tens", "units", 6]);
  const request = serverDiceRequest({ parsed, throws: [], player });
  assert.deepEqual(request.groups.map((group) => group.count), [2, 1]);
  const record = diceRecordFromServerRoll({ id: "x", uid: "p1", connection: "c1", at: 1, visibility: "public", groups: [{ sides: 6, sign: 1, dice: [{ value: 4, kept: true }, { value: 2, kept: true }] }], modifier: -1 });
  assert.equal(record.formula, "2d6-1");
  assert.equal(record.total, 5);
  assert.equal(diceRecordFromServerRoll(null), null);
});

test("TD-2 nel VTT: il tiro «al GM» chiede la visibilità gm, torna come toGm e non va nei metadata", async () => {
  const sdk = fakeSdk();
  const server = fakeServer();
  const service = createDiceService({ sdk, serverDice: () => server });
  assert.equal(service.canRollToGm(), true);
  const parsed = parsedOf("1d20+7");
  const record = await service.roll({ parsed, throws: throwsOf(parsed), player, character: "Lyra", visibility: "gm" });
  assert.equal(server.requests[0].visibility, "gm");
  assert.equal(record.toGm, true);
  assert.equal(record.hidden, undefined);
  assert.equal(record.character, "Lyra");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.metadata.length, 0, "i metadata del giocatore li leggono tutti");
  await assert.rejects(service.roll({ parsed, throws: throwsOf(parsed), player, visibility: "segreto" }), /Visibilità/);
});

test("TD-2 su Owlbear: niente tiro «al GM» (il broadcast non esclude nessuno)", async () => {
  const sdk = fakeSdk();
  const service = createDiceService({ sdk });
  assert.equal(service.canRollToGm(), false);
  const parsed = parsedOf("1d20");
  await assert.rejects(service.roll({ parsed, throws: throwsOf(parsed), player, visibility: "gm" }), /al GM non disponibile/);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.sent.length, 0);
});

test("TD-2: l'etichetta del tiro nello storico e nel riquadro; chi entra dopo non legge i tiri al GM", async () => {
  const { diceRollHeading, diceRollVisibilityLabel, lastRollsFromParty } = await import("../src/diceTrayCore.js");
  const { normalizeDiceRollRecord } = await import("../src/diceCore.js");
  const base = { id: "r1", playerName: "Mario", character: "Eroe", groups: [{ sides: 20, dice: [{ value: 5 }] }], at: 1 };
  assert.equal(diceRollHeading(normalizeDiceRollRecord({ ...base, toGm: true })), "Mario · Eroe · al GM");
  assert.equal(diceRollHeading(normalizeDiceRollRecord({ ...base, hidden: true })), "Mario · Eroe · nascosto");
  assert.equal(diceRollHeading(normalizeDiceRollRecord(base)), "Mario · Eroe");
  assert.equal(diceRollVisibilityLabel(normalizeDiceRollRecord({ ...base, hidden: true, toGm: true })), "nascosto");
  assert.equal(normalizeDiceRollRecord({ ...base, hidden: true, toGm: true }).toGm, undefined);
  const players = [{ metadata: { [DICE_LAST_ROLL_KEY]: { ...base, toGm: true } } }, { metadata: { [DICE_LAST_ROLL_KEY]: { ...base, id: "r2" } } }];
  assert.deepEqual(lastRollsFromParty(players).map((record) => record.id), ["r2"]);
  const fromServer = diceRecordFromServerRoll({ id: "s", uid: "p1", connection: "c1", at: 2, visibility: "gm", groups: [{ sides: 20, sign: 1, dice: [{ value: 9, kept: true }] }], modifier: 0, data: { character: "Lyra" } });
  assert.equal(fromServer.toGm, true);
  assert.equal(diceRollHeading(fromServer), "Lyra · al GM");
});

test("TD-3 nel VTT: lo storico è quello della campagna, a pagine dal server; su Owlbear quello della sessione", async () => {
  const pages = [];
  const rollOf = (n, visibility = "public") => ({ n, id: `r${n}`, at: n * 1000, uid: "p1", role: "player", name: "Aria", connection: "c1", visibility, groups: [{ sides: 6, sign: 1, dice: [{ value: 3, kept: true }] }], modifier: 0, total: 3, data: { formula: "1d6" } });
  const host = { ...fakeServer(), async history(query) { pages.push(query); return { rolls: [rollOf(3, "gm"), rollOf(2)], more: true }; } };
  const service = createDiceService({ sdk: fakeSdk(), serverDice: () => host, readSession: () => ["non letto"] });
  assert.equal(service.historyFromServer(), true);
  const page = await service.history({ before: 4, limit: 2 });
  assert.deepEqual(pages, [{ before: 4, limit: 2 }]);
  assert.deepEqual(page.rolls.map((record) => [record.n, record.toGm === true]), [[3, true], [2, false]]);
  assert.equal(page.more, true);
  assert.equal(page.server, true);
  // A host of TD-0 without history: the session's.
  const session = [{ id: "s1" }];
  const owlbear = createDiceService({ sdk: fakeSdk(), readSession: () => session });
  assert.equal(owlbear.historyFromServer(), false);
  assert.deepEqual(await owlbear.history(), { rolls: session, more: false, server: false });
});

test("TD-3: nel VTT il tiro non va più nei metadata del giocatore (chi entra dopo legge lo storico del server)", async () => {
  const sdk = fakeSdk();
  const service = createDiceService({ sdk, serverDice: () => fakeServer() });
  const parsed = parsedOf("1d20");
  await service.roll({ parsed, throws: throwsOf(parsed), player });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.metadata.length, 0);
  assert.equal(sdk.sent.length, 0);
});

test("TD-3: «Tiri della serata» prende l'ultima serata (niente pause oltre 6 ore) e la scrive in testo", async () => {
  const { diceEveningFileName, diceEveningRolls, diceEveningText } = await import("../src/diceTrayCore.js");
  const { diceRollDetail, normalizeDiceRollRecord } = await import("../src/diceCore.js");
  const at = (day, hour, minute) => new Date(2026, 11, day, hour, minute).getTime();
  const make = (id, time, extra = {}) => normalizeDiceRollRecord({ id, playerName: "Aria", character: "Lyra", formula: "1d20+5", groups: [{ sides: 20, dice: [{ value: 7 }] }], modifier: 5, at: time, ...extra });
  // Newest first, as the history: tonight past midnight, then last week.
  const history = [make("c", at(13, 0, 40)), make("b", at(12, 22, 5), { toGm: true }), make("a", at(12, 21, 4)), make("vecchio", at(5, 23, 0))];
  const evening = diceEveningRolls(history);
  assert.deepEqual(evening.map((record) => record.id), ["a", "b", "c"]);
  assert.equal(diceEveningText(evening, diceRollDetail), [
    "Tiri della serata · 12/12/2026",
    "",
    "21:04  Aria · Lyra  1d20: 7 · +5 = 12",
    "22:05  Aria · Lyra · al GM  1d20: 7 · +5 = 12",
    "00:40  Aria · Lyra  1d20: 7 · +5 = 12",
    "",
  ].join("\n"));
  assert.equal(diceEveningFileName(evening), "tiri-2026-12-12.txt");
  const { diceRollWhen } = await import("../src/diceTrayCore.js");
  assert.equal(diceRollWhen(at(12, 21, 4), at(12, 23, 0)), "21:04");
  assert.equal(diceRollWhen(at(5, 9, 30), at(12, 23, 0)), "05/12 09:30");
  assert.deepEqual(diceEveningRolls([]), []);
  assert.equal(diceEveningText([], diceRollDetail), "");
  assert.equal(normalizeDiceRollRecord({ ...history[0], n: 7 }).n, 7);
  assert.equal(normalizeDiceRollRecord({ ...history[0], n: -1 }).n, undefined);
});

test("TD-4 nel VTT: il GM manda un tiro al tavolo solo con tableDice; torna come toTable con l'etichetta «al tavolo»", async () => {
  const { diceRollHeading } = await import("../src/diceTrayCore.js");
  const server = fakeServer();
  const service = createDiceService({ sdk: fakeSdk(), serverDice: () => server, tableDice: () => true });
  assert.equal(service.canRollToTable(), true);
  const parsed = parsedOf("1d20");
  const record = await service.roll({ parsed, throws: throwsOf(parsed), player: { ...player, name: "GM" }, visibility: "table" });
  assert.equal(server.requests[0].visibility, "table");
  assert.equal(record.toTable, true);
  assert.equal(record.hidden, undefined);
  assert.match(diceRollHeading(record), /al tavolo$/);
  // A host of 1.35 (no tableDice) and Owlbear: refused, never sent as public.
  const older = createDiceService({ sdk: fakeSdk(), serverDice: () => fakeServer() });
  assert.equal(older.canRollToTable(), false);
  await assert.rejects(older.roll({ parsed, throws: throwsOf(parsed), player, visibility: "table" }), /tavolo non disponibile/);
  const sdk = fakeSdk();
  const owlbear = createDiceService({ sdk, tableDice: () => true });
  assert.equal(owlbear.canRollToTable(), false);
  await assert.rejects(owlbear.roll({ parsed, throws: throwsOf(parsed), player, visibility: "table" }), /tavolo non disponibile/);
  assert.equal(sdk.sent.length, 0);
});

test("TD-4: il riquadro dei tiri altrui sul tavolo è largo 90 mm dello schermo, al massimo metà dell'altezza; altrove com'era", async () => {
  const { diceNoticeLayout, NOTICE_WIDTH, NOTICE_HEIGHT } = await import("../src/diceTrayCore.js");
  assert.deepEqual(diceNoticeLayout(null, 900), { width: NOTICE_WIDTH, height: NOTICE_HEIGHT, left: 72, bottom: 16, scale: 1 });
  // A big screen measured at 4 px/mm: 360 px wide, 8 mm from the edges.
  const big = diceNoticeLayout({ pxPerMm: 4, calibrated: true }, 2000);
  assert.equal(big.width, 360);
  assert.equal(big.left, 32);
  assert.equal(big.scale, 1.64);
  // A short window: never more than half its height.
  const short = diceNoticeLayout({ pxPerMm: 6, calibrated: true }, 800);
  assert.ok(short.height <= 400);
  // Never smaller than the usual window.
  assert.equal(diceNoticeLayout({ pxPerMm: 1, calibrated: true }, 2000).width, NOTICE_WIDTH);
});

test("TD-5: «A mano» su Owlbear: i valori scritti diventano il tiro, con manual, e vanno agli altri come un tiro estratto", async () => {
  const { diceRollHeading } = await import("../src/diceTrayCore.js");
  const sdk = fakeSdk();
  const service = createDiceService({ sdk });
  assert.equal(service.canRollManual(), true);
  const parsed = parsedOf("1d20+1d6+2", "advantage");
  const record = await service.roll({ parsed, throws: throwsOf(parsed), player, values: [[4, 17], [6]] });
  assert.equal(record.manual, true);
  assert.equal(record.total, 17 + 6 + 2);
  assert.deepEqual(record.groups[0].dice, [{ value: 4, kept: false }, { value: 17, kept: true }]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.sent[0].data.manual, true);
  assert.equal(diceRollHeading(record), "Mario · a mano");
  // Values that do not fit the formula: refused, nothing sent.
  for (const values of [[[21, 3], [6]], [[4, 17]], [[4], [6]], [[4, 1.5], [6]]]) {
    await assert.rejects(service.roll({ parsed, throws: throwsOf(parsed), player, values }), /Valori non validi/);
  }
  assert.equal(sdk.sent.length, 1);
});

test("TD-5: «A mano» nel VTT: i valori vanno al server con la richiesta, solo con manualDice; torna manual", async () => {
  const server = fakeServer();
  const service = createDiceService({ sdk: fakeSdk(), serverDice: () => server, manualDice: () => true });
  assert.equal(service.canRollManual(), true);
  const parsed = parsedOf("2d8-1d4");
  const record = await service.roll({ parsed, throws: throwsOf(parsed), player, values: [[3, 8], [2]] });
  assert.deepEqual(server.requests[0].groups, [{ sides: 8, count: 2, sign: 1, values: [3, 8] }, { sides: 4, count: 1, sign: -1, values: [2] }]);
  assert.equal(record.manual, true);
  assert.equal(record.total, 9);
  // A drawn roll carries no values.
  await service.roll({ parsed, throws: throwsOf(parsed), player });
  assert.equal(server.requests[1].groups.some((group) => "values" in group), false);
  // A host of before 1.38 would draw: refused, never sent.
  const olderServer = fakeServer();
  const older = createDiceService({ sdk: fakeSdk(), serverDice: () => olderServer });
  assert.equal(older.canRollManual(), false);
  await assert.rejects(older.roll({ parsed, throws: throwsOf(parsed), player, values: [[3, 8], [2]] }), /a mano non disponibile/);
  assert.equal(olderServer.requests.length, 0);
});
