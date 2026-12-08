// ME-3 and ME-6 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.18): Take Initiative's answer to
// a token taking a link between floors (src/floorTransferCore.js; src/floorTransfer.js hands it to the host) and the platform layer that hands
// it to the host (provide and onTransfer in src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerFloorTransfer, chargedMovementPayload, decideFloorTransfer, floorTransferLogEvent, linkCostMeters, linkTraversal,
  transferQueryProblem, transferRelocations,
} from "../src/floorTransferCore.js";
import { aggregateCombatLogEvents, combatEventCategory, combatEventDetail } from "../src/combatLogCore.js";
import { buildCombatLogPresentation } from "../src/combatLogPresentationCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const query = (to = { x: 50, y: 50 }) => ({
  rid: "r1", items: ["eroe"], link: { id: "l", kind: "stairs", length: 6, modes: ["walk", "climb"] },
  from: { floor: "terra", region: "a", position: { x: 50, y: 50 } }, to: { floor: "mura", region: "b", position: to },
  by: "p1", override: false,
});

test("a question of the contract's shape is accepted with nothing to pay; another is refused with its reason", () => {
  assert.deepEqual(decideFloorTransfer(query()).decision, { accept: true, charge: null });
  assert.equal(transferQueryProblem(query()), null);
  assert.deepEqual(decideFloorTransfer(null).decision, { accept: false, reason: "Richiesta di passaggio non valida." });
  assert.deepEqual(decideFloorTransfer({ ...query(), rid: "" }).decision, { accept: false, reason: "Richiesta di passaggio senza codice." });
  assert.deepEqual(decideFloorTransfer({ ...query(), items: [] }).decision, { accept: false, reason: "Nessun token da spostare." });
  assert.deepEqual(decideFloorTransfer({ ...query(), link: { id: "l", kind: "stairs" } }).decision, { accept: false, reason: "Collegamento non valido." });
  assert.deepEqual(decideFloorTransfer({ ...query(), to: { floor: "mura", region: "b" } }).decision, { accept: false, reason: "Capi del collegamento non validi." });
  // Out of a fight the GM's override changes nothing: there is nothing to charge.
  assert.deepEqual(decideFloorTransfer({ ...query(), override: true }).decision, { accept: true, charge: null });
});

