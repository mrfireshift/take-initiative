import test from "node:test";
import assert from "node:assert/strict";
import { createLinkedModels, legacyModelId, linkedRecord } from "../src/linkedMonsterModel.js";
import { monsterModelFromCard } from "../src/monsterModelCore.js";

function fixture() {
  const rows = new Map();
  const api = createLinkedModels({
    getPersisted: async key => structuredClone(rows.get(key)),
    insert: async row => !rows.has(row.key) && !!rows.set(row.key, structuredClone(row)),
    list: async () => Array.from(rows.values()),
  });
  return { rows, ...api };
}
test("SC-01 · due varianti omonime restano distinte", async () => {
  const { createVariant, resolveModel, rows, createManual } = fixture();
  const source = monsterModelFromCard({card:{armorClass:16, monster:{ref:"Guard|MM",source:"5etools"}}});
  rows.set(source.key,source);
  const base = await resolveModel(legacyModelId(source.key));
  const first = await createVariant(base.id, "Guardia");
  const second = await createVariant(base.id, "Guardia");
  assert.notEqual(first.id, second.id);
  assert.equal((await resolveModel(first.id)).card.armorClass,16);
  assert.equal((await resolveModel(second.id)).originRef,"Guard|MM");
  const manual = await createManual("Guardia", {armorClass:13, actorProfileId:"abc", exhaustion:3});
  const read = await resolveModel(manual.id);
  assert.equal(read.card.armorClass,13);
  assert.ok(!read.card.actorProfileId && !read.card.exhaustion);
  assert.equal(read.text,null);
  assert.equal((await resolveModel(base.id)).version,base.version);
  assert.equal(await resolveModel(""), null);
  await assert.rejects(createVariant("missing","foo"));
  await assert.rejects(createManual(" ",{}));
});
test("SC-01 · una scrittura rifiutata non produce un link", async () => {
  const models=createLinkedModels({insert:async()=>false});
  await assert.rejects(models.createManual("Guardia", {armorClass:14}));
});

test("SC-01 · riapertura, provenienza e testi distinti", async () => {
  const { rows, createManual, createVariant, resolveModel } = fixture();
  const base = await createManual("Spia", {armorClass:14}, {kind:"text",data:"Originale"});
  const variant = await createVariant(base.id, "Spia");
  const v = await resolveModel(variant.id);
  const updated = linkedRecord({key:v.key, previous:rows.get(v.key), name:"Esploratore",
    originRef:"Scout|MM", text:{kind:"text",data:"Nuovo"}, card:v.card});
  rows.set(v.key,updated);
  const reloaded = createLinkedModels({ getPersisted:key=>rows.get(key), get:()=>updated });
  assert.equal((await reloaded.resolveModel(base.id)).text.data, "Originale");
  const next = await reloaded.resolveModel(variant.id);
  assert.deepEqual([next.name,next.originRef,next.text.data],["Esploratore","Scout|MM","Nuovo"]);
  assert.notEqual(next.version,variant.version);
  rows.delete(v.key);
  assert.equal(await reloaded.resolveModel(variant.id),null);
});
