import { campaignMode, hasCapability, hostClock, onCampaignModeChange, privateMap, sendTo } from "#platform";
import { ID } from "./constants.js";
import { PREPARE_AHEAD_MS } from "./animationClockCore.js";
import { outsideActors, outsideState } from "./catalogueAmbientFacts.js";
import { approveSensor, sensorAudience, sensorVisibleHere, scryActive, SENSOR_CONTROL, SENSOR_VIEW } from "./catalogueAmbientSensorFacts.js";
import { sensorFilm, sensorImage } from "./catalogueAmbientSensorFilm.js";

const key = ID + "/active-scrying";
const renewal = 1500, lease = 5000, reconnect = 20000;
const id = value => typeof value === "string" && value.length > 0;
const gmFor = (context, from) => id(from) && context.party.some(p => p.role === "GM" && p.connectionId === from);
const openScene = c => outsideState(c.metadata) && outsideActors(c.items);

// Like classFeatureRuntime's session renewals, restricted to this GM tab,
// identity, campaign, scene and floor. Only the current decisions survive a
// short page reload. No log, shared token flags, room keys or persistent DB.
export function sensorSession(store) {
  function remove() { try { store?.removeItem(key); } catch {} }
  function scope(c) {
    return c.role === "GM" && c.map?.scene && c.mode && c.room && c.player
      ? JSON.stringify([c.room,c.mode,c.player,c.map.scene,c.map.floor]) : "";
  }
  function save(c, rows) {
    const owner=scope(c);
    if (!rows.length || !owner) { remove(); return; }
    try { store?.setItem(key,JSON.stringify({ owner, checked:c.now, rows })); }
    catch { remove(); }
  }
  function read(c) {
    if (!scope(c) || !id(c.connection)) { remove(); return []; }
    try {
      const current=JSON.parse(store?.getItem(key) || "null");
      if (current?.owner === scope(c) && c.now>=current.checked && c.now-current.checked<=reconnect) {
        const valid=current.rows.filter(row => id(row?.key) && Number.isFinite(row.start) &&
          Array.isArray(row.eyes) && row.eyes.length && sensorAudience(c,row)?.eyes.length===row.eyes.length);
        save(c,valid);
        return valid;
      }
    } catch {}
    remove();
    return [];
  }
  return { read, save, remove, scope };
}

function tabStorage() {
  try { return globalThis.sessionStorage; } catch { return null; }
}

async function snapshot(api, service) {
  const [role,player,connection,party,items,metadata,dpi,scale] = await Promise.all([
    api.player.getRole(),api.player.getId(),api.player.getConnectionId(),api.party.getPlayers(),
    api.scene.items.getItems(),api.scene.getMetadata(),api.scene.grid.getDpi(),api.scene.grid.getScale(),
  ]);
  const grid=scale?.parsed || scale;
  const cell=grid?.multiplier>0 ? dpi*(/^m/i.test(grid.unit)?1.5:5)/grid.multiplier : dpi;
  const now=service.now();
  if (!id(connection) || !id(player) || !Number.isFinite(now) || !(cell>0)) return null;
  return { role,player,connection,party,items,metadata,dpi,cell,now,room:api.room.id,mode:service.mode(),
    map:role==="GM" ? service.map() : null };
}

