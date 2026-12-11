// DG-4d of docs/STUDIO_DATI_DI_GIOCO.md (VTT): the library's monster models as an index for the GM's hydration of the
// cards (initiativeCards.js), read once per page and again when the models change. Never for a player. A library that
// cannot be read is an empty index: the registry works as before.
import { monsterModelIndex } from "./monsterModelCore.js";

export { monsterModelForItem, monsterModelRegistryEntry } from "./monsterModelCore.js";

// A library that does not answer in time is not waited for: the registry works as before.
const READ_TIMEOUT_MS = 3000;

let cached = null;
let listening = false;

function withinTime(promise) {
  let timer = null;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), READ_TIMEOUT_MS);
    timer?.unref?.();
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

export function readMonsterModelIndex() {
  if (cached) return cached;
  if (typeof globalThis.indexedDB?.open !== "function") return Promise.resolve(monsterModelIndex([]));
  cached = (async () => {
    const { createMonsterModelStore, onMonsterModelsChanged } = await import("./monsterModelStore.js");
    if (!listening) {
      listening = true;
      try { onMonsterModelsChanged(() => { cached = null; }); } catch { listening = false; }
    }
    const models = await withinTime(createMonsterModelStore().list());
    if (!models) throw new Error("monster-models-late");
    return monsterModelIndex(models);
  })().catch(() => {
    cached = null;
    return monsterModelIndex([]);
  });
  return cached;
}

// For the tests and after the adoption in the same page.
export function forgetMonsterModelIndex() {
  cached = null;
}
