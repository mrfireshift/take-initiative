// SC-01. The existing model store is the authority. A reference identifies a
// legacy entry only until its first edit. Edits keep that row's key forever.
import { isMonsterModel, monsterModelFromCard, monsterModelKey } from "./monsterModelCore.js";
import { monsterStatblockTextRecord } from "./monsterStatblockTextCore.js";

const prefix = "model:";
export function legacyModelId(ref) {
  const key = monsterModelKey(ref);
  return key ? prefix + key : "";
}
export function linkedModelKey(id) {
  if (typeof id !== "string" || !id.startsWith(prefix)) return "";
  const key = id.slice(prefix.length);
  return key && key === monsterModelKey(key) ? key : "";
}
export function modelVersion(row) {
  return { id: legacyModelId(row.key), version: row.sheetVersion || "legacy:" + row.updatedAt };
}

function copyText(text, ref, name) {
  if (text == null) return null;
  if (!["text", "5etools"].includes(text.kind)) throw new Error("Formato del testo non valido.");
  const record = monsterStatblockTextRecord({ ref, name, ...(text.kind === "text" ? { text: text.data } : { fiveTools: text.data }) }, 1);
  if (!record) throw new Error("Testo del mostro non valido.");
  return record;
}

export function linkedRecord({ key, name, card, text = null, originRef = "", portrait = "", previous = null }) {
  const label = String(name ?? "").trim();
  if (!label || label.length > 120 || !key || key !== monsterModelKey(key)) throw new Error("Nome o identità del mostro non validi.");
  const ref = previous?.ref || key;
  const safe = monsterModelFromCard({ name: label, card: { ...card,
    monster: { source: "manual", ...card?.monster, ref } }, portrait, origin: "import" });
  if (!safe || safe.key !== key) throw new Error("Scheda del mostro non valida.");
  const result = { ...safe, name: label, names: [], originRef, sheetVersion: crypto.randomUUID(),
    edited: true, sheetText: copyText(text, ref, label) };
  if (new TextEncoder().encode(JSON.stringify(result)).length > 512 * 1024) throw new Error("Scheda troppo grande.");
  return result;
}

export function createLinkedModels(store, readText = async () => null) {
  async function resolveModel(id) {
    const key = linkedModelKey(id);
    if (!key) return null;
    const row = await store.getPersisted(key);
    if (!isMonsterModel(row) || row.key !== key) return null;
    const text = Object.hasOwn(row, "sheetText") ? row.sheetText : await readText(row.ref);
    return structuredClone({ ...row, ...modelVersion(row), text, originRef: row.originRef ?? row.ref });
  }
  async function insert(data) {
    const row = linkedRecord({ ...data, key: "sc-" + crypto.randomUUID() });
    if (!await store.insert(row)) throw new Error("Modello non salvato nella biblioteca.");
    return modelVersion(row);
  }
  return {
    resolveModel,
    createManual: (name, card, text = null) => insert({ name, card, text }),
    async createVariant(sourceId, name) {
      const row = await resolveModel(sourceId);
      if (!row) throw new Error("Modello non disponibile.");
      return insert({ name, card: row.card, text: row.text, originRef: row.originRef, portrait: row.portrait });
    },
  };
}
