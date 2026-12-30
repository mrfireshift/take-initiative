import test from "node:test";
import assert from "node:assert/strict";
import { endedSpellMembers, spellPresence, spiritForms } from "../src/spellPresenceCore.js";

test("Identità, forma e fine di un gruppo, di una zona e di una creatura preesistente", () => {
  const cast = { spellId: "animate-objects", casterId: "mage", instanceId: "one" };
  const piece = { ...cast, kind: "spell-board-token", number: 2, objectSize: "large" };
  assert.deepEqual(spellPresence("piece", piece, "p"), { ...cast, itemId: "p", kind: "piece",
    origin: "created", onEnd: "remove", form: "large", number: 2 });
  assert.equal(spellPresence("piece", { ...piece, instanceId: "preview:one" }, "p"), null);
  const zone = spellPresence("zone", { ...cast, spellId: "grease", role: "geometry" }, "z");
  assert.equal(zone.role, "geometry");
  assert.equal(zone.onEnd, "remove");
  const spellId = "tasha-evocare-bestia";
  for (const { id: form } of spiritForms(spellId)) {
    const link = { ...cast, spellId, castContext: { summonVisual: { id: "spirit", form } } };
    assert.equal(spellPresence("creature", link, "spirit").onEnd, "unlink");
    assert.equal(spellPresence("creature", link, "mage"), null);
  }
  const plan = { changes: [{ before: { spells: [cast] }, after: { concentrations: { mage: cast } } }] };
  const items = [1,2,3].map(number => ({ id: "p"+number, metadata: { key: { ...piece, number } } }));
  assert.deepEqual(endedSpellMembers(items, plan, "piece", "key"), []);
  plan.changes[0].after = {};
  assert.deepEqual(endedSpellMembers(items, plan, "piece", "key"), items);
  assert.deepEqual(endedSpellMembers(items, plan, "creature", "key"), []);
});
