// DG-4 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D7 (a)): a monster's model, one per monster in the GM's library,
// common to every campaign, found by its reference (monster.ref: "Goblin|MM" for 5eTools, "Nome|testo" for a pasted
// stat block). It holds the playable stat block (monsterStatblockShareCore.js's fields), the portrait and where it came
// from; the original text stays in monster-statblocks, under the same reference. Pure.
// DG4-D3 (a): only a monster's card with a reference makes a model; a card filled by hand, without an import, does not.
import { ID } from "./constants.js";
import { isMonsterProfileCard } from "./monsterProfileCore.js";
import { normalizedItemName } from "./factionRegistryCore.js";
import { monsterStatblockOf } from "./monsterStatblockShareCore.js";
import { monsterStatblockTextKey } from "./monsterStatblockTextCore.js";

export const MONSTER_MODEL_VERSION = 1;
export const MONSTER_MODEL_ORIGINS = Object.freeze(["adopted", "import"]);
// A card of the Monster Manual's largest monsters, with its quick actions, stays far below this.
export const MAX_MONSTER_MODEL_RECORD = 256 * 1024;
const MAX_NAME = 80;
const MAX_PORTRAIT = 2048;
// DG4-D6 (a): the other names a model answers to, those of the tokens it came from or was saved from for everyone.
const MAX_NAMES = 20;

// The names, as the registry compares them (normalizedItemName), without the model's own.
function namesOf(values, own) {
  const ownName = normalizedItemName(own);
  return [...new Set((Array.isArray(values) ? values : []).map((value) => normalizedItemName(value).slice(0, MAX_NAME)))]
    .filter((value) => value && value !== ownName).slice(0, MAX_NAMES);
}

export const monsterModelKey = (ref) => monsterStatblockTextKey(ref);

// The book of a 5eTools reference ("Goblin|MM" → "MM"); "" for a pasted one ("Nome|testo").
export function monsterModelBook(ref = "", source = "") {
  if (source !== "5etools") return "";
  const book = String(ref).split("|")[1] || "";
  return /^[A-Za-z0-9-]{1,40}$/.test(book.trim()) ? book.trim().toUpperCase() : "";
}

const portraitOf = (value) => {
  const url = typeof value === "string" ? value.trim() : "";
  return url && url.length <= MAX_PORTRAIT && !url.startsWith("data:") ? url : "";
};

// The model of a monster's card: { version, key, ref, name, names, book, source, card, portrait, edited, origin,
// updatedAt }, or null (not a monster's card, no reference, too large). `name` (a token's) and `names` join the names.
export function monsterModelFromCard({ name = "", names = [], card = null, portrait = "", origin = "adopted", updatedAt = 0 } = {}, now = Date.now()) {
  if (!isMonsterProfileCard(card)) return null;
  const ref = String(card.monster?.ref || "").trim();
  const key = monsterModelKey(ref);
  if (!key) return null;
  const source = String(card.monster?.source || "manual");
  const statblock = monsterStatblockOf(card);
  const model = {
    version: MONSTER_MODEL_VERSION, key, ref: ref.slice(0, 120),
    // The monster's name is the reference's (a token's may be «Goblin 2», or a character's under a transformation).
    name: String(ref.split("|")[0] || name || "").trim().slice(0, MAX_NAME),
    names: [],
    book: monsterModelBook(ref, source), source, card: statblock, portrait: portraitOf(portrait), edited: false,
    origin: MONSTER_MODEL_ORIGINS.includes(origin) ? origin : "adopted",
    updatedAt: Number(updatedAt) > 0 ? Number(updatedAt) : now,
  };
  model.names = namesOf([...(Array.isArray(names) ? names : []), name], model.name);
  return JSON.stringify(model).length <= MAX_MONSTER_MODEL_RECORD ? model : null;
}

