import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fiveToolsCopyFacts, fiveToolsCopyLine, mountFiveToolsCopyPanel, repoOfInput } from "../src/fiveToolsCopyPanel.js";

// DG-3 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D5 (b)): the copy of 5eTools of the VTT's server is managed from
// Dati → Fonti: its line, its facts, the source written here, «Aggiorna ora». It was the VTT portal's line.
const copy = { dataVersion: "01b77a4f43acd1de", imagesVersion: "3eebc33c11495623", updatedAt: "2026-12-11T09:29:32.627Z", files: 8446, bytes: 1400000000, books: ["CoS", "MM"] };
const source = { data: "o/src", images: "o/img", branch: "main" };
const state = (extra = {}) => ({ source: null, scope: "all", copy: null, checkedAt: null, error: null, running: false, progress: null, ...extra });

test("the line and the facts of the copy", () => {
  assert.equal(fiveToolsCopyLine(state()), "Da impostare");
  assert.equal(fiveToolsCopyLine(state({ source })), "Nessuna copia");
  assert.equal(fiveToolsCopyLine(state({ source, running: true })), "Controllo…");
  assert.equal(fiveToolsCopyLine(state({ source, running: true, progress: { done: 12, total: 8446, bytes: 1 } })), "Aggiornamento… 12/8446");
  assert.equal(fiveToolsCopyLine(state({ source, copy })), "Copia del 11/12/2026");
  assert.equal(fiveToolsCopyLine(state({ source, copy, error: "GitHub non risponde." })), "Copia del 11/12/2026, ultimo controllo non riuscito");
  assert.equal(fiveToolsCopyLine(state({ source, error: "GitHub non risponde." })), "Copia non riuscita");
  assert.deepEqual(fiveToolsCopyFacts(state({ source, scope: "books", copy })), ["Fonte: o/src · o/img", "Versione 01b77a4 · 3eebc33", "8446 file, 1335 MB", "Solo i libri aggiunti: CoS, MM"]);
  assert.equal(fiveToolsCopyFacts(state({ source, scope: "books", copy: { ...copy, books: [] } }))[3], "Solo i libri aggiunti, per ora nessuno");
  // Which books the copy keeps is always said: a home server keeping only the books added shows it at once.
  assert.equal(fiveToolsCopyFacts(state({ source, copy }))[3], "Tutti i libri");
});

test("a repository as the GM writes it", () => {
  assert.equal(repoOfInput(" 5etools-mirror-3/5etools-src "), "5etools-mirror-3/5etools-src");
  assert.equal(repoOfInput("https://github.com/5etools-mirror-3/5etools-img.git"), "5etools-mirror-3/5etools-img");
  assert.equal(repoOfInput("https://github.com/o/n/"), "o/n");
  for (const bad of ["", "o", "o/n/x", "../n", "o/..", "https://example.com/o/n"]) assert.equal(repoOfInput(bad), null, bad);
});

