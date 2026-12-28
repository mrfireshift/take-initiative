import test from "node:test";
import assert from "node:assert/strict";
import {cleanup, reset, apply, items, history, sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {activeMatchedVisualLifecycles} from "../src/embersVisualRehydrationCore.js";
import {itemMetadata} from "../src/platform/vtt/recipientFilters.js";
import {wizard} from "../src/wizardScores.js";
import {absorbWard} from "../src/wizardWardDamage.js";
const {getSpellDefinition:spell}=await import("../src/spells-srd.js");
const {getClassFeatureResourcePool,getEnabledClassFeatures,CLASS_FEATURE_RESOURCE_POOL_BY_ID:pools}=await import("../src/classFeatureCatalog.js");
const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
const {classFeatureResourceEntries,planClassFeatureResourceReset,classFeatureResourceRefreshEvents}=await import("../src/classFeatureCore.js");
const {resolveWard,arcaneWard}=await import("../src/wizardWard.js");
test.after(cleanup);
const id="mago-interdizione-arcana-pf",key="com.thebigpicture.initiative/meta";
function hero(current,level=6,int=4){
  const characterBuild=[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level},{classId:"guerriero",level:5}];
  const resources=current===undefined?{}:{[id]:{current,maximum:16}};
  return {id:"hero",metadata:{[key]:{initiativeCard:{characterBuild,abilityModifiers:{int}},classFeatureState:{resources}}}};
}
const run=(item,...ops)=>planClassFeatureStateMutations([item],ops,{metadataKey:key});

test("Interdizione · il saldo governa un solo ciclo, anche per chi non legge le risorse",async()=>{
  await reset([{...hero(),name:"Mago",position:{x:0,y:0},visible:true,layer:"CHARACTER",type:"IMAGE"}]);
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const seen=[];
  const stop=sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>seen.push(data));
  const actor=()=>items[0];
  const loops=()=>activeMatchedVisualLifecycles([{...actor(),metadata:itemMetadata(actor().metadata,{uid:"other"})}],{isFeatureVisual:k=>k===wizard.ward});
  const use=async (op,commandId)=>{
    const result=await apply([op],{commandId,kind:"class-feature",label:commandId,history:{kind:"class-feature",label:commandId,payload:{}}});
    assert.equal(result.status,"applied");
    await new Promise(resolve=>setTimeout(resolve,25));
  };
  try {
    const open=arcaneWard(actor(),spell("shield"),1,16).operation;
    await use(open,"raise");
    assert.equal(loops().length,1);
    const first=loops()[0].lifecycleId;
    assert.deepEqual(seen.at(-1).layers.map(l=>l.persistent),[false,true]);
    await use(absorbWard(actor(),4).operation,"hit");
    await use(arcaneWard(actor(),spell("shield"),1).operation,"recharge");
    assert.equal(loops()[0].lifecycleId,first);
    assert.deepEqual(seen.at(-1).layers.map(l=>l.persistent),[false]);
    await use(absorbWard(actor(),14).operation,"break");
    assert.equal(loops().length,0);
    assert.equal(seen.at(-1).mode,"end");
    await use(arcaneWard(actor(),spell("shield"),1).operation,"restart");
    assert.equal(loops().length,1);
    assert.notEqual(loops()[0].lifecycleId,first);
    assert.deepEqual(seen.at(-1).layers.map(l=>l.persistent),[true,false]);
    const entries=await history.getHistoryEntries();
    await history.undoHistoryThrough(entries.at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(loops().length,0);
    assert.equal(seen.filter(e=>e.spellId===wizard.ward).length,5);
  } finally { stop(); }
});
const rows=item=>{
  const {classFeatureState,initiativeCard:card}=item.metadata[key];
  return classFeatureResourceEntries(classFeatureState,getEnabledClassFeatures(card),pools,card.characterBuild,card.abilityModifiers).filter(e=>e.pool.id===id);
};
test("MG4b · una creazione facoltativa, anche con lancio gratuito. Annulla e Senza interdizione sono distinti",async()=>{
  const item=hero();
  assert.equal(rows(item).length,0);
  const create=answer=>resolveWard(item,spell("shield"),1,q=>{assert.match(q.title,/16 PF/);return answer});
  assert.equal(await create(null),null);
  assert.equal((await create(false)).operation,undefined);
  const plan=await create(true);
  assert.equal(run(item,plan.operation).results[0].state.resources[id].current,16);
  assert.equal(run(hero(0),plan.operation).status,"conflict");
  assert.equal(run(item,plan.operation,plan.operation).status,"conflict");
  assert.equal(rows(hero(0))[0].current,0);
  assert.equal(rows(hero(8))[0].maximum,16);
});
test("MG4b · rigenerazione a zero e parziale, rituale, livello effettivo, limite e protezione dai dati scaduti",async()=>{
  for(const [hp,name,level,next] of [[0,"alarm",null,2],[5,"dispel-magic",4,13],[12,"counterspell",3,16]]) {
    const item=hero(hp);
    const plan=await resolveWard(item,spell(name),level,()=>assert.fail("ricarica automatica"));
    assert.equal(run(item,plan.operation).results[0].state.resources[id].current,next);
    assert.equal(run(hero(),plan.operation).status,"conflict");
    assert.equal(run(hero(hp+1),plan.operation).status,"conflict");
  }
  assert.equal(arcaneWard(hero(16),spell("shield"),1).operation,undefined);
});
test("MG4b · nessuna proposta per livello, scuola, capacità disattivata, trucchetto o altra magia",async()=>{
  const disabled=hero(),other=hero();
  Object.assign(disabled.metadata[key].initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  other.metadata[key].initiativeCard.characterBuild[0].subclassId="mago-scuola-di-divinazione";
  for(const [item,name] of [[hero(undefined,1),"shield"],[disabled,"shield"],[other,"shield"],[hero(),"fireball"],[hero(),"blade-ward"]]){
    const result=await resolveWard(item,spell(name),1,()=>assert.fail(name));
    assert.equal(result.operation,undefined);
  }
  assert.equal(rows(other).length,0);
});
test("MG4b · se manca Int si chiede solo il massimo, poi lo si conserva",async()=>{
  const item=hero(undefined,6,null);
  const first=await resolveWard(item,spell("shield"),1,q=>{assert.equal(q.field.integer,true);return "15"});
  const state=run(item,first.operation).results[0].state;
  assert.equal(state.resources[id].maximum,15);
  state.resources[id].current=13;
  item.metadata[key].classFeatureState=state;
  const {operation}=arcaneWard(item,spell("dispel-magic"),3);
  assert.equal(run(item,operation).results[0].state.resources[id].current,15);
});
test("MG4b · il riposo breve conserva la protezione, quello lungo la termina",()=>{
  const item=hero(0),meta=item.metadata[key],build=meta.initiativeCard.characterBuild;
  const pool=getClassFeatureResourcePool(id);
  assert.deepEqual(classFeatureResourceRefreshEvents(pool,build),["riposo_lungo"]);
  const reset=planClassFeatureResourceReset(meta.classFeatureState,pools,build,[id],{int:4});
  assert.equal(reset.state.resources[id],undefined);
  assert.ok(arcaneWard(hero(),spell("alarm"),1).question);
});
