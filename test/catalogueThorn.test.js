import test from "node:test";
import assert from "node:assert/strict";
import { thornContact,thornScores,whip,brood,spray,burst } from "../src/catalogueThorn.js";
import { impactBatch } from "../src/consoleImpactCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { lengthAt,thornReel,reelFrame } from "../src/catalogueThornGuide.js";
import { recordedThorn,thornOptions } from "../src/catalogueThornFacts.js";
import { buildMatchedVisualEvent,matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { directionFor } from "../src/spellDirection.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { independentRays,layerAnchors,publicRays } from "../src/visualAudience.js";
import { prepareThorn,followThorn } from "../src/catalogueThornPlayback.js";
import { thornPanel } from "../src/catalogueThornPanel.js";

const caster={id:"a",center:{x:75,y:75},diameter:150};
const enemy={id:"b",center:{x:675,y:75},diameter:150};
const other={id:"c",center:{x:75,y:225},diameter:150};
const items=[caster,enemy,other].map(({id,center})=>({id,position:center}));
const event=(spellId,facts={},targets=[enemy],extra={})=>buildMatchedVisualEvent({
  spellId,facts,sceneDpi:150,caster,casterId:"a",eventId:"go",targetIds:targets.map(t=>t.id),targets,...extra,
});
const names=e=>e?.layers.map(l=>l.effect.asset.slice(13,-5))||[];
const motion=(e,actors=[caster,enemy,other])=>[...portraitMotion(e,e?.layers||[],actors).values()].flat();
const facts=(outcome,step)=>({outcomes:{b:outcome},thornSteps:{b:step}});

test("Quattro contratti e sei soli moduli locali. Nessun finale o ritorno",()=>{
  assert.equal(thornScores.length,4);
  assert.deepEqual(thornScores.flatMap(s=>s.phases.map(p=>p.clip)),[
    "s-thorn-whip-A","s-thorn-hook-A","s-thorn-whiff-A","s-thorn-brood-A","s-thorn-spray-A","s-thorn-blades-B"]);
  for(const s of thornScores){
    assert.equal(directionFor(s.id)?.thorn,true);
    assert.equal(buildSpellUnifiedPanelContract({spellId:s.id}).execution.recordOnly,s.id!==burst);
    assert.deepEqual(names(event(s.id,{restoring:true})),[]);
    assert.deepEqual(names(event(s.id,{},[enemy],{mode:"end",lifecycleId:"closing"})),[]);
  }
});

test("Frusta · colpo e mancato gemelli, nessun uncino prima del contatto",()=>{
  const e=event(whip,{outcomes:{b:"critical",c:"miss"}},[enemy,other]);
  assert.deepEqual(names(e),["whip-A","hook-A","whiff-A"]);
  assert.deepEqual(e.layers.map(l=>l.targetId),["b","b","c"]);
  const [stem,hook,miss]=e.layers;
  assert.equal(hook.attachedTo,"target");
  assert.deepEqual(hook.center,enemy.center);
  assert.equal(hook.delay,10*1000/30);
  assert.equal(matchedVisualLayerPlan(stem,150).scale,1);
  assert.equal(matchedVisualLayerPlan(miss,150).scale,1);
  assert.equal(matchedVisualLayerPlan(stem,150).offset.x,4/3);
  assert(Math.abs(miss.rotation-88.281642)<.00001);
  assert.equal(stem.reel.moving,undefined);
  assert.deepEqual(motion(e),[]);
  for(const result of ["failed","immune","passed","",null])assert(!event(whip,facts(result,2)));
});

test("Guida R1 · la punta segue il contatto e la presa. La base si ritira, nessun fotogramma regredisce",()=>{
  for(const miss of [false,true])for(const range of [1,1.4,2,3,4,4.1,5,5.9,6])for(const pull of [0,1,2]){
    if(range<=pull || miss&&pull)continue;
    const reel=thornReel(range,miss,pull);
    let last=0;
    for(let i=0;i<reel.frames.length;i++){
      const [f,cut]=reelFrame(reel,i,true);
      assert(f>=last&&f<=i);last=f;
      const actual=lengthAt(f,miss)-8*cut;
      assert(Math.abs(actual-lengthAt(i,miss,range,pull))<1e-8);
      if(!miss&&i===10)assert(Math.abs(actual-range)<1e-8);
      if(!miss&&i===24)assert(Math.abs(actual-(range-pull))<1e-8);
    }
    assert.equal(last,miss?34:38);
  }
  assert.equal(thornReel(-1),undefined);
  assert.equal(reelFrame({lead:.125,frames:[[0,1]]},0),undefined);
  assert.deepEqual(thornReel(6,false,2).moving.map((row,i)=>row[0]===i&&row[1]===0),Array(39).fill(true));
});

test("Trazione dichiarata · due caselle F13–24, mai sopra uno spostamento reale",()=>{
  const e=event(whip,facts("hit",2));
  const [m]=motion(e);
  assert.equal(m.id,"b");assert.equal(m.keys.length,39);
  assert.deepEqual(m.keys[13],[13,0,0]);assert.deepEqual(m.keys[24],[24,-300,0]);
  assert.deepEqual(m.keys[38],[38,0,0]);
  assert.equal(e.layers[1].followPortrait,"b");
  assert.deepEqual(motion(e,[caster,{...enemy,center:other.center}]),[]);
  assert.deepEqual(motion({...e,eventId:"rehydrate:cast"}),[]);
  assert.deepEqual(motion({...e,layers:[...e.layers,{effectId:"movement",slide:{id:"b"}}]}),[]);
  assert.deepEqual(motion(event(whip,facts("miss",2))),[]);
  assert.deepEqual(motion(event(whip,facts("hit",2),[{...enemy,center:other.center}])),[]);
  assert.deepEqual(motion(event(whip,facts("hit",2)),[caster,{...enemy,diameter:450}]),[]);
});

test("Infestazione · via bloccata o passo effettivo, nessuna direzione inventata",()=>{
  for(const outcome of ["passed","immune","hit","miss",undefined])assert(!event(brood,facts(outcome,"east")));
  const still=event(brood,facts("failed"));
  assert.deepEqual(names(still),["brood-A"]);assert.deepEqual(motion(still),[]);
  assert.equal(still.layers[0].attachedTo,"target");
  const e=event(brood,{outcomes:{b:"failed",c:"passed"},thornSteps:{b:"east",c:"west"}},[enemy,other]);
  assert.deepEqual(names(e),["brood-A"]);assert.equal(e.layers[0].followPortrait,"b");
  const variants={east:[150,0],north:[0,-150],south:[0,150],west:[-150,0]};
  for(const [name,value] of Object.entries(variants)){
    const [m]=motion(event(brood,facts("failed",name)));
    assert.deepEqual(m.keys[26],[26,0,0]);
    assert.deepEqual(m.keys[37],[37,...value]);
    assert.deepEqual(m.keys[48],[48,0,0]);
  }
});

test("Spruzzo usa l'asse di due caselle. Turbine è personale anche con TS tutti superati",()=>{
  const e=event(spray,{outcomes:{b:"failed",c:"passed"}},[enemy,other]);
  assert.deepEqual(names(e),["spray-A","spray-A"]);
  const p=matchedVisualLayerPlan(e.layers[1],150);
  assert.equal(p.offset.x,1/3);
  assert.equal(p.scaleX,.5);assert.equal(p.scaleY,1);
  assert.equal(p.rotation,90);assert.deepEqual(p.position,caster.center);
  assert.equal(event(spray,{},[]),null);
  const a=event(burst,{outcomes:{b:"passed",c:"passed"}},[enemy,other]);
  assert.deepEqual(names(a),["blades-B"]);
  assert.equal(a.layers[0].radius,75);
  assert.deepEqual(a.layers[0].center,caster.center);
  assert.equal(a.layers[0].attachedTo,"caster");
  assert.deepEqual(a.targetIds,["a"]);
  assert.deepEqual(names(event(burst,{},[])),["blades-B"]);
  assert.deepEqual(motion(a),[]);
});

test("Esiti registrati · un solo lancio e un solo tavolo. Precedenza a dati reali, blocco dopo uno spostamento",()=>{
  const input={spellId:whip,casterId:"a",ids:["b","c"]};
  const choice={...input,picks:["pull2","miss"],origins:Object.fromEntries(items.map(i=>[i.id,i.position]))};
  const request={...input,items,after:items,choice};
  const outcomes={b:"hit",c:"miss"};
  assert.deepEqual(recordedThorn(request),{outcomes,thornSteps:{b:2}});
  assert.deepEqual(recordedThorn({...request,attack:"miss"}),{outcomes:{b:"miss",c:"miss"}});
  assert.deepEqual(recordedThorn({...request,native:{b:"immune"}}),{outcomes:{b:"immune",c:"miss"}});
  assert.deepEqual(recordedThorn({...request,ids:["c","b"]}),{outcomes:{}});
  assert.deepEqual(recordedThorn({...request,after:[]}),{outcomes});
  assert.deepEqual(recordedThorn({...request,after:items.map(i=>i.id==="b"?{...i,position:other.center}:i)}),{outcomes});
  assert.deepEqual(recordedThorn({...request,spellId:brood}),{outcomes:{}});
  const steps=thornOptions(brood,true).slice(2);
  assert.deepEqual(steps.map(a=>a[3]),["north","south","east","west"]);
  for(const spellId of [whip,brood])assert(thornOptions(spellId,false).every(a=>a.length===3));
});

test("Infestazione e Trucchetto Potente · il danno effettivo non concede un passo",()=>{
  const e=event(brood,{...facts("passed","north"),damaged:["b"]});
  assert.deepEqual(names(e),["brood-A"]);
  assert.deepEqual(motion(e),[]);
});

test("Console · il riscontro segue il contatto, senza aggiungere destinatari nel messaggio",()=>{
  const start=2000;
  for(const [id,n] of [[whip,10],[brood,17],[spray,10],[burst,13]]){
    const e=event(id,facts(id===whip?"hit":"failed"));
    const ids=id===burst?["b","c"]:["b"];
    const hits=e.layers.flatMap(layer=>hitReactions({
      layer:thornContact(layer,ids),url:layer.effect.asset,targetIds:ids,playAt:start+layer.delay,duration:1300,
    }));
    assert(!e.layers.some(layer=>layer.struck));
    const [one]=impactBatch(["b"],hits,start);
    assert.equal(one.tokenId,"b");
    assert.equal(Math.round((one.at-start)*.03),n);
    assert.deepEqual(impactBatch([],hits,start),[]);
    assert.equal(hits.filter(h=>h.tokenId==="b").length,1);
  }
  const miss=event(whip,facts("miss")).layers[0];
  assert.equal(thornContact(miss,["b"]),miss);
});

test("Gemelli · il destinatario visibile conserva soltanto il suo ramo",()=>{
  const data={outcomes:{b:"failed",c:"failed"},thornSteps:{b:"east",c:"west"}};
  for(const [id,proof,expected] of [[whip,{outcomes:{b:"hit",c:"miss"}},["whip-A","hook-A"]],
    [brood,data,["brood-A"]],[spray,data,["spray-A"]]]){
    const e=event(id,proof,[enemy,other]);
    assert(independentRays(e));
    const visible=publicRays(e,[caster,enemy,{...other,visible:false}]);
    assert.deepEqual(visible.targetIds,["b"]);
    assert.deepEqual(names(visible),expected);
    assert.deepEqual(visible.layers.flatMap(l=>layerAnchors(e,l)),expected.flatMap(()=>["a","b"]));
    assert(!JSON.stringify(visible).includes('"c"'));
    assert.equal(publicRays(e,[{...caster,visible:false},enemy,other]),null);
  }
});

test("Owlbear · ritaglio locale a F10 sul solo video, nessuna posizione toccata",async t=>{
  const original=globalThis.document;
  const ops=[];
  const ctx={clearRect:(...args)=>ops.push(["clear",...args]),drawImage:(v,...args)=>ops.push(["draw",...args])};
  const canvas={getContext:()=>ctx,toDataURL:()=>"data:image/png;base64,fixture"};
  const video={videoWidth:960,videoHeight:360,removeAttribute(k){delete this[k]},load(){}};
  globalThis.document={createElement:k=>k==="video"?video:canvas};
  t.mock.method(Date,"now",()=>350);
  let stop;
  try {
    const layer=event(whip,facts("hit",2)).layers[0];
    const localShot={id:"fx",position:{...layer.center},image:{url:layer.effect.asset}};
    const actor={id:"b",position:{...enemy.center}};
    prepareThorn(localShot,layer);
    assert.equal(localShot.opacity,0);
    const calls=[];
    const local={updateItems:async(ids,callback)=>{calls.push(ids);callback([actor,localShot])}};
    stop=followThorn(local,"fx",layer,1300,0,()=>true);
    video.onloadedmetadata();
    assert.equal(video.currentTime,10.5/30);
    video.onseeked();await Promise.resolve();
    assert.equal(localShot.image.mime,"image/png");
    assert.equal(localShot.opacity,1);
    assert.deepEqual(localShot.position,layer.center);
    assert.deepEqual(actor,{id:"b",position:enemy.center});
    assert.deepEqual(calls,[["fx"]]);
    assert.deepEqual(ops,[["clear",0,0,960,360],["draw",-240,0],["clear",0,0,120,360]]);
    stop();
    assert.deepEqual([canvas.width,canvas.height],[0,0]);
    assert.equal(video.onseeked,null);
    assert.equal(video.src,undefined);
    assert.equal(followThorn(local,"fx",{...layer,effect:{asset:"/vfx/other.webm"}},1300,0,()=>true),undefined);
  }finally{
    stop?.();
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
});

test("Scheda · richieste per destinatario, movimento dichiarato solo nel VTT e azzeramento",()=>{
  const doc={createElement(tag){return {tag,children:[],dataset:{},
    setAttribute(k,v){this[k]=v},append(...nodes){this.children.push(...nodes)},
    addEventListener(k,fn){this[k]=fn},
  }}};
  let controls=[];
  const root={querySelector(){return {after(...fields){controls=fields.map(f=>f.children[1])}}}};
  for(const vtt of [false,true])for(const spellId of [whip,brood]){
    const ui=thornPanel(doc,root,vtt),contract=buildSpellUnifiedPanelContract({spellId});
    const state={contract,session:{casterId:"a",phase:"cast",targetIds:["b","c"]},casters:items,
      targetCandidates:[{key:"b",turbineSize:"large-or-smaller"},{key:"c",turbineSize:"huge-or-gargantuan"}]};
    const render=()=>{controls=[];ui.render(state)};
    render();
    assert.equal(controls.length,2);
    const values=i=>controls[i].children.map(o=>o.value);
    const step=spellId===whip?"pull1":"step4";
    assert.equal(values(0).includes(step),vtt);
    assert.equal(values(1).includes(step),vtt&&spellId===brood);
    const choice=spellId===whip?"hit":"failed";
    const set=value=>{controls[0].value=value;controls[0].change()};
    set(vtt?step:choice);render();
    assert.equal(controls[0].value,vtt?step:choice);
    const applied=ui.consume(state);
    assert.equal(applied.picks[0],vtt?step:choice);
    assert.deepEqual(applied.origins,vtt?{a:caster.center,b:enemy.center}:{});
    render();assert.equal(controls[0].value,"");
    set(choice);state.session.outcomes={b:spellId===whip?"miss":"passed"};
    render();assert.equal(controls.length,1);assert.equal(ui.consume(state),null);
    state.session.outcomes={};render();set(choice);
    state.session.targetIds.reverse();render();assert.equal(ui.consume(state),null);
    render();set(choice);state.contract={...contract,execution:{recordOnly:false}};
    render();assert.equal(controls.length,0);assert.equal(ui.consume(state),null);
  }
});
