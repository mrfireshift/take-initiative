import { fiveToolsCollection, fiveToolsMonsterToStatblock, isFiveTools2024 } from "./fiveToolsMonsterCore.js";
import { modelVersion } from "./linkedMonsterModel.js";
import { monsterModelFromCard } from "./monsterModelCore.js";

const plain = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const oldPage = () => Error("Ricerca scaduta. Scegli di nuovo il mostro.");

export function createSheetSearch({loadModels, loadBooks, resolveModel, allow2024 = () => false}) {
  let index, epoch = 0, modern;
  function invalidate() { index = null; epoch++; }

  async function build(allow) {
    const [models,books] = await Promise.all([loadModels(),loadBooks()]);
    const {monsters,pool} = fiveToolsCollection(books,{allow2024:allow});
    const rows = [], byKey = new Map(), generation = crypto.randomUUID();
    function add(hit, source) {
      const row = {...hit,version:generation};
      const entry = {row,source,match:plain([hit.name,hit.book,hit.label].join(" "))};
      rows.push(entry);
      byKey.set(hit.key,entry);
    }
    for (const model of models) {
      if (model.archived) continue;
      const {id,version} = modelVersion(model);
      const label = model.key.startsWith("sc-") ? model.originRef ? "Variante" : "Manuale" : model.edited ? "Modificato" : "Dati";
      add({source:"model",key:id,name:model.name,book:model.book || "",label,portrait:model.portrait || ""},version);
    }
    for (const monster of monsters) {
      const key = "book:" + JSON.stringify([monster.name,monster.source]);
      const label = (monster._copy ? "Derivato" : "Originale") + (isFiveTools2024(monster) ? " 2024" : " 2014");
      add({source:"book",key,name:monster.name,book:monster.source,label,
        challenge:String(monster.cr?.cr ?? monster.cr ?? "")},monster);
    }
    rows.sort((a,b)=>a.row.name.localeCompare(b.row.name,"it") || a.row.book.localeCompare(b.row.book));
    return {rows,byKey,pool,generation,allow};
  }

  async function load() {
    const allow = allow2024() === true;
    if (modern !== allow) { modern = allow; invalidate(); }
    const start = epoch;
    const pending = index ??= build(allow);
    try {
      const result = await pending;
      return start === epoch && allow === (allow2024() === true) ? result : load();
    } catch (error) {
      if (index === pending) invalidate();
      throw error;
    }
  }

  async function searchSheets(query, cursor = null, limit = 80) {
    if (typeof query !== "string" || query.length > 200 || !Number.isInteger(limit) || limit < 1 || limit > 80) throw Error("Ricerca non valida.");
    const {rows,generation} = await load();
    const words = plain(query).trim().split(/\s+/).filter(Boolean);
    const matches = rows.filter(entry=>words.every(word=>entry.match.includes(word)));
    const offset = cursor == null ? 0 : Number(String(cursor).split(":")[1]);
    const token = n => generation + ":" + n + ":" + words.join(" ");
    if (cursor != null && (!Number.isSafeInteger(offset) || offset <= 0 || cursor !== token(offset))) throw oldPage();
    return {rows:matches.slice(offset,offset+limit).map(entry=>({...entry.row})),total:matches.length,
      next:offset+limit < matches.length ? token(offset+limit) : null};
  }

  async function resolveHit(hit) {
    const state = await load();
    const entry = state.byKey.get(hit?.key);
    if (!entry || entry.row.version !== hit.version) return null;
    let model;
    if (entry.row.source === "model") {
      model = await resolveModel(entry.row.key);
      if (!model || model.version !== entry.source || model.archived) { invalidate(); return null; }
    } else {
      const converted = fiveToolsMonsterToStatblock(entry.source,{pool:state.pool,allow2024:state.allow});
      if (converted.error) throw Error(converted.error);
      const {convertedMonsterCard} = await import("./assetMonsterCards.js");
      const parsed = await convertedMonsterCard(converted);
      if (!parsed?.value) throw Error(parsed?.error || "Scheda non disponibile.");
      const row = monsterModelFromCard({card:parsed.value.card,origin:"import",portrait:converted.block.portrait?.url || ""});
      model = {...row,id:hit.key,version:hit.version,text:parsed.value.text,originRef:row.ref,warnings:parsed.warnings};
    }
    return state === await load() ? model : null;
  }
  return {searchSheets,resolveHit,invalidate};
}
