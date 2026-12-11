// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the private packs of the manuals (privatePackStore.js), with
// «Importa pacchetto…» and «Rimuovi», in the centre's «Manuali». Moved from the Enciclopedia's Pacchetti panel, whose
// code it is; the Enciclopedia keeps reading the packs, and hears of a change on PRIVATE_PACKS_CHANNEL.
import { ID } from "./constants.js";
import { fiveToolsArchiveSizeLabel } from "./fiveToolsArchiveCore.js";
import { mergeRulesCatalogs, parsePrivatePack, privatePackContentsLabel } from "./privatePackCore.js";
import { createPrivatePackStore } from "./privatePackStore.js";

export const PRIVATE_PACKS_CHANNEL = `${ID}/private-packs`;

export function notifyPrivatePacksChanged() {
  if (typeof globalThis.BroadcastChannel !== "function") return;
  try {
    const channel = new globalThis.BroadcastChannel(PRIVATE_PACKS_CHANNEL);
    channel.postMessage({ type: "changed" });
    channel.close();
  } catch {}
}

export function onPrivatePacksChanged(listener) {
  if (typeof globalThis.BroadcastChannel !== "function") return () => {};
  try {
    const channel = new globalThis.BroadcastChannel(PRIVATE_PACKS_CHANNEL);
    channel.unref?.();
    channel.onmessage = (event) => { if (event?.data?.type === "changed") listener(); };
    return () => channel.close();
  } catch {
    return () => {};
  }
}

// The SRD rules compendium, for the count of the packs' entries left out (lot L19); loaded with the section.
const loadRulesCatalog = () => import("./rules-reference-it.json").then((module) => module.default);

export function mountPrivatePackPanel(container, {
  store = createPrivatePackStore(), documentRef = globalThis.document, notifyChanged = notifyPrivatePacksChanged, rulesCatalog = loadRulesCatalog,
} = {}) {
  if (!container) return { refresh: async () => {}, dispose() {} };
  const packs = { list: [], busy: false, skipped: 0, message: { text: "", tone: "" } };
  let srd = null;
  const el = (tag, className = "", text = "") => {
    const node = documentRef.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function packRow(info) {
    const row = el("div", "pack-row");
    const badge = el("span", "badge", info.badge);
    const text = el("span", "pack-info");
    const imported = info.importedAt ? new Date(info.importedAt).toLocaleDateString("it-IT") : "";
    text.append(el("strong", "", info.title), el("small", "", [
      privatePackContentsLabel(info),
      info.bytes ? fiveToolsArchiveSizeLabel(info.bytes) : "",
      imported ? `importato il ${imported}` : "",
      info.persisted ? "" : "solo per questa sessione",
    ].filter(Boolean).join(" · ")));
    const remove = el("button", "secondary", "Rimuovi");
    remove.type = "button";
    remove.disabled = packs.busy;
    remove.dataset.packRemove = info.id;
    remove.addEventListener("click", () => void removePack(info));
    row.append(badge, text, remove);
    return row;
  }

  function render() {
    const list = el("div", "pack-list");
    if (packs.list.length) list.append(...packs.list.map(packRow));
    else list.append(el("p", "packs-message", "Nessun pacchetto importato."));
    const actions = el("div", "data-actions");
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.multiple = true;
    file.hidden = true;
    file.addEventListener("change", () => void importPacks([...file.files]));
    const add = el("button", "secondary", "Importa pacchetto…");
    add.type = "button";
    add.disabled = packs.busy;
    add.dataset.packImport = "1";
    add.addEventListener("click", () => file.click());
    actions.append(add, file);
    const nodes = [list, actions];
    // A pack entry whose id is taken, or whose topic is unknown, is left out (privatePackCore.js): said, not silent.
    const skipped = packs.skipped;
    if (skipped > 0) {
      nodes.push(el("p", "packs-message", skipped === 1
        ? "1 voce dei pacchetti non è mostrata: il suo id è già usato o il suo argomento non esiste."
        : `${skipped} voci dei pacchetti non sono mostrate: il loro id è già usato o il loro argomento non esiste.`));
    }
    if (packs.message.text) {
      const message = el("p", "packs-message", packs.message.text);
      message.dataset.tone = packs.message.tone;
      message.setAttribute("role", "status");
      nodes.push(message);
    }
    container.replaceChildren(...nodes);
  }

  async function refresh() {
    packs.list = await store.list();
    render();
    try {
      srd ||= await rulesCatalog();
      packs.skipped = Number(mergeRulesCatalogs(srd, await store.all())?.skipped) || 0;
    } catch {
      packs.skipped = 0;
    }
    render();
  }

  async function importPacks(files) {
    if (!files.length) return;
    packs.busy = true;
    render();
    const done = [];
    const failed = [];
    for (const file of files) {
      const { pack, error } = parsePrivatePack(await file.text().catch(() => ""));
      if (error) { failed.push(`${file.name}: ${error}`); continue; }
      const saved = await store.put(pack, { bytes: file.size });
      done.push(saved.persisted ? pack.title.trim() : `${pack.title.trim()} (solo per questa sessione: ${saved.reason})`);
    }
    packs.busy = false;
    packs.message = failed.length
      ? { text: [done.length ? `Importati: ${done.join(", ")}.` : "", ...failed].filter(Boolean).join(" "), tone: "error" }
      : { text: `Importati: ${done.join(", ")}.`, tone: "ok" };
    if (done.length) notifyChanged();
    await refresh();
  }

  async function removePack(info) {
    packs.busy = true;
    render();
    await store.remove(info.id);
    packs.busy = false;
    packs.message = { text: `Rimosso: ${info.title}.`, tone: "ok" };
    notifyChanged();
    await refresh();
  }

  render();
  return { refresh, importPacks, removePack, dispose() {} };
}
