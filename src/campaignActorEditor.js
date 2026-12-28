import {stableJson,withLocalActorArchiveSection} from "./actorArchiveCore.js";
import {campaignActorKey,sheetKindOf} from "./campaignSheetActor.js";
import {ACTOR_PROFILE_ID_PREFIX} from "./actorIdentityCore.js";

// A card version covers only the card. Damage, spell slots and effects may
// advance during the edit. The updater sees those latest values at commit time.
export function campaignActorEditor(store) {
  async function saveActorCard(room,base,draft,operationId) {
    const name=String(draft?.name??"").trim();
    if (!room || !name || name.length>120 || !draft?.card || !["pc","recurring"].includes(draft.kind)
        || !/^[a-zA-Z0-9._:-]{1,120}$/.test(operationId)) throw Error("Scheda del personaggio non valida.");
    const adopt=!base && draft.kind==="pc" && draft.adoptId;
    const id=base?.id || adopt || ACTOR_PROFILE_ID_PREFIX+operationId;
    const record=await store.update(room,"actor",id,current=>{
      const section=current.sections.card;
      const previous=section?.value?.entry;
      if (previous?.operationId===operationId) return current;
      if (base ? !previous || section.at!==Number(base.version) || sheetKindOf(previous)!==draft.kind
        : adopt ? section?.value?.mergedInto || previous?.deleted || previous?.sheetKind ||
          Number(previous?.updatedAt||0)>Number(draft.card.updatedAt||0)
        : Object.keys(current.sections).length>0) return current;
      const updatedAt=Math.max(Date.now(),Number(previous?.updatedAt||0)+1);
      const profile={...previous?.profile,...structuredClone(draft.card),actorProfileId:id,updatedAt,
        followsCharacter:draft.kind==="recurring"};
      const entry={...previous,name,actorProfileId:id,profile,updatedAt,operationId,sheetKind:draft.kind,
        operationInitialHp:draft.initialHp??null};
      const keys=[...new Set([campaignActorKey(id),...section?.value?.keys ?? []])];
      let next=withLocalActorArchiveSection(current,"card",{entry,keys},{name}).record;
      if (!base && !current.sections.vitals && Number.isSafeInteger(draft.initialHp) && draft.initialHp>0 && draft.initialHp<=9999) {
        const hp=Number.isInteger(draft.currentHp) ? Math.min(draft.initialHp,Math.max(0,draft.currentHp)) : draft.initialHp;
        next=withLocalActorArchiveSection(next,"vitals",{hp,hpMax:draft.initialHp,revision:1,updatedAt}).record;
      }
      if (!base && !current.sections.state && draft.state) next=withLocalActorArchiveSection(next,"state",{...draft.state,updatedAt}).record;
      return next;
    });
    const section=record?.sections?.card;
    if (!section) return {status:"missing"};
    // The editor can remain open after an ambiguous acknowledgement. Never
    // acknowledge different input just because it has the same retry token.
    const stored=section.value?.entry;
    const same=stored?.operationId===operationId && stored.name===name && stored.sheetKind===draft.kind &&
      stored.operationInitialHp===(draft.initialHp??null) &&
      stableJson(stored.profile)===stableJson({...stored.profile,...draft.card,actorProfileId:id,
        updatedAt:stored.updatedAt,followsCharacter:draft.kind==="recurring"});
    return {status:same?"saved":"conflict",current:{id,version:String(section.at)}};
  }
  return {saveActorCard};
}