// One owner per background window. The GM keeps the decision. An observer
// receives a leased pose, never the caster, subject, spell record or roster.
// The lease also removes it if the issuing GM goes away without a goodbye.
export function mountSensor(api, { buildImage, own, remove, enabled,
  addressable=hasCapability("addressedMessages"), deliver=sendTo, mode=campaignMode, modeChanged=onCampaignModeChange,
  now=hostClock(), map=()=>privateMap()?.current(), storage=tabStorage(), timer=setTimeout, cancel=clearTimeout }) {
  if (!addressable || !now || !api.party?.getPlayers) return null;
  const recovery=sensorSession(storage), grants=new Map(), images=new Map();
  let stopped=false, generation=0, owner="", timeout, pending=Promise.resolve(), refreshQueued=false;
  const send=(player,body)=>deliver({players:[player]},SENSOR_VIEW,body);
  const close=(k,fade=false)=>{
    const row=images.get(k);
    if (!row) return;
    images.delete(k);
    remove(row.id,fade ? sensorFilm.fadeOut*1000/30 : 0);
  };
  function withdraw(row,ended=false) {
    for (const player of row.sent.keys()) void send(player,{kind:ended?"end":"stop",key:row.grant.key}).catch(()=>{});
    grants.delete(row.grant.instance);
  }
  function reset() {
    generation++;
    cancel(timeout);
    for (const row of grants.values()) withdraw(row);
    for (const k of images.keys()) close(k);
    owner="";
    recovery.remove();
  }
  function store(c) { recovery.save(c,[...grants.values()].map(row=>row.grant)); }
  function install(grant) {
    const prior=grants.get(grant.instance);
    if (prior) withdraw(prior);
    grants.set(grant.instance,{grant,sent:new Map()});
  }

  async function publish(c, row, current, force) {
    const {grant,sent}=row, audience=sensorAudience(c,grant);
    if (!audience) {
      withdraw(row,openScene(c) && !scryActive(c,grant));
      return;
    }
    grant.eyes=audience.eyes;
    const recipients=new Map();
    for (const eye of audience.eyes) if (!recipients.has(eye.player)) recipients.set(eye.player,eye.id);
    for (const player of sent.keys()) if (!recipients.has(player)) {
      sent.delete(player);
      await send(player,{kind:"stop",key:grant.key});
    }
    const {x,y}=audience.at;
    for (const [player,eye] of recipients) {
      if (!current()) return;
      const last=sent.get(player);
      if (!force && last && last.x===x && last.y===y && last.eye===eye && c.now-last.time<renewal) continue;
      if (await send(player,{kind:"pose",key:grant.key,eye,at:{x,y},start:grant.start,until:c.now+lease}))
        sent.set(player,{x,y,eye,time:c.now});
    }
  }

  async function receive(c, message, current) {
    const {data:v,connectionId}=message;
    if (!gmFor(c,connectionId) || !id(v?.key)) return;
    const old=images.get(v.key);
    if (old && old.from!==connectionId) return;
    if (v.kind==="stop" || v.kind==="end") { close(v.key,v.kind==="end"); return; }
    if (v.kind!=="pose" || !Number.isFinite(v.start) || !Number.isFinite(v.until) ||
        v.until<=c.now || v.until>c.now+2*lease || !sensorVisibleHere(c,v)) { close(v.key); return; }
    if (old) {
      const moved=old.at.x!==v.at.x || old.at.y!==v.at.y;
      Object.assign(old,{at:v.at,until:v.until,eye:v.eye});
      if (moved) await api.scene.local.updateItems([old.id],items=>{
        if (current() && items[0]?.id===old.id) items[0].position={x:v.at.x,y:v.at.y};
      });
      return;
    }
    const item=sensorImage(buildImage,c,v);
    await api.scene.local.addItems([item]);
    if (!current()) { await api.scene.local.deleteItems([item.id]); return; }
    own(item.id);
    images.set(v.key,{id:item.id,from:connectionId,eye:v.eye,at:v.at,until:v.until});
  }

  async function step(input,current) {
    const c=await snapshot(api,{mode,now,map});
    if (!current()) return;
    if (!c || !await enabled()) { if (current()) reset(); return; }
    if (!current()) return;
    if (c.role==="GM") {
      const scope=recovery.scope(c);
      if (!scope || owner && owner!==scope) { reset(); return; }
      owner=scope;
      if (input.resume) for (const grant of recovery.read(c)) install(grant);
      const local=input.control;
      if (local?.connectionId===c.connection) {
        const q=local.data;
        if (q?.action==="revoke") {
          const prior=grants.get(q.instance);
          if (prior && prior.grant.casterId===q.casterId) withdraw(prior);
        }
        if (q?.action==="approve") {
          const grant=approveSensor(c,q);
          if (grant) install({...grant,key:crypto.randomUUID(),start:c.now+PREPARE_AHEAD_MS});
          else void api.notification?.show("Scrutare · verifica concentrazione, osservatori e portata.","WARNING");
        }
      }
      for (const row of grants.values()) {
        if (!current()) return;
        await publish(c,row,current,input.reissue);
      }
      if (current()) store(c);
    } else {
      if (owner || grants.size) { reset(); return; }
      if (input.resume) recovery.remove();
      for (const [k,v] of images) if (v.until<=c.now || !gmFor(c,v.from) || !sensorVisibleHere(c,v)) close(k);
      if (c.role==="PLAYER" && input.view) await receive(c,input.view,current);
    }
    if (!current()) return;
    cancel(timeout);
    if (grants.size || images.size) timeout=timer(()=>void run({reissue:true}),renewal);
  }
  function run(input) {
    const revision=generation;
    const current=()=>!stopped && revision===generation;
    pending=pending.then(()=>current() && step(input,current)).catch(()=>{ if (current()) reset(); });
    return pending;
  }
  function changed() {
    if ((!grants.size && !images.size) || refreshQueued) return;
    refreshQueued=true;
    void run({}).finally(()=>{ refreshQueued=false; });
  }
  const offLocal=api.broadcast.onMessage(SENSOR_CONTROL,msg=>run({control:msg}));
  const offView=api.broadcast.onMessage(SENSOR_VIEW,msg=>run({view:msg}));
  const offParty=api.party.onChange?.(()=>{ if (grants.size || images.size) void run({reissue:true}); });
  const offMode=modeChanged(reset);
  const offPlayer=api.player.onChange?.(changed);
  const ready=run({resume:true});
  return { ready, changed, reset, flush:()=>pending, stop() {
    stopped=true;
    reset();
    offMode?.(); offLocal?.(); offView?.(); offParty?.(); offPlayer?.();
  } };
}
