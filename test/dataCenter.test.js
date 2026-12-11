import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { readFileSync } from "node:fs";

// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the centre «Dati». The archive of the actors, the library, the
// addresses of 5eTools and the transfer of the data leave the Options for it; the books of 5eTools are there too.
mock.module("@owlbear-rodeo/sdk", {
  defaultExport: {
    onReady() {},
    viewport: { getHeight: async () => 900, getWidth: async () => 1600 },
    action: { getWidth: async () => 340 },
    popover: { open: async () => {}, close: async () => {}, getWidth: async () => 600, getHeight: async () => 700 },
    broadcast: { sendMessage: async () => {}, onMessage: () => () => {} },
    player: { getRole: async () => "GM" },
    tool: { create: async () => {}, remove: async () => {} },
  },
});
const { DATA_CENTER_SECTIONS, dataCenterUrl } = await import("../src/dataCenterPopover.js");
const { invalidFiveToolsMirrorFields, mountFiveToolsMirrorPanel } = await import("../src/fiveToolsMirrorPanel.js");
const page = readFileSync(new URL("../data-center.html", import.meta.url), "utf8");
const options = readFileSync(new URL("../options-modal.html", import.meta.url), "utf8");

test("the centre's page: a tab and a section for each section it has, and the fields its components read", () => {
  for (const section of ["fonti", "manuali", "bestiari", "mostri", "personaggi", "trasferimento"]) {
    assert.ok(DATA_CENTER_SECTIONS.includes(section), section);
    assert.match(page, new RegExp(`data-section-tab="${section}"`));
    assert.match(page, new RegExp(`data-section="${section}"`));
  }
  for (const field of ["data-actor-archive-enabled", "data-actor-archive-url", "data-actor-archive-key", 'data-action="actor-archive-save"',
    "data-actor-archive-status", 'data-action="actor-archive-export"', "data-actor-archive-file", 'data-action="actor-archive-realign"',
    "data-actor-archive-duplicates", "data-content-library-enabled", "data-content-library-card", "data-books", "data-packs",
    'data-action="export-campaign-data"', "data-campaign-import-file", 'data-fivetools-mirror="fiveToolsArchive"']) {
    assert.ok(page.includes(field), field);
  }
  assert.equal(dataCenterUrl("bestiari"), "/data-center.html?sezione=bestiari");
  assert.equal(dataCenterUrl("altro"), "/data-center.html");
  assert.match(readFileSync(new URL("../vite.config.js", import.meta.url), "utf8"), /dataCenter: path\.resolve\(process\.cwd\(\), "data-center\.html"\)/);
});

test("the Options keep a row «Dati» in place of what moved", () => {
  assert.match(options, /data-action="open-data-center"/);
  for (const moved of ["data-actor-archive", "data-content-library", "fiveToolsArchiveInput", "data-campaign-import", "export-campaign-data"]) {
    assert.ok(!options.includes(moved), moved);
  }
  const script = readFileSync(new URL("../src/options-modal.js", import.meta.url), "utf8");
  for (const moved of ["mountActorArchivePanel", "mountContentLibraryPanel", "testFiveToolsArchive", "exportCampaignDataFile"]) {
    assert.ok(!script.includes(moved), moved);
  }
});

test("the Enciclopedia's «Manuali» opens the centre on Manuali; its Pacchetti panel is gone", () => {
  const html = readFileSync(new URL("../reference-modal.html", import.meta.url), "utf8");
  assert.match(html, /<button id="manuals"[^>]*>Manuali<\/button>/);
  assert.ok(!html.includes('id="packs"'));
  const script = readFileSync(new URL("../src/reference-modal.js", import.meta.url), "utf8");
  assert.match(script, /openDataCenter\(\{ section: "manuali" \}\)/);
  for (const moved of ["renderPacks", "importPacks", "setPacksOpen"]) assert.ok(!script.includes(moved), moved);
});

