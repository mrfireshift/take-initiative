import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { handAction,handCommitted,handScenes,mountHand,pushedPalm } from "../src/catalogueHandRuntime.js";

const meta = ID + "/meta", board = ID + "/spellBoardToken";
const cast = {spellId:"arcane-hand",instanceId:"instance",casterId:"caster"};
const actor = (id,size=1,x=225) => ({id,visible:true,layer:"CHARACTER",position:{x,y:75},
  grid:{dpi:100},image:{width:100,height:100},scale:{x:size,y:size},metadata:{[meta]:{conditions:{instances:[]}}}});
const prop = (id="prop",instanceId=cast.instanceId) => ({...actor(id,2,0),layer:"PROP",
  metadata:{[board]:{kind:"spell-board-token",...cast,instanceId,state:{hp:30}},[meta]:{hp:30}}});
const pill = (target, interposed=false, instanceId=cast.instanceId) => {
  target.metadata[meta].conditions.instances.push({id:"pill-"+target.id,sourceId:"caster",parentEffectId:instanceId,
    effectId:interposed ? "arcane-hand-interposed" : "arcane-hand-grasped"});
};
const removePill = target => { target.metadata[meta].conditions.instances=[]; };
const applied = {status:"applied",commandId:"commit"};
function state(before,after,extra={}) {
  return {...applied,commitResult:{sideEffectChanges:[{type:"item",before,after}]},...extra};
}

async function setup({size=1,prep="idle",role="GM",clock=false}={}) {
  const ad = actor("caster",1,-450),target = actor("target",size,150*(1+size/2)),hand=prop();
  const scene=[ad,target];
  if (prep!=="absent") scene.push(hand);
  if (prep==="presa" || prep==="riparo") pill(target,prep==="riparo");
  let tick=10000, id=1, send, changed, allowed=true;
  const local=new Map(),jobs=new Map(),sent=[],calls=[],writes=[];
  const api={
    scene:{
      grid:{getDpi:async()=>150},
      items:{onChange:fn=>{changed=fn;return ()=>{changed=null;};},getItems:async ids=>structuredClone(scene.filter(t=>!ids || ids.includes(t.id)))},
      local:{
        addItems:async items=>{for (const item of items) local.set(item.id,item);},
        updateItems:async (ids,update)=>{
          const drafts=ids.map(id=>local.get(id));
          assert(drafts.every(d=>d?.id.startsWith("local")));
          update(drafts);
          for (const draft of drafts) writes.push({name:draft.name,position:{...draft.position},tick});
        },
      },
    },
    player:{getRole:async()=>role},
    broadcast:{
      onMessage:(_,fn)=>{send=fn;return ()=>{send=null;};},
      sendMessage:async (_,data,{destination})=>{
        sent.push({data,destination});
        if (role==="GM"||destination==="ALL") await send({data});
      },
    },
  };
  const runtime=mountHand(api,{
    buildLocalVideoItem:(e,l,p,at,tracks)=>({id:"local"+id++,event:e,layer:l,plan:p,at,tracks,position:{...p.position},disableAttachmentBehavior:["SCALE"],
      name:l.effectId.split("--")[0].replace(/^s-hand-/,"").slice(0,-2)}),
    enabled:async()=>allowed,own:()=>{},remove:key=>local.delete(key),
    clockNow:()=>clock?tick:null,motion:l=>{calls.push(l.effectId);return ["track"];},
    now:()=>tick,later:(fn,delay)=>{jobs.set(id,{fn,at:tick+delay});return id++;},cancel:key=>jobs.delete(key),
  });
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  async function wait(ms) {
    await flush();
    const until=tick+ms;
    for (;;) {
      const first=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];
      if (!first || first[1].at>until) break;
      jobs.delete(first[0]);tick=first[1].at;first[1].fn();await flush();
    }
    tick=until;
  }
  await runtime.sync();
  const update=async (undo=false)=>{await changed(structuredClone(scene),{origin:undo?"undo":"change"});await flush();};
  const action=async (which,outcome="failed",who=target,mut=applied,key="evt"+id++)=>{
    const actionId=which==="escape"?which:"arcane-hand-"+which;
    const result=await handAction(api,{...cast,actionId},who.id,outcome,key,mut);
    await flush();return result;
  };
  const list=()=>[...local.values()].filter(item=>item.at==null||item.at<=tick).map(item=>item.name).sort();
  const check=(...names)=>assert.deepEqual(list(),names.sort());
  const close=()=>{runtime.dispose();assert.equal(local.size,0);assert.equal(jobs.size,0);};
  return {api,hand,target,ad,scene,local,check,action,sent,calls,writes,wait,runtime,update,close,
    setEnabled:value=>{allowed=value;},replay:()=>send({data:sent.at(-1).data})};
}

