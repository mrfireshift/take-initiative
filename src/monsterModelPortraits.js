// DG-5c of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG5-D9 (a)): the portraits of the GM's monsters kept where every
// campaign sees them (sharedPortrait, #platform: the VTT's Raccolta), for «Ripara ritratti» of the centre's «Mostri»
// and after the room's monsters are adopted. A model whose portrait comes back with another address is saved with it;
// one whose picture cannot be found keeps the address it had. Never two passes at once.
import { portraitSharing, sharedPortrait } from "#platform";
import { notifyMonsterModelsChanged } from "./monsterModelStore.js";

let running = null;

// { moved, missing, kept }: the portraits saved with a new address, the ones not found, the ones already in place.
export function shareMonsterPortraits(store, {
  share = sharedPortrait,
  offered = portraitSharing,
  notifyChanged = notifyMonsterModelsChanged,
} = {}) {
  if (!offered()) return Promise.resolve({ moved: 0, missing: 0, kept: 0 });
  if (running) return running;
  running = (async () => {
    const report = { moved: 0, missing: 0, kept: 0 };
    for (const model of await store.list()) {
      if (!model.portrait) continue;
      let address = model.portrait;
      try { address = await share(model.portrait, model.name); } catch { report.missing += 1; continue; }
      if (!address || address === model.portrait) { report.kept += 1; continue; }
      if (store.versioned) {
        const { modelVersion } = await import("./linkedMonsterModel.js");
        const updated = {...model,portrait:address,sheetVersion:crypto.randomUUID(),updatedAt:Date.now()};
        if (!await store.replaceIfCurrent(modelVersion(model),updated)) { report.missing++; continue; }
      } else await store.put({ ...model, portrait: address });
      report.moved += 1;
    }
    if (report.moved) notifyChanged();
    return report;
  })().finally(() => { running = null; });
  return running;
}

// What «Ripara ritratti» says.
export function monsterPortraitsText({ moved = 0, missing = 0 } = {}) {
  if (!moved && !missing) return "Ritratti già a posto.";
  return [moved ? `Ritratti riparati: ${moved}.` : "", missing ? `Non trovati: ${missing}.` : ""].filter(Boolean).join(" ");
}