function fakeCard() {
  const element = (extra = {}) => ({
    hidden: false, disabled: false, value: "", textContent: "", dataset: {}, children: [],
    replaceChildren(...nodes) { this.children = nodes; }, addEventListener() {}, removeEventListener() {}, ...extra,
  });
  const buttons = ["edit", "update", "cancel", "save"].map((name) => element({ dataset: { action: `fivetools-copy-${name}` } }));
  const parts = {
    "[data-fivetools-copy-line]": element(), "[data-fivetools-copy-facts]": element(), "[data-fivetools-copy-error]": element(),
    "[data-fivetools-copy-form]": element(), "[data-fivetools-copy-actions]": element(),
    '[data-fivetools-copy-input="data"]': element(), '[data-fivetools-copy-input="images"]': element(),
    '[data-fivetools-copy-input="scope"]': element({ value: "all" }),
  };
  let onClick = null;
  const card = element({
    hidden: true,
    ownerDocument: { createElement: () => element() },
    querySelector: (selector) => parts[selector] ?? null,
    querySelectorAll: () => buttons,
    addEventListener: (type, listener) => { if (type === "click") onClick = listener; },
  });
  return {
    card, parts, buttons,
    root: { querySelector: (selector) => (selector === "[data-fivetools-copy-card]" ? card : null) },
    click: (action) => onClick?.({ target: { closest: () => ({ dataset: { action: `fivetools-copy-${action}` } }) } }),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("the card: hidden without the copy; the source written; the server's reasons said; the progress followed", async () => {
  const none = fakeCard();
  await mountFiveToolsCopyPanel(none.root, { manager: { state: async () => null } }).refresh();
  assert.equal(none.card.hidden, true);
  assert.equal(mountFiveToolsCopyPanel(none.root, {}).dispose(), undefined);

  const page = fakeCard();
  let now = state();
  const sources = [];
  const scheduled = [];
  const manager = {
    state: async () => now,
    update: async () => { throw new Error("scrivi prima da dove copiare 5eTools"); },
    setSource: async (value) => { sources.push(value); now = state({ source, running: true }); return now; },
  };
  const panel = mountFiveToolsCopyPanel(page.root, { manager, timers: { setTimeout: (fn) => { scheduled.push(fn); return scheduled.length; }, clearTimeout() {} } });
  await panel.refresh();
  assert.equal(page.card.hidden, false);
  assert.equal(page.parts["[data-fivetools-copy-line]"].textContent, "Da impostare");
  // No source yet: the form is open.
  assert.deepEqual([page.parts["[data-fivetools-copy-form]"].hidden, page.parts["[data-fivetools-copy-actions]"].hidden], [false, true]);
  page.parts['[data-fivetools-copy-input="data"]'].value = "o/src";
  page.parts['[data-fivetools-copy-input="images"]'].value = "nessuno";
  assert.equal(await panel.save(), false);
  assert.equal(page.parts["[data-fivetools-copy-error]"].textContent, "Scrivi i due repository come proprietario/nome.");
  page.parts['[data-fivetools-copy-input="images"]'].value = "https://github.com/o/img";
  assert.equal(await panel.save(), true);
  assert.deepEqual(sources, [{ data: "o/src", images: "o/img", branch: "main", scope: "all" }]);
  assert.equal(page.parts["[data-fivetools-copy-line]"].textContent, "Controllo…");
  assert.deepEqual([page.parts["[data-fivetools-copy-form]"].hidden, page.parts["[data-fivetools-copy-actions]"].hidden], [true, false]);
  const update = page.buttons.find((button) => button.dataset.action === "fivetools-copy-update");
  assert.deepEqual([update.disabled, update.textContent], [true, "Aggiorno…"]);
  // While it runs, the state is read again.
  assert.equal(scheduled.length, 1);
  now = state({ source, copy, checkedAt: "2026-12-11T09:30:00.000Z" });
  scheduled[0]();
  await settle();
  assert.equal(page.parts["[data-fivetools-copy-line]"].textContent, "Copia del 11/12/2026");
  assert.deepEqual([update.disabled, update.textContent], [false, "Aggiorna ora"]);
  // «Aggiorna ora» refused: the server's reason, as a sentence.
  page.click("update");
  await settle();
  assert.equal(page.parts["[data-fivetools-copy-error]"].textContent, "Scrivi prima da dove copiare 5eTools.");
  assert.equal(page.parts["[data-fivetools-copy-error]"].hidden, false);
  // «Fonte…»: the form with the source written.
  page.click("edit");
  assert.equal(page.parts['[data-fivetools-copy-input="data"]'].value, "o/src");
  assert.equal(page.parts["[data-fivetools-copy-form]"].hidden, false);
  page.click("cancel");
  assert.equal(page.parts["[data-fivetools-copy-form]"].hidden, true);
  // «Libri»: the form shows the copy's scope, and the one chosen goes with the source.
  now = state({ source, scope: "books", copy: { ...copy, books: [] } });
  await panel.refresh();
  page.click("edit");
  assert.equal(page.parts['[data-fivetools-copy-input="scope"]'].value, "books");
  page.parts['[data-fivetools-copy-input="scope"]'].value = "all";
  assert.equal(await panel.save(), true);
  assert.deepEqual(sources.at(-1), { data: "o/src", images: "o/img", branch: "main", scope: "all" });
  panel.dispose();
});

test("the centre mounts the card where the platform has the copy; the VTT portal's line is gone from it", () => {
  const page = readFileSync(new URL("../data-center.html", import.meta.url), "utf8");
  assert.match(page, /<article class="option-card compact-card" data-fivetools-copy-card hidden>/);
  for (const action of ["fivetools-copy-edit", "fivetools-copy-update", "fivetools-copy-cancel", "fivetools-copy-save"]) assert.ok(page.includes(`data-action="${action}"`), action);
  assert.match(page, /<select id="fiveToolsCopyScope" data-fivetools-copy-input="scope">\s*<option value="all">Tutti<\/option>\s*<option value="books">Solo quelli aggiunti<\/option>/);
  const script = readFileSync(new URL("../src/data-center.js", import.meta.url), "utf8");
  assert.match(script, /const copyManager = fiveToolsCopyManager\(\);\n\s+if \(copyManager\) \{/);
  for (const platform of ["obr", "vtt"]) {
    assert.match(readFileSync(new URL(`../src/platform/${platform}/index.js`, import.meta.url), "utf8"), /export function fiveToolsCopyManager\(\)/, platform);
  }
});

test("a new copy (the first, an update) is said to the page, which reads it again; the same copy is not", async () => {
  const page = fakeCard();
  let now = state({ source });
  const said = [];
  const panel = mountFiveToolsCopyPanel(page.root, {
    manager: { state: async () => now, update: async () => now, setSource: async () => now },
    timers: { setTimeout: () => 0, clearTimeout() {} }, onCopyChanged: (value) => said.push(value.copy?.dataVersion),
  });
  await panel.refresh();
  await panel.refresh();
  assert.deepEqual(said, []);
  now = state({ source, copy });
  await panel.refresh();
  await panel.refresh();
  now = state({ source, copy: { ...copy, dataVersion: "ffffffffffff" } });
  await panel.update();
  assert.deepEqual(said, [copy.dataVersion, "ffffffffffff"]);
  const { forgetFiveToolsSource, loadFiveToolsSource } = await import("../src/fiveToolsSource.js");
  const first = loadFiveToolsSource();
  assert.equal(loadFiveToolsSource(), first);
  forgetFiveToolsSource();
  assert.notEqual(loadFiveToolsSource(), first);
  panel.dispose();
});
