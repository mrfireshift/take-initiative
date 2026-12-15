// DG-4b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the centre's «Mostri», the models of the GM's library: search,
// book, portrait, stat block, «Togli» with its confirmation. Never a token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monsterModelFacts, monsterModelFromCard, monsterModelInitials, monsterModelSearch } from "../src/monsterModelCore.js";
import { mountMonsterModelPanel } from "../src/monsterModelPanel.js";

const model = (ref, extra = {}) => ({ ...monsterModelFromCard({ card: { armorClass: 12, quickActions: [], monster: { source: ref.endsWith("|testo") ? "manual" : "5etools", ref } } }, 1), ...extra });

test("the list: by name, every word of the query in the name or the book, accents aside", () => {
  const models = [model("Orc|MM"), model("Goblin|MM"), model("Strahd von Zarovich|CoS"), model("Àrpia|testo")];
  assert.deepEqual(monsterModelSearch(models).map((entry) => entry.name), ["Àrpia", "Goblin", "Orc", "Strahd von Zarovich"]);
  assert.deepEqual(monsterModelSearch(models, "mm").map((entry) => entry.name), ["Goblin", "Orc"]);
  assert.deepEqual(monsterModelSearch(models, "arpia").map((entry) => entry.name), ["Àrpia"]);
  assert.deepEqual(monsterModelSearch(models, "strahd cos").map((entry) => entry.name), ["Strahd von Zarovich"]);
  assert.equal(monsterModelFacts(model("Goblin|MM")), "MM · dal tavolo");
  assert.equal(monsterModelFacts(model("Àrpia|testo", { origin: "import", edited: true })), "testo incollato · importato · modificata");
  assert.deepEqual(["Goblin", "Strahd von Zarovich", ""].map(monsterModelInitials), ["GO", "SV", "?"]);
});

function fakeDocument() {
  const make = (tag) => {
    const node = {
      tag, className: "", textContent: "", dataset: {}, attributes: {}, children: [], listeners: {}, disabled: false, value: "",
      append(...nodes) { node.children.push(...nodes); },
      replaceChildren(...nodes) { node.children = [...nodes]; },
      setAttribute(name, value) { node.attributes[name] = value; },
      addEventListener(type, listener) { (node.listeners[type] ||= []).push(listener); },
      querySelector(selector) {
        const name = /^\[data-([a-z-]+)\]$/.exec(selector)?.[1]?.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        return all(node).find((child) => child !== node && name && child.dataset?.[name] !== undefined) ?? null;
      },
    };
    return node;
  };
  const all = (node) => [node, ...(node.children || []).flatMap((child) => (child && typeof child === "object" ? all(child) : []))];
  return { createElement: make, createTextNode: (text) => ({ textContent: text }), all };
}

test("the panel: the stat block opens from the library's text, «Togli» asks once more, then removes and tells the others", async () => {
  const documentRef = fakeDocument();
  const container = documentRef.createElement("div");
  const models = [model("Goblin|MM", { portrait: "https://cdn.example/g.webp" }), model("Orc|MM")];
  const removed = [];
  const store = { list: async () => models.filter((entry) => !removed.includes(entry.ref)), remove: async (ref) => { removed.push(ref); } };
  const asked = [];
  const statblocks = { view: async (ref, options) => { asked.push([ref, options.fromArchive]); return { header: [{ label: "Armor Class", text: "15" }], sections: [{ title: "Actions", entries: [{ name: "Scimitar", text: "+4 to hit" }] }] }; } };
  const prompts = [];
  const ask = async options => { prompts.push(options); return prompts.length > 1; };
  store.get = async ref => models.find(entry => entry.ref === ref);
  const said = [];
  let changed = null;
  const panel = mountMonsterModelPanel(container, { store, statblocks, documentRef, ask, notifyChanged: () => said.push("changed"), onChanged: (listener) => { changed = listener; return () => {}; } });
  await panel.refresh();
  const find = (key, value) => documentRef.all(container).find((node) => node.dataset?.[key] === value);
  const text = () => documentRef.all(container).map((node) => node.textContent).join("|");
  assert.match(text(), /Goblin\|MM · dal tavolo/);
  assert.equal(documentRef.all(container).find((node) => node.tag === "img")?.src, "https://cdn.example/g.webp");
  find("monsterModelOpen", "goblin|mm").listeners.click[0]();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(asked, [["Goblin|MM", true]]);
  assert.match(text(), /Scimitar\. \|\+4 to hit/);
  find("monsterModelRemove", "orc|mm").listeners.click[0]();
  assert.equal(prompts[0].subject, "Orc");
  assert.equal(prompts[0].action, "Togli");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(removed, []);
  find("monsterModelRemove", "orc|mm").listeners.click[0]();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(removed, ["Orc|MM"]);
  assert.deepEqual(said, ["changed"]);
  assert.match(text(), /Tolto: Orc\./);
  assert.equal(find("monsterModel", "orc|mm"), undefined);
  // Another page changed the models: read again.
  models.push(model("Wolf|MM"));
  changed();
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(find("monsterModel", "wolf|mm"));
  // A stat block open stays open, read again.
  assert.match(text(), /Scimitar/);
  assert.equal(asked.length, 3);
  assert.equal(prompts.length, 2);
});

