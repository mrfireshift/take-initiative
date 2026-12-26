// Same two operations as the versioned campaign archive of the VTT. Compare
// inside the IndexedDB write transaction, across tabs of this extension.
export async function openLocalArchive(room, player) {
  const name = "ti.adventure." + JSON.stringify([room, player]);
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(name,1);
    req.onupgradeneeded = () => req.result.createObjectStore("records");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const run = (mode, action) => new Promise((resolve,reject) => {
    const tx = db.transaction("records", mode);
    const store = tx.objectStore("records");
    let result;
    tx.onabort = () => reject(tx.error || Error("Archivio privato non disponibile."));
    tx.oncomplete = () => resolve(result);
    action(store, value => { result = value; });
  });
  return {
    readVersioned() {
      return run("readonly", (store,done) => {
        const entries = [];
        let rev = 0;
        const read = store.openCursor();
        read.onsuccess = () => {
          const cursor = read.result;
          if (!cursor) { done({rev,entries}); return; }
          if (cursor.key === "rev") rev = cursor.value;
          else entries.push([cursor.key, cursor.value]);
          cursor.continue();
        };
      });
    },
    compareWrite(expected,changes) {
      return run("readwrite", (store,done) => {
        const read = store.get("rev");
        read.onsuccess = () => {
          const rev = read.result ?? 0;
          if (expected !== rev) { done({status:"conflict",rev}); return; }
          for (const change of changes) store.put(change.value,change.key);
          store.put(rev+1,"rev");
          done({status:"ok",rev:rev+1});
        };
      });
    },
  };
}