test("R7 · solo creazione confermata, ritorno senza ingresso, volo e congedo staccato",async()=>{
  const t=await setup({prep:"absent"});
  t.scene.push(t.hand); await t.update();
  await handCommitted(t.api,state(null,t.hand,{duplicate:true}));t.check();
  await handCommitted(t.api,state(null,t.hand));t.check("invoca");
  await t.wait(1130);t.check("invoca");
  await t.wait(5);t.check("vigile");
  const item=[...t.local.values()][0];
  assert.equal(item.layer.targetId,"prop");
  assert.equal(item.layer.pose,"replace");
  await t.replay();t.check("vigile");
  t.hand.position.x=300;await t.update();t.check("volo");
  await t.wait(250);t.hand.position.x=450;await t.update();
  await t.wait(310);t.check("volo");
  await t.wait(200);t.check("vigile");
  t.scene.pop();await t.update();t.check();
  await handCommitted(t.api,{...applied,commitResult:{sideEffectChanges:[{id:t.hand.id,before:t.hand,after:null}]}});t.check("finisce");
  assert.equal([...t.local.values()][0].layer.attachedTo,undefined);
  assert.equal([...t.local.values()][0].plan.position.x,450);
  await t.wait(910);t.check();
  t.scene.push(t.hand);await t.update(true);t.check("vigile");t.close();
});

test("R7 · apertura fredda e fine della concentrazione sullo stesso orologio",async()=>{
  const t=await setup({prep:"absent",clock:true,role:"PLAYER"});
  t.scene.push(t.hand);await t.update();await handCommitted(t.api,state(null,t.hand));
  await t.wait(990);t.check();
  await t.wait(20);t.check("invoca");
  await t.wait(1135);t.check("vigile");
  t.scene.pop();await t.update();
  await handCommitted(t.api,{...applied,commitResult:{sideEffectChanges:[{id:t.hand.id,before:t.hand,after:null}]}});
  await t.wait(319);t.check();await t.wait(2);t.check("finisce");
  await t.wait(895);t.check("finisce");await t.wait(15);t.check();t.close();
});

test("R7 · interrompere una finestra di uscita se il lanciatore viene occultato",async()=>{
  const t=await setup({role:"PLAYER"});
  t.scene.pop();await t.update();
  await handCommitted(t.api,state(t.hand,null));t.check("finisce");
  t.ad.visible=false;await t.update();t.check();t.close();
});

test("R7 · solo gli zero PF confermati frantumano la mano",async()=>{
  for (const extra of [{plan:{zeroHpBoardTokenIds:["prop"]}},
    {plan:{preparedSideEffects:[{type:"spell-board-token:update-state",id:"prop",removeWhenZero:true}]}},
    {operations:[{type:"hp:set",updates:[{itemId:"prop",hp:0}]}]}]) {
    const t=await setup();t.scene.pop();await t.update();
    await handCommitted(t.api,state(t.hand,null,extra));t.check("frantuma");
    await t.wait(1050);t.check("frantuma");await t.wait(40);t.check();t.close();
  }
});

for (const size of [1,2,3]) test("R7 · presa, stretta, fuga, rilascio, tentativo fallito "+size+"×"+size,async()=>{
  const s=size===1?"":String(size);
  const t=await setup({size});t.check("vigile");
  assert.equal(await t.action("grasping"),false);
  pill(t.target);await t.update();
  assert.equal(await t.action("grasping"),true);t.check("afferra"+s);
  await t.wait(1160);t.check("afferra"+s);await t.wait(10);t.check("presa"+s);
  await t.action("crush","passed");t.check("stritola"+s);
  await t.wait(1230);t.check("stritola"+s);await t.wait(10);t.check("presa"+s);
  t.runtime.reset();await t.runtime.sync();t.check("presa"+s);
  removePill(t.target);await t.update();
  await t.action("escape","passed");t.check("sfugge"+s);
  await t.wait(1070);t.check("vigile");
  pill(t.target);await t.update(true);t.check("presa"+s);
  removePill(t.target);await t.update();await t.wait(390);t.check("lascia"+s);
  await t.wait(1020);t.check("vigile");
  await t.action("grasping","passed",t.target,null);t.check("fallita"+s);
  await t.wait(1850);t.check("fallita"+s);await t.wait(20);t.check("vigile");
  assert.deepEqual(t.calls,[]);t.close();
});

test("R7 · nuova presa chiude prima la coppia precedente con la taglia originale",async()=>{
  const t=await setup({size:2,prep:"presa"});t.check("presa2");
  const second=actor("second",3,375);t.scene.push(second);
  removePill(t.target);pill(second);await t.update();
  await t.action("grasping","failed",second);t.check("lascia2");
  await t.wait(1010);t.check("afferra3");
  await t.wait(1170);t.check("presa3");t.close();
});

