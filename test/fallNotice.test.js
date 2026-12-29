import test from "node:test";
import assert from "node:assert/strict";
import { manualFallOperation, staysAloft } from "../src/floorFallCore.js";
import { buildDeferredEffectResolution, buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { normalizeDeferredEffect } from "../src/spellLifecycleContracts.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";

const key = "com.thebigpicture.initiative/meta";
const spells = "com.thebigpicture.initiative/spells";
const targetId = "kira";
const operation = manualFallOperation(targetId, 9, 3);

test("quota manuale: dislivello, soglia e unità della griglia", () => {
  assert.deepEqual(operation.options.mechanics.manualFall, { from: "9 m", to: "3 m" });
  assert.equal(operation.options.deferredEffect.resolution.damage.dice,"2d6");
  for (const to of [9,6,4.5]) assert.equal(manualFallOperation(targetId,6,to),null);
  assert.equal(manualFallOperation(targetId,15,5,{perSquare:5,unit:"ft"}).options.deferredEffect.resolution.damage.dice,"1d6");
  assert.equal(manualFallOperation(targetId,6,-3).options.mechanics.manualFall.to,"-3 m");
});

test("in volo Prono, movimento bloccato o velocità nulla fanno perdere il sostegno, salvo volo magico o stazionario", () => {
  const grant = { active:true, mechanics:{movement:{modes:{fly:{grantMeters:12}}}} };
  const zero = { active:true, effectId:"flying-speed-zero", type:"spell", mechanics:{movement:{modes:{fly:{maximumMeters:0}}}} };
  const check = (entries, card={}) => staysAloft(resolveMovementProfile(9, entries), card, entries);
  assert.equal(check([grant]),true);
  assert.equal(check([{condition:"Prono"}]),false);
  for(const block of [zero, ...["Prono","Stordito","Trattenuto","Afferrato","Privo di sensi"].map(condition=>({condition}))]){
    assert.equal(check([grant,block]),false);
    assert.equal(check([grant,block],{monster:{hover:true}}),true);
    assert.equal(check([{...grant,type:"spell"},block]),true);
    assert.equal(check([grant,{...block,active:false}]),true);
  }
  assert.equal(check([{condition:"Trattenuto",mechanics:{landing:{fall:"always"}}}]),true);
});

function plan({outcome="confirmed", damageRoll=7, feather=false, effectId="zone-fall", ...more}={}) {
  const deferredEffect=normalizeDeferredEffect(operation.options.deferredEffect);
  const instance={id:"f1",effectId,condition:operation.conditionName,mechanics:operation.options.mechanics,
    active:true,deferredEffects:[deferredEffect]};
  const item={id:targetId,layer:"CHARACTER",metadata:{[key]:{hp:20,hpMax:20,tempHp:2,conditions:{version:2,instances:[instance]},
    [spells]:feather?[{spellId:"feather-fall",instanceId:"ff1",casterId:"elia"}]:[]}}};
  const activationId="fall-1";
  const resolution=buildDeferredEffectResolution({item,instance,deferredEffect,activationId});
  assert.equal(resolution.activation.resolutionData?.fall===true,effectId==="zone-fall");
  return buildReminderResolutionPlan({notice:{activationId,resolution,targets:[{id:targetId}]},items:[item],outcome,damageRoll,...more});
}

test("Ignora toglie solo il promemoria di caduta, anche dopo un tiro",()=>{
  for(const damageRoll of ["",7]) {
    const result=plan({outcome:"ignore",damageRoll,feather:true});
    assert.equal(result.status,"ready");
    assert.equal(result.hpChange,null);
    assert.deepEqual(result.operations.map(op=>op.type),["condition:remove-instances"]);
    assert.equal(result.damage.amount,0);
  }
  assert.notEqual(plan({outcome:"ignore",effectId:"other"}).status,"ready");
  assert.equal(plan({damageRoll:1.2}).status,"invalid");
});
test("risoluzione: PF temporanei prima dei PF, Prono solo con danni e Caduta morbida solo su questo bersaglio",()=>{
  const result=plan();
  assert.equal(result.hpChange.after,15);
  assert.equal(result.operations.at(-1).conditionName,"Prono");
  const protectedPlan=plan({feather:true});
  assert.equal(protectedPlan.damage.amount,0);
  assert.equal(protectedPlan.hpChange,null);
  assert.deepEqual(protectedPlan.operations.at(-1),{type:"spell:remove-instance",instanceId:"ff1",targetIds:[targetId]});
});
