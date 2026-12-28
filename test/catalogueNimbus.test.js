import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { CLASS_FEATURE_AURA_META_KEY as AURA } from "../src/classFeatureAuraCore.js";
import { CLASS_FEATURE_CATALOG } from "../src/classFeatureCatalog.js";
import { planClassFeatureAuraReminder } from "../src/classFeatureAuraReminderCore.js";
import { buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { NIMBUS } from "../src/paladinAura.js";
import { committedNimbus,nimbusVisuals } from "../src/partySecondary.js";
const key=ID+"/meta";
function fixture({ defense="",tempHp=0 }={}) {
  const {conditionName,triggerPolicy}=CLASS_FEATURE_CATALOG.features.find(f=>f.id===NIMBUS).effectPlan;
  const caster={id:"p",name:"Paladino",metadata:{[key]:{attitude:"pc"}}};
  const foe={id:"z",name:"Ogre",metadata:{[key]:{attitude:"enemy",hp:42,hpMax:55,tempHp,
    initiativeCard:{damageDefenses:defense ? {[defense]:["radiant"]} : {}}}}};
  const aura={featureId:NIMBUS, instanceId:"true-light", sourceId:caster.id, conditionName,triggerPolicy};
  const shared={aura,desiredTargetIds:[foe.id],areaPosition:{x:0,y:0},
    itemsById:new Map([[caster.id,caster],[foe.id,foe]])};
  const turn=current=>({order:[caster.id,foe.id],current,round:2});
  const first=planClassFeatureAuraReminder({...shared,initiativeState:turn(0),now:1});
  const auraItem={id:"light", metadata:{[AURA]:{triggerRuntime:first.runtime}}};
  const next=planClassFeatureAuraReminder({...shared,auraItem,initiativeState:turn(1),now:2});
  auraItem.metadata[AURA].triggerRuntime=next.runtime;
  assert.equal(first.notices.length,0);
  assert.equal(next.notices.length,1);
  // This is the exact subset passed from turn-notice.ts to resolveReminder.
  const {activationId,spellName,spellId,casterId,casterName,kind,targets,resolution}=next.notices[0];
  const notice={activationId,spellName,spellId,casterId,casterName,kind,targets,resolution};
  const plan=buildReminderResolutionPlan({notice,items:[foe,caster,auraItem],outcome:"confirmed",damageRoll:10});
  assert.equal(plan.status,"ready");
  return {notice,plan};
}
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const field=value=>value===undefined?{present:false}:{present:true,value};
function commit(plan) {
  const change=plan.hpChange;
  return {status:"applied",committed:true,commandId:"confirmation",changes:[{id:plan.targetId,
    beforeMetadata:{hp:field(change?.before??42),tempHp:field(change?.beforeTempHp)},
    afterMetadata:{hp:field(change?.after??42),tempHp:field(change?.afterTempHp||undefined)},
  }]};
}

test("Nube Sacra · il solo avviso tace. Il danno confermato a inizio turno produce un solo colpo, anche sui PF temporanei",()=>{
  for (const [options,amount] of [[{},10],[{defense:"resistances"},5],[{defense:"immunities"},0],
    [{defense:"vulnerabilities"},20],[{tempHp:10},10],[{tempHp:12},10]]) {
    const {notice,plan}=fixture(options);
    assert.equal(notice.resolution.activation.resolutionData.suggestedAmount,10);
    assert.equal(notice.resolution.mode,"manual-damage");
    assert.equal(plan.damage.amount,amount);
    assert.deepEqual(nimbusVisuals([notice]),[]);
    const strike=committedNimbus(notice,plan,commit(plan));
    if (!amount) {assert.equal(strike,undefined); continue}
    assert.deepEqual(strike.targetIds,["z"]);
    assert.deepEqual(strike.impactIds,["z"]);
    assert.equal(strike.featureId,NIMBUS);
    assert.equal(strike.casterId,"p");
    assert.equal(strike.persistent,false);
    assert.equal(strike.eventId,"confirmation:turn");
    const geom=(id,x)=>({id,diameter:150,center:{x,y:75}});
    const event=buildMatchedVisualEvent({...strike,spellId:strike.featureId,caster:geom("p",75),
      targets:[geom("z",375)],sceneDpi:150,gridScale:{multiplier:1.5,unit:"m"},mode:"start"});
    assert.deepEqual(event.layers.map(l=>[l.effect.asset,l.targetId]),[["/vfx/f-nimbus-strike-A.webm","z"]]);
    const redo=committedNimbus(notice,plan,{...commit(plan),commandId:"again"});
    assert.notEqual(redo.eventId,strike.eventId);
  }
});

test("Nube Sacra · nessun colpo su avviso duplicato, risoluzione incoerente o danno non scritto",()=>{
  const {notice,plan}=fixture(), mutation=commit(plan);
  for (const patch of [{status:"rejected"},{duplicate:true},{committed:false},{changes:[]},
    {changes:[{...mutation.changes[0],id:"wrong"}]}])
    assert.equal(committedNimbus(notice,plan,{...mutation,...patch}),undefined);
  for (const patch of [{sourceId:"x"},{outcome:"passed"},{damage:{amount:0}},{activationId:"wrong"},{targetId:"x"}])
    assert.equal(committedNimbus(notice,{...plan,...patch},mutation),undefined);
  for (const patch of [{timing:"turn-end"},{targets:[]},{activationId:"wrong"},{spellId:"x"},{casterId:"x"},
    {resolution:{activation:{...notice.resolution.activation,triggerId:"other"}}}])
    assert.equal(committedNimbus({...notice,...patch},plan,mutation),undefined);
});
