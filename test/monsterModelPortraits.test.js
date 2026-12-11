// DG-5c of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG5-D9 (a), contract 1.33): the portraits of the GM's monsters kept
// in the VTT's Raccolta: «Ripara ritratti», the save from the sheet, the adoption; on Owlbear nothing changes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTRACT_MAJOR } from "../src/platform/vtt/hostContractCore.js";
import { monsterPortraitsText, shareMonsterPortraits } from "../src/monsterModelPortraits.js";
import { mountMonsterModelPanel } from "../src/monsterModelPanel.js";

const HASH = "a".repeat(64);
const withHost = async (host, fn) => {
  const before = globalThis.window;
  globalThis.window = { __tivttHost: host };
  try { return await fn(); } finally { if (before === undefined) delete globalThis.window; else globalThis.window = before; }
};

function memoryStore(models) {
  const byKey = new Map(models.map((model) => [model.key, model]));
  const puts = [];
  return { puts, list: async () => [...byKey.values()], put: async (model) => { puts.push(model); byKey.set(model.key, model); return { persisted: true } } };
}

test("DG-5c: the platform: on Owlbear and before 1.33 the address as it is; in the VTT the host's Raccolta", async () => {
  const obr = await import("../src/platform/obr/index.js");
  assert.equal(obr.portraitSharing(), false);
  assert.equal(await obr.sharedPortrait("/files/x", "Goblin"), "/files/x");
  const vtt = await import("../src/platform/vtt/index.js");
  assert.equal(vtt.portraitSharing(), false);
  assert.equal(await vtt.sharedPortrait(`/files/${HASH}`, "Goblin"), `/files/${HASH}`);
  const asked = [];
  await withHost({ contractVersion: `${CONTRACT_MAJOR}.33`, sdk: {}, keepPortrait: async (url, name) => { asked.push([url, name]); return `/raccolta/files/${HASH}`; } }, async () => {
    assert.equal(vtt.portraitSharing(), true);
    assert.equal(await vtt.sharedPortrait(`/files/${HASH}`, "Goblin"), `/raccolta/files/${HASH}`);
    // Already in the Raccolta, or nothing: the host is not asked.
    assert.equal(await vtt.sharedPortrait(`/raccolta/files/${HASH}`, "Goblin"), `/raccolta/files/${HASH}`);
    assert.equal(await vtt.sharedPortrait(`http://vtt.test/raccolta/files/${HASH}`, "Goblin"), `http://vtt.test/raccolta/files/${HASH}`);
    assert.equal(await vtt.sharedPortrait("", "Goblin"), "");
    assert.deepEqual(asked, [[`/files/${HASH}`, "Goblin"]]);
  });
  await withHost({ contractVersion: `${CONTRACT_MAJOR}.32`, sdk: {} }, async () => {
    assert.equal(vtt.portraitSharing(), false);
    assert.equal(await vtt.sharedPortrait(`/files/${HASH}`, "Goblin"), `/files/${HASH}`);
  });
});

test("DG-5c: the pass saves the new addresses, counts the missing, leaves the rest; nothing without the Raccolta", async () => {
  const store = memoryStore([
    { key: "goblin|mm", name: "Goblin", portrait: "/files/g" },
    { key: "orc|mm", name: "Orc", portrait: "/files/o" },
    { key: "lupo|mm", name: "Lupo", portrait: `/raccolta/files/${HASH}` },
    { key: "drago|mm", name: "Drago", portrait: "" },
  ]);
  const said = [];
  const share = async (url, name) => {
    if (url === "/files/o") throw new Error("L'immagine non si trova più.");
    return url.startsWith("/raccolta/") ? url : `/raccolta/files/${name}`;
  };
  assert.deepEqual(await shareMonsterPortraits(store, { offered: () => false, share, notifyChanged: () => said.push("x") }), { moved: 0, missing: 0, kept: 0 });
  const report = await shareMonsterPortraits(store, { offered: () => true, share, notifyChanged: () => said.push("changed") });
  assert.deepEqual(report, { moved: 1, missing: 1, kept: 1 });
  assert.deepEqual(store.puts.map((model) => [model.key, model.portrait]), [["goblin|mm", "/raccolta/files/Goblin"]]);
  assert.deepEqual(said, ["changed"]);
  assert.equal(monsterPortraitsText(report), "Ritratti riparati: 1. Non trovati: 1.");
  assert.equal(monsterPortraitsText({ moved: 0, missing: 0 }), "Ritratti già a posto.");
  assert.equal(monsterPortraitsText({ moved: 2, missing: 0 }), "Ritratti riparati: 2.");
});

test("DG-5c: «Ripara ritratti» in the centre's «Mostri» only where the Raccolta keeps them", async () => {
  const make = (tag) => {
    const node = { tag, className: "", textContent: "", dataset: {}, attributes: {}, children: [], listeners: {}, disabled: false, value: "",
      append(...nodes) { node.children.push(...nodes); }, replaceChildren(...nodes) { node.children = [...nodes]; },
      setAttribute(name, value) { node.attributes[name] = value; }, addEventListener(type, listener) { (node.listeners[type] ||= []).push(listener); },
      querySelector() { return null; } };
    return node;
  };
  const all = (node) => [node, ...(node.children || []).flatMap((child) => (child && typeof child === "object" ? all(child) : []))];
  const documentRef = { createElement: make, createTextNode: (text) => ({ textContent: text }) };
  const store = { list: async () => [] };
  const without = make("div");
  await mountMonsterModelPanel(without, { store, statblocks: { view: async () => null }, documentRef, onChanged: () => () => {}, portraits: { offered: () => false, share: async () => ({}) } }).refresh();
  assert.equal(all(without).some((node) => node.dataset?.monsterModelPortraits), false);
  const container = make("div");
  const shared = [];
  const panel = mountMonsterModelPanel(container, { store, statblocks: { view: async () => null }, documentRef, onChanged: () => () => {},
    portraits: { offered: () => true, share: async (target) => { shared.push(target); return { moved: 2, missing: 1 }; } } });
  await panel.refresh();
  const button = all(container).find((node) => node.dataset?.monsterModelPortraits);
  assert.equal(button?.textContent, "Ripara ritratti");
  await button.listeners.click[0]();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(shared, [store]);
  assert.ok(all(container).some((node) => node.textContent === "Ritratti riparati: 2. Non trovati: 1."));
});

test("DG-5c: the sheet's Salva and the adoption keep the portrait in the Raccolta; the Dock's list does not keep it in the campaign", () => {
  const modal = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");
  assert.match(modal, /model\.portrait = await sharedPortrait\(model\.portrait, model\.name\)\.catch\(\(\) => model\.portrait\)/);
  const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  assert.match(background, /shareMonsterPortraits\(createMonsterModelStore\(\)\)/);
  const service = readFileSync(new URL("../src/monsterModelService.js", import.meta.url), "utf8");
  assert.doesNotMatch(service, /portraitAddress/);
  assert.match(service, /monsterModelServiceEntry\(model, model\.portrait \|\| ""\)/);
});
