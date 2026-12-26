// DG-4 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D7 (a)): the monsters' models (monsterModelCore.js), a database
// of their own as monster-statblocks: in the VTT the library's on its server (common to the GM's campaigns), on Owlbear
// the GM's IndexedDB. One record per reference. "adoptions" marks the rooms whose monsters already became models
// (DG-4a, once per room). Without a usable database a model is kept for this session only: `persisted: false` says so.
import { recordDatabase, sheetLinks } from "#platform";
import { modelVersion } from "./linkedMonsterModel.js";
import { ID } from "./constants.js";
import { isMonsterModel, monsterModelKey } from "./monsterModelCore.js";
import { fiveToolsArchiveErrorText } from "./fiveToolsArchiveStore.js";

export const MONSTER_MODEL_DB_NAME = `${ID}.monster-models`;
// DG-4b: a page that changed the models (the adoption, the centre) tells the others in this browser.
export const MONSTER_MODELS_CHANNEL = `${ID}/monster-models`;

export function notifyMonsterModelsChanged() {
  if (typeof globalThis.BroadcastChannel !== "function") return;
  try {
    const channel = new globalThis.BroadcastChannel(MONSTER_MODELS_CHANNEL);
    channel.postMessage({ type: "changed" });
    channel.close();
  } catch {}
}

export function onMonsterModelsChanged(listener) {
  if (typeof globalThis.BroadcastChannel !== "function") return () => {};
  try {
    const channel = new globalThis.BroadcastChannel(MONSTER_MODELS_CHANNEL);
    channel.unref?.();
    channel.onmessage = (event) => { if (event?.data?.type === "changed") listener(); };
    return () => channel.close();
  } catch {
    return () => {};
  }
}
const DB_VERSION = 1;
const MODELS = "models";
const ADOPTIONS = "adoptions";

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("monster-models-request-failed"));
  });
}

function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("monster-models-transaction-failed"));
    tx.onabort = () => reject(tx.error || new Error("monster-models-transaction-aborted"));
  });
}

