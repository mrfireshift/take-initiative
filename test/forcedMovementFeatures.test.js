import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildArea } from "../src/aoeGeometryCore.js";
import { guardianOffers, offerMovement, tsunamiMovement, whirlpoolMovement } from "../src/forcedMovementFeatures.js";
import { spellMovementOffers } from "../src/spellMovementOffers.js";
import { PUSH_FIELD, pushChoices, pushTransition, pushQueue } from "../src/spellPushCore.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { planStaticSpellZoneReminder } from "../src/spellStaticZoneReminderCore.js";

const key=ID+"/meta",grid={type:"SQUARE",dpi:100,multiplier:5,unit:"ft"};
const token=(id,x,traits={})=>({id,name:id,layer:"CHARACTER",position:{x,y:0},metadata:{[key]:{forcedMovementTraits:traits}}});
const queued=(patches,item)=>pushQueue([{...item,metadata:{[key]:{
  [PUSH_FIELD]:patches.find(p=>p.id===item.id)?.fields[PUSH_FIELD].value,
}}}])[0];
const enabled=row=>pushChoices(row,grid).filter(c=>!c.disabled).map(c=>c.icon);
const accept=row=>pushQueue([pushTransition(row,"accept",grid)])[0];

test("Vortice · corrente su chi è in acqua, anche al limite del cerchio, indipendente dal TS",()=>{
  const area=buildArea("circle",{x:0,y:0},{x:500,y:0},100);
  const patches=[],item=token("victim",500);
  whirlpoolMovement(patches,[token("outside",600),item,token("center",0),{...token("bar",200),attachedTo:item.id}],area,"water");
  assert.equal(patches.length,1);
  const row=queued(patches,item);
  assert.throws(()=>pushTransition(row,"w",grid,true));
  assert.equal(pushQueue([pushTransition(row,"stop",grid)]).length,0);
  assert.ok(enabled(accept(row)).includes("w"));
  assert.equal(row.push.remaining,3);
});

test("Tsunami · nessuna spinta al lancio o tornando indietro, stesso asse per tutti al turno del mago",()=>{
  const area=buildArea("line",{x:500,y:-1000},{x:500,y:1000},100);
  const order=["mage","a"],items=[token("mage",0),token("a",400),token("b",600)];
  const byId=new Map(items.map(t=>[t.id,t])),ids=["a","b"];
  const [rule]=getSpellAreaRules("phb2014-tsunami");
  const zone={role:"root",casterId:"mage",spellId:rule.spellId,instanceId:"wave",targetIds:ids};
  let previous={};
  function turn(round,current) {
    const patches=[],actor=order[current],initiativeState={order,round,current};
    const zoneItem={id:"z",metadata:{[ID+"/spellStaticZone"]:{...zone,triggerRuntime:previous}}};
    const {runtime}=planStaticSpellZoneReminder({zoneItem,rule,desiredTargetIds:ids,initiativeState,itemsById:byId});
    tsunamiMovement(patches,{area,zone,byId,ids,previous,runtime,order,actor,turn:runtime.evaluatedTurnKey});
    previous=runtime;
    return patches;
  }
  assert.equal(turn(1,0).length,0);
  assert.equal(turn(1,1).length,0);
  const patches=turn(2,0);
  assert.equal(patches.length,2);
  for (const t of items.slice(1)) {
    const row=queued(patches,t);
    assert.deepEqual(enabled(row),["e"]);
    assert.equal(row.push.remaining,15);
  }
  assert.equal(turn(2,0).length,0);
  assert.equal(turn(1,1).length,0);
  assert.equal(turn(2,0).length,0);
});

test("Guardiano · reazione entro 9 m, TS prima del tiro verso il portatore",()=>{
  const source=token("armorer",0,{guardian:true}),item=token("enemy",500),patches=[];
  for (const distance of [10,9,9]) guardianOffers(patches,{items:[source,item],item,event:"turn",distance:()=>distance});
  const row=queued(patches,item);
  assert.equal(row.item.metadata[key][PUSH_FIELD].length,1);
  assert.deepEqual(enabled(row),[]);
  assert.deepEqual(enabled(accept(row)),["w"]);
  assert.equal(row.push.remaining,7.5);
});

test("Balista · solo al colpo, dal cannone. Una reazione a scelta se scudo e dono concorrono",()=>{
  const source=token("gun",100,{cannon:true}),item=token("target",0,{gem:true,shield:true});
  const patches=[],attack={source,item,event:"attack",cannon:true};
  offerMovement(patches,attack);
  assert.equal(patches.length,0);
  offerMovement(patches,{...attack,hit:true});
  assert.ok(enabled(queued(patches,item)).includes("w"));
  offerMovement(patches,{...attack,hit:true,cannon:false,melee:true,distance:3,damaged:true});
  const row=queued(patches,source);
  assert.equal(accept(row).item.metadata[key][PUSH_FIELD].length,1);
  assert.equal(pushQueue([pushTransition(row,"stop",grid)])[0].push.spellId,"gem");
});

test("Pozzo gravitazionale · volontà, colpo e TS, nessuna ripetizione per raggio o attivazione",async()=>{
  const source=token("mage",0,{gravity:true}),item=token("target",200);
  for (const result of ["passed","failed","hit","miss","immune"]) {
    const patches=[],args={source,targets:[item,item],event:"cast",outcome:()=>result};
    await spellMovementOffers(patches,{...args,cast:false});
    assert.equal(patches.length,0);
    await spellMovementOffers(patches,args);
    if (["miss","immune"].includes(result)) {assert.equal(patches.length,0);continue;}
    const row=queued(patches,item);
    assert.equal(row.item.metadata[key][PUSH_FIELD].length,1);
    assert.equal(enabled(row).length,result==="passed"?0:8);
  }
});
