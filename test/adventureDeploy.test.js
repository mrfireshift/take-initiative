import { test, mock } from "node:test";
import assert from "node:assert/strict";
let added=[],selected=[],seq=0,role="GM",assertAtSend,factions=[],beforeUpdate;
const at={x:75,y:75,scene:"board",floor:"ground"};
const sdk={
  player:{getRole:async()=>role,select:async ids=>{selected=ids;}},
  scene:{isReady:async()=>true,grid:{getDpi:async()=>150,snapPosition:async p=>p},
    items:{
      getItems:async pred=>added.flat().filter(pred),
      updateItems:async(ids,fn)=>{beforeUpdate?.();const targets=added.flat().filter(item=>ids.includes(item.id));if(targets.length)fn(targets);},
      addItems:async items=>{assertAtSend?.();added.push(items);}}},
  onReady(){},
};
function buildImage(image,grid) {
  const item={id:"fresh"+seq++,metadata:{other:true},type:"IMAGE",image,grid};
  const b={build:()=>item};
  for (const prop of ["name","plainText","position","layer","visible"]) b[prop]=v=>{item[prop]=v;return b;};
  return b;
}
const names=["Frost Mite","Cave Dome"];
const profiles=names.map((name,i)=>({name,ref:name+"|HB",key:(name+"|HB").toLowerCase(),stamp:"1",
  card:{actorProfileId:"actor_old",armorClass:15,notes:"NOTA_PRIVATA",quickActions:[],
    monster:{ref:name+"|HB",source:"5etools",tokenSize:i?"medium":"large",hitPoints:{value:27}}}}));
const plan={party:4,source:"section",digest:"edition",base:"secret-base-id",index:0,rows:profiles.map((m,i)=>({
  key:m.key,name:m.name,book:"HB",stamp:"1",count:i?1:2,reserve:!!i,
}))};
mock.module("@owlbear-rodeo/sdk",{exports:{default:sdk,buildLabel(){},buildText(){},buildImage,buildPath(){},buildShape(){},Command:class {}}});
mock.module("../src/adventure/bestiary.js",{exports:{catalog:async()=>profiles,resolveModel:async m=>m}});
mock.module("../src/factionRegistry.js",{exports:{rememberFactionForIds:async(ids,attitude)=>factions.push([ids,attitude])}});
const {deploy}=await import("../src/adventure/deploy.js");
const {ACTOR_META_KEY}=await import("../src/actorIdentityCore.js");
const base={id:"source",digest:"secret-base-id",title:"STORIA_PRIVATA"};
const section={id:"section",digest:"edition",title:"ALTERNATIVA_PRIVATA"};

test("conferma e un solo invio per gruppo, riserva separata, ID indipendenti e nessuna nota o originale sul trasporto",async()=>{
  const card={plan};
  const app={where:async()=>at,edit:async(id,fn)=>fn(card)};
  assertAtSend=()=>assert.ok(card.receipts?.[0]?.ids.length);
  const event=await deploy(app,base,section,plan,false,at);
  assert.equal(event.count,2);
  assert.equal(added.length,1);
  assert.equal(added[0].length,2);
  assert.deepEqual(selected,card.receipts[0].ids);
  assert.doesNotMatch(JSON.stringify(added),/PRIVATA|actor_old|Cave Dome|secret-base-id|edition|adventure/i);
  const actors=new Set();
  for(const item of added[0]) {
    const meta=item.metadata[ACTOR_META_KEY];
    actors.add(meta.actorProfileId);
    assert.equal(item.visible,true);
    assert.equal(item.metadata.other,true);
    assert.equal(item.scale.x,2);
    assert.equal(meta.hp,27);
    assert.equal(meta.hpMax,27);
    assert.equal(meta.initiativeCard.actorProfileId,meta.actorProfileId);
    assert.equal(meta.initiative,undefined);
  }
  assert.equal(actors.size,2);
  await assert.rejects(deploy(app,base,section,plan,false,at),/già inviato/);
  assert.equal(added.length,1);
  await deploy(app,base,section,plan,true,at);
  assert.equal(added[1][0].name,names[1]);
  assert.equal(added.length,2);
});

