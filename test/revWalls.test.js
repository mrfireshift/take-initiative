import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { revWallsScores,revWallsLayers,revWallsSample } from "../src/revWalls.js";
import { light,stone,pillars,hedge,quake,revWallsBeam,revWallsLine,revWallsLifecycles,revWallsObserver } from "../src/revWallsFacts.js";
import { publicWall,wallSurface,visualAnchors } from "../src/visualAudience.js";
import { compileDirections } from "../src/spellDirection.js";
import { matchedVisualLayerPlan,buildMatchedVisualEvent,isMatchedSpellVisualSpell } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles,rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { reminderVisual } from "../src/partySecondary.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
const {effects}=compileDirections(revWallsScores);
const target={id:"target",center:{x:450,y:450},diameter:100};
const start={x:0,y:0},end={x:1200,y:0};
const line={type:"line",start,end,dpi:100};
const key=ID+"/spellStaticZone",meta=ID+"/meta";
const field=(spellId,id="root")=>({id,metadata:{[key]:{role:"root",instanceId:"cast",spellId,casterId:"gm"}}});
const child=(spellId,childKind,childIndex,geometry=line)=>({id:childKind+childIndex,metadata:{[key]:{
  role:"subzone",casterId:"gm",spellId,parentZoneId:"root",parentInstanceId:"cast",childKind,childIndex,geometry,
}}});
const layers=(spellId,overrides={})=>revWallsLayers({
  score:revWallsScores.find(s=>s.id===spellId),effects,mode:"start",dpi:100,preview:line,zoneId:"root",
  targets:[target],...overrides,
});
const live=items=>revWallsLifecycles([],items,key,()=>true);

test("Le strutture passano per il registro e per la ricostruzione delle zone attive",()=>{
  for (const [id,kind] of [[stone,"panel"],[pillars,"pillar"],[quake,"fissure"]]) {
    const root=field(id), piece=child(id,kind,1);
    const rows=activeMatchedVisualLifecycles([root,piece],{
      isSpellVisual:isMatchedSpellVisualSpell,isFeatureVisual:()=>false,zoneMetaKey:key,
    });
    const row=rows.find(x=>x.zoneId===piece.id);
    assert.ok(row,id);
    const event=buildMatchedVisualEvent({...row,sceneDpi:100,eventId:"rehydrate:scene"});
    assert.equal(event?.layers.length,1,id);
    assert.ok(event.layers[0].restored);
    assert.equal(event.layers[0].attachedTo,"zone");
  }
});

test("L'ingresso confermato nel Muro di spine attiva lo scatto, mai il turno o il duplicato",()=>{
  const activation={spellId:hedge,casterId:"gm",instanceId:"cast",triggerId:"wall-of-thorns-save-on-entry",targetIds:["target"]};
  const notice={resolution:{activation}};
  const plan={activationId:"entered",targetId:"target",outcome:"passed"};
  const mutation={status:"applied"};
  const entry=reminderVisual(notice,plan,[],mutation);
  assert.equal(entry.facts.cue,"step");
  assert.equal(entry.persistent,false);
  assert.equal(reminderVisual(notice,plan,[],{...mutation,duplicate:true}),undefined);
  activation.triggerId="wall-of-thorns-save-on-turn-end";
  assert.equal(reminderVisual(notice,plan,[],mutation),undefined);
});

test("Muri e terreno: le regie hanno una posa leggibile in studio",()=>{
  for (const {id} of revWallsScores) {
    const seen=layers(id,{zoneId:"",facts:revWallsSample(id,target.id)});
    assert.ok(seen.length,id);
    for(const layer of seen) assert.ok(matchedVisualLayerPlan(layer,100).url.startsWith("/vfx/s-rev-"));
    assert.deepEqual(layers(id,{mode:"end"}),[]);
  }
});

test("Muro di Luce: il raggio è emesso prima della riduzione, da entrambi i lati. Il mancato non accende il contatto",()=>{
  const zone=field(light);
  zone.metadata[ID+"/aoeArea"]={...line,basePosition:start};
  zone.position={x:50,y:0};
  const origin=revWallsLine(zone,"end");
  assert.deepEqual(origin,{x:1130,y:50});
  assert.deepEqual(revWallsLine(zone,"start"),{x:170,y:50});
  const data={payload:{spellId:light,casterId:"gm"},commandId:"confirmed",ids:[target.id],lightOrigin:origin};
  assert.equal(revWallsBeam(data),null);
  for(const attackOutcome of ["miss","critical","hit"]) {
    const {facts}=revWallsBeam({...data,attackOutcome});
    const result=layers(light,{facts,preview:null,zoneId:""});
    assert.equal(result.length,attackOutcome==="miss" ? 1 : 2);
    assert.deepEqual(result[0].source,origin);
    assert.equal(result[1]?.delay,attackOutcome==="miss" ? undefined : 200);
  }
  zone.metadata[ID+"/aoeArea"].end={x:1000,y:0};
  const [resumed]=revWallsLifecycles([{spellId:light,zoneId:"root",targetIds:["hidden"]}],[zone],key,()=>true);
  const [curtain]=layers(light,resumed);
  assert.deepEqual(curtain.source,{x:50,y:50});
  assert.deepEqual(curtain.destination,{x:1050,y:50});
  assert.equal(matchedVisualLayerPlan(curtain,100).scaleX,10/12);
  assert.equal(curtain.delay,0);
});

