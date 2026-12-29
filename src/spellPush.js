import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { fallPending, fixedWindowSize, itemCompassAvailable } from "#platform";
import { openTrackedPopover } from "./popoverDragHost.js";
import { offerCompass } from "./tokenButtons.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { suppressMovementHistory, withItemMetaHistory } from "./history.js";
import { requestStaticSpellZoneReconcile } from "./spellStaticZone.js";
import { PUSH_CHANNEL, PUSH_FIELD, meters, pushChoices, pushQueue, pushHint, pushTitle, pushTransition, samePlace } from "./spellPushCore.js";

const key = ID + "/meta";
const hasPush = item => !!item?.metadata?.[key]?.[PUSH_FIELD]?.length;
const rowId = row => JSON.stringify([row.push.event,row.item.id]);
const signature = row => JSON.stringify([row.item.id,row.item.position,row.item.metadata[key][PUSH_FIELD]]);
const local = { destination:"LOCAL" };
// In a LAN session served over HTTP, randomUUID may not be exposed.
const nonce = () => crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");

async function readGrid() {
  const grid = OBR.scene.grid;
  const [dpi,scale,type,measurement] = await Promise.all([grid.getDpi(),grid.getScale(),grid.getType(),grid.getMeasurement()]);
  return {dpi,type,measurement,multiplier:scale.parsed?.multiplier,unit:scale.parsed?.unit};
}

// One SDK write for the step and the remaining distance. Never edit HP, visibility or speed here.
export async function commitPush(row,action,grid,free,sceneEpoch) {
  const {item,push}=row;
  const id=item.id;
  const after=pushTransition(row,action,grid,free);
  const move=!samePlace(item.position,after.position);
  const next=after.metadata[key][PUSH_FIELD]?.find(p=>p.event===push.event);
  const remaining=next?.remaining || 0;
  const direction=pushChoices(row,grid,free).find(c=>c.icon===action);
  const detail=move ? direction.glyph+" "+meters(push.remaining-remaining)+(remaining ? " · restano "+meters(remaining) : " · completata")
    : (action==="stop" ? (push.optional ? "Movimento terminato" : "Ostacolo") : "Risoluzione manuale")+" · residuo "+meters(push.remaining);
  const label=pushTitle(push)+" · "+(item.name || "Token")+" · "+detail;
  const valid = () => isCurrentSceneEpoch(sceneEpoch) && !fallPending(id);
  await withItemMetaHistory({
    sceneEpoch,kind:"spell-push",label,itemIds:[id],fields:[PUSH_FIELD],
    decorateEntry(entry) {
      // Only a committed change of this exact request owns the horizontal displacement.
      const change=entry.changes.find(c=>c.id===id);
      if (!change || JSON.stringify(change.after[PUSH_FIELD]?.value)!==JSON.stringify(after.metadata[key][PUSH_FIELD])) return {...entry,changes:[]};
      if (move) Object.assign(change,{beforePosition:{...item.position},afterPosition:{...after.position}});
      return {...entry,payload:{push:{event:push.event,target:id,spellId:push.spellId,detail,action,
        before:push.remaining,remaining,override:free}}};
    },
  },async ()=>{
    if (!valid()) throw new Error("Scena cambiata o caduta in sospeso.");
    if (move) suppressMovementHistory(id,after.position,5000,{relocation:true});
    await OBR.scene.items.updateItems([id],drafts=>{
      const token=drafts.find(t=>t.id===id);
      if (!valid() || !token || !samePlace(token.position,item.position) ||
        JSON.stringify(token.metadata?.[key]?.[PUSH_FIELD])!==JSON.stringify(item.metadata[key][PUSH_FIELD]))
        throw new Error("Il bersaglio è cambiato.");
      const meta={...token.metadata[key]};
      if (after.metadata[key][PUSH_FIELD]) meta[PUSH_FIELD]=after.metadata[key][PUSH_FIELD];
      else delete meta[PUSH_FIELD];
      token.metadata={...token.metadata,[key]:meta};
      if (move) token.position={...after.position};
    });
  });
  if (move && isCurrentSceneEpoch(sceneEpoch)) await requestStaticSpellZoneReconcile({reason:"spell-push",immediate:true});
}

