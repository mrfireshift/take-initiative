// Riunire due identità dello stesso personaggio (docs/STUDIO_RIUNIRE_IDENTITA.md), lotto R2: «Riunisci», from the
// Options' actor archive panel (GM, archive on). The identity fromId (B) goes into intoId (A), in this order:
// 1. the card registry (Room, old local copy, archive): B's keys lead to the newer card of the two, with A's identity;
// 2. the archive: A takes B's hit points and play state when it has none; B's card becomes a reference to A;
// 3. the open scene's tokens with B take A (the background restores them as linked tokens);
// 4. the players' memory: B's player goes to A when A has none;
// 5. the background realigns the open scene and the archive goes to the server at once («imported»).
// Not undone (decision R5): the panel asks to confirm and advises an export first.
import OBR from "@owlbear-rodeo/sdk";
import { ACTOR_ARCHIVE_KIND_ACTOR } from "./actorArchiveCore.js";
import { actorArchiveEnabled, createActorArchiveStore, notifyActorArchiveDirty } from "./actorArchiveStore.js";
import { actorProfileIdFromItem, normalizeActorProfileId } from "./actorIdentityCore.js";
import {
  actorIdentityMergedPlayerMemory,
  actorIdentityMergedSections,
  actorIdentityMergedTokenMeta,
  actorIdentityReferenceCard,
} from "./actorIdentityMergeCore.js";
import { ID } from "./constants.js";
import { mergeInitiativeCardActorIdentity } from "./initiativeCards.js";
import { updatePlayerAssignmentMemory } from "./playerAssignmentMemory.js";

const META = `${ID}/meta`;

/** Returns { tokens }: how many tokens of the open scene took A. Throws with an Italian message the panel shows. */
export async function mergeActorIdentities({
  fromId,
  intoId,
  obr = OBR,
  store = createActorArchiveStore(),
  notifyDirty = notifyActorArchiveDirty,
  now = Date.now,
} = {}) {
  const from = normalizeActorProfileId(fromId);
  const into = normalizeActorProfileId(intoId);
  if (!from || !into || from === into) throw new Error("Scegli due identità diverse.");
  if (!actorArchiveEnabled()) throw new Error("Accendi l'archivio per riunire.");
  if (await obr.player.getRole() !== "GM") throw new Error("Solo il GM può riunire.");
  const roomId = String(obr.room.id || "");
  if (!roomId) throw new Error("La stanza non è ancora pronta.");
  const fromRecord = await store.get(roomId, ACTOR_ARCHIVE_KIND_ACTOR, from);
  const intoRecord = await store.get(roomId, ACTOR_ARCHIVE_KIND_ACTOR, into);
  if (!fromRecord || !intoRecord) throw new Error("Una delle due identità non è più nell'archivio di questa stanza.");

  // 1. The card registry, by its usual write.
  const fromKeys = Array.isArray(fromRecord.sections?.card?.value?.keys) ? fromRecord.sections.card.value.keys : [];
  await mergeInitiativeCardActorIdentity({ fromId: from, intoId: into, fromKeys });

  // 2. The archive.
  const sections = actorIdentityMergedSections(intoRecord, fromRecord);
  for (const section of ["vitals", "state"]) {
    if (sections[section]) await store.writeSection(roomId, ACTOR_ARCHIVE_KIND_ACTOR, into, section, sections[section], { now });
  }
  await store.writeSection(roomId, ACTOR_ARCHIVE_KIND_ACTOR, from, "card", actorIdentityReferenceCard(into), { now });

  // 3. The open scene's tokens.
  let tokens = 0;
  if (await obr.scene.isReady()) {
    const ids = (await obr.scene.items.getItems())
      .filter((item) => actorProfileIdFromItem(item) === from)
      .map((item) => item.id);
    if (ids.length) {
      await obr.scene.items.updateItems(ids, (drafts) => {
        for (const draft of drafts) {
          if (actorProfileIdFromItem(draft) !== from) continue;
          draft.metadata = { ...(draft.metadata || {}), [META]: actorIdentityMergedTokenMeta(draft.metadata?.[META], into) };
          tokens += 1;
        }
      });
    }
  }

  // 4. The players' memory.
  await updatePlayerAssignmentMemory((memory) => actorIdentityMergedPlayerMemory(memory, { fromId: from, intoId: into }), { obr })
    .catch((error) => console.warn("[actor-merge] memoria dei giocatori:", error?.message || error));

  // 5. The background realigns the open scene; the archive goes to the server.
  notifyDirty("imported");
  return { tokens };
}
