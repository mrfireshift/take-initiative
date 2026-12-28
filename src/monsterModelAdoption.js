// DG-4a of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the monsters a room already has become models, once per room, at
// the GM's opening: the registry's cards (the room's, the archive's, this browser's old copy) and the scene's tokens.
// Read only: no token, no registry, no room metadata is written; a model the library already has stays as it is.
import { ID } from "./constants.js";
import { monsterModelsToAdopt } from "./monsterModelCore.js";
import { notifyMonsterModelsChanged } from "./monsterModelStore.js";
import { tokenPortraitUrl } from "./tokenPortraitCore.js";

const META_KEY = `${ID}/meta`;

// The scene's tokens as monsterModelsToAdopt reads them.
export function monsterModelTokens(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => {
    const meta = item?.metadata?.[META_KEY];
    const card = meta?.initiativeCard;
    if (meta?.assetMonster || meta?.linkedMonster || meta?.sceneClone || meta?.campaignActor || !card || typeof card !== "object") return null;
    return { name: item.name, card, portrait: tokenPortraitUrl(item), attitude: meta?.attitude || "" };
  }).filter(Boolean);
}

// { adopted, already }. Fails when the library cannot be read or written: tried again at the next opening.
export async function adoptMonsterModels({ roomId, items = [], readRegistry, store, now = Date.now(), notifyChanged = notifyMonsterModelsChanged } = {}) {
  const report = await store.adoptRoom(roomId, async (known) => {
    const registry = (await readRegistry())?.registry || {};
    return monsterModelsToAdopt({ registry, tokens: monsterModelTokens(items), known }, now);
  }, now);
  if (report.adopted) notifyChanged();
  return report;
}