let mounted=false;
export async function mountSpellPush() {
  if (mounted || await OBR.player.getRole()!=="GM") return;
  mounted=true;
  // Owned by the persistent background so the GM can start a movement with the tracker closed.
  void OBR.contextMenu.create({
    id:ID+"/forced-movement",group:ID+"/initiative-manage",
    icons:[{icon:"/forced-movement.svg",label:"Movimento forzato…",
      filter:{roles:["GM"],every:[{key:"layer",value:"CHARACTER"},{key:"type",value:"IMAGE"}]}}],
    embed:{url:"/ctx-push.html",height:230},
  }).catch(error=>console.warn("[spinta] menu",error));
  const channel=PUSH_CHANNEL+"/"+nonce();
  let selected="", free=false, busy=false, opened=false, revision=0, timer, state=null, current=null;
  const send=()=>OBR.broadcast.sendMessage(channel,{type:"state",state},local).catch(()=>{});
  function clear() {
    clearTimeout(timer);
    revision++;
    selected=""; free=false; state=null; current=null;
    offerCompass(null);
    if (opened) void OBR.popover.close(PUSH_CHANNEL).catch(()=>{});
    opened=false;
  }
  function schedule(ms=35) {
    clearTimeout(timer);
    timer=setTimeout(()=>void refresh().catch(error=>{
      console.warn("[spinta]",error);
      if (isCurrentSceneEpoch(currentSceneEpoch())) schedule(800);
    }),ms);
  }
  async function refresh() {
    if (busy) return;
    const run=++revision, epoch=currentSceneEpoch();
    const queue=pushQueue(await OBR.scene.items.getItems(hasPush));
    if (busy || run!==revision || !isCurrentSceneEpoch(epoch)) return;
    if (!queue.length) { if (state) clear(); return; }
    // Undo may put a completed target back while the compass is already on the
    // next one. Return to that target, without stealing focus for a new cast.
    const restored=current && queue.find(r=>{
      const previous=current.queue.find(old=>rowId(old)===rowId(r));
      return previous ? r.push.remaining>previous.push.remaining : r.push.at<=current.row.push.at;
    });
    const row=restored || queue.find(r=>rowId(r)===selected) || queue[0];
    const grid=await readGrid();
    if (busy || run!==revision || !isCurrentSceneEpoch(epoch)) return;
    if (restored || selected!==rowId(row)) free=false;
    selected=rowId(row);
    const {item,push}=row;
    const pending=fallPending(item.id);
    const choices=pushChoices(row,grid,free);
    const moved=!samePlace(item.position,push.position);
    const ring=itemCompassAvailable();
    const status=pending ? "Risolvi la caduta" : moved ? "Posizione cambiata · verifica al tavolo"
      : choices.every(b=>b.disabled) ? "Nessun passo intero consentito" : pushHint(push);
    const token=nonce();
    current={queue,row,grid,epoch,token};
    state={token,ring,free,busy:pending,status,spell:pushTitle(push),name:item.name || "Token",
      count:queue.length,ordinal:push.total>1 ? (push.index+1)+" di "+push.total : "",
      remaining:meters(push.remaining),last:push.last,wind:push.spellId==="gust-of-wind",
      optional:!!push.optional,fraction:push.remaining/(push.initial || (push.spellId==="gust-of-wind" ? 4.5 : 3)),
      choices:choices.map(({icon,glyph,title,suggested,disabled})=>({icon,glyph,title,suggested,disabled:pending||disabled}))};
    if (ring) offerCompass({item:item.id,
      buttons:state.choices.map(b=>({...b,item:item.id,id:"push-"+b.icon,title:state.remaining+" · "+b.title})),
      press:({id})=>act(token,id.slice(5))});
    if (pending) schedule(220);
    if (!opened) {
      opened=true;
      try {
        const width=352;
        const left=Math.max(8,((await OBR.viewport.getWidth())-width)/2);
        if (!opened || !isCurrentSceneEpoch(epoch)) return;
        await openTrackedPopover({id:PUSH_CHANNEL,url:"/spell-push.html?channel="+encodeURIComponent(channel),
          width,height:ring ? 148 : 268,...fixedWindowSize(),hidePaper:true,disableClickAway:true,marginThreshold:8,
          anchorReference:"POSITION",anchorPosition:{left,top:58},
          anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"}});
      } catch(error) {opened=false;throw error;}
    }
    await send();
  }
  async function act(token,action) {
    if (busy || !current || token!==current.token || !isCurrentSceneEpoch(current.epoch)) return;
    const {queue,row,grid,epoch}=current;
    if (action==="next") {
      selected=rowId(queue[(queue.indexOf(row)+1)%queue.length]);free=false;
    } else if (action==="override") free=!free;
    else {
      if (fallPending(row.item.id) || state.busy ||
          (!["stop","manual"].includes(action) && !state.choices.some(b=>b.icon===action&&!b.disabled))) return;
      busy=true;
      revision++;
      state={...state,busy:true};void send();
      try {
        const [live]=pushQueue(await OBR.scene.items.getItems([row.item.id]));
        if (!live || signature(live)!==signature(row) || JSON.stringify(await readGrid())!==JSON.stringify(grid))
          throw new Error("Il bersaglio o la griglia sono cambiati.");
        await commitPush(row,action,grid,free,epoch);
        free=false;
      } catch(error) {
        console.warn("[spinta]",error);
        if (isCurrentSceneEpoch(epoch)) void OBR.notification.show("Spinta da verificare · "+error.message,"WARNING");
      } finally {busy=false;}
    }
    current=null;
    schedule(0);
  }
  OBR.broadcast.onMessage(channel,event=>{
    const data=event?.data;
    if (data?.type==="ready") void send();
    if (data?.type==="action") void act(data.token,data.action);
    if (data?.type==="closed" && current?.token===data.token) {
      opened=false;
      schedule();
    }
  });
  subscribeSceneItemChanges(event=>{
    if (event.changedRecords?.some(r=>hasPush(r.before?.item)||hasPush(r.after?.item))) schedule();
  },{immediate:true});
  subscribeSceneEpoch(({phase})=>{if(phase==="unload")clear();else schedule();});
  OBR.scene.grid.onChange(()=>{if(state)schedule();});
  schedule();
}
