import { ID } from "./constants.js";
import { SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import { publicToken } from "./visualAudience.js";
import { embersItemGeometry } from "./embersGeometryCore.js";
import { matchedVisualLayerPlan } from "./embersMatchedVisualCore.js";
import { layerSchedule, PREPARE_AHEAD_MS } from "./animationClockCore.js";
import { handLayers } from "./catalogueHand.js";

const channel = ID + "/arcane-hand-r7";
const meta = ID + "/meta", spell = "arcane-hand";
const warn = e => console.warn("[mano arcana]",e?.message || e);
const end = cue => cue === "frantuma" || cue === "finisce";
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const moved = (a,b) => point(a) && point(b) && Math.hypot(a.x-b.x,a.y-b.y) > 0.01;
const active = item => {
  const h = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  return item?.layer === "PROP" && h?.kind === "spell-board-token" && h.spellId === spell
    && h.instanceId && h.casterId && item.id && point(item.position) ? h : null;
};
const linked = { "arcane-hand-grasped":"presa", "arcane-hand-interposed":"riparo" };
const allowed = new Set(["invoca","finisce","frantuma","pugno","critico","scarto","spingi","resiste",
  "afferra","fallita","stritola","interponi","sfugge"]);

export function handPill(target, instanceId, casterId, cue) {
  const conditions = target?.metadata?.[meta]?.conditions;
  const list = Array.isArray(conditions) ? conditions : conditions?.instances;
  return Array.isArray(list) && list.find(p => p?.active !== false && p.id && p.parentEffectId === instanceId
    && (!p.sourceId || p.sourceId === casterId) && (!p.spellId || p.spellId === spell) && linked[p.effectId] === cue);
}

// No geometry, names or private coordinates travel. Each client reads its own
// scene. A hidden caster, object or victim confines the entire gesture to the GM.
async function send(api, root, caster, target, cue, commandId) {
  const h = active(root);
  if (!h || !allowed.has(cue) || !commandId || !caster || caster.id !== h.casterId) return false;
  const visible = [caster,root,...(target ? [target] : [])].every(publicToken);
  if (!visible && await api.player.getRole() !== "GM") return false;
  await api.broadcast.sendMessage(channel,{
    id:commandId + ":" + root.id + ":" + cue, handId:root.id, instanceId:h.instanceId,
    targetId:target?.id || "", cue,
  },{destination:visible ? "ALL" : "LOCAL"});
  return true;
}

// The authoritative side effect distinguishes a new prop from a move, a
// removal from temporary concealment, and an HP write from ordinary expiry.
export async function handCommitted(api, mutation) {
  if (mutation?.status !== "applied" || mutation.duplicate || mutation.stale) return;
  for (const change of mutation.commitResult?.sideEffectChanges || []) {
    // The coordinator's static-zone:remove-ended returns {id,before,after}
    // without type. HP removal and direct creation use type:"item".
    if (!change || change.type && change.type !== "item" || !!change.before === !!change.after) continue;
    const root = change.before || change.after, h = active(root);
    if (!h) continue;
    const plan = mutation.plan || mutation;
    const destroyed = plan.zeroHpBoardTokenIds?.includes(root.id) ||
      plan.preparedSideEffects?.some(s => s.type === "spell-board-token:update-state" && s.id === root.id && s.removeWhenZero) ||
      mutation.operations?.some(op => op.type === "hp:set" && op.updates?.some(u=>u.itemId === root.id && u.hp === 0)) ||
      root.metadata?.[meta]?.hp === 0 || h.state?.hp === 0;
    const [caster] = await api.scene.items.getItems([h.casterId]);
    await send(api,root,caster,null,change.after ? "invoca" : destroyed ? "frantuma" : "finisce", mutation.commandId || h.instanceId);
  }
}

export function handResult(actionId, outcome) {
  switch (actionId) {
    case "arcane-hand-clenched": return {hit:"pugno",critical:"critico",miss:"scarto"}[outcome];
    case "arcane-hand-grasping": return {failed:"afferra",passed:"fallita"}[outcome];
    case "arcane-hand-forceful": return {failed:"spingi",passed:"resiste"}[outcome];
    case "arcane-hand-interposing": return outcome === "failed" ? "interponi" : null;
    case "arcane-hand-crush": return outcome === "passed" ? "stritola" : null;
    case "escape": return outcome === "passed" ? "sfugge" : null;
  }
}

// Grasp and cover may be blocked by immunity. Check that the *specific*
// new link exists after commit. A failed contest has no mechanical write.
export async function handAction(api, payload, targetId, outcome, commandId, mutation) {
  const cue = handResult(payload?.actionId || payload?.action?.id,outcome);
  if (!cue || payload?.spellId !== spell || !targetId || !commandId || mutation?.duplicate || mutation?.stale) return false;
  if (mutation ? mutation.status !== "applied" : (!["fallita","resiste"].includes(cue) || await api.player.getRole() !== "GM")) return false;
  const items = await api.scene.items.getItems();
  const root = items.find(t => active(t)?.instanceId === payload.instanceId && active(t)?.casterId === payload.casterId);
  const target = items.find(t=>t.id === targetId);
  if (!root || !target || !point(target.position)) return false;
  const grip = handPill(target,payload.instanceId,payload.casterId,"presa");
  if (["afferra","stritola"].includes(cue) && !grip || cue === "sfugge" && grip) return false;
  if (cue === "interponi" && !handPill(target,payload.instanceId,payload.casterId,"riparo")) return false;
  return send(api,root,items.find(t=>t.id===payload.casterId),target,cue,commandId);
}

function subject(actor,dpi) {
  const geom = embersItemGeometry(actor,null,dpi);
  if (geom) return {targetId:actor.id,target:geom.center,size:Math.max(1,Math.min(3,Math.round(geom.diameter/dpi)))};
}

// R7 scena "spinta", relative to spingi F0. The sample travels two squares
// in the studio. Here only the actual displacement supplies the vector.
export function pushedPalm(center,from,to,frame) {
  const t = Math.max(0,Math.min(1,(frame-16)/27));
  const f = 1-(1-t)**2;
  return {x:center.x+(to.x-from.x)*f,y:center.y+(to.y-from.y)*f};
}

// Each live relationship is keyed by the physical hand AND the caster’s
// instance, never just by the spell name or by the most recent target.
export function handScenes(items,dpi,gm) {
  const result = new Map(), visible = actor => !!actor && (gm || publicToken(actor));
  for (const item of items) {
    const h = active(item);
    if (!h || !visible(item) || !visible(items.find(a=>a.id===h.casterId))) continue;
    const links = [];
    for (const actor of items) {
      if (!actor.metadata?.[meta]?.conditions || !visible(actor)) continue;
      for (const cue of ["presa","riparo"]) {
        const pill = handPill(actor,h.instanceId,h.casterId,cue);
        const info = pill && subject(actor,dpi);
        if (info) links.push({...info,cue,key:pill.id});
      }
    }
    result.set(item.id,{handId:item.id,casterId:h.casterId,instanceId:h.instanceId,center:{...item.position},dpi,links});
  }
  return result;
}

// All local video ownership stays with the matched-visual renderer. Only the
// overlay follows the prop. Neither the hand nor its victim is repositioned.
export function mountHand(api, {
  buildLocalVideoItem, own, remove, enabled, clockNow, motion,
  layersFor = handLayers, planFor = matchedVisualLayerPlan,
  later = setTimeout, cancel = clearTimeout, now = Date.now,
}) {
  const slots = new Map(), seen = new Set(), recent = new Map(), jobs = new Set();
  let context, generation = 0, closed = false, queue = Promise.resolve();
  function task(fn) {
    const gen = generation;
    queue = queue.then(() => !closed && gen === generation ? fn() : undefined).catch(warn);
    return queue;
  }
  function delay(fn,ms) {
    const gen = generation;
    const id = later(()=>{
      jobs.delete(id);
      if (gen === generation && !closed) fn();
    },Math.max(0,ms));
    jobs.add(id);
    return id;
  }
  function clearJob(id) {
    if (jobs.delete(id)) cancel(id);
  }
  function retire(slot,id) {
    if (!slot.clips.delete(id)) return;
    void Promise.resolve(remove(id)).catch(warn);
  }
  function clear(slot) {
    slot.revision++;
    for (const id of slot.clips) retire(slot,id);
    clearJob(slot.idle);
    clearJob(slot.flight);
  }
  function reset() {
    generation++;
    for (const slot of slots.values()) clear(slot);
    for (const id of jobs) cancel(id);
    slots.clear(); jobs.clear(); seen.clear(); recent.clear();
    context = null;
  }
  function live(slot,revision) {
    return slots.get(slot.state.handId) === slot && slot.revision === revision;
  }
  function retireAfter(slot,id,ms) {
    if (ms > 0) delay(()=>retire(slot,id),ms);
    else retire(slot,id);
  }

  // Keep the anchor for sight and for the VTT's drawing replacement. Ignore
  // automatic POSITION during this one shot: if the GM also moves the prop,
  // the palm must not travel twice. No writes on scene items or portraits.
  function followPush(slot,revision,id,playAt,center,push) {
    const local=api.scene.local;
    if (!local?.updateItems) return;
    const start = playAt ?? now();
    const frame = () => ((playAt === null ? now() : clockNow())-start)*.03;
    const current = () => live(slot,revision) && slot.clips.has(id);
    let last = center;
    const sample = async () => {
      if (!current()) return;
      const f=frame();
      const actor=context?.items.find(t=>t.id===push.targetId);
      if (!point(actor?.position) || (!context.gm && !publicToken(actor))) return;
      // Some tables move both pieces together, others move the prop first.
      // Prefer the target's actual delta over any simultaneous prop motion.
      const changed=moved(push.target,actor.position);
      const position=changed ? pushedPalm(center,push.target,actor.position,f)
        : pushedPalm(center,center,slot.state.center,f);
      if (moved(last,position)) {
        await local.updateItems([id],drafts=>{
          if (current() && drafts[0]?.id===id) drafts[0].position=position;
        });
        last=position;
      }
      if (current() && f<43) delay(()=>void sample().catch(warn),Math.max(1,(Math.min(Math.floor(f)+1,43)-frame())/.03));
    };
    delay(()=>void sample().catch(warn),(16-frame())/.03);
  }
  function draw(slot,program,eventId) {
    const { handId,instanceId,casterId,dpi } = slot.state;
    const closing = end(program.at(-1).cue);
    const layers = [];
    let offset = 0;
    for (const step of program) {
      const current = layersFor({...slot.state,...step});
      let span = 0;
      for (const raw of current) {
        const layer = {...raw,delay:offset+(raw.delay || 0)};
        if (closing) {
          delete layer.attachedTo;
          delete layer.pose;
          delete layer.targetId;
        }
        const plan = planFor(layer,dpi);
        if (!plan?.url || !plan.position) continue;
        const duration = Number(Array.isArray(plan.duration) ? plan.duration[0] : plan.duration);
        if (!layer.persistent && !(duration > 0)) continue;
        layers.push({layer,plan,duration,push:step.cue==="spingi" && step.targetId ? step : null});
        // The critical flash lasts four frames beyond the 40-frame punch.
        // It completes on the victim while the separate hand is idle again.
        if (!layer.persistent && !layer.struck) span = Math.max(span,(raw.delay || 0) + duration);
      }
      offset += span;
    }
    if (!layers.length) return;
    const revision = ++slot.revision, role = program.at(-1);
    const event = {eventId,lifecycleId:instanceId,spellId:spell,zoneId:handId,casterId,
      targetIds:role.targetId ? [role.targetId] : [],dpi,mode:closing ? "end" : "start",layers:layers.map(l=>l.layer)};
    clearJob(slot.idle); clearJob(slot.flight);
    const host = clockNow();
    // Loading the first articulated pose can otherwise consume the contact
    // frames. Keep the existing pose until the host's scheduled switch.
    const prepare = ["invoca","pugno","critico","scarto","afferra","fallita"].includes(program[0].cue);
    const lead = host === null ? 0 : prepare ? PREPARE_AHEAD_MS : layers.some(l=>l.push) ? 900
      : closing ? 320 : slot.clips.size ? 160 : 0;
    const startAt = host === null ? null : host + lead;
    for (const id of slot.clips) retireAfter(slot,id,lead);
    slot.role = role;
    slot.activeTargets = new Set(program.map(s=>s.targetId).filter(Boolean));
    slot.busy = now() + lead + offset;
    const play = async ({layer,plan,duration,push},playAt) => {
      if (!live(slot,revision)) return;
      const tracks = playAt === null ? undefined : motion?.(layer);
      // The next loop can be prepared after a real drag has completed.
      const current = layer.persistent && layer.targetId===handId ? {...plan,position:slot.state.center} : plan;
      const item = buildLocalVideoItem(event,layer,current,playAt,tracks);
      if (push) item.disableAttachmentBehavior = [...new Set([...(item.disableAttachmentBehavior || []),"POSITION"])];
      await api.scene.local.addItems([item]);
      own(item.id);
      if (!live(slot,revision)) { await remove(item.id); return; }
      slot.clips.add(item.id);
      if (push) followPush(slot,revision,item.id,playAt,plan.position,push);
      if (!layer.persistent) retireAfter(slot,item.id,duration + (playAt === null ? 0 : playAt-clockNow()));
    };
    for (const entry of layers) {
      const {wait,playAt} = layerSchedule({startAt,delay:entry.layer.delay,now:host});
      const run = () => void play(entry,playAt).catch(warn);
      if (wait > 0) delay(run,wait);
      else run();
    }
    if (closing) {
      delay(()=>{
        if (live(slot,revision)) { clear(slot); slots.delete(handId); }
      },lead+offset+20);
    } else if (offset > 0) {
      // Split overlays (release of A followed by capture of B) stop watching
      // the previous target as soon as the new stable pose is reached.
      delay(()=>{
        if (live(slot,revision)) slot.activeTargets = new Set(role.targetId ? [role.targetId] : []);
      },offset+lead);
    }
  }

  function rest(slot) {
    return slot.state.links.find(link=>link.key===slot.preferred)
      || slot.state.links[0] || {cue:"vigile"};
  }
  function settle(slot,wait=0) {
    clearJob(slot.idle);
    const version = slot.revision;
    const run = () => {
      if (!live(slot,version) || slot.closing) return;
      const role = rest(slot);
      if (slot.role && role.cue === slot.role.cue && role.key === slot.role.key
          && role.size === slot.role.size && !moved(role.target,slot.role.target)) return;
      draw(slot,[role],slot.state.instanceId+":resume:"+version);
    };
    if (wait) slot.idle = delay(run,wait); else run();
  }
  function release(link) {
    return {...link,cue:link.cue==="riparo" ? "libera" : "lascia"};
  }
  function freeFlight(slot,previous) {
    if (slot.role?.cue !== "volo") {
      const {x,y} = slot.state.center;
      draw(slot,[{cue:"volo",target:{x:2*x-previous.x,y:2*y-previous.y}}],slot.state.instanceId+":fly:"+slot.revision);
    }
    clearJob(slot.flight);
    // Keep moving while the drag supplies samples. A single discrete update
    // also gets its flight, ending exactly at the real prop.
    slot.flight = delay(()=>settle(slot),480);
  }
  function observe(items,undo=false,initial=false) {
    const {dpi,gm} = context;
    const states = handScenes(items,dpi,gm);
    const permit = id => items.some(t=>t.id===id && (gm || publicToken(t)));
    context.items = items;
    for (const [id,slot] of slots) {
      if (slot.closing) {
        if (!permit(slot.state.casterId) || undo) {
          clear(slot);
          slots.delete(id);
        }
        continue;
      }
      const next = states.get(id);
      if (!next || next.instanceId !== slot.state.instanceId) {
        clear(slot);
        slots.delete(id);
        // Mere concealment never emits an outro. Only a committed removal
        // can use the last visible pose, for a short time and in this scene.
        if (!undo && !items.some(i=>i.id===id) && permit(slot.state.casterId)) {
          recent.set(id,slot.state);
          delay(()=>{if(recent.get(id)===slot.state) recent.delete(id);},5000);
        } else recent.delete(id);
      }
    }
    for (const [id,state] of states) {
      recent.delete(id);
      let slot = slots.get(id);
      if (slot?.closing) {
        if (!undo && slot.state.instanceId === state.instanceId) continue;
        clear(slot); slots.delete(id); slot = null;
      }
      if (!slot) {
        slot = {state,revision:0,clips:new Set(),activeTargets:new Set()};
        slots.set(id,slot);
        // A newly placed hand normally receives invoca after the scene
        // delta. A reconnect or undo restores only the already active loop.
        settle(slot,initial || undo ? 0 : 450);
        continue;
      }
      const previous = slot.state, current = slot.role;
      slot.state = state;
      if (undo || [...slot.activeTargets].some(targetId=>!permit(targetId))) {
        clear(slot);
        slot.role = null;
        slot.activeTargets.clear();
        slot.preferred = null;
        settle(slot);
        continue;
      }
      const next = rest(slot);
      if (current?.key && !state.links.some(link=>link.key===current.key)) {
        // A confirmed escape or new command can arrive just after the source
        // mutation. Keep the previous pair for the correct release variant.
        if (!jobs.has(slot.idle)) {
          const revision = slot.revision;
          slot.idle = delay(()=>{
            if (live(slot,revision) && !slot.state.links.some(s=>s.key===current.key)) {
              draw(slot,[release(current),rest(slot)],state.instanceId+":release:"+current.key);
            }
          },380);
        }
      } else if (current?.key !== next.key || current?.key && (current.size!==next.size || moved(current.target,next.target)
          || moved(previous.center,state.center))) {
        if (!jobs.has(slot.idle)) settle(slot,380);
      } else if (!next.key && moved(previous.center,state.center) && now() >= (slot.busy || 0)) {
        freeFlight(slot,previous.center);
      }
    }
  }

  async function refresh(items,undo=false) {
    const gen = generation;
    const [access,role,dpi] = await Promise.all([enabled(),api.player.getRole(),api.scene.grid?.getDpi?.()]);
    if (gen !== generation || closed) return;
    if (!access || !role || !(dpi>0)) { reset(); return; }
    const gm = role==="GM";
    if (context && (context.gm!==gm || context.dpi!==dpi)) reset();
    const initial = !context, revision = generation;
    const latest = items || await api.scene.items.getItems();
    if (closed || revision !== generation || !Array.isArray(latest)) return;
    context = {gm,dpi};
    observe(latest,undo,initial);
  }
  const sync = () => task(()=>refresh());
  function receive(event) {
    const data = event?.data;
    if (!allowed.has(data?.cue) || !data.handId || !data.id || seen.has(data.id)) return;
    return task(async()=>{
      if (seen.has(data.id)) return;
      const {handId,cue,targetId,instanceId} = data;
      await refresh();
      if (!context) return;
      let slot = slots.get(handId);
      if (end(cue)) {
        if (slot || !recent.has(handId)) return;
        const state = recent.get(handId);
        if (state.instanceId !== instanceId || !context.items.some(t=>t.id===state.casterId && (context.gm || publicToken(t)))) return;
        recent.delete(handId);
        slot = {state,revision:0,clips:new Set(),activeTargets:new Set(),closing:true};
        slots.set(handId,slot);
      }
      if (!slot || slot.state.instanceId !== instanceId || slot.closing && !end(cue)) return;
      const actor = context.items.find(t=>t.id===targetId);
      const info = actor && (context.gm || publicToken(actor)) && subject(actor,context.dpi);
      if (!info && cue !== "invoca" && !end(cue)) return;
      const link = slot.state.links.find(l=>l.targetId===targetId && l.cue===(cue==="interponi" ? "riparo" : "presa"));
      if (["afferra","stritola","interponi"].includes(cue) && !link || cue==="sfugge" && link) return;
      if (seen.size>400) seen.delete(seen.values().next().value);
      seen.add(data.id);
      const steps = [];
      const old = slot.role;
      if (old?.key && !end(cue) && cue!=="sfugge" && !(cue==="stritola" && old.key===link?.key)
          && (old.cue==="riparo" || !slot.state.links.some(l=>l.key===old.key))) steps.push(release(old));
      steps.push({...info,cue});
      if (["afferra","stritola","interponi"].includes(cue)) slot.preferred = link.key;
      if (!["invoca","afferra","stritola","interponi"].includes(cue) && !end(cue)) steps.push(rest(slot));
      draw(slot,steps,data.id);
      if (cue==="invoca") slot.role={cue:"vigile"};
      if (["afferra","stritola","interponi"].includes(cue)) slot.role=link;
    });
  }
  const stop = api.broadcast.onMessage(channel,receive);
  const changes = api.scene.items.onChange?.((items,meta)=>{
    if (!context && !items?.some(active)) return;
    if (!slots.size && !recent.size && !items?.some(active)) return;
    return task(()=>refresh(items,meta?.origin==="undo"));
  });
  const roles = api.player.onChange?.(player=>{
    if (context && player?.role && context.gm !== (player.role==="GM")) { reset(); void sync(); }
  });
  void sync();
  return {sync,reset,dispose(){ closed=true; stop?.(); changes?.(); roles?.(); reset(); }};
}
