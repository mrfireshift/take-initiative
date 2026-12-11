// L5-3 of the VTT's docs/PIANO_FASE_5.md: the game events the GM's tracker reports to the VTT's host.
import assert from "node:assert/strict";
import test from "node:test";
import { gameEventSummary, gameEventsBetween, turnTokenId } from "../src/gameEventsCore.js";

const state = (order, current = 0, round = 1) => ({ order, current, round });
const events = (...states) => {
  const out = [];
  let previous = gameEventSummary(states[0]);
  for (const next of states.slice(1).map(gameEventSummary)) { out.push(...gameEventsBetween(previous, next)); previous = next; }
  return out;
};

test("L5-3: a fight of four rounds with a boss, the lair and a Paragon gives its events in order", () => {
  const order = ["mira", "boss", "__LAIR__", "boss::p1"];
  assert.deepEqual(events(
    state([]),
    state(order, 0, 1),
    state(order, 1, 1),
    state(order, 2, 1),
    state(order, 3, 1),
    state(order, 0, 2),
    state(order, 3, 1),
    state([]),
  ), [
    { kind: "combat-start", round: 1 },
    { kind: "turn", id: "mira", tokenId: "mira", round: 1 },
    { kind: "turn", id: "boss", tokenId: "boss", round: 1 },
    { kind: "turn", id: "__LAIR__", tokenId: null, round: 1 },
    { kind: "turn", id: "boss::p1", tokenId: "boss", round: 1 },
    { kind: "round", round: 2 },
    { kind: "turn", id: "mira", tokenId: "mira", round: 2 },
    // ◀ across the round: a smaller round and the turn before.
    { kind: "round", round: 1 },
    { kind: "turn", id: "boss::p1", tokenId: "boss", round: 1 },
    { kind: "combat-end" },
  ]);
});

test("L5-3: the first state is only remembered; a fight of one gives only rounds; nothing changed, nothing", () => {
  assert.deepEqual(gameEventsBetween(null, gameEventSummary(state(["mira"]))), []);
  assert.deepEqual(events(state(["mira"], 0, 1), state(["mira"], 0, 2), state(["mira"], 0, 3)), [{ kind: "round", round: 2 }, { kind: "round", round: 3 }]);
  assert.deepEqual(events(state(["mira", "orco"]), state(["mira", "orco"]), state(["orco", "mira"], 1)), []);
  assert.deepEqual(events(state([]), state([])), []);
  assert.deepEqual(events(state(["mira"]), state(["__EPIC__boss"])), [{ kind: "turn", id: "__EPIC__boss", tokenId: null, round: 1 }]);
});

test("L5-3: the token of an entry", () => {
  assert.equal(turnTokenId("mira"), "mira");
  assert.equal(turnTokenId("boss::p2"), "boss");
  assert.equal(turnTokenId("__LAIR__"), null);
  assert.equal(turnTokenId("__EPIC__boss"), null);
  assert.equal(turnTokenId(""), null);
});
