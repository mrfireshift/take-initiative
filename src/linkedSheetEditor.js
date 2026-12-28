import { libraryAuthority } from "./modelAuthority.js";
import { linkedRecord, modelVersion } from "./linkedMonsterModel.js";
import { monsterModelKey } from "./monsterModelCore.js";

// A draft exists only in the open editor. All writes happen here on explicit confirmation.
export async function saveEditorDraft(store,draft) {
  if (!draft) return null;
  const {name,card,mode,base,imported = false,portrait,operationId = crypto.randomUUID()} = draft;
  if (!["edit","new","variant","book"].includes(mode) || !card || !String(name ?? "").trim()) throw Error("Indica il nome del mostro.");
  const ref = imported || mode === "book" ? String(card.monster?.ref ?? "").trim() : "";
  const authority = libraryAuthority(store);
  if (mode === "edit") {
    return authority.saveModel(base,{name,card,portrait,
      ...(imported ? {originRef:ref,text:draft.text ?? null} : {})},operationId);
  }
  const source = mode === "variant" ? await authority.resolveModel(base.id) : null;
  if (mode === "variant" && !source) return {status:"missing"};
  if (source && source.version !== base.version) return {status:"conflict",current:modelVersion(source)};
  // Only an explicit first use of a book has that book's stable key.
  // Pasting or creating a variant must never overwrite an existing entry.
  const key = mode === "book" ? monsterModelKey(ref) : "sc-" + operationId;
  const row = linkedRecord({key,name,card,portrait:portrait || source?.portrait || "",
    originRef:ref || source?.originRef || "",text:imported ? draft.text : draft.text ?? source?.text});
  row.operationId = operationId;
  row.edited = mode !== "book";
  if (source) row.variantOf = base.id;
  try {
    if (await store.insert(row)) return {status:"saved",current:modelVersion(row)};
  } catch { /* a reply can be lost after confirmation */ }
  const existing = await store.getPersisted(key);
  if (!existing) return {status:"unavailable"};
  return {status:existing.operationId === operationId ? "saved" : "conflict",current:modelVersion(existing)};
}
