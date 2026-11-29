import assert from "node:assert/strict";
import test from "node:test";
import { ID } from "../src/constants.js";
import {
  actorIdentityMergedInto,
  actorIdentityMergedPlayerMemory,
  actorIdentityMergedRegistry,
  actorIdentityMergedSections,
  actorIdentityMergedTokenMeta,
  actorIdentityReferenceCard,
} from "../src/actorIdentityMergeCore.js";
import { playerMemoryKeyOfItem } from "../src/playerAssignmentMemoryCore.js";
import * as core from "../src/actorIdentityMergeCore.js";
import { actorIdentityDuplicates } from "../src/actorIdentityDuplicatesCore.js";
import { actorArchiveContentCounts } from "../src/actorArchiveFileCore.js";

// Lot R2 of docs/STUDIO_RIUNIRE_IDENTITA.md: «Riunisci». A = actor-keep (hit points, state), B = actor-drop (a card only).
const A = "actor-keep";
const B = "actor-drop";

test("R2: il registro porta le chiavi di tutte e due alla scheda più recente, con l'identità che resta e la data di adesso", () => {
  const older = { actorProfileId: A, name: "Ezmerelda d'Avenir", ac: 15, updatedAt: 1000, profile: { actorProfileId: A } };
  const newer = { actorProfileId: B, name: "Ezmerelda D'Avenir", ac: 16, updatedAt: 2000, profile: { actorProfileId: B } };
  const goblin = { name: "Goblin", updatedAt: 1500 };
  const registry = {
    "asset:ez-old.png": older,
    "name:ezmerelda d'avenir": older,
    "asset:ez-new.png": newer,
    "asset:goblin.png": goblin,
  };
  const { registry: next, entry } = actorIdentityMergedRegistry(registry, { fromId: B, intoId: A, fromKeys: ["asset:ez-new.png"], now: () => 9000 });
  assert.deepEqual([entry.ac, entry.actorProfileId, entry.profile.actorProfileId, entry.updatedAt], [16, A, A, 9000]);
  assert.equal(next["asset:ez-old.png"], entry);
  assert.equal(next["name:ezmerelda d'avenir"], entry);
  assert.equal(next["asset:ez-new.png"], entry);
  assert.equal(next["asset:goblin.png"], goblin);
  assert.equal(registry["asset:ez-new.png"], newer, "the registry given is not changed");
});

test("R2: senza schede di nessuna delle due il registro resta com'è", () => {
  const registry = { "asset:goblin.png": { name: "Goblin", updatedAt: 1 } };
  const result = actorIdentityMergedRegistry(registry, { fromId: B, intoId: A, now: () => 9 });
  assert.equal(result.entry, null);
  assert.equal(result.registry, registry);
  assert.equal(actorIdentityMergedRegistry(registry, { fromId: A, intoId: A }).entry, null);
});

test("R2: l'identità che resta tiene PF e stato; prende quelli dell'altra solo se non ne ha", () => {
  const withAll = { sections: { vitals: { value: { hp: 31, hpMax: 36, updatedAt: 5 } }, state: { value: { resources: {} } } } };
  const cardOnly = { sections: { card: { value: { entry: {}, keys: [] } } } };
  assert.deepEqual(actorIdentityMergedSections(withAll, cardOnly), { vitals: null, state: null });
  assert.deepEqual(actorIdentityMergedSections(cardOnly, withAll), {
    vitals: { hp: 31, hpMax: 36, updatedAt: 5 },
    state: { resources: {} },
  });
});

test("R2: il token prende l'identità che resta, anche nella sua scheda; il resto dei metadata non cambia", () => {
  const meta = { actorProfileId: B, hp: 0, hpMax: 0, attitude: "ally", initiativeCard: { actorProfileId: B, name: "Ezmerelda", profile: { actorProfileId: B } } };
  const next = actorIdentityMergedTokenMeta(meta, A);
  assert.deepEqual([next.actorProfileId, next.initiativeCard.actorProfileId, next.initiativeCard.profile.actorProfileId], [A, A, A]);
  assert.deepEqual([next.hp, next.hpMax, next.attitude, next.initiativeCard.name], [0, 0, "ally", "Ezmerelda"]);
  assert.equal(meta.actorProfileId, B);
});

test("R2: il giocatore ricordato per l'identità tolta passa a quella che resta, se questa non ne ha", () => {
  const keyOf = (id) => playerMemoryKeyOfItem({ metadata: { [`${ID}/meta`]: { actorProfileId: id } } });
  const moved = actorIdentityMergedPlayerMemory({ [keyOf(B)]: "player-1" }, { fromId: B, intoId: A });
  assert.deepEqual(moved, { [keyOf(A)]: "player-1" });
  const kept = actorIdentityMergedPlayerMemory({ [keyOf(B)]: "player-1", [keyOf(A)]: "player-2" }, { fromId: B, intoId: A });
  assert.deepEqual(kept, { [keyOf(A)]: "player-2" });
  assert.deepEqual(actorIdentityMergedPlayerMemory({}, { fromId: B, intoId: A }), {});
});

test("R2: il rimando non è più un personaggio doppio e non conta nell'archivio", () => {
  const reference = actorIdentityReferenceCard(A);
  assert.equal(actorIdentityMergedInto(reference), A);
  const records = [
    { kind: "actor", id: A, name: "Ezmerelda d'Avenir", sections: { card: { value: { entry: { name: "Ezmerelda d'Avenir", updatedAt: 9 }, keys: [] } }, vitals: { value: { hp: 31, hpMax: 36 } } } },
    { kind: "actor", id: B, name: "Ezmerelda D'Avenir", sections: { card: { value: reference } } },
  ];
  assert.deepEqual(actorIdentityDuplicates(records), []);
  assert.deepEqual(actorArchiveContentCounts(records), { actors: 1, hpOnly: 0, cards: 0 });
});

test("R3: la mappa dei rimandi segue le catene, si ferma ai giri e ignora chi non è riunito", () => {
  const { actorIdentityMergeMap } = core;
  const ref = (id, into) => ({ kind: "actor", id, sections: { card: { value: actorIdentityReferenceCard(into) } } });
  const map = actorIdentityMergeMap([
    ref("actor-b", "actor-a"),
    ref("actor-a", "actor-c"),
    { kind: "actor", id: "actor-c", sections: { card: { value: { entry: {}, keys: [] } } } },
    ref("actor-x", "actor-y"),
    ref("actor-y", "actor-x"),
    { kind: "card", id: "asset:goblin", sections: { card: { value: actorIdentityReferenceCard("actor-a") } } },
  ]);
  assert.deepEqual([...map].sort(), [["actor-a", "actor-c"], ["actor-b", "actor-c"]]);
  assert.equal(actorIdentityMergeMap([]).size, 0);
});