test("anteprima anonima, nessuna posa se lo spazio cambia e corrispondenza con la conferma",async()=>{
  const {previewGroup}=await import("../src/adventure/deploy.js");
  added=[];assertAtSend=null;
  const card={plan};
  let minX=0;
  const app={where:async()=>at,edit:async(id,fn)=>fn(card),
    space:()=>({walls:true,enclosed:true,fits:(x,y,cells)=>x>=minX+cells*75})};
  const view=await previewGroup(app,at,plan.rows.slice(0,1),profiles.slice(0,1),[]);
  assert.equal(view.marks.length,2);
  assert.deepEqual(view.marks.map(m=>[m.group,m.width]),[[1,300],[1,300]]);
  assert.equal(view.enclosed,true);
  assert.equal(added.length,0);
  assert.equal(card.receipts,undefined);
  assert.doesNotMatch(JSON.stringify(view),/Frost|Cave|secret|PRIVATA|source|edition|board|ground/);
  minX=900;
  await assert.rejects(deploy(app,base,section,plan,false,at,[0],view),/disposizione/i);
  assert.equal(added.length,0);
  assert.equal(card.receipts,undefined);
  const next=await previewGroup(app,at,plan.rows.slice(0,1),profiles.slice(0,1),[]);
  await deploy(app,base,section,plan,false,at,[0],next);
  assert.deepEqual(added[0].map(item=>item.position),next.marks.map(({x,y})=>({x,y})));
  assert.equal(card.receipts.length,1);
});

test("l’anteprima rispetta la taglia della bozza, la scena e le pedine già presenti",async()=>{
  const {previewGroup}=await import("../src/adventure/deploy.js");
  const group=[{...plan.rows[0],size:"small",count:1},plan.rows[1]];
  const app={where:async()=>at};
  const occupied={position:{x:75,y:75},scale:{x:1,y:1},grid:{dpi:100},image:{width:100,height:100}};
  const view=await previewGroup(app,at,group,profiles,[occupied]);
  assert.equal(view.walls,false);
  assert.deepEqual(view.marks.map(m=>[m.group,m.width]),[[1,150],[2,150]]);
  assert.ok(view.marks.every(p=>p.x!==75||p.y!==75));
  await assert.rejects(previewGroup(app,{...at,floor:"sopra"},group,profiles,[occupied]),/piano/);
  assert.equal(profiles[0].card.monster.tokenSize,"large");
});

test("se cambia piano, ruolo, versione, bozza o manca la scrittura privata non viene posato nulla",async()=>{
  added=[];assertAtSend=null;
  let current=at;
  const app={where:async()=>current,edit:async(id,fn)=>fn({plan})};
  const send=()=>deploy(app,base,section,plan,false,at);
  role="PLAYER";
  await assert.rejects(send,/scena/);
  role="GM";
  profiles[0].stamp="2";
  await assert.rejects(send,/cambiato/);
  profiles[0].stamp="1";
  app.edit=async()=>{throw Error("conflict");};
  await assert.rejects(send,/conflict/);
  app.edit=async(id,fn)=>fn({plan:null});
  await assert.rejects(send,/bozza/);
  app.edit=async(id,fn)=>{fn({plan});current={...at,floor:"loft"};};
  await assert.rejects(send,/piano/);
  assert.equal(added.length,0);
});

test("in iniziativa entrano solo i nemici appena posati, indipendentemente da selezione, note, PF e riserve",async()=>{
  added=[];factions=[];assertAtSend=null;
  const card={plan};
  let where=at;
  const app={where:async()=>where,edit:async(id,fn)=>fn(card)};
  const first=await deploy(app,base,section,plan,false,at);
  const targets=added[0];
  where={...at,floor:"loft"};
  await assert.rejects(deploy(app,base,section,plan,false,where),/già inviato/);
  where=at;
  await deploy(app,base,section,plan,true,at);
  Object.assign(targets[0].metadata[ACTOR_META_KEY],{hp:10,initiative:16,conditions:["prone"]});
  await first.addEnemies();
  const meta=targets[0].metadata[ACTOR_META_KEY];
  assert.equal(added[1][0].metadata[ACTOR_META_KEY].inInitiative,undefined);
  assert.equal(meta.initiative,16);
  assert.equal(meta.hp,10);
  assert.deepEqual(meta.conditions,["prone"]);
  assert.equal(meta.inInitiative,true);
  assert.equal(targets[1].metadata[ACTOR_META_KEY].initiative,10);
  assert.deepEqual(factions,[[targets.map(m=>m.id),"enemy"]]);
  await assert.rejects(first.addEnemies(),/cambiato/);
});

