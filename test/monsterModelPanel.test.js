// DG-4b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the centre's «Mostri», the models of the GM's library: search,
// book, portrait, stat block, «Togli» with its confirmation. Never a token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monsterModelFacts, monsterModelFromCard, monsterModelInitials, monsterModelSearch } from "../src/monsterModelCore.js";
import { MONSTER_MODEL_REMOVE_ARM_MS, mountMonsterModelPanel } from "../src/monsterModelPanel.js";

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
  const timers = { setTimeout: () => 1, clearTimeout: () => {} };
  const said = [];
  let changed = null;
  const panel = mountMonsterModelPanel(container, { store, statblocks, documentRef, timers, notifyChanged: () => said.push("changed"), onChanged: (listener) => { changed = listener; return () => {}; } });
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
  assert.equal(find("monsterModelRemove", "orc|mm").textContent, "Conferma");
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
  assert.ok(MONSTER_MODEL_REMOVE_ARM_MS >= 3000);
});

test("the centre has «Mostri» between Bestiari and Personaggi; the panel writes on no token", () => {
  const page = readFileSync(new URL("../data-center.html", import.meta.url), "utf8");
  assert.ok(page.indexOf('data-section-tab="bestiari"') < page.indexOf('data-section-tab="mostri"'));
  assert.ok(page.indexOf('data-section-tab="mostri"') < page.indexOf('data-section-tab="personaggi"'));
  assert.match(page, /data-monster-models/);
  const source = readFileSync(new URL("../src/monsterModelPanel.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /OBR|updateItems|saveInitiativeCard|setMetadata/);
});
