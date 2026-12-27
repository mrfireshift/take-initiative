import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { surgeRolls, surgeDamageDefaults } from "../src/wildMagicCast.js";
const caster={id:"hero",metadata:{[ID+"/meta"]:{initiativeCard:{characterBuild:[{classId:"stregone",level:5},{classId:"mago",level:15}]},
  conditions:{instances:[
    {id:"sv",effectId:"buff:wild-magic-21-22:save"},
    {id:"dmg",effectId:"buff:wild-magic-33-34:max"},
    {id:"old",effectId:"buff:wild-magic-33-34:max",active:false},
    {id:"custom",effectId:"buff:wild-magic-21-22"},
  ]}}}};
const save={mode:"save",save:{ability:"dex"},options:[{value:"passed"},{value:"failed"}]};
const contract=(id,damage,saves)=>({spell:{id},presentation:{inputs:{damage:{visible:damage},outcomes:{visible:saves}},outcomes:saves?save:{}}});
const ice=contract("xanathar-morsa-del-gelo",true,true);
const rolls=(spell,session={})=>surgeRolls(caster,spell,session);
test("ST5m · il lancio usa solo l’impulso pertinente, mai l’azione successiva",()=>{
  assert.equal(rolls(contract("heroism",false,false)),null);
  for(const session of [{activeActionId:"act"},{triggerRuntime:{}},{readiedRelease:{}},{phase:"resolve",activeConcentration:{instanceId:"held"}}])
    assert.equal(rolls(ice,session),null);
  assert.deepEqual(rolls(contract("hold-person",false,true)).operation.removals,[{itemId:"hero",instanceId:"sv"}]);
  assert.deepEqual(rolls(contract("guiding-bolt",true,false)).operation.removals,[{itemId:"hero",instanceId:"dmg"}]);
  assert.equal(rolls(ice).operation.removals.length,2);
});
test("ST5m · massimo prima di resistenze e TS, con livello totale, slot e scelte del tavolo",()=>{
  const values=(spell,session={},previous={})=>surgeDamageDefaults(rolls(spell,session),session,previous);
  assert.equal(values(ice).hpValues.damage,24);
  const ball=contract("fireball",true,true);
  const low=values(ball,{slotLevel:3});
  assert.equal(low.hpValues.damage,48);
  const high=values(ball,{slotLevel:4,hpValues:low.hpValues},low.defaults);
  assert.equal(high.hpValues.damage,54);
  assert.equal(values(ball,{hpValues:{damage:60}},high.defaults).hpValues.damage,60);
  assert.equal(values(contract("disintegrate",true,true),{slotLevel:6}).hpValues.damage,100);
  assert.equal(values(contract("guiding-bolt",true,false),{attackOutcome:"critical",slotLevel:1}).hpValues.damage,48);
  assert.equal(surgeDamageDefaults(null,{hpValues:high.hpValues},high.defaults).hpValues.damage,null);
  assert.equal(values(contract("unknown",true,false)).hpValues.damage,undefined);
});
