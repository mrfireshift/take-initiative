import { ID } from "./constants.js";
import { nature } from "./revNature.js";

export const natureKey=ID+"/natureVisual";
const zoneKey=ID+"/spellStaticZone", pieceKey=ID+"/spellBoardToken";
const meta=t=>t?.metadata?.[ID+"/meta"];
const list=a=>Array.isArray(a)?a:[];
const conditions=t=>list(meta(t)?.conditions?.instances ?? meta(t)?.conditions);
const active=(s,id)=>s?.active!==false && s?.instanceId===id;
const {wrath,vine,spike,guardian,plant}=nature;
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const lane=(id,kind,token)=>"nature:"+JSON.stringify([id,kind,token]);
const grounded=t=>!(Number(meta(t)?.elevation)>0 || meta(t)?.climbing===true);
const treeForm="great-tree";
const rootForm="primal-beast";
const canopy="wrath-of-nature-vines-restrained";
function formOf(t,id) {
  const spell=list(meta(t)?.[ID+"/spells"]).find(s=>s.spellId===guardian && active(s,id));
  const choice=spell?.castContext?.choice || spell?.castContext?.choiceValue;
  if([treeForm,rootForm].includes(choice))return choice;
  const pill=conditions(t).find(c=>c.active!==false && c.parentEffectId===id
    && ["primal-beast-benefits","great-tree-benefits"].includes(c.effectId));
  return pill?.effectId.split("-benefits")[0];
}
function isVine(piece){
  const z=piece?.metadata?.[pieceKey];
  return z?.kind==="spell-board-token" && z.spellId===vine && z.instanceId && z.casterId && valid(piece.position);
}
export function revNatureAction({payload,mutation,items,targetId,outcome,commandId,sceneEpoch}) {
  const {spellId,casterId,instanceId}=payload || {};
  if(spellId!==vine || !instanceId || !casterId || !targetId || payload.actionId!=="grasping-vine-lash"
    || mutation?.status!=="applied" || mutation.duplicate || !["failed","passed"].includes(outcome))return;
  const piece=items.find(t=>isVine(t)&&(!payload.zoneItemId || payload.zoneItemId===t.id)
    && t.metadata[pieceKey].casterId===casterId && t.metadata[pieceKey].instanceId===instanceId);
  const eventId=commandId || mutation.commandId;
  if(!piece || !eventId || targetId===piece.id)return;
  return {spellId,casterId,targetIds:[targetId],zoneId:piece.id,sceneEpoch,eventId,lifecycleId:eventId,
    preview:{start:piece.position,end:piece.position,type:"circle"},persistent:false,
    facts:{cue:outcome==="failed"?"pull":"glance",outcomes:{[targetId]:outcome}}};
}