test("R7 · VTT da F14 al solo bersaglio del colpo, mai sul mancato",async()=>{
  const t=await setup({clock:true});
  for (const [outcome,name] of [["hit","urto"],["critical","critico"],["miss",""]]) {
    const cue=name?"pugno":"scarto";
    await t.action("clenched",outcome);t.check("vigile");
    await t.wait(990);t.check("vigile");
    await t.wait(470);t.check(cue);
    await t.wait(10);t.check(cue,...(name?[name]:[]));
    if (name) {
      const item=[...t.local.values()].find(item=>item.name===name);
      assert.equal(item.layer.targetId,"target");assert.deepEqual(item.tracks,["track"]);
    }
    await t.wait(900);t.check("vigile",...(name==="critico"?["critico"]:[]));
    await t.wait(115);t.check("vigile");
  }
  assert.ok(t.calls.length);t.close();
});

test("R7 · contese, interposizione e fine della sola copertura",async()=>{
  const t=await setup();
  const before=structuredClone(t.scene);
  await t.action("forceful","passed",t.target,null);t.check("resiste");
  await t.wait(1200);t.check("vigile");
  await t.action("forceful");t.check("spingi");
  await t.wait(1900);t.check("vigile");
  assert.deepEqual(t.writes,[]);
  assert.deepEqual(t.scene,before);
  pill(t.target,true);await t.update();
  await t.action("interposing");t.check("interponi");
  await t.wait(990);t.check("riparo");
  removePill(t.target);await t.update();await t.wait(390);t.check("libera");
  await t.wait(950);t.check("vigile");t.close();
});

for (const clock of [true,false]) test("R7 · il palmo segue il delta reale F16–43, "+(clock?"VTT":"Owlbear"),async()=>{
  const t=await setup({clock});
  await t.action("forceful");
  const palm=[...t.local.values()].find(item=>item.name==="spingi");
  assert.deepEqual(palm.disableAttachmentBehavior,["SCALE","POSITION"]);
  const center=structuredClone(t.hand.position),from=structuredClone(t.target.position);
  const to={x:from.x+300,y:from.y-150};
  await t.wait((clock?900:0)+530);
  t.target.position=to;await t.update();t.check("spingi");
  assert.deepEqual(palm.position,center);
  await t.wait(475);
  const mid=pushedPalm(center,from,to,30);
  assert(Math.abs(palm.position.x-mid.x)<.05);
  assert(Math.abs(palm.position.y-mid.y)<.05);
  if (clock) {
    t.hand.position={x:center.x+300,y:center.y-150};
    await t.update();
  }
  await t.wait(460);
  assert.deepEqual(palm.position,{x:center.x+300,y:center.y-150});
  assert(t.writes.length>12 && t.writes.every(w=>w.name==="spingi"));
  assert.deepEqual(t.target.position,to);
  assert.deepEqual(t.hand.position,clock?palm.position:center);
  await t.wait(430);t.check("vigile");
  if (!clock) assert.equal(t.calls.length,0);
  t.close();
});

test("R7 · una spinta interrotta non rivela la destinazione nascosta",async()=>{
  const t=await setup({role:"PLAYER"});
  await t.action("forceful");
  await t.wait(540);
  t.target.visible=false;t.target.position.x+=300;await t.update();
  await t.wait(1350);t.check("vigile");
  assert.deepEqual(t.writes,[]);
  t.close();
});

test("R7 · visibilità del caster, della mano e del bersaglio, ritorno e opzioni",async()=>{
  const t=await setup({role:"PLAYER",prep:"presa"});t.check("presa");
  t.target.visible=false;await t.update();t.check("vigile");
  assert.equal(await t.action("clenched","hit"),false);
  t.target.visible=true;await t.update();await t.wait(410);t.check("presa");
  for (const who of [t.hand,t.ad]) {
    who.visible=false;await t.update();t.check();
    who.visible=true;await t.update();await t.wait(460);t.check("presa");
  }
  t.setEnabled(false);await t.runtime.sync();t.check();
  t.setEnabled(true);await t.runtime.sync();t.check("presa");
  assert.deepEqual(t.sent,[]);t.close();
});

test("R7 · istanze indipendenti, destinatario locale GM e duplicati ignorati",async()=>{
  const t=await setup({prep:"riparo"});t.check("riparo");
  t.scene.push(prop("b","beta"));await t.update();await t.wait(500);t.check("vigile","riparo");
  const states=handScenes(t.scene,150,true);
  assert.equal(states.get("b").links.length,0);
  assert.equal(await t.action("clenched","miss",t.target,{...applied,duplicate:true}),false);
  assert.equal(await t.action("clenched","hit",t.target,{status:"conflict"}),false);
  assert.equal(await t.action("clenched","unknown"),false);
  t.target.visible=false;await t.update();
  await t.action("clenched","critical");assert.equal(t.sent.at(-1).destination,"LOCAL");
  assert.equal("position" in t.sent.at(-1).data,false);
  t.close();
});