test("Manuali: a pack imported or removed is said to the Enciclopedia", async () => {
  const { mountPrivatePackPanel } = await import("../src/privatePackPanel.js");
  const said = [];
  const list = [{ id: "phb", title: "Manuale", badge: "PHB", persisted: true }];
  const store = { list: async () => list, all: async () => [], remove: async (id) => { list.splice(list.findIndex((p) => p.id === id), 1); } };
  const children = [];
  const fakeDoc = { createElement: () => ({ dataset: {}, append() {}, addEventListener() {}, setAttribute() {} }) };
  const container = { replaceChildren: (...nodes) => { children.splice(0, children.length, ...nodes); } };
  const panel = mountPrivatePackPanel(container, { store, documentRef: fakeDoc, notifyChanged: () => said.push("changed"), rulesCatalog: async () => ({}) });
  await panel.refresh();
  await panel.removePack(list[0]);
  assert.deepEqual(said, ["changed"]);
  assert.equal(list.length, 0);
});

test("«Dati» opens from the Options, no longer from the tools' column (DG-D1 revised on 11/12)", async () => {
  const source = readFileSync(new URL("../src/dataCenterTool.js", import.meta.url), "utf8");
  assert.match(source, /if \(role !== "GM"\) return false;/);
  assert.match(source, /export async function removeDataCenterTool\(\)/);
  const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  assert.match(background, /await removeDataCenterTool\(\)/);
  assert.doesNotMatch(background, /mountDataCenterTool\(\)/);
  const options = readFileSync(new URL("../options-modal.html", import.meta.url), "utf8");
  assert.match(options, /data-action="open-data-center">Apri «Dati»</);
});

function fakeRoot() {
  const node = (extra = {}) => ({ value: "", checked: false, textContent: "", dataset: {}, ...extra });
  const nodes = {
    "[data-fivetools-mirror='fiveToolsArchive']": node(),
    "[data-fivetools-mirror='fiveToolsImages']": node(),
    "[data-fivetools-mirror='fiveTools2024']": node(),
    "[data-fivetools-archive-status]": node(),
    "[data-fivetools-images-status]": node(),
    "[data-fivetools-mirror-status]": node(),
  };
  let onClick = null;
  return {
    nodes,
    querySelector: (selector) => nodes[selector] ?? null,
    addEventListener: (type, listener) => { if (type === "click") onClick = listener; },
    removeEventListener: () => { onClick = null; },
    click: (action) => onClick?.({ target: { closest: () => ({ dataset: { action } }) } }),
  };
}

test("Fonti: the addresses are this browser's options, read and saved here; a bad one stops the save and is said", async () => {
  assert.deepEqual(invalidFiveToolsMirrorFields({ fiveToolsArchive: "http://example.com/data/", fiveToolsImages: "" }), ["Archivio 5eTools"]);
  assert.deepEqual(invalidFiveToolsMirrorFields({ fiveToolsArchive: "", fiveToolsImages: "" }), []);
  const written = [];
  const store = {
    readPersisted: () => ({ tools: { fiveToolsArchive: "https://a.example/data/", fiveToolsImages: "", fiveTools2024: true } }),
    write: async (patch) => { written.push(patch); },
  };
  const root = fakeRoot();
  const panel = mountFiveToolsMirrorPanel(root, { store, loadSource: async () => null });
  assert.equal(root.nodes["[data-fivetools-mirror='fiveToolsArchive']"].value, "https://a.example/data/");
  assert.equal(root.nodes["[data-fivetools-mirror='fiveTools2024']"].checked, true);
  root.nodes["[data-fivetools-mirror='fiveToolsImages']"].value = "https://user:pw@img.example/";
  assert.equal(await panel.save(), false);
  assert.match(root.nodes["[data-fivetools-mirror-status]"].textContent, /«Immagini 5eTools»/);
  assert.deepEqual(written, []);
  root.nodes["[data-fivetools-mirror='fiveToolsImages']"].value = " https://img.example/ ";
  root.nodes["[data-fivetools-mirror='fiveTools2024']"].checked = false;
  assert.equal(await panel.save(), true);
  assert.deepEqual(written, [{ tools: { fiveToolsArchive: "https://a.example/data/", fiveToolsImages: "https://img.example/", fiveTools2024: false } }]);
  panel.dispose();
});
