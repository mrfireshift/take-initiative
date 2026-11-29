// The «Statblock» tab of the attack console (30/11): a plain copy of the stat block the monster's sheet shows.
import test from "node:test";
import assert from "node:assert/strict";
import { pcAttackHasStatblock, pcAttackStatblockLines } from "../src/pcAttackStatblockCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const token = (meta) => ({ id: "gnoll", name: "Gnoll", metadata: { [META_KEY]: meta } });

test("Statblock: la scheda c'è quando la scheda del mostro ha il suo statblock, mai per un PG", () => {
  assert.equal(pcAttackHasStatblock(token({ attitude: "enemy", initiativeCard: { monster: { source: "5etools", ref: "Gnoll|MM" } } })), true);
  assert.equal(pcAttackHasStatblock(token({ attitude: "enemy", initiativeCard: { monster: { source: "manual" } } })), false,
    "no reference: the sheet has no stat block either");
  assert.equal(pcAttackHasStatblock(token({ attitude: "pc", initiativeCard: { monster: { source: "5etools", ref: "Gnoll|MM" } } })), false);
});

test("Statblock: le righe come le disegna la scheda, intestazione poi sezioni", () => {
  const view = {
    header: [{ label: "", text: "Medium fiend (gnoll), chaotic evil" }, { label: "Armor Class", text: "15" }],
    sections: [{ title: "", entries: [{ name: "Rampage", text: "When the gnoll…" }] },
      { title: "Actions", entries: [{ name: "Bite", text: "Melee Weapon Attack…" }] }],
  };
  assert.deepEqual(pcAttackStatblockLines(view), [
    { kind: "line", label: "", text: "Medium fiend (gnoll), chaotic evil" },
    { kind: "line", label: "Armor Class", text: "15" },
    { kind: "entry", label: "Rampage", text: "When the gnoll…" },
    { kind: "title", text: "Actions" },
    { kind: "entry", label: "Bite", text: "Melee Weapon Attack…" },
  ]);
  assert.equal(pcAttackStatblockLines(null), null, "not in this browser");
});

test("Statblock: la riga delle sei caratteristiche diventa una tabella, come nei manuali", async () => {
  const { statblockAbilityScores } = await import("../src/pcAttackStatblockCore.js");
  const row = "STR 14 (+2)  DEX 11 (+0)  CON 13 (+1)  INT 1 (−5)  WIS 3 (−4)  CHA 1 (−5)";
  assert.deepEqual(statblockAbilityScores(row).map((score) => `${score.ability} ${score.score} ${score.modifier}`),
    ["STR 14 +2", "DEX 11 +0", "CON 13 +1", "INT 1 −5", "WIS 3 −4", "CHA 1 −5"]);
  assert.equal(statblockAbilityScores("STR 14 (+2)  DEX 11 (+0)"), null, "not the whole row");
  assert.equal(statblockAbilityScores("Medium construct, unaligned"), null);
  const lines = pcAttackStatblockLines({ header: [{ label: "", text: row }], sections: [] });
  assert.equal(lines[0].kind, "abilities");
  assert.equal(lines[0].scores.length, 6);
});
