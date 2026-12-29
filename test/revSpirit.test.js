import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { buildSpellActiveResolutionPayload } from "../src/spellActiveResolutionCore.js";
import { SPELL_BOARD_TOKEN_META_KEY } from "../src/spellBoardTokenCore.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { DRAGON, MIRROR, SHADOW, dragonBreath } from "../src/revSpirit.js";
import { mountSpirits, reflection, spiritStates, dragonDepartures } from "../src/revSpiritRuntime.js";
import { confirmedSummonAction, dispatchSummons, summonLinks } from "../src/catalogueSummonsEvents.js";
import { howlPatch } from "../src/revSpiritHowl.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";

const meta=ID+"/meta", pills=ID+"/spells";
const actor=(id,x=0)=>({id,layer:"CHARACTER",position:{x,y:50},
  image:{url:"x",height:100,width:100},grid:{dpi:100,offset:{x:50,y:50}},
  metadata:{[meta]:{hp:20,assignedPlayer:{id:"owner"},[pills]:[]}}});
const mage=()=>actor("mage");
const root=()=>({...actor("dragon",300),layer:"PROP",metadata:{
  [SPELL_BOARD_TOKEN_META_KEY]:{kind:"spell-board-token",casterId:"mage",spellId:DRAGON,instanceId:"d"}}});
const mirror=n=>({spellId:MIRROR,instanceId:"m",casterId:"mage",castContext:{uses:{remaining:n}}});
const render=event=>buildMatchedVisualEvent({...event,sceneDpi:100,caster:{x:0,y:50,diameter:100},
  targets:(event.targetIds || []).map(id=>({id,center:{x:300,y:50},diameter:100}))});

test("Drago R · all six committed breaths use the confirmed cone edge and chosen type",()=>{
  const spell=getSpellDefinition(DRAGON);
  const action=spell.activeActions.find(a=>a.id==="illusory-dragon-breath");
  for (const choice of ["acid","cold","lightning","fire","poison","necrotic"]) {
    const payload=buildSpellActiveResolutionPayload({spell,action,group:{casterId:"mage",instanceId:"d",
      castContext:{slotLevel:8,choice}},sceneEpoch:1,zoneItemId:"dragon"});
    const placement={type:"cone",start:{x:300,y:200},end:{x:300,y:1400},dpi:100};
    const mutation={status:"applied",commandId:"breath"};
    assert.equal(dragonBreath(payload,placement,{...mutation,duplicate:true}),undefined);
    assert.equal(dragonBreath(payload,null,mutation),undefined);
    const out=render(dragonBreath(payload,placement,mutation));
    assert.equal(out.layers.length,1);
    const plan=matchedVisualLayerPlan(out.layers[0],100);
    assert.equal(plan.url,"/vfx/s-rev-old-"+choice+"-A.webm");
    assert.equal(plan.offset.x,1/6);
    assert.equal(plan.rotation,90);
    assert.deepEqual(plan.position,placement.start);
  }
  const gone=dragonDepartures({status:"applied",commitResult:{sideEffectChanges:[{before:root(),after:null}]}});
  assert.equal(gone.length,1);
  assert.deepEqual(render(gone[0]).layers[0].center,root().position);
});

test("Furia · only the connected cold melee hit, once per summon howl, death and no duplicate dismissal",async()=>{
  const caster=mage(),spirit=actor("spirit"),other=actor("target");
  const pill={instanceId:"s",casterId:"mage",spellId:SHADOW,castContext:{summonVisual:{id:"spirit",form:"fury"}}};
  caster.metadata[meta][pills]=[pill];
  const [link]=summonLinks(caster), api={scene:{items:{getItems:async f=>[caster,spirit,other].filter(f)}}};
  const action=confirmedSummonAction(link,spirit,null,{key:"howl"});
  assert.equal(render(action).layers[0].effect.asset,"/vfx/s-rev-howl-A.webm");
  const spent=howlPatch(spirit,link);
  spirit.metadata[meta].shadowHowl=spent.fields.shadowHowl.value;
  assert.equal(howlPatch(spirit,link),undefined);
  const shots=[];
  async function send(changes=[],outcome="miss",type="cold") {
    await dispatchSummons(api,e=>shots.push(...render(e).layers.map(l=>l.effect.asset)),
      {commandId:"s",status:"applied",changes},{causality:{actor:{id:"spirit"},attack:{range:"melee",outcome},
      targets:[{id:"target",damageComponents:[{type}]}]}});
  }
  await send([{id:"mage",after:{spells:[pill]}}]);
  await send();await send([],"critical","fire");await send([],"hit");
  spirit.metadata[meta].hp=0;
  await send([{id:"spirit",beforeMetadata:{hp:{value:20}},afterMetadata:{hp:{value:0}}}]);
  caster.metadata[meta][pills]=[];
  await send([{id:"mage",before:{spells:[pill]}}]);
  assert.deepEqual(shots,["birth","claw","depart"].map(k=>"/vfx/s-rev-"+k+"-A.webm"));
  for (const form of ["fear","despair"]) {
    pill.castContext.summonVisual.form=form;
    caster.metadata[meta][pills]=[pill];assert.deepEqual(summonLinks(caster),[]);
  }
});

