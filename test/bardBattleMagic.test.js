import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getSpellDefinition as spell} from "../src/spells-srd.js";
import {bardCastPatch} from "../src/bardCast.js";
import {monkAttackPlan,warMagicTurn,monkAttackChoices} from "../src/monkTurn.js";
import {BATTLE_MAGIC} from "../src/bardSpells.js";
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","e"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const setup=async(level=14,other=false)=>{
  const characterBuild=[{classId:"bardo",subclassId:"bardo-collegio-del-valore",level}];
  if (other) characterBuild.push({classId:"mago",level:5});
  const spellbook={spellIds:["fire-bolt","healing-word","shield","light","shatter","sleep"],
    classBySpell:{"fire-bolt":"bardo","healing-word":"bardo",shield:"bardo",sleep:"mago",shatter:"bardo"},bardSecrets:{"fire-bolt":10}};
  await reset([token("b",{initiativeCard:{characterBuild,spellbook},attitude:"pc",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
};
const attack=(extra={})=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",attackInstanceId:"blade",...extra});
const apply=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const choices=()=>monkAttackChoices(items[0],turn,sword).map(c=>c.id);

test("BD4c · solo magia da Bardo con l’azione, inclusi i Segreti. Libro multiclasse, reazioni e rituali",async()=>{
  for(const n of [13,14]){
    await setup(n,true);
    const patch=(id,context={})=>bardCastPatch(items[0],turn,spell(id),context);
    assert.equal(!!patch("fire-bolt"),n===14);
    assert.equal(!!patch("shatter"),n===14);
    for(const id of ["sleep","healing-word","shield","light"]) assert.equal(patch(id),null,id);
    for(const context of [{innate:true},{ritual:true},{readied:true},{phase:"resolve"},{actionId:"wand"}])
      assert.equal(patch("shatter",context),null);
    assert.equal(warMagicTurn(items[0],{...turn,current:1},spell("shatter")),null);
    assert.equal(choices().includes("war-table"),n===14);
  }
  await setup();
  assert.ok(warMagicTurn(items[0],turn,spell("light")));
});

test("BD4c · un solo attacco bonus dopo il trucchetto mancato, niente azione Attacco e Annulla separato",async()=>{
  await setup();
  const cantrip={id:"fire",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
  await apply(attack({attackInstanceId:"cast",action:cantrip,spellId:"fire-bolt"}));
  const progress=()=>meta("b").pcAttackState.monkTurn;
  assert.equal(progress().actionFeature,BATTLE_MAGIC);
  assert.ok(choices().includes("war") && !choices().includes("attack"));
  assert.ok(monkAttackPlan(items[0],turn,{...sword,monkWeapon:"unarmed"},"war").reason);
  await apply(attack({monkMode:"war"}));
  assert.equal(progress().bonus,"war");
  assert.ok(!choices().includes("war"));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(choices().includes("war"));
  assert.ok(monkAttackPlan(items[0],{...turn,round:3},sword,"war").reason);
});

test("BD4c · un lancio fisico confermato occupa azione e bonus",async()=>{
  await setup();
  const plan=monkAttackPlan(items[0],turn,sword,"war-table");
  assert.equal(plan.next.actionFeature,BATTLE_MAGIC);
  assert.equal(plan.next.bonus,"war");
  meta("b").pcAttackState={version:1,monkTurn:{...plan.next,actionFeature:"",bonus:"",attacks:1}};
  assert.ok(!choices().includes("war-table"));
});