export function isMonsterModel(record) {
  return !!record && typeof record === "object" && record.version === MONSTER_MODEL_VERSION && typeof record.key === "string" && !!record.key
    && typeof record.ref === "string" && !!record.card && typeof record.card === "object" && !Array.isArray(record.card);
}

// The monsters to adopt (DG-4a): from the registry's entries ({ key: { name, profile, updatedAt } }, keys "asset:<url>"
// and the name) and from the scene's tokens ({ name, card, portrait, attitude }), the newest card for each reference,
// the portrait of any of them when the newest has none. A reference the library already has (`known`) is left as it is:
// the adoption never covers a model. Never a character's card.
export function monsterModelsToAdopt({ registry = {}, tokens = [], known = new Set() } = {}, now = Date.now()) {
  const candidates = [];
  const entries = Object.entries(registry && typeof registry === "object" ? registry : {})
    .filter(([, entry]) => entry && typeof entry === "object" && entry.deleted !== true);
  // The same card under its image's key and its name's: the image's key gives the portrait.
  const sameCard = (entry) => `${String(entry.name || "").trim().toLowerCase()}|${Number(entry.updatedAt) || 0}`;
  const assetOf = new Map(entries.filter(([key]) => key.startsWith("asset:")).map(([key, entry]) => [sameCard(entry), key.slice("asset:".length)]));
  for (const [, entry] of entries) {
    const card = entry.profile && typeof entry.profile === "object" ? entry.profile : null;
    candidates.push({ name: entry.name, card, portrait: assetOf.get(sameCard(entry)) || "", updatedAt: Number(entry.updatedAt) || 0 });
  }
  for (const token of Array.isArray(tokens) ? tokens : []) {
    if (String(token?.attitude || "").trim().toLowerCase() === "pc") continue;
    candidates.push({ name: token?.name, card: token?.card, portrait: token?.portrait || "", updatedAt: Number(token?.card?.updatedAt) || 0 });
  }
  const chosen = new Map();
  const portraits = new Map();
  const names = new Map();
  for (const candidate of candidates) {
    const model = monsterModelFromCard({ ...candidate, origin: "adopted" }, now);
    if (!model || known.has(model.key) || model.key.startsWith("sc-")) continue;
    if (model.portrait && !portraits.has(model.key)) portraits.set(model.key, model.portrait);
    names.set(model.key, [...(names.get(model.key) || []), ...model.names]);
    const current = chosen.get(model.key);
    if (!current || model.updatedAt > current.updatedAt) chosen.set(model.key, model);
  }
  return [...chosen.values()].map((model) => ({ ...model, portrait: model.portrait || portraits.get(model.key) || "",
    names: namesOf(names.get(model.key), model.name) }));
}

// DG-4b: the centre's list, by name (then book), with the models whose name or book holds every word of the query
// (case and accents aside).
export function monsterModelSearch(models = [], query = "") {
  const plain = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = plain(query).split(/\s+/).filter(Boolean);
  return (Array.isArray(models) ? models : []).filter(isMonsterModel)
    .filter((model) => words.every((word) => plain(`${model.name} ${model.book}`).includes(word)))
    .sort((left, right) => left.name.localeCompare(right.name, "it") || left.book.localeCompare(right.book));
}

// The row's small line: "MM · dal tavolo", "testo incollato · importato", "… · modificata".
export function monsterModelFacts(model) {
  return [
    model?.book || (model?.source === "5etools" ? "5eTools" : "testo incollato"),
    model?.origin === "import" ? "importato" : "dal tavolo",
    model?.edited ? "modificata" : "",
  ].filter(Boolean).join(" · ");
}