test("Muro di pietra: il danno che lascia PF non apre brecce. Solo il pannello realmente abbattuto scompare",()=>{
  const view=revWallsObserver();
  view.observe([],key,1);
  const items=[field(stone),...[1,2,3,4,5].map(i=>child(stone,"panel",i,{...line,start:{x:(i-1)*200,y:0},end:{x:i*200,y:0}}))];
  assert.ok(view.observe(items,key,1));
  const rows=live(items);
  assert.equal(rows.length,5);
  view.reconcile(rows,new Map(),1);
  const shown=new Map(rows.map(r=>[r.lifecycleId,[]]));
  for(const [i,row] of rows.entries()){
    const [panel]=rehydrationLayers(layers(stone,row),{hasPreview:true});
    assert.equal(panel.restored,false);
    assert.equal(panel.effect.asset,"/vfx/s-rev-ridge"+i+"-A.webm");
    assert.equal(matchedVisualLayerPlan(panel,100).scaleX,1);
  }
  assert.equal(view.observe([...items,child(stone,"bar",2)],key,1),false);
  items.splice(3,1);
  assert.ok(view.observe(items,key,1));
  assert.deepEqual(view.reconcile(live(items),shown,1).map(x=>x.id),[rows[2].lifecycleId]);
  const gap=layers(stone,{zoneId:"",facts:{cue:"gap"},preview:rows[2].preview});
  assert.equal(gap.length,1);
  assert.deepEqual(gap[0].center,{x:500,y:0});
  assert.equal(gap[0].persistent,false);
  assert.deepEqual(live(items.slice(1)),[]);
});

test("Tutti vedono la superficie anche con lanciatore nascosto. Le reazioni sul token restano distinte",()=>{
  for(const id of [light,stone,hedge]){
    const event={spellId:id,casterId:"hidden",targetIds:["private"],layers:layers(id,{facts:{wallPart:"panel"}})};
    assert.ok(event.layers.length);
    assert.ok(wallSurface(event));
    assert.deepEqual(visualAnchors(publicWall(event,[])),[]);
  }
  const ring=layers(hedge,{preview:{type:"circle",start,radius:200}});
  assert.equal(ring[0].radius,50);
  assert.equal(ring[0].hold,true);
  const step=layers(hedge,{facts:{cue:"step"}});
  assert.equal(step[0].targetId,target.id);
  assert.equal(wallSurface({spellId:hedge,layers:step}),false);
});

test("Ossa della Terra: il solo ritratto con condizione sollevato sale, si ripristina in quota e scende con la rimozione",()=>{
  const area={type:"square",dpi:100,start:{x:400,y:400},end:{x:500,y:500}};
  const person={id:"target",layer:"CHARACTER",position:{...target.center},metadata:{[meta]:{conditions:[
    {effectId:"bones-of-the-earth-lifted",parentEffectId:"cast",sourceId:"gm"}]}}};
  const items=[field(pillars),child(pillars,"pillar",2,area),person];
  const row=live(items)[0];
  assert.deepEqual(row.targetIds,["target"]);
  for (const restoring of [true,false]){
    const films=layers(pillars,{...row,facts:{...row.facts,restoring}});
    const [track]=portraitMotion({eventId:"rehydrate:scene",dpi:100,targetIds:row.targetIds},films,[target]).get(films[0]);
    assert.equal(track.keys[0][2],restoring ? -84.3 : -0);
    assert.equal(track.keys.at(-1)[2],-84.3);
    assert.equal(track.sustain,true);
  }
  assert.deepEqual(person.position,target.center);
  person.position.y+=100;
  assert.deepEqual(live(items)[0].targetIds,[]);
  items[1]=child(pillars,"rubble",2,{type:"circle",start:target.center,end:{x:650,y:450}});
  const [debris]=live(items);
  assert.deepEqual(debris.targetIds,[]);
  assert.equal(layers(pillars,debris)[0].effect.asset,"/vfx/s-rev-talus-A.webm");
});

test("Terremoto: la fenditura viene dall'azione del GM, rientro e annulla non la aprono di nuovo",()=>{
  const base=layers(quake,{preview:{type:"circle",start}});
  assert.equal(base.length,2);
  assert.ok(base.every(l=>!l.effect.asset.includes("chasm")));
  const scene=[field(quake),child(quake,"fissure",1,line)];
  const observer=revWallsObserver();
  observer.observe(scene,key,1);
  const [row]=live(scene);
  observer.reconcile([row],new Map(),1);
  const [split]=layers(quake,row);
  assert.ok(split.restored && split.hold);
  assert.equal(split.effect.asset,"/vfx/s-rev-chasm-A.webm");
  observer.observe([],key,1);
  observer.observe(scene,key,1,true);
  observer.reconcile([row],new Map(),1);
  assert.ok(row.facts.restoring);
});
