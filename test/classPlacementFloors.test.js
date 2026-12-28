import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,items,meta,reset,sdk,token} from "../test-support/sharedHpHarness.js";
import {platformName} from "#platform";
import {buildImage} from "../src/platform/vtt/sdk.js";
import {ID} from "../src/constants.js";
import {feyStepArrival} from "../src/rangerFeyStep.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {summonPrimal}=await import("../src/rangerPrimalSummon.js");
const vtt=platformName==="vtt"?test:test.skip;
const floors={ground:"lower",current:"upper",floors:[
  {id:"lower",name:"Seminterrato",base:-3},{id:"upper",name:"Piano primo",base:3}
],items:{}};
const add=sdk.scene.items.addItems;
const oldWindow=globalThis.window;
test.before(()=>{
  if(platformName!=="vtt") return;
  globalThis.window={__tivttHost:{contractVersion:"1.60",sdk,floors:()=>floors}};
  sdk.scene.items.addItems=async list=>{
    for (const i of list) floors.items[i.id]=floors.current;
    await add(list);
  };
});
test.after(()=>{
  cleanup();
  sdk.scene.items.addItems=add;
  if (oldWindow===undefined) delete globalThis.window;
  else globalThis.window=oldWindow;
});
const beast="ranger-signore-delle-bestie-compagno-primordiale";
async function setup(subclassId,upper=["a","b"]) {
  floors.current="upper";
  floors.items=Object.fromEntries(upper.map(id=>[id,"upper"]));
  const initiativeCard={characterBuild:[{classId:subclassId.split("-")[0],subclassId,level:7}],
    abilityModifiers:{wis:3,cha:3},...(subclassId.startsWith("ranger")?
      {classFeaturesConfigured:true,enabledClassFeatureIds:[beast]}:{})};
  await reset([token("a",{attitude:"pc",initiativeCard}),token("b"),token("below")]);
  items[1].position={x:150,y:0};
  items[2].position={x:0,y:150};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","b"],current:0,round:1}});
}
const summon=()=>summonPrimal({sourceId:"a",form:"land",makeImage:buildImage});
vtt("Compagno Primordiale · evita il vicino, ignora quello al piano inferiore e conserva la quota",async()=>{
  await setup("ranger-signore-delle-bestie");
  meta("a").elevation=meta("b").elevation=meta("below").elevation=1.5;
  await summon();
  const pet=items.find(i=>meta(i.id).rangerSummon);
  assert.deepEqual(pet.position,items[2].position);
  assert.equal(floors.items[pet.id],"upper");
  assert.equal(meta(pet.id).elevation,1.5);
});
vtt("Compagno Primordiale · se il GM sta lavorando su un altro piano non crea un legame errato",async()=>{
  await setup("ranger-signore-delle-bestie");
  floors.current="lower";
  await assert.rejects(summon(),/Piano primo/);
  assert.equal(items.length,3);
  assert.equal(meta("a").rangerCompanion,undefined);
});
vtt("Spirito della Fiamma · arrivo e area a 3 m sul piano del Druido",async()=>{
  await setup("druido-circolo-della-fiamma");
  let affected=[];
  await activateClassFeature({sourceId:"a",featureId:"druido-circolo-della-fiamma-evocare-spirito-della-fiamma",
    position:items[2].position,makeImage:buildImage,askWildfire:async q=>{affected=q.targetIds;return false;}});
  assert.deepEqual(affected,["b"]);
  assert.equal(items.length,4);
});
vtt("Segugio · i 9 m si misurano dalla preda, anche se lo Stregone è nel seminterrato",async()=>{
  await setup("stregone-magia-delle-ombre",["b"]);
  await activateClassFeature({sourceId:"a",featureId:"stregone-magia-delle-ombre-segugio-dei-presagi-nefasti",
    targetIds:["b"],position:{x:1050,y:0},makeImage:buildImage});
  assert.equal(items.length,4);
  assert.equal(floors.items[items[3].id],"upper");
});
vtt("Spirito Esplosivo · lo scoppio resta sul piano scelto anche cambiando vista",async()=>{
  await setup("barbaro-cammino-della-magia-selvaggia");
  meta("a").wildSpirit={instanceId:"wisp",featureId:"barbaro-cammino-della-magia-selvaggia-impeto-selvaggio-risultato-3",
    point:{x:150,y:150},floorId:"upper"};
  floors.current="lower";
  const {burstPlacedFeature}=await import("../src/classFeatureRuntime.js");
  assert.equal(await burstPlacedFeature("a"),true);
  assert.deepEqual(meta("a").wildSpirit.targets.map(t=>t.id).sort(),["a","b"]);
});
vtt("Spirito della Fiamma · cambio di piano durante la domanda annulla l’evocazione",async()=>{
  await setup("druido-circolo-della-fiamma");
  await assert.rejects(activateClassFeature({sourceId:"a",featureId:"druido-circolo-della-fiamma-evocare-spirito-della-fiamma",
    position:items[2].position,makeImage:buildImage,askWildfire:async()=>{floors.current="lower";return false;}}),/Piano primo/);
  assert.equal(items.length,3);
  assert.equal(meta("a").classFeatureState,undefined);
});
vtt("Passo Velato · passeggero e caselle di arrivo sul piano corretto",async()=>{
  await setup("ranger-viandante-fatato");
  const move=()=>feyStepArrival({caster:items[0],passenger:items[1],destination:items[2].position,
    side:"e",dpi:150,items,getItemBounds:async()=>null});
  const {getSpellTeleportPassengerCandidateIds}=await import("../src/spellUnifiedPanelSceneProvider.js");
  const eligible=()=>getSpellTeleportPassengerCandidateIds(sdk,{casterId:"a",
    candidates:["b","below"].map(key=>({key,isCreature:true}))});
  assert.deepEqual(await eligible(),["b"]);
  assert.deepEqual((await move()).position,{x:150,y:150});
  floors.items.b="lower";
  assert.deepEqual(await eligible(),[]);
  assert.ok((await move()).error);
  floors.items.b=floors.items.below="upper";
  assert.ok((await move()).error);
});
