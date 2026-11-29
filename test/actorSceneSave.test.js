import assert from "node:assert/strict";
import test from "node:test";
import { actorSceneSavePlan, actorSceneSaveText } from "../src/actorSceneSaveCore.js";

// «Salva gli attori della scena» (docs/STUDIO_SALVA_ATTORI_SCENA.md), lot SA1.
const META = "com.thebigpicture.initiative/meta";
const pc = (id, name, meta = {}) => ({ id, name, layer: "CHARACTER", image: { url: `https://assets.test/${name}.png` },
  metadata: { [META]: { attitude: "pc", inInitiative: true, ...meta } } });

test("SA1: una scheda va nel registro solo se manca o se quella del token è più recente, con la data del token", () => {
  const items = [
    pc("t1", "Gunter", { actorProfileId: "actor-g", hp: 26, hpMax: 41, initiativeCard: { armorClass: 16, updatedAt: 500 } }),
    pc("t2", "Dars", { actorProfileId: "actor-d", hp: 20, hpMax: 49, initiativeCard: { armorClass: 18, updatedAt: 100 } }),
    pc("t3", "Zorya", { actorProfileId: "actor-z", hp: 38, hpMax: 38, initiativeCard: { armorClass: 12, updatedAt: 50 } }),
  ];
  const cardRegistry = {
    gunter: { actorProfileId: "actor-g", name: "Gunter", updatedAt: 300 },
    dars: { actorProfileId: "actor-d", name: "Dars", updatedAt: 900 },
  };
  const plan = actorSceneSavePlan({ items, cardRegistry, vitalsRegistry: { actors: {} } });
  assert.deepEqual(plan.cardWrites.map((write) => [write.actorProfileId, write.updatedAt]).sort(),
    [["actor-g", 500], ["actor-z", 50]]);
  assert.deepEqual(plan.characters.map((character) => character.name).sort(), ["Dars", "Gunter", "Zorya"]);
});

test("SA1: PF e stato solo come semi per chi non li ha; l'archivio prende i PF del registro che gli mancano", () => {
  const aid = { id: "aid", condition: "Aiuto", active: true, mechanics: { maxHp: { amount: 5, raisesCurrent: true } } };
  const items = [
    pc("t1", "Gunter", { actorProfileId: "actor-g", hp: 26, hpMax: 46, conditions: { version: 2, instances: [aid] } }),
    pc("t2", "Dars", { actorProfileId: "actor-d", hp: 20, hpMax: 49 }),
  ];
  const vitalsRegistry = { actors: { "actor-d": { hp: 20, hpMax: 49, updatedAt: 9, revision: 1 } } };
  const archiveRecords = [{ kind: "actor", id: "actor-g", sections: { state: { value: { resources: {}, updatedAt: 5 } } } }];
  const plan = actorSceneSavePlan({ items, vitalsRegistry, archiveRecords });
  assert.deepEqual(plan.hpSeeds, [{ actorProfileId: "actor-g", hp: 26, hpMax: 41 }]);
  assert.deepEqual(plan.vitalsToArchive.map((entry) => entry.actorProfileId), ["actor-d"]);
  assert.deepEqual(plan.stateSeeds.map((entry) => [entry.actorProfileId, entry.state.updatedAt, entry.state.attitude]), [["actor-d", 1, "pc"]]);
});

test("SA1: nessuna identità nuova; i mostri e i token di un personaggio già contato restano fuori", () => {
  const items = [
    pc("t1", "Bildrath", {}),
    pc("t2", "Ezmerelda", { attitude: "ally" }),
    { id: "m1", name: "Goblin", layer: "CHARACTER", metadata: { [META]: { attitude: "enemy", actorProfileId: "actor-goblin", initiativeCard: { monster: { source: "manual" } } } } },
    pc("t3", "Gunter", { actorProfileId: "actor-g", hp: 1, hpMax: 41 }),
    pc("t4", "Gunter", { actorProfileId: "actor-g", hp: 1, hpMax: 41 }),
  ];
  const cardRegistry = {
    "ezmerelda": { actorProfileId: "actor-e1", name: "Ezmerelda", updatedAt: 1 },
    "asset:https://assets.test/Ezmerelda.png": { actorProfileId: "actor-e2", name: "Ezmerelda", updatedAt: 2 },
  };
  const plan = actorSceneSavePlan({ items, cardRegistry });
  assert.deepEqual(plan.noCard, ["Bildrath"]);
  assert.deepEqual(plan.ambiguous, ["Ezmerelda"]);
  assert.deepEqual(plan.characters.map((character) => character.actorProfileId), ["actor-g"]);
  assert.equal(plan.hpSeeds.length, 1);
});

test("SA3: l'esito dice quanti personaggi, quante voci e chi resta fuori", () => {
  assert.equal(actorSceneSaveText({ characters: 4, cards: 1, hpSeeds: 0, stateSeeds: 2, vitalsToArchive: 0, noCard: ["Bildrath"], ambiguous: ["Ezmerelda"] }),
    "4 personaggi della scena nell'archivio: 3 voci scritte, il resto era già a posto. Invio al server in corso. Senza scheda: Bildrath (apri la scheda e salvala). Con più schede: Ezmerelda (usa «Personaggi doppi»).");
  assert.equal(actorSceneSaveText({ characters: 1 }), "1 personaggio della scena nell'archivio, tutto già a posto. Invio al server in corso.");
  assert.equal(actorSceneSaveText({}), "Nessun personaggio agganciato in questa scena.");
});