export function createMonsterModelStore({ indexedDB = recordDatabase(), versioned = sheetLinks() } = {}) {
  const session = new Map();
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB?.open !== "function") return Promise.reject(new Error("monster-models-unavailable"));
    const promise = new Promise((resolve, reject) => {
      const request = indexedDB.open(MONSTER_MODEL_DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(MODELS)) db.createObjectStore(MODELS, { keyPath: "key" });
        if (!db.objectStoreNames.contains(ADOPTIONS)) db.createObjectStore(ADOPTIONS, { keyPath: "key" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          if (dbPromise === promise) dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("monster-models-open-failed"));
      request.onblocked = () => reject(new Error("monster-models-blocked"));
    });
    dbPromise = promise;
    promise.catch(() => { if (dbPromise === promise) dbPromise = null; });
    return promise;
  }

  async function list() {
    const byKey = new Map();
    const db = await open();
    for (const record of await requestResult(db.transaction([MODELS], "readonly", {versioned}).objectStore(MODELS).getAll())) {
      if (isMonsterModel(record)) byKey.set(record.key, record);
    }
    for (const [key, record] of session) byKey.set(key, record);
    return [...byKey.values()].filter(row => !row.archived);
  }

  return {
    versioned,
    async replaceIfCurrent(base, record) {
      if (!isMonsterModel(record) || base.id !== modelVersion(record).id) throw new Error("Modello non valido.");
      const db = await open();
      const tx = db.transaction([MODELS], "readwrite", {versioned});
      const done = transactionDone(tx);
      const models = tx.objectStore(MODELS);
      const request = models.get(record.key);
      let written = false;
      request.onsuccess = () => {
        if (!isMonsterModel(request.result) || modelVersion(request.result).version !== base.version) return;
        models.put(record);
        written = true;
      };
      try { await done; } catch (error) {
        if (error?.name === "VersionError") return false;
        throw error;
      }
      if (written) session.delete(record.key);
      return written;
    },
    // A durable link must not resolve to a session fallback or hide a database error.
    async getPersisted(ref) {
      const key = monsterModelKey(ref);
      if (!key) return null;
      const db = await open();
      const record = await requestResult(db.transaction([MODELS], "readonly", {versioned}).objectStore(MODELS).get(key));
      return isMonsterModel(record) ? record : null;
    },
    // The model of a reference, or null.
    async get(ref) {
      const key = monsterModelKey(ref);
      if (!key) return null;
      if (session.has(key)) return session.get(key);
      try {
        const db = await open();
        const record = await requestResult(db.transaction([MODELS], "readonly", {versioned}).objectStore(MODELS).get(key));
        return isMonsterModel(record) ? record : null;
      } catch {
        return null;
      }
    },
    async listPersisted(includeArchived = false) {
      const db = await open();
      const rows = await requestResult(db.transaction([MODELS],"readonly",{versioned}).objectStore(MODELS).getAll());
      return rows.filter(row => isMonsterModel(row) && (includeArchived || !row.archived));
    },
    // Every model, the session's too; [] when the database cannot be read.
    async list() {
      try { return await list(); } catch { return [...session.values()]; }
    },
    // LA-43. Check and insert in one transaction, including concurrent imports from another window.
    async insert(record) {
      if (!isMonsterModel(record) || session.has(record.key)) return false;
      const db = await open();
      const tx = db.transaction([MODELS], "readwrite", {versioned});
      const done = transactionDone(tx);
      const models = tx.objectStore(MODELS);
      const request = models.get(record.key);
      let written = false;
      request.onsuccess = () => {
        if (request.result) return;
        models.put(record);
        written = true;
      };
      await done;
      return written;
    },
    // Keeps a model: { persisted, reason }.
    async put(record) {
      if (!isMonsterModel(record)) throw new Error("Modello del mostro non valido.");
      try {
        const db = await open();
        const tx = db.transaction([MODELS], "readwrite", {versioned});
        const done = transactionDone(tx);
        tx.objectStore(MODELS).put(record);
        await done;
        session.delete(record.key);
        return { persisted: true, reason: "" };
      } catch (error) {
        session.set(record.key, record);
        return { persisted: false, reason: fiveToolsArchiveErrorText(error) };
      }
    },
    async remove(ref) {
      const key = monsterModelKey(ref);
      session.delete(key);
      if (!key) return;
      const db = await open();
      const tx = db.transaction([MODELS], "readwrite", {versioned});
      const done = transactionDone(tx);
      tx.objectStore(MODELS).delete(key);
      await done;
    },
    // DG-4a: the adoption of a room's monsters, in one transaction: the models given are written only where the
    // library has none for their reference (adopt(known) chooses them from the keys it has), and the room is marked.
    // { adopted, already }: already true when the room was marked before, and then nothing is written. Fails when the
    // database cannot be read or written: the adoption is tried again at the next opening.
    async adoptRoom(roomId, adopt, now = Date.now()) {
      const room = String(roomId || "");
      if (!room) return { adopted: 0, already: false };
      const db = await open();
      const marked = await requestResult(db.transaction([ADOPTIONS], "readonly").objectStore(ADOPTIONS).get(room));
      if (marked) return { adopted: 0, already: true };
      const known = new Set((await list()).map((model) => model.key));
      const models = (await adopt(known)).filter((model) => isMonsterModel(model) && !known.has(model.key));
      const tx = db.transaction([MODELS, ADOPTIONS], "readwrite", {versioned});
      const done = transactionDone(tx);
      const store = tx.objectStore(MODELS);
      let inserted = 0;
      for (const model of models) {
        const check = store.get(model.key);
        check.onsuccess = () => {
          if (!check.result) { store.put(model); inserted++; }
        };
      }
      tx.objectStore(ADOPTIONS).put({ key: room, at: now, adopted: models.length });
      await done;
      return { adopted: inserted, already: false };
    },
  };
}
