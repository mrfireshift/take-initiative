// ME-3 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.18): Take Initiative's answer to
// a token taking a link between floors (src/floorTransferCore.js; src/floorTransfer.js hands it to the host) and the platform layer that hands
// it to the host (provide and onTransfer in src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { answerFloorTransfer, decideFloorTransfer, transferQueryProblem, transferRelocations } from "../src/floorTransferCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const query = (to = { x: 50, y: 50 }) => ({
  rid: "r1", items: ["eroe"], link: { id: "l", kind: "stairs", length: 6, modes: ["walk", "climb"] },
  from: { floor: "terra", region: "a", position: { x: 50, y: 50 } }, to: { floor: "mura", region: "b", position: to },
  by: "p1", override: false,
});

test("a question of the contract's shape is accepted with nothing to pay; another is refused with its reason", () => {
  assert.deepEqual(decideFloorTransfer(query()), { accept: true, charge: null });
  assert.equal(transferQueryProblem(query()), null);
  assert.deepEqual(decideFloorTransfer(null), { accept: false, reason: "Richiesta di passaggio non valida." });
  assert.deepEqual(decideFloorTransfer({ ...query(), rid: "" }), { accept: false, reason: "Richiesta di passaggio senza codice." });
  assert.deepEqual(decideFloorTransfer({ ...query(), items: [] }), { accept: false, reason: "Nessun token da spostare." });
  assert.deepEqual(decideFloorTransfer({ ...query(), link: { id: "l", kind: "stairs" } }), { accept: false, reason: "Collegamento non valido." });
  assert.deepEqual(decideFloorTransfer({ ...query(), to: { floor: "mura", region: "b" } }), { accept: false, reason: "Capi del collegamento non validi." });
  // The GM's override changes nothing in ME-3: there is nothing to charge yet.
  assert.deepEqual(decideFloorTransfer({ ...query(), override: true }), { accept: true, charge: null });
});

test("the relocation does not cost: a move in the plane is announced as a relocation before the commit, the same point is none", () => {
  assert.deepEqual(transferRelocations(query()), []);
  assert.deepEqual(transferRelocations(query({ x: 150, y: 250 })), [{ id: "eroe", position: { x: 150, y: 250 } }]);
  const announced = [];
  const relocate = (...args) => announced.push(args);
  assert.deepEqual(answerFloorTransfer(query({ x: 150, y: 250 }), relocate), { accept: true, charge: null });
  assert.deepEqual(answerFloorTransfer(query(), relocate), { accept: true, charge: null });
  // A refusal announces nothing.
  answerFloorTransfer({ ...query({ x: 150, y: 250 }), items: [] }, relocate);
  assert.deepEqual(announced, [["eroe", { x: 150, y: 250 }, 5000, { relocation: true }]]);
});

test("the platform layer: Owlbear takes no service and tells no transfer; the VTT hands them to a host of 1.18 and newer", () => {
  const answer = () => ({ accept: true });
  assert.equal(obr.provide("transfer", answer), false);
  assert.equal(typeof obr.onTransfer(() => {}), "function");
  const previous = globalThis.window;
  try {
    assert.equal(vtt.provide("transfer", answer), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.17", sdk: {} } };
    assert.equal(vtt.provide("transfer", answer), false);
    const provided = [];
    const listeners = [];
    globalThis.window = { __tivttHost: {
      contractVersion: "1.18", sdk: {},
      provide: (...args) => provided.push(args),
      onTransfer: (listener) => { listeners.push(listener); return () => listeners.splice(listeners.indexOf(listener), 1); },
    } };
    assert.equal(vtt.provide("transfer", answer), true);
    assert.equal(vtt.provide("transfer", null), true);
    assert.equal(vtt.provide("transfer", "x"), true);
    assert.deepEqual(provided, [["transfer", answer], ["transfer", null], ["transfer", null]]);
    const heard = [];
    const stop = vtt.onTransfer((event) => heard.push(event.rid));
    listeners.forEach((listener) => listener({ rid: "r1" }));
    stop();
    assert.deepEqual(listeners, []);
    assert.deepEqual(heard, ["r1"]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
