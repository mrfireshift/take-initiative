// L1b of the VTT (docs/PIANO_FASE_5.md): the host's memory as the VTT's shell gives it (take-initiative-vtt,
// packages/obr-host/src/memory.ts), in memory, and the VTT's record database (src/platform/vtt/recordDatabase.js) on
// it, with the seed() and inspect() of test-support/fakeVersionedIndexedDb.js. With TI_RECORD_DATABASE=memory the
// tests that use that fake run on this database instead.
import { createRecordDatabase } from "../src/platform/vtt/recordDatabase.js";

const jsonCopy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

// The memory: archives by place and name, values as JSON, writes in order, a switch to refuse the next write.
export function createMemoryStub() {
  const archives = new Map();
  let refuse = null;
  const writes = [];

  function archive(scope, name) {
    const id = `${scope}/${name}`;
    if (archives.has(id)) return archives.get(id);
    const records = new Map();
    const listeners = new Set();
    let turns = Promise.resolve();
    const value = {
      scope,
      name,
      records,
      get: (key) => (records.has(key) ? structuredClone(records.get(key)) : undefined),
      has: (key) => records.has(key),
      keys: () => [...records.keys()].sort(),
      entries: () => [...records.keys()].sort().map((key) => [key, structuredClone(records.get(key))]),
      put: (key, entry) => value.write([{ key, value: entry }]),
      delete: (key) => value.write([{ key, delete: true }]),
      async write(changes) {
        const checked = changes.map((change) => (change.delete === true
          ? { key: change.key, delete: true }
          : { key: change.key, value: jsonCopy(change.value) }));
        if (refuse) {
          const reason = refuse;
          refuse = null;
          throw new Error(reason);
        }
        for (const change of checked) {
          if (change.delete) records.delete(change.key);
          else records.set(change.key, change.value);
        }
        writes.push({ scope, name, changes: checked });
        const keys = checked.map((change) => change.key);
        for (const listener of listeners) listener(keys);
      },
      onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
      exclusive(work) {
        const run = turns.then(() => work());
        turns = run.then(() => {}, () => {});
        return run;
      },
    };
    archives.set(id, value);
    return value;
  }

  return {
    open: async (scope, name) => archive(scope, name),
    archive,
    writes,
    refuseNext(reason) { refuse = reason; },
  };
}

// The record database on a stub memory, with the fake's seed() and inspect(). The library's databases as in the VTT.
export function createMemoryIndexedDB({ memory = createMemoryStub() } = {}) {
  const library = new Set(["fivetools-archive", "monster-statblocks", "private-packs"]);
  const placeOf = (name) => (library.has(String(name).split(".").pop()) ? "library" : "campaign");
  const database = createRecordDatabase(memory, { placeOf });
  const archiveOf = (name) => memory.archive(placeOf(name), name);
  return {
    open: database.open,
    cmp: database.cmp,
    memory,
    deleteDatabase(name) {
      archiveOf(name).records.clear();
      return { onsuccess: null, onerror: null };
    },
    seed(name, { version = 1, stores = {} } = {}) {
      const records = archiveOf(name).records;
      records.clear();
      const schema = { version, stores: {} };
      for (const [storeName, source] of Object.entries(stores)) {
        const keyPath = source.keyPath || "id";
        schema.stores[storeName] = {
          keyPath,
          indexes: Object.fromEntries(Object.entries(source.indexes || {}).map(([index, path]) => [index, { keyPath: path, unique: false }])),
        };
        for (const record of source.records || []) records.set(JSON.stringify([storeName, record[keyPath]]), jsonCopy(record));
      }
      records.set("schema", schema);
    },
    inspect(name) {
      const records = archiveOf(name).records;
      const schema = records.get("schema");
      if (!schema) return null;
      return {
        version: schema.version,
        stores: Object.fromEntries(Object.entries(schema.stores).map(([storeName, store]) => [storeName, {
          keyPath: store.keyPath,
          indexes: Object.keys(store.indexes),
          records: [...records.entries()]
            .filter(([key]) => key.startsWith(`${JSON.stringify([storeName]).slice(0, -1)},`))
            .map(([, value]) => jsonCopy(value)),
        }])),
      };
    },
  };
}