// The public field, a particular observer's discovery, a rooted actor
// and a tree each have independent lifetimes. Only the matching live
// condition can restore a snare, never the mere presence in a cube.
export function revNatureLifecycles(entries,items,key,isSpellVisual) {
  const result=[],lookup=new Map(items.map(t=>[t.id,t]));
  for(const entry of entries){
    const {spellId,lifecycleId:id,casterId,zoneId}=entry;
    if(spellId===vine)continue;
    if(spellId===guardian){
      const actor=lookup.get(casterId),form=formOf(actor,id) || entry.placementChoice;
      if(actor && form)result.push({...entry,placementChoice:form,targetIds:[casterId],
        facts:{...entry.facts,form,airborne:!grounded(actor),restoring:true}});
      continue;
    }
    if(![spike,wrath,plant].includes(spellId)){ result.push(entry);continue; }
    const root=lookup.get(zoneId),z=root?.metadata?.[key],marks=root?.metadata?.[natureKey];
    if(!entry.preview || z?.instanceId!==id || z.casterId!==casterId || z.spellId!==spellId)continue;
    const field={...entry,targetIds:[],facts:{restoring:true}};
    if(spellId!==wrath)result.push(field);
    if(spellId===spike && marks?.instanceId===id){
      const seen=new Set();
      for(const token of list(marks.known)) {
        const owner=meta(lookup.get(token))?.assignedPlayer?.id;
        if(!owner || seen.has(owner) || owner===meta(lookup.get(casterId))?.assignedPlayer?.id)continue;
        seen.add(owner);
        result.push({...field,lifecycleId:lane(id,"revealed",token),targetIds:[token],
          facts:{restoring:true,cue:"revealed"}});
      }
    }
    if(spellId!==wrath)continue;
    if(marks?.instanceId===id && valid(marks.tree))
      result.push({...field,lifecycleId:lane(id,"tree",marks.tree),facts:{cue:"tree",tree:marks.tree,restoring:true}});
    for(const t of items)if(conditions(t).some(c=>c?.active!==false && c.effectId===canopy
      && c.parentEffectId===id && (!c.sourceId || c.sourceId===casterId) && (!c.spellId || c.spellId===wrath)))
      result.push({...field,lifecycleId:lane(id,"snare",t.id),targetIds:[t.id],
        facts:{cue:"snare",applied:[t.id],restoring:true}});
  }
  if(isSpellVisual(vine))for(const t of items)if(isVine(t)){
    const {instanceId,casterId}=t.metadata[pieceKey];
    result.push({spellId:vine,casterId,lifecycleId:instanceId,targetIds:[],zoneId:t.id,
      preview:{type:"circle",start:t.position,end:t.position},facts:{restoring:true}});
  }
  return result;
}

export function revNatureObserver() {
  let epoch,seen;
  const refresh=new Set(),pending=new Set();
  function reset(){seen=epoch=undefined;refresh.clear();pending.clear();}
  function observe(items,current,undo=false) {
    if(!Array.isArray(items))return false;
    if(epoch!==current){ reset();epoch=current; }
    const next=new Map();
    for(const t of items){
      const z=t.metadata?.[zoneKey], marks=t.metadata?.[natureKey];
      if([spike,wrath,plant].includes(z?.spellId) && z.instanceId && (z.role || "root")==="root"){
        next.set(z.instanceId,JSON.stringify([t.visible,marks]));
        if(marks?.tree)next.set(lane(z.instanceId,"tree",marks.tree),"tree");
        for(const who of list(marks?.known))next.set(lane(z.instanceId,"revealed",who),"revealed");
      }
      if(isVine(t))next.set(t.metadata[pieceKey].instanceId,JSON.stringify([t.id,t.visible]));
      for(const s of list(meta(t)?.[ID+"/spells"]))if(s?.active!==false && s?.spellId===guardian)
        next.set(s.instanceId,formOf(t,s.instanceId)+":"+grounded(t));
      for(const c of conditions(t))if(c?.active!==false && c.effectId===canopy && c.parentEffectId)
        next.set(lane(c.parentEffectId,"snare",t.id),"snare");
    }
    let changed=false,created=false;
    if(seen){
      for(const id of seen.keys())if(!next.has(id))changed=true;
      for(const [id,value] of next)if(seen.get(id)!==value){
        // A primary cast has its own post-commit event. Never restore its
        // final frame while the director is still preparing the opening.
        if(!seen.has(id) && !id.startsWith("nature:") && !undo){created=true;continue;}
        changed=true;
        if(seen.has(id) && value.startsWith(treeForm))refresh.add(id);
        if(!seen.has(id) && id.startsWith("nature:") && !undo)pending.add(id);
      }
    }
    seen=next;
    return changed || (created ? "cast" : false);
  }
  function reconcile(live,shown) {
    const ids=new Set(live.map(s=>s.lifecycleId)),remove=[];
    for(const id of shown.keys())if((id.startsWith("nature:") && !ids.has(id)) || refresh.has(id))
      remove.push({id,quiet:true,refresh:true});
    for(const e of live)if(pending.has(e.lifecycleId))e.facts={...e.facts,restoring:false};
    refresh.clear();pending.clear();
    return remove;
  }
  return {reset,observe,reconcile};
}
