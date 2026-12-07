// LA-RL-2: the GM background supplies the live WebP relink service to the VTT.
import { provide } from "./index.js";
import { actorArchiveServerSyncOn } from "../../actorArchiveConfig.js";
import { actorArchiveEnabled, createActorArchiveStore } from "../../actorArchiveStore.js";
import { performImageRelink } from "./imageRelinkCore.js";

export function mountImageRelink({ obr, sync }) {
  const store = createActorArchiveStore();
  const handler = (query, signal) => performImageRelink(query, {
    roomId: () => String(obr.room.id || ""),
    storage: globalThis.localStorage,
    store,
    sync: actorArchiveServerSyncOn() ? sync : null,
    useLocalFallbacks: !actorArchiveEnabled(),
  }, signal);
  if (!provide("imageRelink", handler)) return () => {};
  return () => { provide("imageRelink", null); };
}
