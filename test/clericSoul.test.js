import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,setRole} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {soulSpent,blessedState} from "../src/clericStrikes.js";
const {keepGraveSoul}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const state={order:["e","c","a"],round:1,current:0};
const setup=async(selected=["e","a"],meters=3)=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-tomba",level:17}];
  await reset([token("c",{attitude:"pc",inInitiative:true,hp:15,hpMax:18,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",hp:0,hpMax:20,inInitiative:true}),
    token("e",{inInitiative:true,attitude:"enemy",hp:0,hpMax:45,initiativeCard:{monster:{hitPoints:{formula:"7d8 + 14"}}}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.player.getSelection=async()=>selected;
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="c"?0:meters*100;
    return {min:{x,y:0},max:{x:x+150,y:150},center:{x:x+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const use=(ask=async()=>true)=>keepGraveSoul("c",ask);
test("CH8i · distingue nemico e alleato a terra. Annulla ripristina cura e limite",async()=>{
  await setup();
  await use(async question=>{
    assert.equal(question.field,undefined);
    assert.match(question.subject,/7 PF/);
    return true;
  });
  assert.equal(meta("a").hp,7);
  assert.equal(meta("e").hp,0);
  assert.ok(soulSpent(meta("c"),"c",state));
  assert.deepEqual(blessedState(meta("c"),"c",state,[]).graveSoul,meta("c").pcAttackState.graveSoul);
  await assert.rejects(use(),/prossimo turno/);
  assert.ok(!soulSpent(meta("c"),"c",{...state,current:1}));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("a").hp,0);
  assert.ok(!soulSpent(meta("c"),"c",state));
});
test("CH8i · cura personale con Dadi Vita mancanti e tetto dei PF",async()=>{
  await setup(["e"]);
  meta("e").initiativeCard={};
  await use(async q=>{assert.ok(q.field);return "5"});
  assert.equal(meta("c").hp,18);
  assert.ok(soulSpent(meta("c"),"c",state));
});
test("CH8i · distanza, incapacità, selezione cambiata e annullamento",async()=>{
  await setup(["e","a"],12);
  await assert.rejects(use(),/9 m/);
  await setup();
  meta("c").conditions={instances:[{id:"stun",condition:"Incapacitato",active:true}]};
  await assert.rejects(use(),/cosciente/);
  await setup();
  await assert.rejects(use(async()=>null),e=>e.cancelled);
  await assert.rejects(use(async()=>{setRole("PLAYER");return true}),/GM/);
  setRole("GM");
  await assert.rejects(use(async()=>{sdk.player.getSelection=async()=>["e"];return true}),/cambiati/);
  assert.equal(meta("a").hp,0);
  assert.equal(meta("c").hp,15);
});
