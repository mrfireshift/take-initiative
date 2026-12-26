// The operation ID is saved with the model, so a dropped HTTP reply is safe to retry.
import { createLinkedModels, linkedRecord, modelVersion } from "./linkedMonsterModel.js";

const unavailable = () => ({ status:"unavailable" });
const saved = row => ({ status:"saved", current:modelVersion(row) });

export function createModelAuthority(store, { readText, notify = () => {} } = {}) {
  const links = createLinkedModels(store, readText);
  async function commit(base, draft, operationId, archive) {
    if (!base?.id || !base.version || !draft || typeof operationId !== "string"
      || !/^[a-zA-Z0-9._:-]{1,128}$/.test(operationId)) return unavailable();
    const matches = row => row?.operationId === operationId && row?.previousVersion === base.version;
    const publish = row => {
      const result = saved(row);
      try { notify(result.current); } catch { /* a listener cannot undo the commit */ }
      return result;
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const row = await links.resolveModel(base.id);
      if (!row) return { status:"missing" };
      if (matches(row)) return saved(row);
      if (row.version !== base.version) return { status:"conflict", current:modelVersion(row) };
      const next = linkedRecord({
        key:row.key, previous:row, name:draft.name ?? row.name, originRef:draft.originRef ?? row.originRef,
        portrait:draft.portrait ?? row.portrait, card:draft.card ?? row.card,
        text:Object.hasOwn(draft,"text") ? draft.text : row.text,
      });
      next.names = row.names;
      next.archived = archive || row.archived === true;
      next.operationId = operationId;
      next.previousVersion = base.version;
      try {
        if (await store.replaceIfCurrent(base,next)) return publish(next);
      } catch {
        const confirmed = await links.resolveModel(base.id);
        if (matches(confirmed)) return publish(confirmed);
        if (!confirmed || confirmed.version === base.version) return unavailable();
      }
    }
    const current = await links.resolveModel(base.id);
    if (matches(current)) return saved(current);
    return current && current.version !== base.version ? { status:"conflict", current:modelVersion(current) } : unavailable();
  }
  return {
    ...links,
    saveModel:(base,draft,operationId) => commit(base,draft,operationId,false).catch(unavailable),
    archiveModel:(base,operationId) => commit(base,{},operationId,true).catch(unavailable),
  };
}

export function libraryAuthority(store) {
  return createModelAuthority(store, {
    async readText(ref) {
      const { createMonsterStatblockTextStore } = await import("./monsterStatblockTextStore.js");
      return createMonsterStatblockTextStore().getPersisted(ref);
    },
  });
}

// Keep the original key on replacement, even if an import has another bibliographical reference.
export async function keepLibraryModel(store,previous,model,text,replaceText = false) {
  if (previous) {
    const draft = { name: previous.name, card:model.card, portrait:model.portrait };
    if (replaceText) Object.assign(draft,{originRef:model.ref,text:text ?? null});
    const result = await libraryAuthority(store).saveModel(modelVersion(previous),draft,crypto.randomUUID());
    if (result.status !== "saved") throw Error(result.status === "conflict"
      ? "Scheda modificata altrove. La tua bozza è ancora aperta. Confrontala con la versione in Dati."
      : "Scheda non salvata. Riprova.");
    return store.getPersisted(previous.key);
  }
  const row = {...model, sheetVersion:crypto.randomUUID(), originRef:model.ref, sheetText:text ?? null};
  if (!await store.insert(row)) throw Error("Modello già presente. Aprilo da Dati.");
  return row;
}
