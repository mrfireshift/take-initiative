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
  const hidden = await service.roll({ parsed, throws: throwsOf(parsed), player, hidden: true });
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
        dice: Array.from({ length: group.count }, (_, index) => ({ value: Math.min(group.sides, index + 2), kept: !group.keep || index >= group.count - group.keep.count })),
      }));
      const total = groups.reduce((sum, group) => sum + group.sign * group.dice.filter((die) => die.kept).reduce((s, die) => s + die.value, 0), 0) + request.modifier;
      return { n, id: `srv-${n}`, at: 1000 + n, uid: "p1", role: "player", name: "Mario (registro)", connection: "c1", visibility: request.visibility, groups, modifier: request.modifier, total, data: request.data };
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
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.metadata[0][DICE_LAST_ROLL_KEY].id, "srv-1");
  // The GM's hidden roll asks for the hidden visibility and stays out of the metadata.
  const hidden = await service.roll({ parsed, throws, player: { id: "gm", name: "GM" }, hidden: true });
  assert.equal(server.requests[1].visibility, "hidden");
  assert.equal(hidden.hidden, true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sdk.metadata.length, 1);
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
