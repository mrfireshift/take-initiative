import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileDirections } from "../src/spellDirection.js";
import { matchedVisualLayerPlan, isMatchedSpellVisualSpell, buildMatchedVisualEvent,
  matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";
import { zoneVisualMetadata, EMBERS_ZONE_VISUAL_KEY, activeMatchedVisualLifecycles,
  rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { reminderVisual } from "../src/partySecondary.js";
import { web, daggers, silkScores, silkLayers, silkMask } from "../src/catalogueSilk.js";
import { burnedCells, silkHolds, silkGripLive, silkCells, silkPanel } from "../src/catalogueSilkFacts.js";
import { markCell, changeWeb } from "../src/catalogueSilkControls.js";
import { currentSilk, silkObserver, clipSilk } from "../src/catalogueSilkPlayback.js";
import { ANIMATION_META_KEY } from "../src/animationClockCore.js";
import { ID } from "../src/constants.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { zoneTriggerNoticesFromActivation } from "../src/zoneTriggerNoticeCore.js";
import { buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { visualHpWrite } from "../src/catalogueFacts.js";

const meta = ID + "/meta", marker = ID + "/spellStaticZone";
const point = (x,y) => ({x,y});
const parent = "parent", actor = "beast", caster = "mage", zoneId = "zone";
const area = { spellId:web, casterId:caster, instanceId:parent, role:"root" };
const fixture = (spellId=web, kind = "entry", outcome = spellId===web?"failed":"confirmed", pills = [], extra = []) => {
  const triggerId = (spellId===web?"web-save-on-":"cloud-of-daggers-damage-on-") + kind;
  const trigger = getSpellAreaRules(spellId).flatMap(r => r.zonePolicy?.triggers || []).find(t => t.id === triggerId);
  const a = { ...trigger, ...area, spellId, triggerId, id:"hit", zoneItemId:zoneId, targetIds:[actor,...extra] };
  const root = { id:zoneId, metadata:{ [marker]:{ ...area, spellId, triggerRuntime:{ pending:[a] } } } };
  const enemy = id => ({ id, name:id, metadata:{ [meta]:{ hp:30, hpMax:30, conditions:{ instances:pills } } } });
  const items = [{ id:caster, name:"Maga", metadata:{ [meta]:{ initiativeCard:{ spellSaveDC:15 } } } },
    root,enemy(actor),...extra.map(enemy)];
  const notices = zoneTriggerNoticesFromActivation(a,new Map(items.map(item => [item.id,item])));
  const notice = notices[0];
  const plan = buildReminderResolutionPlan({ notice, items, outcome, damageRoll:9 });
  return { notice, plan, items, notices, a };
};
const {effects} = compileDirections(silkScores);
function layers(id,args = {}) {
  return silkLayers({ score:silkScores.find(row => row.id===id), effects, mode:"start", casterId:caster,
    targets:[{ id:actor, center:point(90,240) }], placement:point(450,360), zoneId, dpi:150, ...args });
}
const key = layer => layer.effect.asset.split("/").at(-1).slice(0,-5);
function mutation({ plan, items }, overrides = {}) {
  const operation = plan.operations.find(op => op.type==="condition:add");
  const conditions = items[2].metadata[meta].conditions.instances;
  const applied = operation && { ...operation.options, id:"new", active:true, condition:operation.conditionName };
  const change = { ...visualHpWrite(actor,{hp:30},{hp:plan.hpChange?.after ?? 30}),
    before:{conditions}, after:{ conditions:applied ? [...conditions,applied] : conditions }, ...overrides };
  return { status:"applied", committed:true, changes:[change] };
}
const cue = (f,m = mutation(f)) => reminderVisual(f.notice,f.plan,f.items,m);
const preview = {type:"square", start:point(150,150),end:point(750,750),dpi:150};
const build = (id,args={})=>buildMatchedVisualEvent({ spellId:id, mode:"start", casterId:caster, zoneId,
  preview, targetIds:[], targets:[], eventId:"cast",lifecycleId:parent,sceneDpi:150,...args });

test("R4 e R3 · avvii, dimensione in caselle, cicli e uscite sui master approvati",()=>{
  const names = new Set(matchedVisualAssetUrls());
  const all = silkScores.flatMap(s=>s.phases.map(p=>effects[p.id].asset));
  assert.equal(new Set(all).size,11);
  for (const asset of all) {
    assert.match(asset,/^\/vfx\/s-(silk|daggers)-[a-z]+-A\.webm$/);
    assert(readFileSync(new URL("../public"+asset,import.meta.url)).includes(Buffer.from("V_VP9")));
  }
  assert(![...names].some(url=>/jb2a.*(web|dagger)/i.test(url)));
  for (const [id,prefix,start,loop,exit,intro,period,outro,cells] of [
    [web,"s-silk-","tela","trama","disperdi",44,120,35,5],
    [daggers,"s-daggers-","nube","lame","sfuma",46,92,30,2],
  ]) {
    assert(isMatchedSpellVisualSpell(id));
    const [opening,held] = build(id).layers;
    assert.deepEqual([opening,held,held.outro].map(key),[start,loop,exit].map(s=>prefix+s+"-A"));
    assert.deepEqual([opening,held,held.outro].map(l=>Math.round(l.effect.variants[0].duration*.03)),[intro,period,outro]);
    assert(!opening.persistent && held.persistent);
    assert.equal(held.delay,matchedVisualLayerPlan(opening,150).duration);
    for (const l of [opening,held]) {
      const plan = matchedVisualLayerPlan(l,150);
      assert.equal(plan.width/l.effect.dpi*plan.scale,cells);
      assert.deepEqual(l.center,point(450,450));
      assert.equal(l.attachedTo,"zone");
      assert.equal(l.layer,"DRAWING");
      assert(!l.targetId);
    }
    const [restored,...extra] = layers(id,{facts:{restoring:true}});
    assert.deepEqual(extra,[]);
    assert(restored.persistent && restored.delay===0);
    for (const args of [{placement:null},{zoneId:""},{mode:"end"},{casterId:""},{facts:{cue:"other"}}])
      assert.deepEqual(layers(id,args),[]);
    assert.deepEqual(build(id,{mode:"end"}).layers,[]);
    assert.equal(build(id,{zoneId:""}),null);
    const metric = layers(id,{gridScale:{multiplier:3,unit:"m"}})[0];
    const imperial = layers(id,{gridScale:{multiplier:10,unit:"ft"}})[0];
    assert.equal(metric.radius,37.5);
    assert.equal(metric.radius,imperial.radius);
  }
});

test("Ragnatela · occorre un nuovo Trattenuto proprio della zona, sia entrando che a inizio turno",()=>{
  for (const when of ["entry","turn-start"]) {
    const f = fixture(web,when,"failed",[],["altro"]);
    assert.equal(f.plan.status,"ready");
    const m = mutation(f), event = cue(f,m);
    assert.deepEqual(event.targetIds,[actor]);
    assert.equal(event.persistent,true);
    const [bind,hold] = layers(web,event);
    assert.deepEqual([bind,hold,hold.outro].map(key),["s-silk-lega-A","s-silk-vincolo-A","s-silk-sciogli-A"]);
    assert.equal(hold.delay,28000/30);
    assert.equal(hold.delay,matchedVisualLayerPlan(bind,150).duration);
    assert.equal(bind.attachedTo,"target");
    assert.equal(hold.targetId,actor);
    assert(!hold.outro.silkGrip);
    assert(!silkGripLive(f.items,event,hold));
    const held=m.changes[0].after.conditions[0];
    f.items[2].metadata[meta].conditions.instances=[held];
    assert(silkGripLive(f.items,event,hold));
    assert(!silkGripLive(f.items,{...event,zoneId:"other"},hold));
    assert.equal(cue(f,mutation(f)),undefined);
    assert.equal(cue(f,mutation(f,{after:{conditions:[]}})),undefined);
    for (const option of [{active:false},{condition:"Prono"},{sourceId:"other"},{parentEffectId:"other"},
      {spellId:"black-tentacles"},{effectId:"other"},{id:""}]) {
      f.items[2].metadata[meta].conditions.instances=[{...held,...option}];
      assert(!silkGripLive(f.items,event,hold));
    }
    assert.equal(cue(fixture(web,when,"passed")),undefined);
    assert.equal(cue(fixture(web,when,"immune")),undefined);
  }
});

test("Pugnali · un solo taglio sul soggetto che ha perso PF effettivi o temporanei",()=>{
  for (const when of ["entry","turn-start"]) {
    const f = fixture(daggers,when);
    assert.equal(f.plan.status,"ready");
    assert.equal(f.plan.hpChange.after,21);
    const event=cue(f);
    assert.deepEqual(event.targetIds,[actor]);
    const [cut,...other] = layers(daggers,event);
    assert.equal(key(cut),"s-daggers-taglio-A");
    assert.equal(cut.effect.accentMs,8000/30);
    assert.equal(cut.targetId,actor);
    assert.deepEqual(cut.struck,[actor]);
    assert.deepEqual(other,[]);
    assert(cut.oneShot && !cut.persistent);
    assert.equal(cue(f,mutation(f,visualHpWrite(actor,{hp:10},{hp:10}))),undefined);
    assert.equal(cue(f,mutation(f,visualHpWrite("other",{hp:10},{hp:8}))),undefined);
    assert(cue(f,mutation(f,visualHpWrite(actor,{hp:10,tempHp:8},{hp:10,tempHp:1}))));
    assert(!cue({...f,plan:{...f.plan,outcome:"ignored"}},mutation(f)));
    assert.deepEqual(layers(daggers,{...event,facts:{...event.facts,restoring:true}}),[]);
  }
});

test("Le due finestre leggono lo stesso esito e rifiutano replay, errori e zone non correlate",()=>{
  for (const spellId of [web,daggers]) {
    const f = fixture(spellId), m = mutation(f);
    const panel = { spell:{id:spellId},caster:f.items[0],spellInstanceId:parent,triggerRootItems:[f.items[1]],
      requestedZoneTrigger:f.a,entries:[{item:f.items[2]}],visualOutcomes:{[actor]:f.plan.outcome},
      command:{targeting:{targetIds:[actor,actor,"other"]}} };
    assert.deepEqual(silkPanel(panel,m),[cue(f,m)]);
    for (const flags of [{duplicate:true},{committed:false},{status:"failed"}]) {
      assert.deepEqual(silkPanel(panel,{...m,...flags}),[]);
      assert.equal(cue(f,{...m,...flags}),undefined);
    }
    assert.deepEqual(silkPanel({...panel,requestedZoneTrigger:null},m),[]);
    assert.deepEqual(silkPanel({...panel,spellInstanceId:"wrong"},m),[]);
    assert.deepEqual(silkPanel({...panel,visualOutcomes:{[actor]:"passed"}},m),[]);
    assert.deepEqual(silkPanel({...panel,triggerRootItems:[]},m),[]);
    assert(!cue({...f,plan:{...f.plan,activationId:"wrong"}},m));
    assert(!cue({...f,plan:{...f.plan,sourceId:"wrong"}},m));
    if (spellId===daggers)
      assert.deepEqual(silkPanel(panel,null,[visualHpWrite(actor,{hp:30},{hp:28})]),[cue(f,m)]);
  }
});

test("Ripresa · solo cicli ancora validi, fori, radice traslata e più creature indipendenti",()=>{
  const f=fixture(), held=mutation(f).changes[0].after.conditions;
  f.items[2].metadata[meta].conditions={instances:held};
  const owner=f.items[1];
  owner.position=point(300,-150);
  owner.metadata[EMBERS_ZONE_VISUAL_KEY]=zoneVisualMetadata({ preview,zonePosition:point(0,0) });
  assert(markCell(owner,caster,parent,9,100));
  const options={zoneMetaKey:marker,isSpellVisual:isMatchedSpellVisualSpell};
  const restored=()=>activeMatchedVisualLifecycles(f.items,options).flatMap(entry=>{
    const event=buildMatchedVisualEvent({ ...entry,targets:entry.targetIds.length
      ? [{id:entry.targetIds[0],center:point(240,450),diameter:150}] : [],sceneDpi:150 });
    return rehydrationLayers(event.layers,{hasPreview:!!entry.preview});
  });
  const [floor,grip,...remaining]=restored();
  assert.equal(key(floor),"s-silk-trama-A");
  assert.deepEqual(floor.center,point(750,300));
  assert.deepEqual(floor.cutCells,{side:4,span:5,holes:[9]});
  assert.equal(key(grip),"s-silk-vincolo-A");
  assert.equal(grip.targetId,actor);
  assert.equal(remaining.length,0);
  f.items.push({...structuredClone(f.items[2]),id:"other"});
  assert.equal(silkHolds(f.items).size,2);
  assert.equal(restored().length,3);
  held[0].active=false;
  assert.deepEqual(restored().map(l=>l.targetId),[undefined,"other"]);
  f.items.splice(1,1);
  assert.deepEqual(restored(),[]);
});

test("Brucia · centro delle sedici caselle, ritaglio da F27 e ripristino esplicito, solo metadati VFX",()=>{
  const {items}=fixture(), root=items[1], original=structuredClone(root);
  for (let k=0;k<16;k++) {
    const [burn] = build(web,{facts:{cue:"burn",index:k}}).layers;
    assert.equal(key(burn),"s-silk-brucia-A");
    assert(burn.fixedPoint && burn.oneShot && !burn.targetId && !burn.attachedTo);
    assert.deepEqual(burn.center,point(225+150*(k%4),225+150*Math.floor(k/4)));
    assert(markCell(root,caster,parent,k,1400+k*5));
    assert(!markCell(root,caster,parent,k,1700));
  }
  assert.equal(currentSilk(root,2299).wait,1);
  assert.equal(currentSilk(root,2299).mask,undefined);
  assert.deepEqual(currentSilk(root,2300).mask.holes,[0]);
  assert.equal(currentSilk(root,2375).mask.holes.length,16);
  assert.deepEqual(burnedCells(root,"other"),[]);
  const rects=[];
  clipSilk({clearRect:(...args)=>rects.push(args)},800,800,silkMask([9,0,9,-1,16]));
  assert.deepEqual(rects,[[80,80,160,160],[240,400,160,160]]);
  for (const k of ["2",16,-1,1.25,NaN]) {
    assert(!markCell(root,caster,parent,k,0));
    assert.deepEqual(layers(web,{facts:{cue:"burn",index:k}}),[]);
  }
  assert(!markCell(root,"wrong",parent,null));
  assert(!markCell(root,caster,"other",null));
  assert(markCell(root,caster,parent,null));
  assert.deepEqual(root,original);
  assert(!markCell(fixture(daggers).items[1],caster,parent,1,1));
});

test("Comando GM · ridisegno della sola casella confermata e niente secondo invio",async()=>{
  const {items}=fixture();
  items[0].metadata[meta][ID+"/concentration"]={web:{spellId:web,instanceId:parent}};
  const events=[];
  let role="PLAYER";
  const api={player:{getRole:async()=>role},scene:{items:{
    getItems:async ids=>ids?items.filter(t=>ids.includes(t.id)):items,
    updateItems:async(ids,fn)=>fn(items.filter(t=>ids.includes(t.id))),
  }}};
  const mark=index=>changeWeb({api,casterId:caster,instanceId:parent,current:()=>true,index,
    send:async e=>{events.push(e);return {sent:true};}});
  assert(!await mark(5));
  role="GM";
  assert(await mark(5));
  assert(!await mark(5));
  assert.deepEqual(events[0].facts.zoneOf,parent);
  assert.equal(events[0].facts.index,5);
  assert.equal(events[0].facts.cue,"burn");
  assert.equal(events[0].zoneId,zoneId);
  assert.deepEqual(items[1].metadata[silkCells].holes,[5]);
  assert(await mark(null));
  assert(!items[1].metadata[silkCells]);
  delete items[0].metadata[meta][ID+"/concentration"];
  assert(!await mark(5));
  assert.equal(events.length,1);
});

test("Lettore · aggiorna la maschera nel ciclo già avviato e preserva i fori in disperdi",()=>{
  const {items}=fixture(), root=items[1], removed=[], queue=[];
  let now=1000;
  const [opening,loop]=layers(web);
  const event={spellId:web,lifecycleId:parent,zoneId};
  const item={id:"base",metadata:{[ANIMATION_META_KEY]:{startAt:500}}};
  const updateItems=async(ids,fn)=>fn([item]);
  const active=new Map([[parent,[{itemId:item.id,outro:{event,layer:loop}}]]]);
  const reader=silkObserver({api:{scene:{local:{updateItems}}},active,clock:()=>now,clear:id=>removed.push(id),
    recover:()=>{},schedule:(fn,delay)=>queue.push([fn,delay])});
  reader.observe(items,"a");
  reader.follow(event,item,loop,500,()=>true);
  assert(markCell(root,caster,parent,9,1000));
  reader.observe(items,"a");
  const motion=item.metadata[ANIMATION_META_KEY];
  assert(!motion.cutCells);
  const [fn,wait]=queue.shift();
  assert.equal(wait,900);
  now=1900;fn();
  assert.deepEqual(motion.cutCells.holes,[9]);
  assert.equal(motion.startAt,500);
  assert.deepEqual(loop.cutCells.holes,[9]);
  assert(!opening.cutCells);
  assert(markCell(root,caster,parent,null));
  reader.observe(items,"a");
  assert(!motion.cutCells && !loop.cutCells);
  assert(markCell(root,caster,parent,7,800));
  reader.observe(items,"a");
  reader.observe(items.filter(t=>t!==root),"a");
  assert.deepEqual(removed,[parent]);
  assert.deepEqual(loop.cutCells.holes,[7]);
  reader.reset();
});

test("Ogni vincolo termina una volta sola. L’annullamento non emette sciogli",()=>{
  const f=fixture(), hold=mutation(f).changes[0].after.conditions[0];
  const target=f.items[2];
  target.metadata[meta].conditions={instances:[hold]};
  const active=new Map(), removed=[];
  const reader=silkObserver({active,clear:id=>{removed.push([id,!!active.get(id)[0].outro]);active.delete(id);},
    schedule:()=>{},clock:()=>null});
  const [id]=silkHolds(f.items).keys();
  for (const undo of [false,true]) {
    hold.active=true;
    active.set(id,[{outro:{}}]);
    reader.observe(f.items,1);
    hold.active=false;
    reader.observe(f.items,1,undo);
    reader.observe(f.items,1);
  }
  assert.deepEqual(removed,[[id,true],[id,false]]);
  reader.reset();
});

test("Owlbear · maschera locale sul ciclo in movimento e ritorno al WebM originale",async()=>{
  const {items}=fixture(), root=items[1], urls=[], rectangles=[];
  const item={id:"base",image:{url:"/vfx/s-silk-trama-A.webm",mime:"video/webm"}};
  const source=structuredClone(item.image);
  const old=globalThis.document;
  let video,nextFrame;
  const canvas={toDataURL:()=>"data:image/png;base64,AAA",getContext:()=>({
    drawImage:()=>{},clearRect:(...args)=>rectangles.push(args),
  })};
  globalThis.document={createElement(tag){
    if (tag==="canvas") return canvas;
    return video={videoWidth:800,videoHeight:800,duration:4,ended:false,
      play:async()=>video.onplaying(),pause(){},load(){},removeAttribute(){},
      requestVideoFrameCallback(fn){nextFrame=fn;}};
  }};
  const local={updateItems:async(ids,fn)=>{fn([item]);urls.push(item.image.url);}};
  const reader=silkObserver({api:{scene:{local}},active:new Map(),clock:()=>null,schedule:()=>{}});
  try {
    reader.observe(items,"a");
    const [,loop]=layers(web);
    const stop=reader.follow({spellId:web,lifecycleId:parent},item,loop,null,()=>true);
    assert(!video);
    markCell(root,caster,parent,9,0);
    reader.observe(items,"a");
    assert(video.loop && video.muted);
    assert.equal(video.src,source.url);
    video.onloadedmetadata();
    await Promise.resolve();
    assert.equal(item.image.mime,"image/png");
    assert.deepEqual(rectangles.at(-1),[240,400,160,160]);
    markCell(root,caster,parent,0,0);
    reader.observe(items,"a");
    await nextFrame();
    assert.deepEqual(rectangles.slice(-2),[[80,80,160,160],[240,400,160,160]]);
    markCell(root,caster,parent,null);
    reader.observe(items,"a");
    assert.deepEqual(item.image,source);
    stop();
    await nextFrame();
    assert.equal(urls.length,3);
  } finally {
    reader.reset();
    if (old===undefined) delete globalThis.document;
    else globalThis.document=old;
  }
});
