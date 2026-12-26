// DG-5 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D8 and DG5-D1…D3, all (a)): from Dati → Mostri to the scene.
// - «Assegna» brings a model to the selected tokens: its stat block (the sheet's Salva, as «Salva per tutti»), then its
//   hit points, size and Legendary as a token entering the initiative gets them (monsterHydrationExtras.js).
// - «Posa» makes one enemy token at the middle of the view (the next free cell), with the model's portrait (kept in the
//   campaign by the VTT) or the platform's picture, then gives it the model as «Assegna» does.
// GM only (the centre is the GM's). Returns the message for the panel: { text, tone }.
import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { monsterTokenImage, portraitAddress } from "#platform";
import { monsterModelAssignTargets, monsterModelPlacementSpot } from "./monsterModelCore.js";

const META_KEY = `${ID}/meta`;

async function giveModel(model, targets) {
  const { saveInitiativeCard } = await import("./initiativeCards.js");
  const failed = [];
  const done = [];
  for (const target of targets) {
    try {
      // A partial update: the token keeps its own exhaustion base.
      await saveInitiativeCard(target.id, target.name, structuredClone(model.card), { preserveExhaustion: true });
      done.push(target.id);
    } catch (error) {
      failed.push(`${target.name || target.id} (${error?.message || error})`);
    }
  }
  if (done.length) {
    try {
      const { applyHydratedMonsterExtras } = await import("./monsterHydrationExtras.js");
      await applyHydratedMonsterExtras({ hydratedIds: done });
    } catch (error) {
      console.warn("[monster-models] PF e dimensione:", error?.message || error);
    }
  }
  return { done, failed };
}

export async function assignMonsterModel(model) {
  if (!await OBR.scene.isReady().catch(() => false)) return { text: "Apri una scena.", tone: "error" };
  const selection = await OBR.player.getSelection().catch(() => []);
  const items = selection?.length ? await OBR.scene.items.getItems(selection) : [];
  const targets = monsterModelAssignTargets(items, selection);
  if (!targets.length) return { text: "Seleziona un token nemico.", tone: "error" };
  const { done, failed } = await giveModel(model, targets);
  return {
    text: [done.length ? `${model.name} assegnato a ${done.length === 1 ? "1 token" : `${done.length} token`}.` : "",
      failed.length ? `Non assegnato a: ${failed.join(", ")}.` : ""].filter(Boolean).join(" "),
    tone: failed.length ? "error" : "ok",
  };
}

// The size of a picture, from the page (a portrait from the web); the platform's picture has its own.
function pictureSize(url) {
  return new Promise((resolve) => {
    if (typeof globalThis.Image !== "function") { resolve(null); return; }
    const image = new globalThis.Image();
    const timer = setTimeout(() => resolve(null), 5000);
    image.onload = () => { clearTimeout(timer); resolve(image.naturalWidth > 0 && image.naturalHeight > 0 ? { width: image.naturalWidth, height: image.naturalHeight } : null); };
    image.onerror = () => { clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}

function mimeOf(url) {
  const path = String(url).split(/[?#]/)[0].toLowerCase();
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  if (path.endsWith(".svg")) return "image/svg+xml";
  return "image/webp";
}

export async function tokenImage(model) {
  if (model.portrait) {
    const url = await portraitAddress(model.portrait).catch(() => "");
    const size = url ? await pictureSize(url) : null;
    if (url && size) return { url, ...size, mime: mimeOf(url) };
  }
  return monsterTokenImage(model.name);
}

// `at`: a point of the scene where the Dock's monster was dropped (DG5-D7); without it the middle of the view.
export async function placeMonsterModel(model, at = null, visible = true) {
  if (!await OBR.scene.isReady().catch(() => false)) return { text: "Apri una scena.", tone: "error" };
  const [width, height, dpi] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight(), OBR.scene.grid.getDpi()]);
  const middle = at ?? await OBR.viewport.inverseTransformPoint({ x: width / 2, y: height / 2 });
  const center = await OBR.scene.grid.snapPosition(middle, 1, false, true).catch(() => middle);
  const creatures = await OBR.scene.items.getItems((item) => item.layer === "CHARACTER" && !item.attachedTo);
  const spot = monsterModelPlacementSpot(center, dpi, creatures.map((item) => item.position));
  const image = await tokenImage(model);
  const side = Math.max(image.width, image.height);
  const item = buildImage({ url: image.url, width: image.width, height: image.height, mime: image.mime },
    { dpi: side, offset: { x: image.width / 2, y: image.height / 2 } })
    .name(model.name)
    // The name the map shows is the label's text, not the item's name.
    .plainText(model.name)
    .layer("CHARACTER")
    .position(spot)
    .visible(visible)
    .metadata({ [META_KEY]: { attitude: "enemy" } })
    .build();
  await OBR.scene.items.addItems([item]);
  const { failed } = await giveModel(model, [{ id: item.id, name: model.name }]);
  return failed.length
    ? { text: `${model.name} posato senza scheda: ${failed.join(", ")}.`, tone: "error" }
    : { text: `${model.name} posato${visible ? "" : " di nascosto"}.`, tone: "ok" };
}