test("the relocation does not cost: a move in the plane is announced as a relocation before the commit, the same point is none", () => {
  assert.deepEqual(transferRelocations(query()), []);
  assert.deepEqual(transferRelocations(query({ x: 150, y: 250 })), [{ id: "eroe", position: { x: 150, y: 250 } }]);
  const announced = [];
  const relocate = (...args) => announced.push(args);
  assert.deepEqual(answerFloorTransfer(query({ x: 150, y: 250 }), relocate).decision, { accept: true, charge: null });
  assert.deepEqual(answerFloorTransfer(query(), relocate).decision, { accept: true, charge: null });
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

// ME-6: the cost of a link in a fight.
const META = "com.thebigpicture.initiative/meta";
const fight = { round: 2, current: 0, order: ["eroe", "orco"] };
const turnKey = "2:0:eroe";
const snapshot = (over = {}) => ({
  enabled: true, available: true, movementLimited: false, turnKey, itemId: "eroe", activeMode: "walk", climbing: false,
  hasClimbingSpeed: false, prone: false, movementCostMultiplier: 1, speedMeters: 9, remainingMeters: 9, totalMeters: 0,
  allowanceMeters: 9, blocked: false, ...over,
});
const payload = (over = {}) => ({
  version: 2, turnKey, totalMeters: 3, activeMode: "walk", lastCell: { x: 50, y: 50 }, startPosition: { x: 0, y: 0 },
  startCell: { x: 0, y: 0 }, startElevation: 0, ...over,
});
const fightContext = (over = {}, meta = { hp: 7, speedCheckMovement: payload() }) => ({
  sceneState: fight, snapshot: snapshot(over), meta, fromCell: { x: 50, y: 50 }, toCell: { x: 150, y: 250 }, elevation: 0,
});
const ladder = (over = {}) => ({ ...query({ x: 150, y: 250 }), link: { id: "l", kind: "ladder", length: 3, modes: ["climb"] }, ...over });

test("ME-6: the actor of the turn pays the link in its mode: a stair walked costs its length, a ladder without a climbing speed twice", () => {
  assert.deepEqual(linkTraversal(["walk", "climb"], snapshot()), { mode: "walk" });
  assert.deepEqual(linkTraversal(["climb"], snapshot()), { mode: "climb" });
  assert.deepEqual(linkTraversal(["walk"], snapshot({ activeMode: "fly" })), { mode: "walk" });
  assert.deepEqual(linkTraversal(["swim"], snapshot()), { mode: "swim", reason: "Qui non si passa in modalità Camminare." });
  assert.equal(linkCostMeters(6, "walk", snapshot()), 6);
  assert.equal(linkCostMeters(3, "climb", snapshot()), 6);
  assert.equal(linkCostMeters(3, "climb", snapshot({ hasClimbingSpeed: true })), 3);
  assert.equal(linkCostMeters(6, "walk", snapshot({ prone: true })), 12);
  assert.equal(linkCostMeters(6, "walk", snapshot({ movementCostMultiplier: 2 })), 12);

  const stair = decideFloorTransfer(query({ x: 150, y: 250 }), fightContext());
  assert.deepEqual(stair.decision.charge, { meters: 6, mode: "walk" });
  // Only the movement of the turn changes: the rest of the meta stays as it was read.
  assert.deepEqual(stair.decision.patch, { eroe: { [META]: { hp: 7, speedCheckMovement: payload({ totalMeters: 9, lastCell: { x: 150, y: 250 } }) } } });
  assert.deepEqual(stair.log, { inFight: true, kind: "stairs", meters: 6, mode: "walk", modeLabel: "Camminare", override: false });
  const climbed = decideFloorTransfer(ladder(), fightContext());
  assert.deepEqual(climbed.decision.charge, { meters: 6, mode: "climb" });
});

test("ME-6: refusals and the GM's override; a portal, another token or no fight cost nothing", () => {
  const limited = fightContext({ movementLimited: true, remainingMeters: 4.5 });
  assert.deepEqual(decideFloorTransfer(query({ x: 150, y: 250 }), limited).decision, { accept: false, reason: "Mancano 1,5 m." });
  // Without the movement limit the cost goes over, as walking does.
  assert.equal(decideFloorTransfer(query({ x: 150, y: 250 }), fightContext({ remainingMeters: 4.5 })).decision.charge.meters, 6);
  // The override pays what is left.
  const forced = decideFloorTransfer({ ...query({ x: 150, y: 250 }), override: true }, limited);
  assert.deepEqual(forced.decision.charge, { meters: 4.5, mode: "walk" });
  assert.equal(forced.log.override, true);
  assert.deepEqual(decideFloorTransfer(query(), fightContext({ blocked: true })).decision, { accept: false, reason: "Non può muoversi." });
  const blocked = decideFloorTransfer({ ...query(), override: true }, fightContext({ blocked: true }));
  assert.deepEqual(blocked.decision, { accept: true, charge: null });
  const swim = { ...query(), link: { id: "l", kind: "passage", length: 3, modes: ["swim"] } };
  assert.deepEqual(decideFloorTransfer(swim, fightContext()).decision, { accept: false, reason: "Qui non si passa in modalità Camminare." });

  const portal = { ...query(), link: { id: "l", kind: "portal", length: 0, modes: null } };
  assert.deepEqual(decideFloorTransfer(portal, fightContext()).decision, { accept: true, charge: null });
  assert.deepEqual(decideFloorTransfer({ ...query(), items: ["orco"] }, fightContext()).decision, { accept: true, charge: null });
  assert.deepEqual(decideFloorTransfer(query(), { ...fightContext(), sceneState: { order: [] } }).decision, { accept: true, charge: null });
  assert.equal(decideFloorTransfer(query(), { ...fightContext(), sceneState: { order: [] } }).log.inFight, false);
  // A snapshot of another turn: nothing known, nothing charged.
  assert.deepEqual(decideFloorTransfer(query(), fightContext({ turnKey: "1:0:eroe" })).decision, { accept: true, charge: null });
});

test("ME-6: the payload of the same turn adds to it; a new turn starts one from the snapshot", () => {
  assert.deepEqual(chargedMovementPayload(payload(), { turnKey, meters: 1.5, toCell: { x: 9, y: 9 } }), payload({ totalMeters: 4.5, lastCell: { x: 9, y: 9 } }));
  assert.deepEqual(chargedMovementPayload(payload(), { turnKey, meters: 1.5, toCell: { x: 9, y: 9 }, moved: false }), payload({ totalMeters: 4.5 }));
  assert.deepEqual(chargedMovementPayload(payload({ turnKey: "1:0:eroe" }), {
    turnKey, meters: 6, snapshot: snapshot({ totalMeters: 1.5 }), fromCell: { x: 1, y: 2 }, toCell: { x: 3, y: 4 }, fromPosition: { x: 1.2, y: 2.2 }, elevation: 3,
  }), { version: 2, turnKey, totalMeters: 7.5, activeMode: "walk", lastCell: { x: 3, y: 4 }, startPosition: { x: 1.2, y: 2.2 }, startCell: { x: 1, y: 2 }, startElevation: 3 });
  const fresh = decideFloorTransfer(query({ x: 150, y: 250 }), fightContext({}, null));
  assert.equal(fresh.decision.patch.eroe[META].speedCheckMovement.totalMeters, 6);
});

test("ME-6: the Combat Log's line of a transfer: the link, the floor, the meters, the mode and the override; nothing out of a fight", () => {
  const event = { rid: "r9", items: ["eroe"], to: { floor: "mura" }, linkId: "l" };
  const line = floorTransferLogEvent(event, { inFight: true, kind: "stairs", meters: 4.5, mode: "walk", modeLabel: "Camminare", override: false }, { name: "Eroe", floorName: "Mura" });
  assert.equal(line.kind, "floor-transfer");
  assert.equal(line.label, "Scala → Mura 4,5 m");
  assert.deepEqual(line.targets, [{ id: "eroe", name: "Eroe" }]);
  assert.deepEqual(line.payload.floorTransfer, { rid: "r9", link: "l", toFloor: "mura", toFloorName: "Mura", meters: 4.5, mode: "walk", override: false });
  assert.equal(floorTransferLogEvent(event, { inFight: true, kind: "ladder", meters: 6, mode: "climb", modeLabel: "Scalare", override: true }, { name: "Eroe", floorName: "Mura" }).label,
    "Scala a pioli → Mura 6 m (Scalare) · deroga");
  assert.equal(floorTransferLogEvent(event, { inFight: true, kind: "portal", meters: 0, mode: null, modeLabel: "", override: false }, {}).label, "Portale");
  assert.equal(floorTransferLogEvent(event, { inFight: false }, {}), null);

  // A movement of its own: not added to the cells walked in the turn.
  assert.equal(combatEventCategory("floor-transfer"), "movement");
  const walked = { kind: "movement", round: 2, turn: { id: "eroe" }, targets: [{ id: "eroe", name: "Eroe", cells: 2 }] };
  const transfer = { ...line, round: 2, turn: { id: "eroe" } };
  const aggregated = aggregateCombatLogEvents([walked, transfer]);
  assert.equal(aggregated.filter((entry) => entry.kind === "floor-transfer").length, 1);
  assert.equal(combatEventDetail(transfer), "Eroe: Scala → Mura 4,5 m");
  const presentation = buildCombatLogPresentation({ id: "s" }, [{ ...transfer, id: "e1", sequence: 1, at: 1 }]);
  assert.ok(JSON.stringify(presentation).includes("Eroe: Scala → Mura 4,5 m"));
});
