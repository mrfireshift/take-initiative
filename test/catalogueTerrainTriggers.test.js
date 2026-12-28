import test from "node:test";
import { ID } from "../src/constants.js";
import { terrain } from "../src/catalogueTerrain.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { buildReminderResolutionPlan,buildZoneTriggerReminderResolution,REMINDER_OUTCOMES } from "../src/reminderResolutionCore.js";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { reminderVisual } from "../src/partySecondary.js";
import { terrainLifecycles } from "../src/catalogueTerrainFacts.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { buildSpellActiveResolutionFailureOperations } from "../src/spellActiveResolutionCore.js";
import assert from "node:assert/strict";
const {devil,hand,radiance} = terrain;
const actor=(id,fields={})=>({id,type:"IMAGE",layer:"CHARACTER",name:id,metadata:{[ID+"/meta"]:{hp:30,hpMax:30,...fields}}});
const fill=ops=>ops.map((op,i)=>({...op,operationId:"action"+i,createdAt:100+i,
  ...(op.type==="condition:add"?{instanceIds:Object.fromEntries(op.targetIds.map(id=>[id,"condition-"+i+id]))}:{})}));
const state=(id)=>({id,conditions:[],spells:[],concentrations:{}});

function marker(rows) {
  return terrainLifecycles([],rows,SPELL_STATIC_ZONE_META_KEY,()=>true).map(row=>row.facts.cue);
}
for (const spellId of [devil,radiance]) {
  const rule=getSpellAreaRuleById(spellId+":cast");
  for (const trigger of rule.zonePolicy.triggers) test("Attivazione registrata · "+trigger.id,()=>{
    const source={ instanceId:"area",ruleId:rule.id,spellId,casterId:"caster" };
    const activation={ ...trigger,...source,id:"roll",triggerId:trigger.id,zoneItemId:"zone",
      targetIds:["a"],turnKey:"1:1:a",noticeTurnKey:"1:1:a" };
    const root={ id:"zone",metadata:{ [SPELL_STATIC_ZONE_META_KEY]:{ ...source,role:"root",
      triggerRuntime:{ pending:[{ id:"roll",targetIds:["a"] }] } } } };
    const resolution=buildZoneTriggerReminderResolution({ activation,targetId:"a",sourceId:"caster",
      sourceName:"A",dc:15,metadataKey:SPELL_STATIC_ZONE_META_KEY });
    const notice={ activationId:"roll",targets:[{ id:"a",name:"B" }],resolution };
    const items=[actor("a"),actor("caster",{ initiativeCard:{ spellSaveDC:15 } }),root];
    for(const outcome of [REMINDER_OUTCOMES.FAILED,REMINDER_OUTCOMES.PASSED]) {
      const plan=buildReminderResolutionPlan({ notice,items,outcome,damageRoll:4,now:100,
        sceneMetadata:{ [ID+"/state"]:{ order:["caster","a"],current:0,round:1 } } });
      assert.equal(plan.status,"ready");
      const mutation=buildEffectsMutationPlan([state("caster"),state("a")],fill(plan.operations));
      const event=reminderVisual(notice,plan,items,{ ...mutation,status:"applied" });
      const conditions=mutation.states.find(s=>s.id==="a").conditions;
      const failed=outcome===REMINDER_OUTCOMES.FAILED;
      assert.equal(event?.facts?.cue,failed && spellId===devil ? "push" : undefined);
      assert.deepEqual(marker([root,actor("a",{conditions})]),failed && spellId===radiance ? ["trace"] : []);
    }
  });
}

test("Afferra – solo la condizione risultante dal nuovo TS aggancia la pedina",()=>{
  const action=getSpellDefinition(hand).activeActions.find(a=>a.id==="maximilian-earth-grasp-grab");
  const payload={ spellId:hand,spellName:"Maximilian",instanceId:"grasp",casterId:"caster",casterName:"A",action };
  const piece={ id:"hand",metadata:{ [ID+"/spellBoardToken"]:{ ...payload,kind:"spell-board-token" } } };
  for (const result of ["failed","passed"]) {
    const ops=buildSpellActiveResolutionFailureOperations({ action,payload,targetIds:["a"],outcomes:{ a:result } });
    const mutation=buildEffectsMutationPlan([state("caster"),state("a")],fill(ops));
    const conditions=mutation.states.find(s=>s.id==="a").conditions;
    assert.deepEqual(marker([piece,actor("a",{conditions})]),result==="failed" ? ["grasp"] : []);
  }
});