test("Furia · only the spirit silhouette fades at the approved frames in the VTT",()=>{
  const actors=["mage","spirit"].map((id,i)=>({id,diameter:100,center:{x:i*300,y:50}}));
  for (const [cue,first,last,a,b] of [["arrival",29,35,0,1],["departure",8,14,1,0]]) {
    const event=render({spellId:SHADOW,casterId:"mage",targetIds:["spirit"],eventId:"cast",lifecycleId:"s",
      mode:cue==="arrival"?"start":"end",facts:{cue,summon:{id:"spirit",form:"fury"}}});
    const layers=event.layers;
    const tracks=portraitMotion(event,layers,actors).get(layers[0]);
    assert.deepEqual(tracks.map(t=>t.id),["spirit"]);
    assert.equal(tracks[0].keys[first][3],a);
    assert.equal(tracks[0].keys[last][3],b);
    assert.equal(portraitMotion({...event,eventId:"rehydrate:scene"},layers,actors).size,0);
  }
});

test("Immagine R · owner and GM only, three 120° phases in 125 frames",()=>{
  const c=mage();c.metadata[meta][pills]=[mirror(3)];
  const states=(role,player)=>spiritStates([c,root()],{role,player,dpi:100});
  assert.equal(states("GM").get("m").count,3);
  assert.equal(states("PLAYER","owner").size,2);
  assert.equal(states("PLAYER","other").size,1);
  c.visible=false;
  assert.equal(states("PLAYER","owner").size,0);
  for (const n of [1,2,3]) {
    const a=reflection(n,15,100,true),b=reflection(n,140,100,true);
    assert(Math.hypot(a.x-b.x,a.y-b.y)<.001);
    assert(Math.hypot(a.x,a.y)>80 && Math.hypot(a.x,a.y)<86);
  }
});

test("Live observer · reload, failed attack, two losses, last confirmed, undo, removal, no position changes",async()=>{
  for (const host of [true,false]) {
    const c=mage(), initial=structuredClone(c.position);let items=[c],listener,seq=0;
    const records=new Map();
    const api={player:{getRole:async()=>"GM",getId:async()=>"owner"},scene:{
      grid:{getDpi:async()=>100},items:{getItems:async()=>items,onChange:f=>{listener=f;}},
      local:{addItems:async list=>list.forEach(i=>records.set(i.id,i)),updateItems:async(ids,fn)=>fn(ids.map(i=>records.get(i)).filter(Boolean))}}};
    const active=()=>[...records.values()].map(r=>r.name);
    const buildImage=()=>new Proxy({}, {get:(obj,key)=>key==="build"?()=>({id:String(++seq),name:"ghost"}):()=>buildImage()});
    const runtime=mountSpirits(api,{clockNow:()=>host?100:null,buildImage,enabled:async()=>true,own:()=>{},
      remove:id=>records.delete(id),buildLocalVideoItem:(e,l,p)=>({id:String(++seq),name:p.url.split("-").at(-2)})});
    function set(n,undo=false) {c.metadata[meta][pills]=n?[mirror(n)]:[];return listener(items,undo?{origin:"undo"}:{});}
    try {
      await runtime.sync();
      await set(3);await set(3);
      assert.equal(active().filter(n=>n==="silver").length,3);
      assert.equal(active().filter(n=>n==="ghost").length,host?3:0);
      assert.equal(active().filter(n=>n==="split").length,1);
      await set(2);await set(1);await set(0);await runtime.loss("m");
      assert.deepEqual(active(),["break"]);
      await set(2,true);await set(0);
      assert.equal(active().includes("split"),false);
      items=[c,root()];await listener(items);
      assert(active().includes("drake"));
      items=[c];await listener(items);
      assert(!active().includes("drake"));
      assert.deepEqual(c.position,initial);
    } finally { runtime.dispose(); }
  }
});
