import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { terrainReminder } from "../src/catalogueTerrainFacts.js";
import { terrainMotion } from "../src/platform/vtt/portraitTerrain.js";
import { jetPose } from "../src/catalogueTerrain.js";
import { activeMatchedVisualLifecycles, EMBERS_ZONE_VISUAL_KEY, zoneRootVisual } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { publicWall, wallSurface } from "../src/visualAudience.js";

const caster={id:"c",center:{x:50,y:50},diameter:100};
const target={id:"t",center:{x:200,y:470},diameter:100};
const context={casterId:"c",caster,targets:[target],targetIds:["t"],zoneId:"root",
  sceneDpi:100,gridScale:{unit:"m",multiplier:1.5},lifecycleId:"zone"};
const preview={type:"rectangle",start:{x:100,y:50},end:{x:1300,y:50},widthSquares:2,dpi:100};
const marker={role:"root",instanceId:"zone",spellId:"gust-of-wind",casterId:"c"};
const zoneKey=ID+"/spellStaticZone";
const cell={...preview,start:{x:150,y:100},end:{x:150,y:1300}};
const root={id:"root",position:{x:100,y:200},metadata:{
  [zoneKey]:marker,[ID+"/aoeArea"]:{...cell,basePosition:{x:0,y:0}},
  [EMBERS_ZONE_VISUAL_KEY]:{version:1,preview},
}};

test("La Folata segue la sagoma riorientata e traslata anche al rientro e in Cronologia",()=>{
  const read=()=>activeMatchedVisualLifecycles([root],{zoneMetaKey:zoneKey,isSpellVisual:id=>id===marker.spellId})[0];
  const turn=structuredClone(root);
  const event=read();
  assert.equal(event.zoneId,"root");
  assert.deepEqual(event.preview.start,{x:250,y:300});
  assert.deepEqual(event.preview.end,{x:250,y:1500});
  assert.deepEqual(zoneRootVisual([root],"zone",zoneKey).preview,event.preview);
  assert.deepEqual(jetPose(event.preview),{start:event.preview.start,rotation:90});
  const layer=buildMatchedVisualEvent({...context,...event,facts:{restoring:true}}).layers[0];
  assert.equal(layer.delay,0);
  assert.equal(layer.rotation,90);
  assert.equal(layer.attachedTo,"zone");
  assert.deepEqual(layer.center,event.preview.start);
  assert.deepEqual(root,turn);
  const before=structuredClone(root);
  before.metadata[ID+"/aoeArea"]=preview;
  assert.equal(jetPose(zoneRootVisual([before],"zone",zoneKey).preview).rotation,0);
  assert.equal(jetPose({...cell,end:cell.start}),null);
});

test("Al turno di una creatura la Folata reagisce al fallimento, senza riaprire il film né spostare la pedina",()=>{
  const notice={spellId:marker.spellId,resolution:{activation:{...marker,targetIds:["t"],triggerId:"gust-of-wind-save-on-turn-start"}}};
  const plan={targetId:"t",activationId:"turn",outcome:"failed"};
  const result={status:"applied"};
  const reaction=terrainReminder(notice,plan,result);
  assert.ok(reaction);
  assert.equal(terrainReminder(notice,{...plan,outcome:"passed"},result),undefined);
  assert.equal(terrainReminder(notice,plan,{...result,duplicate:true}),undefined);
  assert.equal(terrainReminder(notice,plan,{status:"cancelled"}),undefined);
  assert.equal(terrainReminder(notice,{...plan,targetId:"b"},result),undefined);
  const initial=structuredClone(target);
  const event=buildMatchedVisualEvent({...context,preview:cell,...reaction});
  assert.equal(event.layers.length,1);
  const layer=event.layers[0];
  assert.equal(layer.portraitOnly,true);
  assert.equal(layer.persistent,false);
  const sample={event,layer,clip:"s-wind-jet-A",target};
  const [pose]=terrainMotion(sample);
  assert.equal(pose.id,"t");
  assert.equal(pose.keys.length,17);
  assert.ok(Math.abs(pose.keys[16][1])<.001);
  assert.equal(pose.keys[8][2],150);
  assert.equal(pose.keys[16][2],300);
  assert.deepEqual(terrainMotion({...sample,layer:{...layer,restored:true}}),[]);
  assert.deepEqual(terrainMotion({...sample,target:{...target,visible:false}}),[]);
  assert.deepEqual(terrainMotion({...sample,layers:[{slide:{id:"t"}}]}),[]);
  assert.deepEqual(target,initial);
});

test("Muro di vento lungo dieci caselle, intera superficie pubblica senza dati degli attori",()=>{
  const cast=buildMatchedVisualEvent({...context,spellId:"wind-wall",preview:{...cell,type:"line",end:{x:150,y:1100}}});
  assert.ok(wallSurface(cast));
  const packet=publicWall(cast,[]);
  assert.equal(packet.casterId,undefined);
  assert.deepEqual(packet.targetIds,[]);
  assert.equal(packet.layers.length,1);
  const [layer]=packet.layers;
  assert.ok(layer.persistent);
  assert.equal(layer.attachedTo,"zone");
  assert.equal(layer.layer,"DRAWING");
  const plan=matchedVisualLayerPlan(layer,100);
  assert.equal(plan.url,"/vfx/s-wind-lift-A.webm");
  assert.equal(plan.duration,2600);
  assert.equal(plan.rotation,90);
  assert.deepEqual(plan.position,cell.start);
  assert.equal(plan.scaleX,1);
  assert.equal(plan.scaleY,1);
  assert.equal(plan.offset.x*plan.height,72);
});