// The initials shown without a portrait: "Goblin" → "GO", "Strahd von Zarovich" → "SV".
export function monsterModelInitials(name = "") {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return (words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[1][0]}`).toUpperCase();
}

// DG-4b, DG4-D5 (a): the sheet's editor opened on a model, without a token (initiative-card-modal.html?model=<ref>).
export const MONSTER_MODEL_EDITOR_ID = `${ID}/monster-model-editor`;
export const MONSTER_MODEL_NEW = "new";

export function monsterModelEditorUrl(ref = "") {
  return `/initiative-card-modal.html?model=${encodeURIComponent(String(ref || "").trim() || MONSTER_MODEL_NEW)}`;
}

// The model the editor's Salva writes: { model, other, error }. `card` is the editor's card (mergeInitiativeCardFields);
// an import applied since the opening makes the model the import's, a save without one is a correction («modificata»).
// `other`: the card is now another monster's (a block of another monster imported over it), a model of its own.
export function monsterModelAfterSave({ previous = null, card = null, portrait = "", importApplied = false, changed = false, name = "" } = {}, now = Date.now()) {
  const model = monsterModelFromCard({
    card,
    // DG4-D6 (a): the names it had, with the token's it is saved from.
    name,
    names: previous && previous.key === monsterModelKey(card?.monster?.ref) ? previous.names : [],
    portrait: portrait || previous?.portrait || "",
    origin: importApplied || !previous ? "import" : previous.origin,
    updatedAt: now,
  }, now);
  if (!model) return { model: null, other: false, error: "Importa un mostro (5eTools, file, testo o JSON) prima di salvare." };
  const other = !!previous && previous.key !== model.key;
  model.edited = importApplied || other || !previous ? false : previous.edited === true || changed === true;
  return { model, other, error: "" };
}

// DG-4c, DG4-D1 (a): «Salva per tutti» gives the stat block to the scene's other tokens of the same monster (the same
// reference), never a character's; tokens of other scenes keep their copy (DG4-D2). 19/12: to its namesakes without a
// card too, «(2) Goblin» as «Goblin»: they are the same monster not filled in yet. One with another monster's card keeps it.
export function monsterModelTokenTargets(items = [], sourceId = "", card = null) {
  const key = monsterModelKey(card?.monster?.ref);
  if (!key || !isMonsterProfileCard(card)) return [];
  const meta = `${ID}/meta`;
  const list = Array.isArray(items) ? items : [];
  const source = list.find((item) => item?.id === sourceId);
  // An explicit library monster never shares by its name (LA-38).
  const name = source && source.metadata?.[meta]?.assetMonster !== true ? normalizedItemName(source) : "";
  const unfilledNamesake = (item) => !!name && !monsterModelTokenHasCard(item) && item.layer === "CHARACTER" && !item.attachedTo
    && item.metadata?.[meta]?.assetMonster !== true && normalizedItemName(item) === name;
  return list.filter((item) => item?.id && item.id !== sourceId
    && String(item.metadata?.[meta]?.attitude || "").trim().toLowerCase() !== "pc"
    && !item.metadata?.[meta]?.linkedMonster && !item.metadata?.[meta]?.sceneClone
    && (monsterModelKey(item.metadata?.[meta]?.initiativeCard?.monster?.ref) === key || unfilledNamesake(item)));
}

export function monsterModelTokenHasCard(item) {
  const card = item?.metadata?.[`${ID}/meta`]?.initiativeCard;
  return !!card && typeof card === "object";
}

// Whether the editor's card makes «Solo questo token / Salva per tutti»: a monster's card with a reference.
export function monsterModelSaveChoice(monsterProfile) {
  return !!monsterModelKey(monsterProfile?.ref);
}

// DG-4d, DG4-D6 (a): the models by the names a token may have (the model's own and its other names, as the registry
// compares them), the newest winning a name two share; and by reference, for DG4-D7 (a).
export function monsterModelIndex(models = []) {
  const byName = new Map();
  const byKey = new Map();
  for (const model of (Array.isArray(models) ? models : []).filter(isMonsterModel)) {
    byKey.set(model.key, model);
    if (model.sheetVersion) continue; // Only an explicit link can adopt this model.
    for (const name of [normalizedItemName(model.name), ...(Array.isArray(model.names) ? model.names : [])]) {
      if (!name) continue;
      const current = byName.get(name);
      if (!current || Number(model.updatedAt) > Number(current.updatedAt)) byName.set(name, model);
    }
  }
  return { byName, byKey };
}

// The model a token without a card takes (by its name), never a character's.
export function monsterModelForItem(index, item) {
  if (!index?.byName || String(item?.metadata?.[`${ID}/meta`]?.attitude || "").trim().toLowerCase() === "pc") return null;
  return index.byName.get(normalizedItemName(item)) || null;
}

export function monsterModelHasRef(index, ref) {
  const key = monsterModelKey(ref);
  return !!key && !!index?.byKey?.has(key);
}

// DG-4d: the registry's entry a token's hydration reads, with the library (DG4-D2, DG4-D6 and DG4-D7, all (a)).
// - A token with a card keeps it: a monster's entry whose model the library has is ignored ("ignored").
// - A token without a card takes the model of its name, or the model of the monster's entry it finds ("model").
// - Otherwise the registry's entry as it is ("registry"). `entryIsMonster`: a monster's card, not a character's.
export function monsterModelRegistryEntry({ index = null, item = null, entry = null, hasTokenCard = false, entryIsMonster = false } = {}) {
  if (!index?.byName || !index?.byKey) return { entry, source: "registry" };
  const profile = entry?.profile && typeof entry.profile === "object" ? entry.profile : entry;
  const entryModel = entryIsMonster ? index.byKey.get(monsterModelKey(profile?.monster?.ref)) || null : null;
  if (hasTokenCard) return entryModel ? { entry: null, source: "ignored" } : { entry, source: "registry" };
  const model = monsterModelForItem(index, item) || entryModel;
  if (!model) return { entry, source: "registry" };
  return { entry: { name: String(item?.name || ""), profile: structuredClone(model.card), updatedAt: Number(model.updatedAt) || 0 }, source: "model" };
}

// DG-5 (DG-D8 (a)): the tokens «Assegna» brings a model to: the selected creatures (CHARACTER, not attached), never a
// character's token.
export function monsterModelAssignTargets(items = [], selection = []) {
  const wanted = new Set((Array.isArray(selection) ? selection : []).map(String));
  return (Array.isArray(items) ? items : []).filter((item) => wanted.has(String(item?.id))
    && item.layer === "CHARACTER" && !item.attachedTo
    && String(item.metadata?.[`${ID}/meta`]?.attitude || "").trim().toLowerCase() !== "pc");
}

// DG5-D3 (a): where «Posa» puts a token: the cell at the middle of the view (`center`, a cell's centre), else the
// nearest free one around it, ring by ring. A cell is taken when a creature's position is in it.
export function monsterModelPlacementSpot(center = { x: 0, y: 0 }, dpi = 150, occupied = [], maxRing = 8) {
  const size = Number(dpi) > 0 ? Number(dpi) : 150;
  const taken = (spot) => (Array.isArray(occupied) ? occupied : [])
    .some((point) => Math.abs(Number(point?.x) - spot.x) < size / 2 && Math.abs(Number(point?.y) - spot.y) < size / 2);
  for (let ring = 0; ring <= maxRing; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const spot = { x: center.x + dx * size, y: center.y + dy * size };
        if (!taken(spot)) return spot;
      }
    }
  }
  return { x: center.x, y: center.y };
}

// DG-5b of the VTT (contract 1.31): a model as the Dock's list shows it (MonsterEntry), and an outcome of
// monsterModelPlacement.js as the service answers it (MonsterPlaced).
export function monsterModelServiceEntry(model, portrait = "") {
  const entry = { key: String(model?.key || ""), name: String(model?.name || ""), book: monsterModelFacts(model).split(" · ")[0] };
  if (typeof portrait === "string" && portrait) entry.portrait = portrait;
  return entry;
}

export function monsterModelServiceAnswer(outcome) {
  return { text: String(outcome?.text || ""), tone: outcome?.tone === "error" ? "error" : "success" };
}
