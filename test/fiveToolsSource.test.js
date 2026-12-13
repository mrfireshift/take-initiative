// ET-3 of the VTT (its docs/STUDIO_5ETOOLS_LOCALE.md, contract 1.23, ET-D7 (a)): the VTT's copy of 5eTools comes before
// the addresses of the options; on Owlbear, outside a host and in a window without the copy, the options hold.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as platform from "#platform";
import { CONTRACT_MAJOR } from "../src/platform/vtt/hostContractCore.js";
import {
  fiveToolsArchiveIndexUrl, fiveToolsSourceLabel, fiveToolsSourceOf, fiveToolsTokenUrl, normalizeFiveToolsArchiveBase, normalizeFiveToolsImagesBase,
} from "../src/fiveToolsArchiveCore.js";

const COPY = {
  data: "https://vtt.example/5etools/0123456789abcdef0123456789abcdef/data/",
  images: "https://vtt.example/5etools/0123456789abcdef0123456789abcdef/img/",
  version: "a1b2c3d", updatedAt: "2026-12-11T10:00:00.000Z",
};

function withGlobal(name, value, work) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, name);
  const previous = globalThis[name];
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const restore = () => {
    if (had) Object.defineProperty(globalThis, name, { value: previous, configurable: true, writable: true });
    else delete globalThis[name];
  };
  try {
    const result = work();
    if (result && typeof result.then === "function") return result.finally(restore);
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

test("the copy's bases are Take Initiative's: the index and a token read from them", () => {
  const source = fiveToolsSourceOf(COPY);
  assert.deepEqual(source, COPY);
  assert.equal(fiveToolsArchiveIndexUrl(source.data), `${COPY.data}bestiary/index.json`);
  assert.equal(fiveToolsTokenUrl(source.images, "bestiary/tokens/MM/Goblin.webp"), `${COPY.images}bestiary/tokens/MM/Goblin.webp`);
  assert.equal(fiveToolsSourceOf(null), null);
  assert.equal(fiveToolsSourceOf({ data: COPY.data }), null);
  assert.equal(fiveToolsSourceOf({ ...COPY, images: "ftp://x/" }), null);
  assert.equal(fiveToolsSourceOf({ ...COPY, data: "https://user:pw@vtt.example/data/" }), null);
});

test("http only for a local server or the page's own server", () => {
  const lan = "http://192.168.1.20:5173/5etools/k/data/";
  assert.equal(normalizeFiveToolsArchiveBase(lan), "");
  assert.equal(normalizeFiveToolsArchiveBase("http://127.0.0.1:5173/5etools/k/data/"), "http://127.0.0.1:5173/5etools/k/data/");
  withGlobal("location", { origin: "http://192.168.1.20:5173" }, () => {
    assert.equal(normalizeFiveToolsArchiveBase(lan), lan);
    assert.equal(normalizeFiveToolsImagesBase("http://192.168.1.20:5173/5etools/k/img/"), "http://192.168.1.20:5173/5etools/k/img/");
    assert.equal(normalizeFiveToolsArchiveBase("http://192.168.1.21:5173/5etools/k/data/"), "");
  });
  withGlobal("location", { origin: "null" }, () => assert.equal(normalizeFiveToolsArchiveBase(lan), ""));
});

test("the options' line says the copy and its date", () => {
  assert.equal(fiveToolsSourceLabel(COPY), `Copia del VTT del ${new Date(COPY.updatedAt).toLocaleDateString("it-IT")}`);
  assert.equal(fiveToolsSourceLabel({ updatedAt: "" }), "Copia del VTT");
});

test("outside a host there is no copy", async () => {
  assert.equal(await platform.fiveToolsSource(), null);
});

test("the VTT's layer: the host's copy from 1.23, checked; nothing before, without one, or when it fails", async () => {
  const vtt = await import("../src/platform/vtt/index.js");
  await withGlobal("window", { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.22`, sdk: {} } }, async () => {
    assert.equal(await vtt.fiveToolsSource(), null);
    globalThis.window.__tivttHost = { contractVersion: `${CONTRACT_MAJOR}.23`, sdk: {}, fiveTools: async () => COPY };
    assert.deepEqual(await vtt.fiveToolsSource(), COPY);
    globalThis.window.__tivttHost.fiveTools = async () => null;
    assert.equal(await vtt.fiveToolsSource(), null);
    globalThis.window.__tivttHost.fiveTools = async () => ({ data: "not an address", images: COPY.images });
    assert.equal(await vtt.fiveToolsSource(), null);
    globalThis.window.__tivttHost.fiveTools = async () => { throw new Error("gone"); };
    assert.equal(await vtt.fiveToolsSource(), null);
    globalThis.window.__tivttHost = { contractVersion: "2.0", sdk: {}, fiveTools: async () => COPY };
    assert.equal(await vtt.fiveToolsSource(), null);
  });
  const obr = await import("../src/platform/obr/index.js");
  assert.equal(await obr.fiveToolsSource(), null);
});

test("the pages' base: the copy's when there is one, else the options'", async () => {
  if (platform.platformName !== "vtt") {
    const { fiveToolsBase, loadFiveToolsSource } = await import("../src/fiveToolsSource.js");
    assert.equal(await loadFiveToolsSource(), null);
    assert.equal(fiveToolsBase("archive", "https://mirror.example/data/"), "https://mirror.example/data/");
    assert.equal(fiveToolsBase("images", ""), "");
    return;
  }
  await withGlobal("window", { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.23`, sdk: {}, fiveTools: async () => COPY } }, async () => {
    const { fiveToolsBase, fiveToolsSourceNow, loadFiveToolsSource } = await import(`../src/fiveToolsSource.js?vtt=${Date.now()}`);
    assert.equal(fiveToolsBase("archive", "https://mirror.example/data/"), "https://mirror.example/data/");
    await loadFiveToolsSource();
    assert.deepEqual(fiveToolsSourceNow(), COPY);
    assert.equal(fiveToolsBase("archive", "https://mirror.example/data/"), COPY.data);
    assert.equal(fiveToolsBase("images", "https://mirror.example/img/"), COPY.images);
  });
});

