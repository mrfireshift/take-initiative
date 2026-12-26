import {actorIdentityMergedInto} from "./actorIdentityMergeCore.js";
import {actorProfileIdFromRegistryEntry,normalizeActorProfileId} from "./actorIdentityCore.js";

export function campaignActorKey(id) {
  return "campaign-actor:"+id;
}

export function sheetKindOf(entry) {
  if (!entry || entry.deleted || entry.sceneClone || entry.assetMonster || entry.profile?.sceneClone || entry.profile?.assetMonster) return null;
  if (entry.sheetKind==="recurring" || entry.profile?.followsCharacter===true) return "recurring";
  return entry.sheetKind==="pc" ? "pc" : null;
}

export function campaignSheetActors(store) {
  async function byId(room) {
    if (!room) return new Map();
    const records=await store.list(room);
    return new Map(records.filter(r=>r.roomId===room && r.kind==="actor").map(r=>[r.id,r]));
  }
  function actor(record) {
    const section=record?.sections?.card;
    const entry=section?.value?.entry;
    const kind=sheetKindOf(entry);
    if (!kind || !entry?.profile || actorProfileIdFromRegistryEntry(entry)!==record.id) return null;
    return {id:record.id,kind,name:entry.name || record.name || record.id,version:String(section.at),record};
  }
  return {
    async listActors(room) {
      return [...(await byId(room)).values()].flatMap(r=>{
        const row=actor(r);
        return row?[{id:row.id,kind:row.kind,name:row.name,version:row.version}]:[];
      }).sort((a,b)=>a.name.localeCompare(b.name,"it") || a.id.localeCompare(b.id));
    },
    async resolveActor(room,actorId) {
      const records=await byId(room);
      const seen=new Set();
      let id=normalizeActorProfileId(actorId);
      while (id && !seen.has(id)) {
        seen.add(id);
        const record=records.get(id);
        if (!record) return null;
        const next=actorIdentityMergedInto(record.sections?.card?.value);
        if (!next) return structuredClone(actor(record));
        id=next;
      }
      return null;
    },
  };
}
