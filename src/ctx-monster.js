// DG-5 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D8 and DG5-D4 (a)): «Mostro…» of a token's menu, the GM's. The
// monsters of Dati → Mostri with a search; a click (or Enter, for the first) brings the chosen one to the selected tokens
// as «Assegna» (monsterModelPlacement.js, DG5-D1 (a)), tells the outcome and closes the menu.
import OBR from "@owlbear-rodeo/sdk";
import {sheetLinks} from "#platform";
import { monsterModelFacts, monsterModelSearch } from "./monsterModelCore.js";
import { createMonsterModelStore } from "./monsterModelStore.js";

const search = document.getElementById("search");
const list = document.getElementById("list");
let models = [];
let loaded = false;
let busy = false;

function message(text) {
  const node = document.createElement("p");
  node.className = "message";
  node.textContent = text;
  return node;
}

function render() {
  if (!loaded) { list.replaceChildren(message("Caricamento…")); return; }
  const shown = monsterModelSearch(models, search.value);
  if (!shown.length) {
    list.replaceChildren(message(models.length ? "Nessun mostro trovato." : "Nessun mostro nei Dati."));
    return;
  }
  list.replaceChildren(...shown.map((model, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = busy;
    button.setAttribute("role", "option");
    button.dataset.monsterModel = model.key;
    if (index === 0) button.dataset.first = "";
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = model.name;
    const facts = document.createElement("span");
    facts.className = "book";
    facts.textContent = monsterModelFacts(model).split(" · ")[0];
    button.append(name, facts);
    button.addEventListener("click", () => void choose(model));
    return button;
  }));
}

function close() {
  Promise.resolve().then(() => OBR.player.deselect().catch(() => {}));
  setTimeout(() => OBR.player.deselect().catch(() => {}), 20);
}

async function choose(model) {
  if (busy) return;
  busy = true;
  render();
  let outcome;
  try {
    const { assignMonsterModel } = await import("./monsterModelPlacement.js");
    outcome = await assignMonsterModel(model);
  } catch (error) {
    outcome = { text: `${model.name} non assegnato: ${error?.message || error}.`, tone: "error" };
  }
  if (outcome?.text) void OBR.notification.show(outcome.text, outcome.tone === "error" ? "WARNING" : "SUCCESS").catch(() => {});
  busy = false;
  close();
}

search.addEventListener("input", () => {if (!sheetLinks()) render();});
search.addEventListener("keydown", (event) => {
  if (sheetLinks()) return;
  if (event.key === "Escape") close();
  if (event.key !== "Enter") return;
  const [first] = monsterModelSearch(models, search.value);
  if (first) void choose(first);
});

// The theme's text, as the other submenus of the token menu (ctx-conditions.ts).
async function applyTheme() {
  try {
    const theme = await OBR.theme.getTheme();
    document.documentElement.style.setProperty("--obrt-text", theme?.text?.primary ?? "#fff");
  } catch {}
}

render();
OBR.onReady(async () => {
  void applyTheme();
  OBR.theme.onChange?.(() => { void applyTheme(); });
  if (sheetLinks()) {
    try {
      const {openAssignment} = await import("./linkedMonsterPicker.js");
      await openAssignment({search,list,close});
    } catch {list.replaceChildren(message("Selezione non disponibile. Riapri il menu."));}
    return;
  }
  models = await createMonsterModelStore().list().catch(() => []);
  loaded = true;
  render();
  search.focus();
});
