import test from "node:test";
import assert from "node:assert/strict";
import { createModelAuthority } from "../src/modelAuthority.js";
import { linkedRecord, modelVersion } from "../src/linkedMonsterModel.js";

function fixture(mode) {
  let row = linkedRecord({ key:"guard",name:"Guardia",card:{armorClass:15} });
  const base = modelVersion(row);
  let attempts = 0;
  const events = [];
  const store = {
    getPersisted:async key => row?.key === key ? structuredClone(row) : null,
    replaceIfCurrent:async (expected,next) => {
      attempts++;
      if (mode === "offline") throw Error("offline");
      if (mode === "other" && attempts === 1) return false;
      if (modelVersion(row).version !== expected.version) return false;
      row = structuredClone(next);
      if (mode === "lost") throw Error("lost");
      return true;
    },
  };
  const authority = createModelAuthority(store, { notify:value=>events.push(value) });
  return { base, authority, events, attempts:()=>attempts };
}
const draft = {name:"Sentinella",card:{armorClass:16},text:{kind:"text",data:"Nuovo"}};
test("SC-03 · salvataggio riconfermato e conflitto reale", async () => {
  for (const mode of ["normal","other","lost"]) {
    const {authority,base,events,attempts} = fixture(mode);
    const first = await authority.saveModel(base,draft,"save-01");
    assert.equal(first.status,"saved");
    const retry = await authority.saveModel(base,draft,"save-01");
    assert.equal(retry.current.version,first.current.version);
    const stale = await authority.saveModel(base,{...draft,name:"Bozza"},"save-02");
    assert.equal(stale.status,"conflict");
    assert.deepEqual(stale.current,first.current);
    const read = await authority.resolveModel(base.id);
    assert.deepEqual([read.name,read.card.armorClass,read.text.data],["Sentinella",16,"Nuovo"]);
    assert.equal(attempts(),mode === "other" ? 2 : 1);
    assert.deepEqual(events,[first.current]);
    assert.deepEqual(draft.card,{armorClass:16});
  }
});
test("SC-03 · interruzione, permessi e archiviazione", async () => {
  const {authority,base,events} = fixture("offline");
  assert.equal((await authority.saveModel(base,draft,"save-01")).status,"unavailable");
  assert.deepEqual(events,[]);
  const read = await authority.resolveModel(base.id);
  assert.deepEqual([read.card.armorClass,read.text],[15,null]);
  const normal = fixture();
  const archived = await normal.authority.archiveModel(normal.base,"archive-01");
  assert.equal(archived.status,"saved");
  assert.equal((await normal.authority.resolveModel(normal.base.id)).archived,true);
  assert.equal((await normal.authority.saveModel(base,draft,"")).status,"unavailable");
});

test("SC-03 · archivio con revisione, nuova lettura e nessun ripiego incondizionato", async () => {
  const { createMemoryStub } = await import("../test-support/memoryRecordDatabase.js");
  const { createRecordDatabase } = await import("../src/platform/vtt/recordDatabase.js");
  const { createMonsterModelStore, MONSTER_MODEL_DB_NAME } = await import("../src/monsterModelStore.js");
  const memory = createMemoryStub();
  const archive = memory.archive("library",MONSTER_MODEL_DB_NAME);
  let rev = 0, writes = 0;
  archive.readVersioned = async () => ({rev,entries:archive.entries()});
  archive.compareWrite = async (expected,changes) => {
    writes++;
    if (writes === 2) rev++; // a different record changed
    if (rev !== expected) return {status:"conflict",rev};
    await archive.write(changes);
    return {status:"ok",rev:++rev};
  };
  const indexedDB = createRecordDatabase(memory,{placeOf:()=>"library"});
  const store = createMonsterModelStore({indexedDB, versioned:true});
  const auth = createModelAuthority(store);
  const base = await auth.createManual("Spia",{armorClass:13});
  assert.equal(writes,1);
  assert.equal((await auth.saveModel(base,draft,"save-01")).status,"saved");
  assert.equal(writes,3);
  assert.equal((await auth.resolveModel(base.id)).card.armorClass,16);
  delete archive.compareWrite;
  await assert.rejects(auth.createManual("Seconda",{armorClass:10}));
  assert.equal((await store.list()).length,1);
});
