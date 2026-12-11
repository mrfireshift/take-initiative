// DG-5b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG5-D5…D8 all (a); contract 1.31, MONSTERS_SERVICE): the
// monsters of «Dati» offered to the VTT's Dock, from the GM's background. "list" gives them (key, name, book, the
// portrait's address); "place" lays the monster's token, an enemy with its card and out of the initiative, in the free
// cell nearest to `at` (a point of the scene) or to the view's centre, and answers the outcome the Dock shows.
// On Owlbear `provide` offers nothing: there is no Dock there.
import OBR from "@owlbear-rodeo/sdk";
import { portraitAddress, provide } from "#platform";
import { monsterModelServiceAnswer, monsterModelServiceEntry } from "./monsterModelCore.js";
import { createMonsterModelStore } from "./monsterModelStore.js";

let mounted = false;
let store = null;

const models = () => (store ??= createMonsterModelStore()).list();

async function answer(request) {
  if (request?.type === "list") {
    const list = await models();
    return Promise.all(list.map(async (model) => monsterModelServiceEntry(model,
      model.portrait ? await portraitAddress(model.portrait).catch(() => "") : "")));
  }
  if (request?.type === "place") {
    const key = typeof request.key === "string" ? request.key : "";
    const model = (await models()).find((entry) => entry.key === key);
    if (!model) return { text: "Mostro non trovato nei Dati.", tone: "error" };
    const at = request.at && Number.isFinite(request.at.x) && Number.isFinite(request.at.y) ? { x: request.at.x, y: request.at.y } : null;
    const { placeMonsterModel } = await import("./monsterModelPlacement.js");
    return monsterModelServiceAnswer(await placeMonsterModel(model, at));
  }
  return { text: "Richiesta non valida.", tone: "error" };
}

export async function mountMonsterModelService() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!provide("monsters", answer)) return false;
  mounted = true;
  globalThis.addEventListener?.("pagehide", () => { provide("monsters", null); mounted = false; });
  return true;
}