test("ruolo, piano, identità, sparizione o legame ai PF altrui annullano l’intero invio al tracker",async()=>{
  const mods=[
    (m)=>{m.actorProfileId="substitute";},
    (m)=>{m.attitude="pc";},
    (m)=>{m.sharedHpSourceId="other";m.sharedHpExcludeFromInitiative=true;},
    ()=>added[0].pop(),
    ()=>{added.length=0;},
    ()=>{added[0][1].visible=false;},
  ];
  for (const change of [...mods,"role","floor"]) {
    added=[];factions=[];assertAtSend=null;
    let where=at;
    const app={where:async()=>where,edit:async(id,fn)=>fn({plan})};
    const result=await deploy(app,base,section,plan,false,at);
    if (change==="role") role="PLAYER";
    else if (change==="floor") where={...at,floor:"other"};
    else beforeUpdate=()=>change(added[0][1].metadata[ACTOR_META_KEY]);
    await assert.rejects(result.addEnemies(),/cambiato/);
    assert.equal(added[0]?.[0].metadata[ACTOR_META_KEY].initiative,undefined);
    assert.equal(factions.length,0);
    beforeUpdate=null;role="GM";
  }
});

test("una riserva senza modello non impedisce la prima posa",async()=>{
  added=[];assertAtSend=null;
  const draft=structuredClone(plan);
  draft.rows[1].key="";
  const app={where:async()=>at,edit:async(id,fn)=>fn({plan:draft})};
  await deploy(app,base,section,draft,false,at);
  await assert.rejects(deploy(app,base,section,draft,true,at),/modello/);
  assert.equal(added.length,1);
});

test("l’arrivo scaglionato non svela le altre righe e ricontrolla l’alternativa al momento della scrittura",async()=>{
  added=[];assertAtSend=null;
  const {pairGroups}=await import("../src/adventure/arrivals.js");
  const draft=structuredClone(plan);
  draft.rows[1].reserve=false;
  const state={cards:{source:{plan:draft},other:{plan}}};
  pairGroups(state,{id:"source",reserve:false},{id:"other",reserve:true});
  const app={where:async()=>at,ws:{state},edit:async(id,fn)=>fn(state.cards[id],state)};
  const arrive=slots=>deploy(app,base,section,draft,false,at,slots);
  assert.equal((await arrive([1])).count,1);
  assert.equal(added[0][0].name,names[1]);
  assert.doesNotMatch(JSON.stringify(added),/Frost Mite|PRIVATA|reserve|signature|slots/);
  await assert.rejects(arrive([1]),/righe/);
  assert.equal((await arrive()).count,2);
  assert.deepEqual(state.cards.source.receipts.map(r=>r.slots),[[1],[0]]);
  await assert.rejects(arrive(),/già inviato/);
  assert.equal(added.length,2);
  state.cards.source.receipts=[];
  app.edit=async(id,fn)=>{
    state.cards.other.receipts=[{scene:at.scene,reserve:true,ids:["altra"]}];
    fn(state.cards[id],state);
  };
  await assert.rejects(arrive(),/altro gruppo/);
  assert.equal(added.length,2);
});

test("l’ingombro della singola bozza non modifica il modello e le note del modello non vengono pubblicate",async()=>{
  added=[];assertAtSend=null;
  const draft=structuredClone(plan);
  draft.rows[0].size="medium";
  const app={where:async()=>at,edit:async(id,fn)=>fn({plan:draft})};
  await deploy(app,base,section,draft,false,at);
  assert.equal(added[0][0].scale.x,1);
  assert.equal(profiles[0].card.monster.tokenSize,"large");
  assert.doesNotMatch(JSON.stringify(added),/NOTA_PRIVATA/);
  draft.rows[0].size="__proto__";
  await assert.rejects(deploy(app,base,section,draft,false,at),/dimensione/);
});

test("il comando del menu conserva il filtro dei legami e si ferma al cambio di scena",async()=>{
  const {addInitiativeItems}=await import("../src/addInitiativeItems.js");
  const pair=[{id:"a",metadata:{}},{id:"b",metadata:{[ACTOR_META_KEY]:{sharedHpSourceId:"a",sharedHpExcludeFromInitiative:true}}}];
  added=[pair];factions=[];
  assert.equal(await addInitiativeItems(["a","b"],"ally",{isCurrent:()=>true}),true);
  assert.equal(pair[0].metadata[ACTOR_META_KEY].attitude,"ally");
  assert.equal(pair[1].metadata[ACTOR_META_KEY].inInitiative,undefined);
  let ready=true;
  beforeUpdate=()=>{ready=false;};
  assert.equal(await addInitiativeItems(["a","b"],"enemy",{isCurrent:()=>ready}),false);
  assert.equal(pair[0].metadata[ACTOR_META_KEY].attitude,"ally");
  assert.equal(factions.length,1);
  beforeUpdate=null;
});
