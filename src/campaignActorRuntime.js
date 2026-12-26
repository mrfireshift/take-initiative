import OBR from "@owlbear-rodeo/sdk";
import {createActorArchiveStore,notifyActorArchiveDirty} from "./actorArchiveStore.js";
import {campaignSheetActors} from "./campaignSheetActor.js";
import {campaignActorEditor} from "./campaignActorEditor.js";
import {ACTOR_META_KEY as K,actorProfileIdFromItem} from "./actorIdentityCore.js";
import {bossMetadataSnapshot} from "./bossActionExecutionCore.js";
import {actorStateFromMeta,actorStateRestoreMeta} from "./actorStateArchiveCore.js";
import {maxHpBaseValues} from "./maxHpModifierCore.js";
import {transformationHpPill} from "./transformationHpCore.js";
import {getEffectsMutationSceneContext,runEffectsMutation,requireAppliedEffectsMutation} from "./effectsMutations.js";
import {editModel} from "./monsterModelEditor.js";
import {prepareSceneClone} from "./sceneActorClone.js";

const archive=createActorArchiveStore({versioned:true});
const actors=campaignSheetActors(archive);
const editor=campaignActorEditor(archive);
const currentRoom=room=>!!room && room===OBR.room.id;
function asCard(actor) {
  return {...actor.record.sections.card.value.entry.profile,updatedAt:actor.record.sections.card.value.entry.updatedAt,actorProfileId:actor.id};
}

export function prepareActor(actor,tokenId) {
  const {vitals,state}=actor.record.sections;
  const hp=vitals?.value;
  const meta={campaignActor:true,actorProfileId:actor.id,attitude:actor.kind==="pc"?"pc":"ally",
    initiativeCard:asCard(actor),...(Number.isFinite(hp?.hp) && hp.hpMax>0?{hp:hp.hp,hpMax:hp.hpMax}:{})};
  return actorStateRestoreMeta(meta,state?.value,{appeared:true,tokenId,vitals:hp}) ?? meta;
}

async function applyToScene(room,actor,promote=null) {
  if (!currentRoom(room) || !await OBR.scene.isReady()) {
    if (promote) throw Error("Scena non disponibile.");
    return;
  }
  const context=await getEffectsMutationSceneContext();
  const items=await OBR.scene.items.getItems();
  const patches=[];
  for (const item of items) {
    const meta=item.metadata?.[K] ?? {};
    if (promote ? item.id!==promote.id : !meta.campaignActor || meta.actorProfileId!==actor.id || meta.sceneClone) continue;
    if (promote && JSON.stringify(meta)!==JSON.stringify(promote.metadata[K])) throw Error("Pedina cambiata.");
    const fields={};
    const set=(field,value)=>{fields[field]={mode:"set",value,expected:bossMetadataSnapshot(meta,field)};};
    const card=asCard(actor);
    if (meta.initiativeCard?.exhaustion!=null) card.exhaustion=meta.initiativeCard.exhaustion;
    set("initiativeCard",card);
    if (promote) {
      set("campaignActor",true);set("actorProfileId",actor.id);
      for (const key of ["assetMonster","linkedMonster","sheetPending"])
        if (key in meta) fields[key]={mode:"delete",expected:bossMetadataSnapshot(meta,key)};
    }
    patches.push({id:item.id,fields});
  }
  if (!currentRoom(room) || patches.length>1 || (promote && !patches.length)) throw Error("Controlla le pedine del personaggio.");
  if (!patches.length) return;
  requireAppliedEffectsMutation(await runEffectsMutation([],{...context,kind:"initiative-card",label:"Scheda di "+actor.name,
    targetIds:patches.map(p=>p.id),metadataPatches:patches,history:false}));
}

export async function saveCampaignActor(initial,draft,operationId) {
  const {room,base,actorKind:kind}=initial;
  if (!currentRoom(room) || await OBR.player.getRole()!=="GM") throw Error("Campagna cambiata.");
  const result=await editor.saveActorCard(room,base,{...draft,kind},operationId);
  if (result.status==="saved") {
    notifyActorArchiveDirty("card");
    const actor=await actors.resolveActor(room,result.current.id);
    if (!actor) throw Error("Personaggio non disponibile.");
    try {await applyToScene(room,actor);}
    catch(error) {
      console.warn("[schede] Aggiornamento della pedina sospeso",error);
      await OBR.notification.show("Scheda salvata nella campagna. Controlla la pedina di "+actor.name+" e riapri la scena.","WARNING");
    }
  }
  return result;
}

export async function campaignActorRequest(request) {
  const room=OBR.room.id;
  if (!room || await OBR.player.getRole()!=="GM") return null;
  if (request.action==="list") return {status:"actors",rows:await actors.listActors(room)};
  if (request.action==="clone") {
    const [item]=await OBR.scene.items.getItems([request.id]);
    if (!currentRoom(room) || !item) return null;
    const clone=prepareSceneClone(item,request.tokenId,room,request.attitude);
    return {status:"clone",meta:clone.metadata[K]};
  }
  if (request.action==="promote") {
    const [item]=await OBR.scene.items.getItems([request.tokenId]);
    const meta=item?.metadata?.[K];
    if (!item || item.attachedTo || item.layer!=="CHARACTER" || !meta?.initiativeCard ||
        meta.sceneClone || meta.campaignActor || meta.sharedHpSourceId || transformationHpPill(meta.conditions)) return null;
    const kind=meta.attitude==="pc"?"pc":"recurring";
    const hp=maxHpBaseValues({hp:meta.hp,hpMax:meta.hpMax},meta);
    const draft={kind,name:item.name,card:meta.initiativeCard,initialHp:hp.hpMax,currentHp:hp.hp,state:actorStateFromMeta(meta)};
    if (kind==="pc" && !meta.assetMonster) draft.adoptId=actorProfileIdFromItem(item);
    const result=await editor.saveActorCard(room,null,draft,request.operationId);
    if (result.status==="saved") {
      const row=await actors.resolveActor(room,result.current.id);
      if (!row) return null;
      await applyToScene(room,row,item);
      notifyActorArchiveDirty("card");
    }
    return result;
  }
  const actor=request.id ? await actors.resolveActor(room,request.id) : null;
  if (request.id && !actor) return {status:"missing"};
  if (request.action==="prepare" && actor) return {status:"actor",id:actor.id,name:actor.name,kind:actor.kind,
    version:actor.version,meta:prepareActor(actor,request.tokenId)};
  if (request.action==="edit") {
    const actorKind=actor?.kind ?? request.kind;
    if (!["pc","recurring"].includes(actorKind)) return null;
    const base=actor ? {id:actor.id,version:actor.version} : null;
    return editModel({mode:"actor",room,actorKind,base,row:actor ? {name:actor.name,card:asCard(actor)} : null});
  }
  return null;
}
