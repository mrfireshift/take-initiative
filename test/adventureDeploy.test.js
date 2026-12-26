import { test, mock } from "node:test";
import assert from "node:assert/strict";
let added=[],selected=[],seq=0,role="GM",assertAtSend;
const at={x:75,y:75,scene:"board",floor:"ground"};
const sdk={
  player:{getRole:async()=>role,select:async ids=>{selected=ids;}},
  scene:{isReady:async()=>true,grid:{getDpi:async()=>150,snapPosition:async p=>p},
    items:{getItems:async()=>[],addItems:async items=>{assertAtSend?.();added.push(items);}}},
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
