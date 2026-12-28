import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {SPIRIT_TOTEM,MIGHTY_SUMMONER} from "../src/druidOptions.js";
const {guardianSpiritUpdates}=await import("../src/druidGuardian.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const end={phase:"end",turnKey:"1:0:wolf",actorId:"wolf"};
const setup=async(level=11,element="orso")=>{
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-del-pastore"},{classId:"mago",level:9}];
  const spirit={point:{x:0,y:0},parentId:"parent",featureId:SPIRIT_TOTEM,element,instanceId:"placed",
    geometry:{dpi:100,multiplier:5,radius:30,elevation:0}};
  const totem={id:"totem",type:"class-feature",condition:"Totem Spirituale",active:true,effectId:SPIRIT_TOTEM,
    sourceId:"d",parentEffectId:"parent",choiceId:element,mechanics:{spirit}};
  const link={id:"linked",effectId:MIGHTY_SUMMONER,type:"class-feature",condition:"Evocatore Possente",sourceId:"d",active:true};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},conditions:{instances:[totem]}}),
    token("wolf",{hp:4,hpMax:18,tempHp:8,creatureType:"bestia",conditions:{instances:[link]}})]);
};
const heal=(boundaries=[end])=>guardianSpiritUpdates(items,boundaries,["wolf"])[0]?.hp;
test("DR6f2 · solo la propria evocazione a fine turno nell’aura, su tutti e tre gli spiriti",async()=>{
  for (const element of ["orso","falco","unicorno"]) {
    await setup(11,element);
    assert.equal(heal([end,end]),9);
    assert.equal(heal([{...end,phase:"start"}]),undefined);
    assert.equal(heal([{...end,actorId:"d"}]),undefined);
    meta("d").conditions.instances[0].mechanics.spirit.point.x=1000;
    assert.equal(heal(),undefined);
    items.find(i=>i.id==="wolf").position.x=900;
    assert.equal(heal(),9);
    meta("wolf").conditions.instances[0].sourceId="other";
    assert.equal(heal(),undefined);
  }
});
test("DR6f2 · limite di livello, tetto, blocco delle cure, morte e Totem spento",async()=>{
  await setup(9);
  assert.equal(heal(),undefined);
  await setup(10);
  meta("wolf").hp=16;
  assert.equal(heal(),18);
  const c=meta("wolf").conditions.instances;
  c.push({condition:"Ferita",summaryParts:[{id:"no-healing"}]});
  assert.equal(heal(),undefined);
  c.pop();
  c.push({condition:"Morto"});
  assert.equal(heal(),undefined);
  c.pop();
  meta("d").conditions.instances[0].active=false;
  assert.equal(heal(),undefined);
});
test("DR6f2 · stesso tick una sola volta, PF temporanei e Annulla",async()=>{
  await setup();
  const events=[];
  const stop=sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if (data.spellId==="druido-circolo-del-pastore-spirito-guardiano") events.push(data.targetIds);
  });
  sdk.scene.items.getItemBounds=async ([key])=>({center:items.find(t=>t.id===key).position,width:100,height:100});
  const tick=()=>runEffectsMutation([{type:"effects:tick-boundaries",targetIds:["wolf"],boundaries:[end]}],
    {kind:"effects:tick-boundaries",targetIds:["wolf"],commandId:"guardian-dr6f2"});
  requireAppliedEffectsMutation(await tick());
  assert.deepEqual([meta("wolf").hp,meta("wolf").tempHp],[9,8]);
  await tick();
  assert.equal(meta("wolf").hp,9);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual([meta("wolf").hp,meta("wolf").tempHp],[4,8]);
  await new Promise(resolve=>setTimeout(resolve,80));
  stop();
  assert.deepEqual(events,[["wolf"]]);
});
