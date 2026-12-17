// Where the private sources of the manuals live (compendio delle regole, fase 2, decision D8): next to the GM's PDFs,
// never in the repository. TAKE_INITIATIVE_PRIVATE_DIR overrides the default folder.
//
//   <dir>/sorgenti/incantesimi/   the raw spell files the catalog generators read
//   <dir>/sorgenti/capacita/   the class-feature databases with every text, as they were before the split
//   <dir>/testi/<book>/incantesimi.json   { book, spells: { [spellId]: { description, higherLevels } } }
//   <dir>/testi/<book>/capacita.json   { book, features: { [featureId]: text }, tables?: { [featureId]: { [row]: text } } }:
//                                       the features whose text is not SRD, and the texts of their tables
//   <dir>/pacchetti/<book>.private-pack.json   what the GM imports in the encyclopedia (build-private-packs.mjs)
//
// The scripts and the tests that need a text read it from here; without the folder (a fresh clone, the CI) the tests
// that check the texts are skipped and everything else runs.
import fs from "node:fs";
import path from "node:path";

export const DEFAULT_PRIVATE_DIR = "L:/Dungeons & Dragons/Take Initiative";

export function privateDir(env = process.env) {
  return path.resolve(String(env.TAKE_INITIATIVE_PRIVATE_DIR || DEFAULT_PRIVATE_DIR));
}

export function hasPrivateDir(env = process.env) {
  return fs.existsSync(privateDir(env));
}

export function privateSourcePath(...parts) {
  return path.join(privateDir(), "sorgenti", ...parts);
}

export function privateSpellTextsPath(book) {
  return path.join(privateDir(), "testi", book, "incantesimi.json");
}

// The original PHB draft has the one spell already tracked under a legacy id, outside the 41 extras.
export function crusadersMantleText() {
  const file = privateSourcePath("incantesimi", "incantesimi_manualedelgiocatore_pagine_211_289_BOZZA.json");
  const entry = JSON.parse(fs.readFileSync(file, "utf8")).find((spell) => spell.nome === "Manto del Crociato");
  if (!entry?.descrizione) throw new Error("Manto del Crociato assente nella bozza del Manuale del Giocatore.");
  const description = entry.descrizione.trim().replace(/^"e\s+/u, "").replace("niuove", "muove").replace("inffigge", "infligge");
  return { description, higherLevels: "" };
}

// { [spellId]: { description, higherLevels } } of a book, or null without the private folder or the file. Read once
// per process; writePrivateSpellTexts refreshes it.
const spellTextsByBook = new Map();

export function readPrivateSpellTexts(book) {
  if (spellTextsByBook.has(book)) return spellTextsByBook.get(book);
  const file = privateSpellTextsPath(book);
  const texts = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).spells || {} : null;
  spellTextsByBook.set(book, texts);
  return texts;
}

export function privateFeatureTextsPath(book) {
  return path.join(privateDir(), "testi", book, "capacita.json");
}

// { [featureId]: text } of a book's class features that are not SRD text, or null without the file. Read once per
// process, like the spells'.
const featureTextsByBook = new Map();

function readFeatureFile(book) {
  const file = privateFeatureTextsPath(book);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

export function readPrivateFeatureTexts(book) {
  if (featureTextsByBook.has(book)) return featureTextsByBook.get(book);
  const texts = readFeatureFile(book)?.features || null;
  featureTextsByBook.set(book, texts);
  return texts;
}

// { [featureId]: { [row]: text } }: the tables of a book's features (the Wild Magic Surge's d100), or null.
export function readPrivateFeatureTables(book) {
  const tables = readFeatureFile(book)?.tables;
  return tables && Object.keys(tables).length ? tables : null;
}

export function writePrivateFeatureTexts(book, features, tables = readFeatureFile(book)?.tables || null) {
  const file = privateFeatureTextsPath(book);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(features).sort(([left], [right]) => left.localeCompare(right)));
  fs.writeFileSync(file, `${JSON.stringify({ book, features: sorted, ...(tables ? { tables } : {}) }, null, 2)}\n`, "utf8");
  featureTextsByBook.set(book, sorted);
  return file;
}

// The rules of a book: its outline (written by hand, in sorgenti/regole/, next to the text pdftotext extracted) and
// what generate-private-rules.mjs builds from them ({ book, rules: { topics, entries } }).
export function privateRulesOutlinePath(book) {
  return path.join(privateDir(), "sorgenti", "regole", `${book}-indice.json`);
}

export function privateRulesPath(book) {
  return path.join(privateDir(), "testi", book, "regole.json");
}

export function readPrivateRules(book) {
  const file = privateRulesPath(book);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).rules || null : null;
}

// Writes the texts of a book's spells, sorted by id, for build-private-packs.mjs.
export function writePrivateSpellTexts(book, spells) {
  const file = privateSpellTextsPath(book);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(spells).sort(([left], [right]) => left.localeCompare(right)));
  fs.writeFileSync(file, `${JSON.stringify({ book, spells: sorted }, null, 2)}\n`, "utf8");
  spellTextsByBook.set(book, sorted);
  return file;
}
