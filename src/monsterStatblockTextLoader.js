import { createFiveToolsArchiveStore } from "./fiveToolsArchiveStore.js";
import { fiveToolsCollection, fiveToolsMonsterToStatblock } from "./fiveToolsMonsterCore.js";
import { monsterStatblockTextKey, monsterStatblockTextRecord, monsterStatblockTextView } from "./monsterStatblockTextCore.js";
import { placedMonsterText, sheetLinks } from "#platform";
import { createMonsterStatblockTextStore } from "./monsterStatblockTextStore.js";
import { notifyContentLibraryDirty } from "./contentLibraryCore.js";

// A monster's full stat block as the sheet and the console read it (fase 4, lotti 4b e 5): the record kept at its import,
// else, for a 5eTools monster, the monster in the archive's books kept in this browser. { header, sections } or null when
// this browser has neither.
// Read once per reference and revision (the card's monster profile): the console reloads on every change of the tokens,
// and none of those reads the browser's memory again. The import keeps the record before it writes the card, so the
// card's new revision finds it, in this page and in a console open in another popover.
export function createMonsterStatblockTextLoader({ store = createMonsterStatblockTextStore(), archive = () => createFiveToolsArchiveStore(),
  placed = placedMonsterText } = {}) {
  const views = new Map();
  const archiveViews = new Map();
  const cacheKey = (ref, revision) => `${String(ref).toLowerCase()}::${revision}`;
  async function read(ref, fromArchive) {
    if (sheetLinks()) {
      const {createMonsterModelStore} = await import("./monsterModelStore.js");
      const model = await createMonsterModelStore().getPersisted(ref);
      if (model && Object.hasOwn(model,"sheetText")) return monsterStatblockTextView(model.sheetText);
    }
    const view = monsterStatblockTextView(await store.get(ref));
    if (view || !fromArchive) return view;
    // Reading every kept book is the slow part: once per reference.
    if (archiveViews.has(ref)) return archiveViews.get(ref);
    let fromBooks = null;
    try {
      const { pool } = fiveToolsCollection(await archive().allData());
      const wanted = String(ref).toLowerCase();
      const monster = pool.find((entry) => `${entry?.name}|${entry?.source}`.toLowerCase() === wanted);
      // A card can only point at a 2024 monster the GM imported with the 2024 stat blocks on.
      const converted = monster ? fiveToolsMonsterToStatblock(monster, { pool, allow2024: true }) : null;
      if (converted?.monster) fromBooks = monsterStatblockTextView(monsterStatblockTextRecord({ ref, name: monster.name, fiveTools: converted.monster }));
    } catch {}
    archiveViews.set(ref, fromBooks);
    return fromBooks;
  }
  return {
    async view(ref, { fromArchive = false, revision = "", itemId = "" } = {}) {
      // Private versions have precedence even if another monster with this ref is already cached.
      // Never publish them to the shared text store. Form and bestiary reads have no itemId.
      if (itemId) {
        const wanted = monsterStatblockTextKey(ref);
        const copy = placed(itemId, wanted);
        if (copy && copy.record?.key === wanted && monsterStatblockTextKey(copy.record.ref) === wanted) {
          const pinned = "asset/" + copy.revision;
          if (!views.has(pinned)) views.set(pinned, monsterStatblockTextView(copy.record));
          return views.get(pinned);
        }
      }
      const key = cacheKey(ref, revision);
      if (!views.has(key)) {
        const pending = read(ref, fromArchive).catch(() => null);
        views.set(key, pending);
      }
      return views.get(key);
    },
    // Keeps a record (monsterStatblockTextRecord): { persisted, reason }; this page reads it again.
    async put(record) {
      const prefix = `${String(record?.ref || "").toLowerCase()}::`;
      for (const key of [...views.keys()]) if (key.startsWith(prefix)) views.delete(key);
      const kept = await store.put(record);
      // La libreria dei contenuti, lot L5: the GM's background sends it to the library when it is switched on.
      notifyContentLibraryDirty("statblock");
      return kept;
    },
  };
}
