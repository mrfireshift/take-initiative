import assert from "node:assert/strict";
import test from "node:test";
import { ID } from "../src/constants.js";
import { actorIdentityDuplicateLines, actorIdentityDuplicates, actorIdentityMergeConfirmText } from "../src/actorIdentityDuplicatesCore.js";

// Lot R1 of docs/STUDIO_RIUNIRE_IDENTITA.md: the characters of a room's archive with more than one identity.
const META = `${ID}/meta`;

function actor(id, { name = "Ezmerelda d'Avenir", cardAt = 0, vitals = null, state = null, mergedInto = "" } = {}) {
  const sections = {};
  if (cardAt) {
    sections.card = { rev: 1, at: cardAt, value: { entry: { name, updatedAt: cardAt }, keys: [`asset:${id}.png`], ...(mergedInto ? { mergedInto } : {}) } };
  }
  if (vitals) sections.vitals = { rev: 1, at: 1, value: vitals };
  if (state) sections.state = { rev: 1, at: 1, value: state };
  return { kind: "actor", id, roomId: "room", name, sections };
}

const token = (id, actorProfileId) => ({ id, layer: "CHARACTER", metadata: { [META]: { actorProfileId } } });

test("R1: due identità con lo stesso nome (maiuscole diverse) sono un personaggio doppio; si propone quella con PF e stato", () => {
  const records = [
    actor("actor-3450ab44", { name: "Ezmerelda D'Avenir", cardAt: 2000 }),
    actor("actor-d5334565", { cardAt: 1000, vitals: { hp: 31, hpMax: 36, updatedAt: 1500 }, state: { resources: {}, updatedAt: 1500 } }),
    actor("actor-gunter", { name: "Gunter", cardAt: 1000, vitals: { hp: 26, hpMax: 41, updatedAt: 1 } }),
  ];
  const groups = actorIdentityDuplicates(records, { items: [token("t1", "actor-3450ab44"), token("t2", "actor-3450ab44")] });
  assert.equal(groups.length, 1);
  const [group] = groups;
  assert.equal(group.proposedId, "actor-d5334565");
  assert.deepEqual(group.identities.map((identity) => [identity.id, !!identity.vitals, identity.hasState, identity.tokens]), [
    ["actor-3450ab44", false, false, 2],
    ["actor-d5334565", true, true, 0],
  ]);
});

test("R1: un'identità già riunita (rimando) non conta, e le altre voci non sono attori", () => {
  const records = [
    actor("actor-a", { cardAt: 1000, vitals: { hp: 1, hpMax: 2, updatedAt: 1 } }),
    actor("actor-b", { cardAt: 2000, mergedInto: "actor-a" }),
    { kind: "card", id: "asset:goblin.png", name: "Ezmerelda d'Avenir", sections: {} },
  ];
  assert.deepEqual(actorIdentityDuplicates(records), []);
});

test("R1: a parità di contenuto si propone l'identità più recente", () => {
  const groups = actorIdentityDuplicates([
    actor("actor-old", { cardAt: 1000 }),
    actor("actor-new", { cardAt: 3000 }),
  ]);
  assert.equal(groups[0].proposedId, "actor-new");
});

test("R1: il testo del pannello dice cosa ha ogni identità e quale si propone di tenere", () => {
  const groups = actorIdentityDuplicates([
    actor("actor-3450ab44", { cardAt: 0 }),
    actor("actor-d5334565", { cardAt: 0, vitals: { hp: 31, hpMax: 36, updatedAt: 1500 }, state: { resources: {} } }),
  ], { items: [token("t1", "actor-3450ab44")] });
  assert.deepEqual(actorIdentityDuplicateLines(groups), [
    "Ezmerelda d'Avenir: 2 identità.",
    "  …3450ab44 · senza PF · 1 token nella scena",
    "  …d5334565 · PF 31/36 · stato di gioco · (proposta da tenere)",
  ]);
  assert.deepEqual(actorIdentityDuplicateLines([]), ["Nessun personaggio doppio in questa stanza."]);
});

test("R2: il testo della conferma dice cosa resta, cosa diventa un rimando e che non si annulla", () => {
  const groups = actorIdentityDuplicates([
    actor("actor-3450ab44", { cardAt: 2000 }),
    actor("actor-d5334565", { cardAt: 1000, vitals: { hp: 31, hpMax: 36, updatedAt: 1500 }, state: { resources: {} } }),
  ]);
  assert.equal(actorIdentityMergeConfirmText(groups[0], "actor-d5334565"),
    "Resta …d5334565 (PF 31/36, stato di gioco). …3450ab44 diventa un rimando a lei: chiavi, token della scena e giocatore ricordato passano a …d5334565. Non si annulla: prima esporta un file con «Esporta su file». Premi Conferma per riunire.");
  assert.equal(actorIdentityMergeConfirmText(groups[0], "actor-unknown"), "");
});
