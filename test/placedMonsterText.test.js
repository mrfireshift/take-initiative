import test from "node:test";
import assert from "node:assert/strict";
import { createMonsterStatblockTextLoader } from "../src/monsterStatblockTextLoader.js";
import { monsterStatblockTextRecord } from "../src/monsterStatblockTextCore.js";

test("LA-D45: private texts stay separate from the books and from namesakes, even after a cached miss", async () => {
  const ref = "Guard|testo";
  const record = text => monsterStatblockTextRecord({ ref, text });
  let reads = 0;
  const loader = createMonsterStatblockTextLoader({
    store: { get: () => ++reads === 1 ? null : record("Shared") },
    placed: (id, key) => {
      assert.equal(key, "guard|testo");
      return id === "other" ? null : { revision: id, record: record("Private " + id) };
    },
  });
  const read = async (itemId, revision) => (await loader.view(ref, { itemId, revision }))?.sections[0].entries[0].text;
  assert.equal(await read(), undefined);
  assert.equal(await read("one"), "Private one");
  assert.equal(await read("two"), "Private two");
  assert.equal(await read("other", "new"), "Shared");
  assert.equal(await read("one", "new"), "Private one");
  assert.equal(await read(undefined, "new"), "Shared");
  assert.equal(reads, 2);
});
