// DG-5b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG5-D5…D8 all (a); contract 1.31, MONSTERS_SERVICE): the
// monsters of «Dati» offered to the VTT's Dock, from the GM's background. "list" gives them (key, name, book, the
// portrait's address as it is: DG-5c keeps it in the Raccolta, and nothing is kept in the campaign until a placing); "place" or "placeHidden" lays the monster's token, an enemy with its card and out of the initiative, in the free
// cell nearest to `at` (a point of the scene) or to the view's centre, and answers the outcome the Dock shows.
// On Owlbear `provide` offers nothing: there is no Dock there.
import OBR from "@owlbear-rodeo/sdk";
import { monsterPlacementRequest, provide, sheetLinks, watchSheetArchive } from "#platform";
import { monsterModelServiceAnswer, monsterModelServiceEntry } from "./monsterModelCore.js";
import { createMonsterModelStore, notifyMonsterModelsChanged, MONSTER_MODEL_DB_NAME } from "./monsterModelStore.js";

let mounted = false;
let store = null;

const models = () => (store ??= createMonsterModelStore()).list();

async function savePasted(model, text) {
  if (store.versioned) {
    const { keepLibraryModel } = await import("./modelAuthority.js");
    await keepLibraryModel(store,null,model,text);
    notifyMonsterModelsChanged();
    return "saved";
  }
  const { createMonsterStatblockTextStore } = await import("./monsterStatblockTextStore.js");
  const texts = createMonsterStatblockTextStore();
  // Snapshots have savedAt=1. Never replace another text, but allow retry after a failed model write.
  const result = await texts.putIfNewer(text);
  if (!result.persisted) return "failed";
  if (!result.written && JSON.stringify((await texts.get(model.ref))?.data) !== JSON.stringify(text.data)) return "exists";
  if (!await store.insert(model)) return "exists";
  notifyMonsterModelsChanged();
  return "saved";
}

async function answer(request) {
  if (request?.type === "list") {
    const list = await models();
    return list.map((model) => monsterModelServiceEntry(model, model.portrait || ""));
  }
  const placement = monsterPlacementRequest(request);
  if (placement) {
    const { key, at, visible } = placement;
    const model = (await models()).find((entry) => entry.key === key);
    if (!model) return { text: "Mostro non trovato nei Dati.", tone: "error" };
    const { placeMonsterModel } = await import("./monsterModelPlacement.js");
    return monsterModelServiceAnswer(await placeMonsterModel(model, at, visible));
  }
  return { text: "Richiesta non valida.", tone: "error" };
}

export async function mountMonsterModelService() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!provide("monsters", answer)) return false;
  // Separate optional service: an old consumer still sees exactly the three Dock commands.
  provide("monsterCards", async request => {
    if (await OBR.player.getRole().catch(() => "") !== "GM") return null;
    const { assetMonsterAnswer } = await import("./assetMonsterCards.js");
    let allow2024 = false;
    if (request?.type === "parseText" || request?.type === "saveText") {
      const { createLocalOptionsStore } = await import("./options/localOptionsStore.js");
      allow2024 = createLocalOptionsStore().readPersisted()?.tools?.fiveTools2024 === true;
    }
    return assetMonsterAnswer(request, models, async ref => {
      const { createMonsterStatblockTextStore } = await import("./monsterStatblockTextStore.js");
      return createMonsterStatblockTextStore().get(ref);
    }, { allow2024, save: savePasted });
  });
  let unwatch = () => {};
  if (sheetLinks()) {
    const { libraryAuthority } = await import("./modelAuthority.js");
    const api = libraryAuthority(store ??= createMonsterModelStore());
    provide("sheetLinks", async request => {
      if (!sheetLinks() || await OBR.player.getRole().catch(() => "") !== "GM") return null;
      try {
        if (request?.type === "resolve") {
          const row = await api.resolveModel(request.id);
          return row ? { status:"found", current:{id:row.id,version:row.version}, name:row.name, card:row.card, text:row.text }
            : {status:"missing"};
        }
        if (request?.type === "save") return api.saveModel(request.base,request.draft,request.operationId);
        if (request?.type === "archive") return api.archiveModel(request.base,request.operationId);
        return null;
      } catch { return {status:"unavailable"}; }
    });
    unwatch = await watchSheetArchive(MONSTER_MODEL_DB_NAME,notifyMonsterModelsChanged).catch(() => () => {});
  }
  mounted = true;
  globalThis.addEventListener?.("pagehide", () => { unwatch(); provide("sheetLinks", null); provide("monsterCards", null); provide("monsters", null); mounted = false; });
  return true;
}