test("the centre has «Mostri» between Bestiari and Personaggi; the panel writes on no token", () => {
  const page = readFileSync(new URL("../data-center.html", import.meta.url), "utf8");
  assert.ok(page.indexOf('data-section-tab="bestiari"') < page.indexOf('data-section-tab="mostri"'));
  assert.ok(page.indexOf('data-section-tab="mostri"') < page.indexOf('data-section-tab="personaggi"'));
  assert.match(page, /data-monster-models/);
  const source = readFileSync(new URL("../src/monsterModelPanel.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /OBR|updateItems|saveInitiativeCard|setMetadata/);
});

test("DG4-D5 (a): the model after the editor's Salva: the import's, a correction («modificata»), another monster, nothing", async () => {
  const { monsterModelAfterSave, monsterModelEditorUrl } = await import("../src/monsterModelCore.js");
  const goblin = { armorClass: 15, quickActions: [], monster: { source: "5etools", ref: "Goblin|MM" } };
  const fresh = monsterModelAfterSave({ card: goblin, portrait: "/files/g", importApplied: true }, 7);
  assert.deepEqual([fresh.error, fresh.other, fresh.model.origin, fresh.model.edited, fresh.model.portrait, fresh.model.updatedAt], ["", false, "import", false, "/files/g", 7]);
  const adopted = model("Goblin|MM", { portrait: "/files/old" });
  const corrected = monsterModelAfterSave({ previous: adopted, card: { ...goblin, armorClass: 17 }, changed: true }, 8);
  assert.deepEqual([corrected.model.origin, corrected.model.edited, corrected.model.portrait, corrected.model.card.armorClass], ["adopted", true, "/files/old", 17]);
  assert.equal(monsterModelAfterSave({ previous: adopted, card: goblin, changed: false }).model.edited, false);
  assert.equal(monsterModelAfterSave({ previous: { ...adopted, edited: true }, card: goblin, importApplied: true }).model.edited, false);
  const orc = monsterModelAfterSave({ previous: adopted, card: { ...goblin, monster: { source: "5etools", ref: "Orc|MM" } }, importApplied: true });
  assert.deepEqual([orc.other, orc.model.key], [true, "orc|mm"]);
  assert.match(monsterModelAfterSave({ card: { armorClass: 12 } }).error, /Importa un mostro/);
  assert.equal(monsterModelEditorUrl(""), "/initiative-card-modal.html?model=new");
  assert.equal(monsterModelEditorUrl("Goblin|MM"), "/initiative-card-modal.html?model=Goblin%7CMM");
});

test("«Nuovo mostro» and «Apri» open the sheet's editor on a model", async () => {
  const documentRef = fakeDocument();
  const container = documentRef.createElement("div");
  const opened = [];
  const panel = mountMonsterModelPanel(container, { store: { list: async () => [model("Goblin|MM")] }, statblocks: { view: async () => null }, documentRef,
    openEditor: (ref) => { opened.push(ref); }, onChanged: () => () => {} });
  await panel.refresh();
  const find = (key, value) => documentRef.all(container).find((node) => node.dataset?.[key] === value);
  find("monsterModelNew", "1").listeners.click[0]();
  find("monsterModelEdit", "goblin|mm").listeners.click[0]();
  assert.deepEqual(opened, ["", "Goblin|MM"]);
});

test("the sheet on a model: no scene, no token written; Salva writes the model and tells the centre", () => {
  const source = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");
  const open = source.slice(source.indexOf("async function openMonsterModel()"), source.indexOf("async function saveMonsterModel("));
  const save = source.slice(source.indexOf("async function saveMonsterModel("), source.indexOf("// The card's fields as the editor holds them"));
  for (const part of [open, save]) assert.doesNotMatch(part, /OBR\.scene|saveInitiativeCard\(|updateItems|sceneLifecycle|shareMonsterStatblock/);
  assert.match(save, /mergeInitiativeCardFields\(profile, collectCardFields\(\)\)/);
  assert.match(save, /notifyMonsterModelsChanged\(\)/);
  // The token's Salva reads the same fields as before, through collectCardFields.
  assert.match(source, /const cardFields = collectCardFields\(\);[\s\S]*await saveInitiativeCard\(item\.id, item\.name, cardFields, \{/);
  assert.match(source, /if \(modelMode\) \{\n\s+await openMonsterModel\(\);\n\s+return;\n\s+\}\n\s+sceneLifecycle\.subscribe/);
  const page = readFileSync(new URL("../initiative-card-modal.html", import.meta.url), "utf8");
  assert.match(page, /body\[data-card-mode="model"\] \.overview \.hp/);
});
