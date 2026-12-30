import { hasCapability, sendTo } from "#platform";
import { SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import { mirrorImageState } from "./mirrorImageCore.js";
import { embersItemGeometry } from "./embersGeometryCore.js";
import { EMBERS_MATCHED_VISUAL_CHANNEL, matchedVisualLayerPlan } from "./embersMatchedVisualCore.js";
import { publicToken, visualOwner } from "./visualAudience.js";
import { directed, directionFor } from "./spellDirection.js";
import { localPortrait, silverPortrait } from "./revSpiritPortrait.js";
import { DRAGON, MIRROR, spiritLayer } from "./revSpirit.js";
import { SHORT_CLIP_LEAD_MS } from "./animationClockCore.js";

const ms=1000/30, tau=2*Math.PI;
const ease=n=>{const x=Math.max(0,Math.min(1,n));return x*x*(3-2*x);};
const prop=t=>{
  const h=t?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  return t?.layer==="PROP" && h?.kind==="spell-board-token" && h.spellId===DRAGON && h.instanceId && h.casterId ? h : null;
};
const warn=err=>console.warn("[illusioni]",err?.message || err);

// Will 022 optics. The real disk is never scaled, shifted or copied to the
// scene. Indices remain stable when 3, then 2, then 1 are destroyed.
export function reflection(index, frame, size, restored=false) {
  const spread=restored?1:ease(frame/16);
  const t=tau*frame/125;
  const a=t+(index-1)*tau/3-2.27+.058*Math.sin(2*t+.2);
  const r=.843*size*(.99+.025*Math.sin(2*a+.22))*spread;
  return {x:r*Math.cos(a),y:r*Math.sin(a),opacity:spread};
}

export function spiritStates(items,{role,player,dpi}) {
  const states=new Map(), gm=role==="GM";
  for (const token of items) {
    if (!token?.id || !token.position || (!gm && !publicToken(token))) continue;
    const h=prop(token);
    if (h) {
      const caster=items.find(i=>i.id===h.casterId);
      if (caster && (gm || publicToken(caster))) states.set(h.instanceId,{
        id:h.instanceId,spellId:DRAGON,casterId:h.casterId,token,unit:dpi,dpi,
      });
    } else if (token.layer==="CHARACTER" && (gm || (player && visualOwner(token)===player))) {
      const state=mirrorImageState(token);
      if (!state || state.remaining>3) continue;
      states.set(state.instanceId,{id:state.instanceId,spellId:MIRROR,casterId:token.id,token,
        count:state.remaining,unit:embersItemGeometry(token,null,dpi)?.diameter || dpi,dpi});
    }
  }
  return states;
}

// Only the last hit looks identical to a normal dismissal (the pill is
// removed). This opaque reference has no actor, position, portrait or roll.
export async function notifyLastMirror(api,group,mutation) {
  if (!group?.casterId || !group.instanceId || mutation?.duplicate || mutation?.stale || mutation?.status!=="applied") return;
  const change=(mutation.changes || mutation.plan?.changes || []).find(c=>c.id===group.casterId);
  const isSame=s=>s?.spellId===MIRROR && s.instanceId===group.instanceId;
  if (change?.before?.spells?.find(isSame)?.castContext?.uses?.remaining!==1 || change?.after?.spells?.some(isSame)) return;
  const [actor]=await api.scene.items.getItems([group.casterId]);
  if (!actor) return;
  const data={mirrorLoss:group.instanceId};
  await api.broadcast.sendMessage(EMBERS_MATCHED_VISUAL_CHANNEL,data,{destination:"LOCAL"});
  if (!publicToken(actor)) return;
  const owner=visualOwner(actor);
  if (hasCapability("addressedMessages")) {
    if (owner) await sendTo({players:[owner]},EMBERS_MATCHED_VISUAL_CHANNEL,data);
  } else await api.broadcast.sendMessage(EMBERS_MATCHED_VISUAL_CHANNEL,data,{destination:"REMOTE"});
}

// The root can disappear from a player's view merely because it was
// concealed. Only an authoritative prop removal triggers an outro.
export function dragonDepartures(mutation) {
  if (mutation?.status!=="applied" || mutation.duplicate || mutation.stale) return [];
  return (mutation.commitResult?.sideEffectChanges || []).flatMap(change=>{
    const token=change.before,h=prop(token);
    if (!h || change.after || !publicToken(token)) return [];
    return [{spellId:DRAGON,casterId:h.casterId,targetIds:[],persistent:false,mode:"end",
      preview:{type:"circle",start:token.position,end:token.position},facts:{cue:"depart"},
      lifecycleId:h.instanceId,eventId:h.instanceId+":dragon-departure"}];
  });
}

export function mountSpirits(api,{buildImage,buildLocalVideoItem,own,remove,enabled,clockNow,allowSpell=()=>true}) {
  const live=new Map(), recent=new Map(), pending=new Set(), timers=new Set(), known=new Set(), endings=new Set();
  const local=api.scene.local;
  let initialized=false,stopped=false,epoch=0,tick=null,queue=Promise.resolve();
  function enqueue(fn) {
    const rev=epoch;
    queue=queue.then(()=>!stopped && epoch===rev && fn(rev)).catch(warn);
    return queue;
  }
  function later(fn,delay) {
    const handle=setTimeout(()=>{timers.delete(handle);fn();},Math.max(0,delay));
    timers.add(handle);
  }
  function clear(row,fade=0) {
    for (const id of row.ids.keys()) remove(id,fade);
    row.ids.clear();
  }
  function reset() {
    epoch++;
    for (const row of live.values()) clear(row);
    for (const row of recent.values()) clear(row);
    for (const row of endings) clear(row);
    endings.clear();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();live.clear();recent.clear();known.clear();pending.clear();
    initialized=false;tick=null;
  }
  function scheduleOrbit() {
    if (tick || stopped || clockNow()===null) return;
    if (![...live.values()].some(r=>r.state.spellId===MIRROR)) return;
    tick=true;
    later(()=>enqueue(async()=>{
      tick=null;
      const t=clockNow();
      if (t===null) return;
      const frames=new Map();
      for (const row of live.values()) {
        const {token,unit}=row.state;
        for (const [id,part] of row.ids) if (part.slot) {
          const delta=reflection(part.slot,(t-row.start)/ms-4,unit,row.restored);
          frames.set(id,{position:{x:token.position.x+delta.x,y:token.position.y+delta.y},
            opacity:part.opacity*delta.opacity});
        }
      }
      if (!frames.size) return;
      try {
        await local.updateItems([...frames.keys()],drafts=>{
          for (const draft of drafts) if (frames.has(draft.id)) Object.assign(draft,frames.get(draft.id));
        });
      } finally {scheduleOrbit();}
    }),ms);
  }
  async function draw(row,rule,index=0,fixed=null) {
    const {state,ids}=row;
    const {spellId,token,dpi,casterId,unit}=state;
    const host=clockNow(), rev=epoch, copy=rule==="copy", body=rule==="body";
    const looping=copy || body;
    const delta=copy ? reflection(index,0,unit,row.restored || host===null) : null;
    const center=fixed || (copy ? {x:token.position.x+delta.x,y:token.position.y+delta.y} : token.position);
    const layer=spiritLayer(directionFor(spellId),directed.effects,rule,center,rule==="loss" ? .92*unit : unit,{
      anchor:fixed?"area":"target",attachedTo:fixed?"":"target",targetId:fixed?"":token.id,ownScale:true,
      ...(body ? {pose:"replace"}:{}),...(copy?{offsetMs:500*index}:{}),
    });
    const plan=matchedVisualLayerPlan(layer,dpi);
    if (!plan) return;
    const event={eventId:state.id+":"+rule+":"+index,lifecycleId:state.id,spellId,casterId,
      mode:"start",dpi,targetIds:[token.id],layers:[layer]};
    const at=host===null ? null : looping ? row.start+(row.restored?0:layer.delay) :
      rule==="loss" ? host : row.start;
    const film=buildLocalVideoItem(event,layer,plan,at);
    const items=[film];
    if (copy && host!==null) {
      if (!row.image) row.image=await silverPortrait(token.image).catch(()=>token.image);
      if (epoch!==rev) return;
      const ghost=localPortrait(buildImage,token,{position:center,scale:.91,opacity:delta.opacity,image:row.image});
      if (ghost) {
        ghost.layer="DRAWING";
        items.push(ghost);
      }
      film.opacity=.63*delta.opacity;
    }
    await local.addItems(items);
    for (const item of items) {
      own(item.id);
      if (epoch!==rev) {remove(item.id,0);continue;}
      ids.set(item.id,{slot:copy?index:0,opacity:item.id===film.id ? .63 : 1});
      if (!looping) later(()=>{if(ids.delete(item.id))remove(item.id,0);},plan.duration+(at===null?0:at-clockNow()));
    }
  }
  async function shatter(row,index) {
    const {token,unit}=row.state;
    const at=clockNow();
    const delta=reflection(index,at===null?0:(at-row.start)/ms-4,unit,at===null || row.restored);
    await draw(row,"loss",index,{x:token.position.x+delta.x,y:token.position.y+delta.y});
  }
  async function finalLoss(id) {
    const row=recent.get(id);
    if (!row) {
      if (live.get(id)?.state.count===1) {
        pending.add(id);
        later(()=>pending.delete(id),1800);
      }
      return;
    }
    recent.delete(id);
    pending.delete(id);
    endings.add(row);
    later(()=>{clear(row);endings.delete(row);},1600);
    await shatter(row,1);
  }
  async function refresh(items,undo,rev) {
    const all=items || await api.scene.items.getItems();
    if (epoch!==rev || !Array.isArray(all)) return;
    if (!live.size && !all.some(t=>prop(t) || mirrorImageState(t))) {
      initialized=true;
      return;
    }
    const [active,role,player,dpi]=await Promise.all([enabled(),api.player.getRole(),api.player.getId(),api.scene.grid.getDpi()]);
    if (epoch!==rev) return;
    const states=active?spiritStates(all,{role,player,dpi}):new Map();
    for (const [id,state] of states) if (!allowSpell(state.spellId)) states.delete(id);
    for (const [id,row] of live) if (!states.has(id)) {
      live.delete(id);
      const actor=all.find(t=>t.id===row.state.token.id);
      const dismiss=!undo && active && row.state.spellId===MIRROR && actor &&
        (role==="GM" || (publicToken(actor) && visualOwner(actor)===player)) && !mirrorImageState(actor);
      clear(row,dismiss?13*ms:0);
      if (dismiss && row.state.count===1) {
        row.state.token=actor;
        recent.set(id,row);
        later(()=>{if(recent.get(id)===row)recent.delete(id);},1800);
        if (pending.has(id)) await finalLoss(id);
      }
    }
    for (const [id,state] of states) {
      if (epoch!==rev) return;
      let row=live.get(id);
      const old=row?.state.count || 0;
      if (!row) {
        const restored=undo || !initialized || known.has(id) || state.count<3;
        const host=clockNow();
        row={state,ids:new Map(),restored,start:host===null?0:host+(restored?0:SHORT_CLIP_LEAD_MS)};
        live.set(id,row);
        recent.delete(id); pending.delete(id);
        if (!restored) await draw(row,state.spellId===MIRROR?"split":"veil");
        if (epoch!==rev) return;
        if (state.spellId===DRAGON) await draw(row,"body");
      }
      row.state=state;
      if (state.count && old!==state.count) {
        for (const [key,part] of row.ids) if (part.slot>state.count) {
          row.ids.delete(key);remove(key,undo?0:6*ms);
        }
        if (!undo) for (let n=old;n>state.count;n--) await shatter(row,n);
        for (let n=old+1;n<=state.count && epoch===rev;n++) await draw(row,"copy",n);
      }
    }
    if (epoch!==rev) return;
    for (const item of all) {
      const id=prop(item)?.instanceId || mirrorImageState(item)?.instanceId;
      if (id) {
        known.add(id);
        if (known.size>1024) known.delete(known.values().next().value);
      }
    }
    initialized=true;
    scheduleOrbit();
  }
  const sync=()=>enqueue(rev=>refresh(null,true,rev));
  const stop=api.scene.items.onChange?.((items,meta)=>{
    if (!live.size && !items?.some(item=>prop(item) || mirrorImageState(item))) return;
    return enqueue(rev=>refresh(items,meta?.origin==="undo",rev));
  });
  const roles=api.player.onChange?.(p=>{if (p?.role) void sync();});
  void sync();
  return {sync,reset,loss:id=>enqueue(()=>finalLoss(id)),dispose(){stopped=true;stop?.();roles?.();reset();}};
}
