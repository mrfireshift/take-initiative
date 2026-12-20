import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { classFeatureTemporaryHpApplications, classFeatureTemporaryHpSheetBlocker } from "../src/classFeatureCore.js";
import { invocationChecks, awakenedMindResult, increasePlan } from "../src/warlockChecks.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "../src/quickHpCore.js";

test("W7: Benedizione usa solo i livelli da warlock, minimo uno e nessun cumulo", () => {
  const feature = getClassFeatureDefinition("warlock-l-immondo-benedizione-dell-oscuro");
  const actor = {sourceId:"w",characterBuild:[{classId:"warlock",level:3},{classId:"mago",level:7}]};
  const apply = cha => classFeatureTemporaryHpApplications(feature,{...actor,abilityModifiers:{cha}});
  assert.deepEqual(apply(4),[{targetId:"w",amount:7}]);
  assert.equal(apply(-4)[0].amount,1);
  assert.match(classFeatureTemporaryHpSheetBlocker(feature,"",actor),/modificatore/);
  const grant = tempHp => calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:apply(4)[0].amount,hp:3,hpMax:20,tempHp});
  assert.equal(grant(9).afterTempHp,9);
  assert.equal(grant(1).afterTempHp,7);
  assert.equal(grant(1).afterHP,3);
});

test("W7: Mente Risvegliata entro 9 m e soglie solo della classe", () => {
  const profile={characterBuild:[{classId:"warlock",subclassId:"warlock-il-grande-antico",level:12},{classId:"mago",level:7}]};
  const checks=invocationChecks(getEnabledClassFeatures(profile),profile);
  assert.equal(checks.awakenedMind,true);
  assert.deepEqual(checks.increases,[4,8,12]);
  assert.match(awakenedMindResult(9),/lingua/);
  assert.match(awakenedMindResult(9.1),/fuori/);
  assert.match(awakenedMindResult(null),/misurabile/);
  assert.equal(invocationChecks([],profile).awakenedMind,false);
});

test("W7: +2 o due +1, limite 20 e controllo del modificatore iniziale", () => {
  assert.deepEqual(increasePlan([{key:"cha",score:18}],{cha:4}),{cha:5});
  assert.deepEqual(increasePlan([{key:"cha",score:17},{key:"con",score:13}],{cha:3,con:1}),{cha:4,con:2});
  assert.equal(increasePlan([{key:"cha",score:19}],{cha:4}),null);
  assert.equal(increasePlan([{key:"cha",score:18}],{cha:3}),null);
  assert.equal(increasePlan([{key:"cha",score:12},{key:"cha",score:12}],{cha:1}),null);
});
