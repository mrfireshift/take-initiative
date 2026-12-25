// DG-4b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D7 (a)): the centre's «Mostri», the models of the GM's library
// (monsterModelStore.js): the list with search, book and portrait, each model's stat block, «Togli»; «Nuovo mostro» and
// «Apri» open the sheet's editor on a model (DG4-D5 (a), monsterModelEditor.js). It writes on no token: a token keeps
// its own copy of the card. DG-5c: «Ripara ritratti», in the VTT, keeps the portraits in its Raccolta
// (monsterModelPortraits.js).
import { portraitSharing, words as platformWords } from "#platform";
import { monsterPortraitsText, shareMonsterPortraits } from "./monsterModelPortraits.js";
import { monsterModelFacts, monsterModelInitials, monsterModelSearch } from "./monsterModelCore.js";
import { createMonsterModelStore, notifyMonsterModelsChanged, onMonsterModelsChanged } from "./monsterModelStore.js";
import { createMonsterStatblockTextLoader } from "./monsterStatblockTextLoader.js";
import { pcAttackStatblockLines } from "./pcAttackStatblockCore.js";

import { askValue } from "./pluginDialog.js";

export function mountMonsterModelPanel(container, {
  store = createMonsterModelStore(),
  statblocks = createMonsterStatblockTextLoader(),
  documentRef = globalThis.document,
  notifyChanged = notifyMonsterModelsChanged,
  onChanged = onMonsterModelsChanged,
  ask = askValue,
  openEditor = (ref) => import("./monsterModelEditor.js").then(({ openMonsterModelEditor }) => openMonsterModelEditor(ref)),
  portraits = { offered: portraitSharing, share: (target) => shareMonsterPortraits(target) },
} = {}) {
  if (!container) return { refresh: async () => {}, dispose() {} };
  const state = { models: [], query: "", open: "", busy: false, message: { text: "", tone: "" } };
  const views = new Map();
  let disposed = false;
  const el = (tag, className = "", text = "") => {
    const node = documentRef.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function portrait(model) {
    const box = el("span", "monster-model-portrait");
    box.setAttribute("aria-hidden", "true");
    const initials = () => box.replaceChildren(el("span", "monster-model-initials", monsterModelInitials(model.name)));
    if (!model.portrait) { initials(); return box; }
    const image = el("img");
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", initials, { once: true });
    image.src = model.portrait;
    box.append(image);
    return box;
  }

  function statblock(model) {
    const box = el("div", "monster-model-statblock");
    box.dataset.monsterModelStatblock = model.key;
    if (!views.has(model.key)) {
      box.append(el("p", "packs-message", "Caricamento…"));
      return box;
    }
    const lines = pcAttackStatblockLines(views.get(model.key));
    if (!lines) {
      box.append(el("p", "packs-message", `${platformWords.textMissing}: aggiungi il suo libro nei Bestiari.`));
      return box;
    }
    for (const line of lines) {
      if (line.kind === "abilities") {
        const table = el("table", "statblock-abilities");
        const head = el("tr");
        const body = el("tr");
        for (const score of line.scores) {
          head.append(el("th", "", score.ability));
          body.append(el("td", "", `${score.score} (${score.modifier})`));
        }
        table.append(head, body);
        box.append(table);
      } else if (line.kind === "title") {
        box.append(el("h4", "", line.text));
      } else {
        const text = el("p");
        if (line.label) text.append(el("b", "", line.kind === "entry" ? `${line.label}. ` : `${line.label} `));
        text.append(documentRef.createTextNode(line.text));
        box.append(text);
      }
    }
    return box;
  }

  function row(model) {
    const item = el("div", "monster-model");
    item.dataset.monsterModel = model.key;
    const head = el("div", "pack-row");
    const info = el("span", "pack-info");
    info.append(el("strong", "", model.name), el("small", "", monsterModelFacts(model)));
    const open = el("button", "secondary", state.open === model.key ? "Chiudi" : "Statblock");
    open.type = "button";
    open.dataset.monsterModelOpen = model.key;
    open.setAttribute("aria-expanded", String(state.open === model.key));
    open.addEventListener("click", () => void toggle(model));
    const edit = el("button", "secondary", "Apri");
    edit.type = "button";
    edit.dataset.monsterModelEdit = model.key;
    edit.setAttribute("aria-label", `Apri la scheda di ${model.name}`);
    open.setAttribute("aria-label", `${open.textContent} · ${model.name}`);
    edit.addEventListener("click", () => void Promise.resolve(openEditor(model.ref)).catch((error) => console.warn("[monster-models] scheda:", error?.message || error)));
    const remove = el("button", "secondary", "Togli");
    remove.type = "button";
    remove.disabled = state.busy;
    remove.dataset.monsterModelRemove = model.key;
    remove.setAttribute("aria-label", `${remove.textContent} · ${model.name}`);
    remove.addEventListener("click", () => void removeModel(model));
    head.append(portrait(model), info, edit, open, remove);
    item.append(head);
    if (state.open === model.key) item.append(statblock(model));
    return item;
  }

  function render() {
    const search = el("input", "monster-model-search");
    search.type = "search";
    search.placeholder = "Cerca per nome o libro";
    search.setAttribute("aria-label", "Cerca un mostro");
    search.value = state.query;
    search.dataset.monsterModelSearch = "1";
    search.addEventListener("input", () => {
      state.query = search.value;
      renderList();
    });
    const create = el("button", "secondary", "Nuovo mostro");
    create.type = "button";
    create.dataset.monsterModelNew = "1";
    create.addEventListener("click", () => void Promise.resolve(openEditor("")).catch((error) => console.warn("[monster-models] scheda:", error?.message || error)));
    const bar = el("div", "monster-model-bar");
    bar.append(search, create);
    if (portraits.offered()) {
      const repair = el("button", "secondary", "Ripara ritratti");
      repair.type = "button";
      repair.dataset.monsterModelPortraits = "1";
      repair.disabled = state.busy;
      repair.addEventListener("click", () => void repairPortraits());
      bar.append(repair);
    }
    const list = el("div", "pack-list");
    list.dataset.monsterModelList = "1";
    const nodes = [bar, list];
    if (state.message.text) {
      const message = el("p", "packs-message", state.message.text);
      message.dataset.tone = state.message.tone;
      message.setAttribute("role", "status");
      nodes.push(message);
    }
    container.replaceChildren(...nodes);
    renderList();
  }

  function renderList() {
    const list = container.querySelector("[data-monster-model-list]");
    if (!list) return;
    const shown = monsterModelSearch(state.models, state.query);
    if (shown.length) list.replaceChildren(...shown.map(row));
    else list.replaceChildren(el("p", "packs-message", state.models.length ? "Nessun mostro trovato." : "Nessun mostro nella libreria."));
  }

  async function loadView(model) {
    const view = await statblocks.view(model.ref, { fromArchive: model.source === "5etools", revision: String(model.updatedAt) }).catch(() => null);
    views.set(model.key, view);
    if (state.open === model.key) renderList();
  }

  async function toggle(model) {
    state.open = state.open === model.key ? "" : model.key;
    renderList();
    if (state.open && !views.has(model.key)) await loadView(model);
  }

  async function removeModel(model) {
    if (state.busy || !await ask({ title: "Togliere il modello?", subject: model.name, action: "Togli", danger: true })) return;
    if (disposed || state.busy) return;
    state.busy = true;
    renderList();
    try {
      const current = await store.get(model.ref);
      if (disposed) return;
      if (!current || current.key !== model.key || current.updatedAt !== model.updatedAt) throw new Error("Il modello è cambiato. Riprova");
      if (store.versioned) {
        const { modelVersion } = await import("./linkedMonsterModel.js");
        const { libraryAuthority } = await import("./modelAuthority.js");
        const outcome = await libraryAuthority(store).archiveModel(modelVersion(model),crypto.randomUUID());
        if (outcome.status !== "saved") throw Error("Modello cambiato o non disponibile. Riprova.");
      } else await store.remove(model.ref);
      state.message = { text: `Tolto: ${model.name}.`, tone: "ok" };
      notifyChanged();
    } catch (error) {
      state.message = { text: `${model.name} non tolto: ${error?.message || error}.`, tone: "error" };
    }
    state.busy = false;
    if (state.open === model.key) state.open = "";
    await refresh();
  }

  async function repairPortraits() {
    state.busy = true;
    state.message = { text: "Ritratti in corso…", tone: "" };
    render();
    try {
      state.message = { text: monsterPortraitsText(await portraits.share(store)), tone: "ok" };
    } catch (error) {
      state.message = { text: `Ritratti non riparati: ${error?.message || error}.`, tone: "error" };
    }
    state.busy = false;
    await refresh();
  }

  async function refresh() {
    state.models = await store.list();
    views.clear();
    const open = state.models.find((model) => model.key === state.open);
    if (!open) state.open = "";
    render();
    if (open) await loadView(open);
  }

  const unsubscribe = onChanged(() => void refresh());
  render();
  return {
    refresh,
    dispose() {
      disposed = true;
      unsubscribe();
    },
  };
}
