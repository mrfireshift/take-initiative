import test from "node:test";
import assert from "node:assert/strict";
import {emptyActorArchiveRecord,withLocalActorArchiveSection} from "../src/actorArchiveCore.js";
import {campaignActorEditor} from "../src/campaignActorEditor.js";

test("SC-12 · importare la scheda durante un danno",async()=>{
  const records=new Map();
  const api=campaignActorEditor({update:async(roomId,kind,id,transform)=>{
    const record=transform(records.get(id) || emptyActorArchiveRecord({roomId,kind,id}));
    records.set(id,record);
    return record;
  }});
  const first={name:"Lia",kind:"pc",card:{level:4,armorClass:15},initialHp:20};
  const {current}=await api.saveActorCard("room",null,first,"op1");
  assert.deepEqual((await api.saveActorCard("room",null,first,"op1")).current,current);
  const id=current.id;
  const hurt=withLocalActorArchiveSection(records.get(id),"vitals",{hp:6,hpMax:20}).record;
  records.set(id,withLocalActorArchiveSection(hurt,"state",{resources:{slots:{current:2}}}).record);
  const result=await api.saveActorCard("room",current,{...first,card:{level:5},initialHp:30},"op2");
  assert.equal(result.status,"saved");
  const {card,vitals,state}=records.get(id).sections;
  assert.deepEqual([vitals.value.hp,state.value.resources.slots.current,card.value.entry.profile.level],[6,2,5]);
  assert.equal(card.value.entry.profile.armorClass,15);
  assert.equal(records.size,1);
  assert.equal((await api.saveActorCard("room",current,first,"op3")).status,"conflict");
  assert.equal((await api.saveActorCard("room",current,{...first,card:{level:7}},"op2")).status,"conflict");
  assert.equal(records.get(id).sections.card.value.entry.profile.level,5);
});


test("SC-12 · registrare un PG esistente conserva identità e risorse",async()=>{
  let record=emptyActorArchiveRecord({roomId:"room",kind:"actor",id:"actor_lia"});
  record=withLocalActorArchiveSection(record,"vitals",{hp:7,hpMax:18}).record;
  const api=campaignActorEditor({update:async(room,kind,id,fn)=>record=fn(record)});
  const draft={name:"Lia",kind:"pc",adoptId:"actor_lia",card:{level:4},initialHp:18};
  const result=await api.saveActorCard("room",null,draft,"op");
  assert.equal(result.current.id,"actor_lia");
  assert.equal(record.sections.vitals.value.hp,7);
  assert.equal(record.sections.card.value.entry.sheetKind,"pc");
});
