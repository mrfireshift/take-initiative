import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {TRANSPOSITION as jump,TRANSPOSITION_POOL as pool} from "../src/wizardOptions.js";
import {SURGE_GROWTH} from "../src/wildMagicSize.js";
const {useWizardTransposition,activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a"],round,current}});
async function setup(size="medium",level=6) {
  const initiativeCard={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-evocazione",level}],abilityModifiers:{int:4}};
  await reset([token("m",{attitude:"pc",inInitiative:true,initiativeCard}),
    {...token("a",{attitude:"ally",inInitiative:true,initiativeCard:{monster:{tokenSize:size}}}),position:{x:200,y:0}}]);
  sdk.player.getId=async()=>"gm";
  sdk.player.getSelection=async()=>[];
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
}
const move=(x,options={})=>useWizardTransposition({sourceId:"m",position:{x,y:0},...options});
const uses=()=>meta("m").classFeatureState?.resources?.[pool]?.current ?? 1;
const positions=()=>items.map(i=>i.position.x);
async function landed(x) {
  for(let n=0;n<100 && items[0].position.x!==x;n++) await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(items[0].position.x,x);
}
async function undo(){
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  try {await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});}
  finally {off();}
}
test("MG5k · salto a 9 m, azione e uso condiviso con lo scambio, riposi",async()=>{
  await setup();
  await move(600);
  await landed(600);
  assert.equal(uses(),0);
  assert.equal(meta("m").pcAttackState.monkTurn.actionFeature,jump);
  assert.deepEqual(positions(),[600,200]);
  await assert.rejects(move(500),/Azione/);
  await turn(2);
  await shortRestClassFeatureResources("m");
  assert.equal(uses(),0);
  await assert.rejects(move(200,{ask:async()=>true}));
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(uses(),1);
});
test("MG5k · scambio consenziente, un unico Annulla per entrambe le pedine, azione e uso",async()=>{
  await setup("small");
  let asked=0;
  await move(200,{ask:async q=>{asked++;assert.match(q.subject,/a/);return true;}});
  await landed(200);
  assert.equal(asked,1);
  assert.deepEqual(positions(),[200,0]);
  assert.equal(uses(),0);
  assert.equal(meta("m").pcAttackState.monkTurn.actionFeature,jump);
  assert.equal((await history.getHistoryEntries()).length,1);
  await undo();
  assert.deepEqual(positions(),[0,200]);
  assert.equal(uses(),1);
  assert.ok(!meta("m").pcAttackState?.monkTurn?.actionFeature);
  assert.equal(items[1].metadata.foreign,"keep");
});
test("MG5k · taglia effettiva, rifiuto e taglia da confermare al tavolo",async()=>{
  for(const size of ["tiny","large","huge","gargantuan"]){
    await setup(size);
    await assert.rejects(move(200),/Piccola o Media/);
  }
  await setup("medium");
  meta("a").conditions={instances:[{effectId:SURGE_GROWTH,active:true}]};
  await assert.rejects(move(200),/Piccola o Media/);
  await setup("");
  await assert.rejects(move(200,{ask:async q=>{assert.match(q.subject,/Piccola o Media/);return false;}}),/annullat/);
  assert.deepEqual(positions(),[0,200]);
  assert.equal(uses(),1);
  await move(200,{ask:async()=>true});
  await landed(200);
  assert.deepEqual(positions(),[200,0]);
});
test("MG5k · turno, portata, casella di partenza, classe e uso diretto",async()=>{
  await setup("small",5);
  await assert.rejects(move(100),/disponibile/);
  await setup();
  await assert.rejects(move(0),/occupata/);
  await assert.rejects(move(700),/9 m/);
  await assert.rejects(move(300,{targetIds:["a"]}),/mappa/);
  await assert.rejects(move(300,{expectedTurn:"vecchio"}),/Turno/);
  await assert.rejects(activateClassFeature({sourceId:"m",featureId:jump}),/destinazione/);
  await turn(2,1);
  await assert.rejects(move(300),/turno/);
  assert.equal(uses(),1);
  assert.ok(!meta("m").pcAttackState);
});
test("MG5k · la conferma scade se la pedina si muove o se cambia il turno",async()=>{
  await setup();
  await assert.rejects(move(200,{ask:async()=>{items[1].position.x=300;return true;}}));
  assert.deepEqual(positions(),[0,300]);
  await assert.rejects(move(300,{ask:async()=>{await turn(2);return true;}}));
  assert.deepEqual(positions(),[0,300]);
  assert.equal(uses(),1);
  assert.ok(!meta("m").pcAttackState);
});
test("MG5k · un solo occupante, azione disponibile e visuale sullo spazio libero",async()=>{
  await setup();
  items.push({...token("b"),position:{x:200,y:0}});
  await assert.rejects(move(200),/occupata/);
  items.pop();
  meta("m").conditions={instances:[{condition:"Accecato",active:true}]};
  await assert.rejects(move(300),/vedere/);
  meta("m").conditions={instances:[{condition:"Incapacitato",active:true}]};
  await assert.rejects(move(200),/agire/);
  assert.equal(uses(),1);
  assert.deepEqual(positions(),[0,200]);
});
test("MG5k · fuori iniziativa restano uso, posizione e Annulla senza vincoli di turno",async()=>{
  await setup("Media");
  await sdk.scene.setMetadata({[ID+"/state"]:{order:[],round:1,current:0}});
  await move(200,{ask:async q=>{assert.doesNotMatch(q.subject,/Piccola o Media/);return true;}});
  await landed(200);
  assert.equal(uses(),0);
  assert.ok(!meta("m").pcAttackState);
  await undo();
  assert.equal(uses(),1);
  assert.deepEqual(positions(),[0,200]);
});