test("ET-4: the portrait's address: on Owlbear and outside a host as it is; in the VTT from 1.24 the host's, which may refuse", async () => {
  const obr = await import("../src/platform/obr/index.js");
  const copy = `${COPY.images}bestiary/tokens/MM/Goblin.webp`;
  assert.equal(await obr.portraitAddress(copy), copy);
  assert.equal(await platform.portraitAddress(copy), copy);
  const vtt = await import("../src/platform/vtt/index.js");
  await withGlobal("window", { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.23`, sdk: {} } }, async () => {
    assert.equal(await vtt.portraitAddress(copy), copy);
    const asked = [];
    globalThis.window.__tivttHost = { contractVersion: `${CONTRACT_MAJOR}.24`, sdk: {}, keepImage: async (url) => { asked.push(url); return `/files/${"a".repeat(64)}`; } };
    assert.equal(await vtt.portraitAddress(copy), `/files/${"a".repeat(64)}`);
    assert.deepEqual(asked, [copy]);
    globalThis.window.__tivttHost.keepImage = async () => { throw new Error("Il ritratto non è nella copia di 5eTools."); };
    await assert.rejects(vtt.portraitAddress(copy), /non è nella copia/);
  });
});

test("DG-3: the copy managed from the centre: in the VTT from 1.28 the host's three functions; on Owlbear and before, none", async () => {
  const obr = await import("../src/platform/obr/index.js");
  assert.equal(obr.fiveToolsCopyManager(), null);
  assert.equal(platform.fiveToolsCopyManager(), null);
  const vtt = await import("../src/platform/vtt/index.js");
  await withGlobal("window", { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.27`, sdk: {} } }, async () => {
    assert.equal(vtt.fiveToolsCopyManager(), null);
    const asked = [];
    const state = { source: null, running: false };
    globalThis.window.__tivttHost = {
      contractVersion: `${CONTRACT_MAJOR}.28`, sdk: {},
      fiveToolsState: async () => state, fiveToolsUpdate: async () => { asked.push("update"); return state; },
      fiveToolsSetSource: async (source) => { asked.push(source); return state; },
    };
    const manager = vtt.fiveToolsCopyManager();
    assert.equal(await manager.state(), state);
    await manager.update();
    await manager.setSource({ data: "o/src", images: "o/img" });
    assert.deepEqual(asked, ["update", { data: "o/src", images: "o/img" }]);
    delete globalThis.window.__tivttHost.fiveToolsSetSource;
    assert.equal(vtt.fiveToolsCopyManager(), null);
  });
});

test("the fallbacks after the copy: the options', then the copy's source on GitHub (VTT only)", async () => {
  const { fiveToolsGithubBases } = await import("../src/fiveToolsArchiveCore.js");
  assert.deepEqual(fiveToolsGithubBases({ data: "5etools-mirror-3/5etools-src", images: "5etools-mirror-3/5etools-img", branch: "main" }), {
    data: "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data/",
    images: "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/",
  });
  assert.equal(fiveToolsGithubBases({ data: "o/src", images: "o/img" }).data, "https://raw.githubusercontent.com/o/src/main/data/");
  for (const bad of [null, {}, { data: "o", images: "o/img" }, { data: "../x", images: "o/img" }, { data: "o/src", images: "o/img", branch: "../x" }]) {
    assert.equal(fiveToolsGithubBases(bad), null, JSON.stringify(bad));
  }
  if (platform.platformName !== "vtt") {
    // Owlbear: only the options (no address shipped, decision D1).
    const { fiveToolsFallbackBases, loadFiveToolsSource } = await import(`../src/fiveToolsSource.js?obr=${Date.now()}`);
    await loadFiveToolsSource();
    assert.deepEqual(fiveToolsFallbackBases("archive", ""), []);
    assert.deepEqual(fiveToolsFallbackBases("archive", "https://mirror.example/data/"), ["https://mirror.example/data/"]);
    return;
  }
  const state = { source: { data: "o/src", images: "o/img", branch: "main" }, scope: "books", copy: null, running: false };
  await withGlobal("window", { __tivttHost: {
    contractVersion: `${CONTRACT_MAJOR}.28`, sdk: {}, fiveTools: async () => COPY,
    fiveToolsState: async () => state, fiveToolsUpdate: async () => state, fiveToolsSetSource: async () => state,
  } }, async () => {
    const { fiveToolsFallbackBases, loadFiveToolsSource } = await import(`../src/fiveToolsSource.js?vtt-fallback=${Date.now()}`);
    assert.deepEqual(fiveToolsFallbackBases("archive", ""), [], "before the copy answered");
    await loadFiveToolsSource();
    assert.deepEqual(fiveToolsFallbackBases("archive", ""), ["https://raw.githubusercontent.com/o/src/main/data/"]);
    assert.deepEqual(fiveToolsFallbackBases("archive", "https://mirror.example/data/"), ["https://mirror.example/data/", "https://raw.githubusercontent.com/o/src/main/data/"]);
    assert.deepEqual(fiveToolsFallbackBases("images", ""), ["https://raw.githubusercontent.com/o/img/main/"]);
  });
});
