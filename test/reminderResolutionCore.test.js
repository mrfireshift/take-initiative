import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import {
  buildEffectSaveReminderResolution,
  buildMovementEscapeReminderResolution,
  buildReminderResolutionPlan,
  buildZoneTriggerReminderResolution,
  REMINDER_OUTCOMES,
  reminderResolutionControls,
  reminderResolutionDamage,
  reminderWardPreview,
  reminderResolutionOutcomeNeedsDamage,
} from "../src/reminderResolutionCore.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { SPELL_AURA_META_KEY } from "../src/spellAuraCore.js";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";
import { zoneTriggerNoticesFromActivation } from "../src/zoneTriggerNoticeCore.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;

function token(id, meta = {}) {
  return {
    id,
    name: id,
    metadata: { [META_KEY]: meta },
  };
}

function sceneItems(targetMeta = {}, activationId = "zone-activation") {
  return [
    token("target", targetMeta),
    token("caster", { initiativeCard: { spellSaveDC: 15 } }),
    {
      id: "zone",
      name: "Zona",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: {
          triggerRuntime: {
            pending: [{
              id: activationId,
              targetIds: ["target"],
            }],
          },
        },
      },
    },
  ];
}

function zoneResolution(overrides = {}) {
  return buildZoneTriggerReminderResolution({
    activation: {
      id: "zone-activation",
      resolution: "manual-save",
      ability: "dex",
      zoneItemId: "zone",
      targetIds: ["target"],
      turnKey: "turn-1",
      damage: { dice: "1d6", type: "fuoco", onSave: "half" },
      failureCondition: { condition: "Prono" },
      ...overrides,
    },
    targetId: "target",
    sourceId: "caster",
    sourceName: "Caster",
    dc: 15,
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });
}

function planForZone({ outcome, legendReroll = false, indomitable = false, drunkLuck = false, diamondSoul = false, damageRoll = 0, targetMeta = {}, resolution = zoneResolution() }) {
  return buildReminderResolutionPlan({
    notice: {
      activationId: "zone-activation",
      targets: [{ id: "target", name: "Target" }],
      resolution,
    },
    items: sceneItems(targetMeta),
    drunkLuck,
    diamondSoul,
    indomitable,
    legendReroll,
    outcome,
    damageRoll,
    sceneMetadata: { [STATE_KEY]: { round: 1, current: 0, ...(legendReroll?{order:["caster","target"]}:{}) } },
    now: 100,
  });
}

test("MG4b14 · Elusione precede l’Interdizione e l’assorbimento non cancella la caduta",()=>{
  const targetMeta={hp:20,hpMax:20,tempHp:3,initiativeCard:{characterBuild:[
    {classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9},{classId:"monaco",level:7}],
    abilityModifiers:{int:4}},classFeatureState:{resources:{"mago-interdizione-arcana-pf":{current:5,maximum:22}}}};
  const resolution=zoneResolution({damage:{dice:"2d6",type:"fuoco",onSave:"half"}});
  const preview=reminderWardPreview(resolution,token("target",targetMeta),9);
  assert.deepEqual(preview,{incoming:0,absorbed:4,passed:0});
  const failed=planForZone({targetMeta,resolution,damageRoll:9,outcome:"failed"});
  assert.equal(failed.damage.amount,0);
  assert.equal(failed.hpChange,null);
  assert.ok(failed.operations.some(op=>op.type==="class-feature:adjust-resource" && op.adjustment.current===1));
  assert.ok(failed.operations.some(op=>op.type==="condition:add" && op.conditionName==="Prono"));
  const passed=planForZone({targetMeta,resolution,damageRoll:9,outcome:"passed"});
  assert.equal(passed.status,"ready");
  assert.equal(passed.hpChange,null);
  assert.ok(!passed.operations.some(o=>o.type==="class-feature:adjust-resource" || o.type==="condition:add"));
});

test("P9c · il promemoria risolve il secondo esito e spende la reazione nello stesso comando",()=>{
  const path="paladino-giuramento-di-gloria",featureId=path+"-leggenda-vivente";
  const targetMeta={hp:12,hpMax:12,initiativeCard:{characterBuild:[{classId:"paladino",level:20,subclassId:path}]},
    classFeatureState:{version:1,resources:{},instances:[{instanceId:"living",featureId,sourceId:"target",targetIds:["target"],startedRound:1,expiresRound:10}]}};
  const resolve=outcome=>planForZone({outcome,damageRoll:5,targetMeta,legendReroll:true});
  for (const outcome of ["passed","failed"]) {
    const plan=resolve(outcome);
    assert.equal(plan.status,"ready",plan.message);
    assert.equal(plan.operations.filter(o=>o.conditionName==="Reazione usata").length,1);
  }
  assert.equal(resolve("immune").status,"unsupported");
  targetMeta.conditions={version:2,instances:[{id:"r",condition:"Reazione usata"}]};
  assert.equal(resolve("passed").status,"unsupported");
});

test("Fortuna dell’Ubriacone costa 2 ki solo sul TS selezionato",()=>{
  const path="monaco-via-del-maestro-ubriaco";
  const targetMeta={hp:12,hpMax:12,initiativeCard:{characterBuild:[{classId:"monaco",subclassId:path,level:11}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki",path+"-fortuna-dell-ubriacone"]}};
  const plan=planForZone({outcome:"passed",damageRoll:4,targetMeta,drunkLuck:true});
  assert.equal(plan.status,"ready");
  assert.deepEqual(plan.operations.filter(op=>op.type==="class-feature:adjust-resource").map(op=>op.adjustment.delta),[-2]);
  assert.equal(planForZone({outcome:"immune",targetMeta,drunkLuck:true}).status,"unsupported");
});

test("G1 · Indomito consuma un uso sul secondo esito e rifiuta i TS non validi",()=>{
  const targetMeta={hp:12,hpMax:12,initiativeCard:{characterBuild:[{classId:"guerriero",level:9}]}};
  const resolve=outcome=>planForZone({outcome,damageRoll:5,targetMeta,indomitable:true});
  for (const outcome of ["passed","failed"]) {
    const plan=resolve(outcome);
    assert.equal(plan.status,"ready");
    assert.equal(plan.operations.filter(o=>o.pool?.id==="guerriero-indomito-usi" && o.adjustment.delta===-1).length,1);
  }
  assert.equal(resolve("immune").status,"unsupported");
  targetMeta.classFeatureState={resources:{"guerriero-indomito-usi":{current:0}}};
  assert.equal(resolve("passed").status,"unsupported");
});

test("Anima Adamantina registra il secondo esito e il costo nello stesso comando", () => {
  const targetMeta = {hp:12,hpMax:12,initiativeCard:{characterBuild:[{classId:"monaco",level:14}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki","monaco-anima-adamantina"]}};
  const spend = op => op.type === "class-feature:adjust-resource";
  for (const outcome of ["passed","failed"]) {
    const plan = planForZone({outcome,damageRoll:6,targetMeta,diamondSoul:true});
    assert.equal(plan.status,"ready");
    assert.deepEqual(plan.operations.filter(spend).map(op=>op.adjustment.delta),[-1]);
    assert.equal(plan.operations.some(op=>op.type === "condition:add"),outcome==="failed");
    assert.ok(!planForZone({outcome,damageRoll:6,targetMeta}).operations.some(spend));
  }
  assert.equal(planForZone({outcome:"immune",diamondSoul:true,targetMeta}).status,"unsupported");
  targetMeta.classFeatureState = {resources:{"monaco-punti-ki":{current:0}}};
  assert.equal(planForZone({outcome:"passed",damageRoll:6,diamondSoul:true,targetMeta}).status,"unsupported");
});

test("i controlli di risoluzione sono disponibili solo al GM", () => {
  assert.deepEqual(
    reminderResolutionControls({ role: "GM", resolution: zoneResolution() }),
    ["passed", "failed", "immune"],
  );
  assert.deepEqual(
    reminderResolutionControls({ role: "PLAYER", resolution: zoneResolution() }),
    [],
  );
});

test("il danno automatico espone soltanto il controllo Conferma al GM", () => {
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "flame-controls",
      resolution: "manual-effect",
      damage: { dice: "1d10", type: "fuoco", onSave: "none" },
    },
    targetId: "target",
  });
  assert.deepEqual(
    reminderResolutionControls({ role: "GM", resolution }),
    ["confirmed"],
  );
  assert.deepEqual(
    reminderResolutionControls({ role: "PLAYER", resolution }),
    [],
  );
});

test("Sudario Spirituale risolve lo slow come child marker senza TS o healing gate", () => {
  const trigger = getSpellAreaRuleById("tasha-sudario-spirituale:aura")
    .triggerPolicy.triggers[0];
  const activation = {
    id: "shroud-slow-activation",
    instanceId: "shroud-instance",
    ruleId: "tasha-sudario-spirituale:aura",
    spellId: "tasha-sudario-spirituale",
    casterId: "caster",
    triggerId: trigger.id,
    event: trigger.event,
    resolution: trigger.resolution,
    zoneItemId: "shroud-aura",
    targetIds: ["target"],
    turnKey: "1:1:target",
    noticeTurnKey: "1:1:target",
    resolutionData: trigger.resolutionData,
  };
  const resolution = buildZoneTriggerReminderResolution({
    activation,
    targetId: "target",
    sourceId: "caster",
    sourceName: "Caster",
    metadataKey: SPELL_AURA_META_KEY,
  });
  assert.equal(resolution.mode, "manual-condition");
  assert.equal(resolution.save, undefined);
  assert.equal(resolution.damage, undefined);
  assert.equal(resolution.healing, undefined);
  assert.deepEqual(
    reminderResolutionControls({ role: "GM", resolution }),
    ["passed", "failed"],
  );

  const items = [
    token("target"),
    token("caster"),
    {
      id: "shroud-aura",
      name: "Aura mobile: Sudario Spirituale",
      metadata: {
        [SPELL_AURA_META_KEY]: {
          instanceId: "shroud-instance",
          triggerRuntime: {
            pending: [{
              id: activation.id,
              targetIds: ["target"],
            }],
          },
        },
      },
    },
  ];
  const notice = {
    activationId: activation.id,
    targets: [{ id: "target", name: "Target" }],
    resolution,
  };
  const applied = buildReminderResolutionPlan({
    notice,
    items,
    outcome: "passed",
    sceneMetadata: { [STATE_KEY]: { order: ["caster", "target"], current: 1, round: 1 } },
    now: 100,
  });
  assert.equal(applied.status, "ready");
  const slowOperation = applied.operations.find((operation) => operation.type === "condition:add");
  assert.ok(slowOperation);
  assert.equal(slowOperation.conditionName, "Velocità -3 m");
  assert.equal(slowOperation.options.parentEffectId, "shroud-instance");
  assert.equal(slowOperation.options.effectId, "spirit-shroud-slow");
  assert.deepEqual(slowOperation.options.mechanics.movement, {
    addMeters: -3,
    label: "Sudario Spirituale: -3 m velocità",
  });
  assert.deepEqual(slowOperation.options.expiry, {
    mode: "turn-start",
    actor: "source",
    remaining: 1,
    anchor: "next-turn",
  });
  assert.equal(applied.hpChange, null);
  assert.equal(applied.operations.some((operation) => operation.type === "hp:set"), false);
  assert.equal(
    applied.metadataPatches[0].fields.reminderResolutions.value[activation.id].outcome,
    "passed",
  );

  const ignored = buildReminderResolutionPlan({
    notice,
    items,
    outcome: "failed",
    now: 101,
  });
  assert.equal(ignored.status, "ready");
  assert.equal(ignored.operations.some((operation) => operation.type === "condition:add"), false);
  assert.equal(
    ignored.metadataPatches[0].fields.reminderResolutions.value[activation.id].outcome,
    "failed",
  );
});

test("un reminder informativo resta privo di una risoluzione", () => {
  const instance = {
    id: "informational-effect",
    condition: "Nauseato",
    saveReminder: { ability: "wis", timing: "turn-end" },
  };
  assert.equal(
    buildEffectSaveReminderResolution({
      item: token("target"),
      instance,
      reminder: instance.saveReminder,
      activationId: "informational-activation",
    }),
    null,
  );
  assert.equal(
    buildReminderResolutionPlan({
      notice: {
        activationId: "informational-activation",
        targets: [{ id: "target" }],
      },
      items: [token("target")],
      outcome: REMINDER_OUTCOMES.PASSED,
    }).status,
    "informational",
  );
});

test("il successo rimuove la condizione indicata e marca il reminder", () => {
  const instance = {
    id: "effect-1",
    condition: "Nauseato",
    manualRemoval: true,
    sourceId: "caster",
    saveReminder: { ability: "wis", timing: "turn-end" },
  };
  const resolution = buildEffectSaveReminderResolution({
    item: token("target", { conditions: [instance] }),
    instance,
    reminder: instance.saveReminder,
    dc: 15,
    activationId: "effect-activation",
    turnKey: "turn-1",
  });
  const plan = buildReminderResolutionPlan({
    notice: {
      activationId: "effect-activation",
      targets: [{ id: "target" }],
      resolution,
    },
    items: [
      token("target", { conditions: [instance] }),
      token("caster"),
    ],
    outcome: REMINDER_OUTCOMES.PASSED,
  });

  assert.equal(plan.status, "ready");
  assert.deepEqual(plan.operations[0], {
    type: "condition:remove-instances",
    removals: [{ itemId: "target", instanceId: "effect-1" }],
  });
  assert.equal(
    plan.metadataPatches[0].fields.reminderResolutions.value["effect-activation"].outcome,
    "passed",
  );
});

test("Libertà di movimento propone la fuga non magica al turno del bersaglio", () => {
  const resolution = buildMovementEscapeReminderResolution({
    targetId: "target",
    restrictionInstanceId: "grappled",
    activationId: "freedom-escape-1",
    turnKey: "1:0:target",
  });
  assert.deepEqual(resolution.choiceLabels, {
    passed: "Spendi 1,5 m",
    failed: "Non ora",
  });
  assert.deepEqual(resolution.outcomes.passed.actions.map((action) => action.kind), [
    "movement",
    "condition",
  ]);
});

test("la risoluzione di fuga rimuove la restrizione e aggiorna il movimento nello stesso piano", () => {
  const resolution = buildMovementEscapeReminderResolution({
    targetId: "target",
    restrictionInstanceId: "grappled",
    activationId: "freedom-escape-1",
    turnKey: "1:0:target",
  });
  const targetMeta = {
    conditions: [{ id: "grappled", condition: "Afferrato", active: true }],
    speedCheckMovement: {
      version: 2,
      turnKey: "1:0:target",
      totalMeters: 3,
      activeMode: "walk",
    },
  };
  const plan = buildReminderResolutionPlan({
    notice: {
      activationId: "freedom-escape-1",
      targets: [{ id: "target" }],
      resolution,
    },
    items: [token("target", targetMeta)],
    outcome: REMINDER_OUTCOMES.PASSED,
    sceneMetadata: {
      [STATE_KEY]: { order: ["target"], current: 0, round: 1 },
    },
  });

  assert.equal(plan.status, "ready");
  assert.deepEqual(plan.operations, [{
    type: "condition:remove-instances",
    removals: [{ itemId: "target", instanceId: "grappled" }],
  }]);
  const movementPatch = plan.metadataPatches.find((patch) =>
    patch.fields?.speedCheckMovement,
  );
  assert.equal(movementPatch.fields.speedCheckMovement.value.totalMeters, 4.5);
  assert.equal(
    plan.metadataPatches[0].fields.reminderResolutions.value["freedom-escape-1"].outcome,
    "passed",
  );
});

test("il fallimento applica la condizione modellata e mantiene il reminder idempotente", () => {
  const plan = planForZone({
    outcome: REMINDER_OUTCOMES.FAILED,
    damageRoll: 7,
    targetMeta: { hp: 20, hpMax: 20 },
  });
  assert.equal(plan.status, "ready");
  assert.ok(plan.operations.some((operation) => operation.type === "condition:add"));
  assert.equal(plan.hpChange.after, 13);
  assert.equal(plan.damage.amount, 7);

  const marker = plan.metadataPatches[0].fields.reminderResolutions.value;
  const repeated = planForZone({
    outcome: REMINDER_OUTCOMES.FAILED,
    damageRoll: 7,
    targetMeta: { hp: 20, hpMax: 20, reminderResolutions: marker },
  });
  assert.equal(repeated.status, "already-resolved");
});

test("un esito a danno zero non richiede il risultato dadi, mentre full/half sì", () => {
  const zeroOnPassed = zoneResolution({
    damage: { dice: "4d6", type: "fuoco", onSave: "none" },
    failureCondition: { condition: "In fiamme" },
  });
  assert.equal(reminderResolutionOutcomeNeedsDamage(zeroOnPassed, "passed"), false);
  assert.equal(reminderResolutionOutcomeNeedsDamage(zeroOnPassed, "failed"), true);

  const passedWithoutRoll = planForZone({
    outcome: REMINDER_OUTCOMES.PASSED,
    damageRoll: "",
    targetMeta: { hp: 20, hpMax: 20 },
    resolution: zeroOnPassed,
  });
  assert.equal(passedWithoutRoll.status, "ready");
  assert.equal(passedWithoutRoll.damage.amount, 0);
  assert.equal(passedWithoutRoll.hpChange, null);

  const failedWithoutRoll = planForZone({
    outcome: REMINDER_OUTCOMES.FAILED,
    damageRoll: "",
    targetMeta: { hp: 20, hpMax: 20 },
    resolution: zeroOnPassed,
  });
  assert.equal(failedWithoutRoll.status, "invalid");

  const halfOnPassed = zoneResolution({
    damage: { dice: "4d6", type: "fuoco", onSave: "half" },
  });
  assert.equal(reminderResolutionOutcomeNeedsDamage(halfOnPassed, "passed"), true);
  const halfWithoutRoll = planForZone({
    outcome: REMINDER_OUTCOMES.PASSED,
    damageRoll: "",
    targetMeta: { hp: 20, hpMax: 20 },
    resolution: halfOnPassed,
  });
  assert.equal(halfWithoutRoll.status, "invalid");
});

test("il danno pieno, dimezzato per difetto e nullo segue l'esito", () => {
  const resolution = zoneResolution();
  assert.deepEqual(reminderResolutionDamage(resolution, "failed", 7), {
    roll: 7,
    factor: "full",
    amount: 7,
  });
  assert.deepEqual(reminderResolutionDamage(resolution, "passed", 7), {
    roll: 7,
    factor: "half",
    amount: 3,
  });
  assert.deepEqual(reminderResolutionDamage(resolution, "immune", 7), {
    roll: 7,
    factor: "zero",
    amount: 0,
  });

  const zeroPlan = planForZone({
    outcome: REMINDER_OUTCOMES.PASSED,
    damageRoll: 7,
    targetMeta: { hp: 20, hpMax: 20 },
    resolution: zoneResolution({
      damage: { dice: "1d6", type: "fuoco", onSave: "none" },
      failureCondition: { condition: "Prono" },
    }),
  });
  assert.equal(zeroPlan.status, "ready");
  assert.equal(zeroPlan.damage.amount, 0);
  assert.equal(zeroPlan.hpChange, null);
  assert.equal(
    zeroPlan.operations.some((operation) => operation.type === "condition:add"),
    false,
  );
});

test("il danno automatico di zona richiede Conferma e applica il tiro pieno", () => {
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "flame-activation",
      resolution: "manual-effect",
      zoneItemId: "zone",
      targetIds: ["target"],
      damage: { dice: "1d10", type: "fuoco", onSave: "none" },
    },
    targetId: "target",
    sourceId: "caster",
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });
  assert.equal(resolution.mode, "manual-damage");
  assert.equal(reminderResolutionDamage(resolution, "confirmed", 7).amount, 7);

  const plan = buildReminderResolutionPlan({
    notice: {
      activationId: "flame-activation",
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 20, hpMax: 20 }, "flame-activation"),
    outcome: "confirmed",
    damageRoll: 7,
    sceneMetadata: { [STATE_KEY]: { round: 1, current: 0 } },
  });
  assert.equal(plan.status, "ready");
  assert.equal(plan.resolutionMode, "manual-damage");
  assert.equal(plan.damage.amount, 7);
  assert.deepEqual(plan.hpChange, { before: 20, after: 13, hpMax: 20 });
});

test("Aura di Vita limita il reminder manuale a viventi non ostili a 0 PF", () => {
  const activation = {
    id: "life-start",
    resolution: "manual-heal",
    zoneItemId: "zone",
    instanceId: "life-instance",
    spellId: "phb2014-aura-di-vita",
    targetIds: ["target"],
    turnKey: "turn-life",
    resolutionData: {
      requiresLiving: true,
      requiresHpZero: true,
      requiresNonHostile: true,
      healing: { dice: "1", baseSlot: 0, additionalPerSlotAbove: 0 },
    },
  };
  const resolution = buildZoneTriggerReminderResolution({
    activation,
    targetId: "target",
    sourceId: "caster",
    sourceName: "Caster",
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });
  assert.deepEqual(resolution.activation.resolutionData, activation.resolutionData);

  const healthy = buildReminderResolutionPlan({
    notice: {
      activationId: activation.id,
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 4, hpMax: 10, attitude: "pc", creatureType: "umanoide" }, activation.id),
    outcome: "apply",
    damageRoll: 1,
  });
  assert.equal(healthy.status, "unsupported");
  assert.match(healthy.message, /0 PF/u);

  const hostile = buildReminderResolutionPlan({
    notice: {
      activationId: activation.id,
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 0, hpMax: 10, attitude: "enemy", creatureType: "umanoide" }, activation.id),
    outcome: "apply",
    damageRoll: 1,
  });
  assert.equal(hostile.status, "unsupported");
  assert.match(hostile.message, /ostile/u);

  for (const attitude of ["enemy", "neutral", "pc", "ally"]) {
    const items = sceneItems({ hp: 0, hpMax: 10, attitude, creatureType: "umanoide" }, activation.id);
    items[1].metadata[META_KEY].attitude = "enemy";
    const plan = buildReminderResolutionPlan({
      notice: { activationId: activation.id, targets: [{ id: "target" }], resolution },
      items, outcome: "apply", damageRoll: 1,
    });
    if (attitude === "pc" || attitude === "ally") {
      assert.equal(plan.status, "unsupported");
      assert.match(plan.message, /ostile/u);
    } else {
      assert.equal(plan.status, "ready");
      assert.deepEqual(plan.hpChange, { before: 0, after: 1, hpMax: 10 });
    }
  }

  const valid = buildReminderResolutionPlan({
    notice: {
      activationId: activation.id,
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 0, hpMax: 10, attitude: "pc", creatureType: "umanoide" }, activation.id),
    outcome: "apply",
    damageRoll: 1,
  });
  assert.equal(valid.status, "ready");
  assert.deepEqual(valid.hpChange, { before: 0, after: 1, hpMax: 10 });
});

test("l'immunita non applica danni né condizioni", () => {
  const plan = planForZone({
    outcome: REMINDER_OUTCOMES.IMMUNE,
    damageRoll: 7,
    targetMeta: { hp: 20, hpMax: 20 },
  });
  assert.equal(plan.status, "ready");
  assert.equal(plan.damage.amount, 0);
  assert.equal(plan.hpChange, null);
  assert.equal(
    plan.operations.some((operation) => operation.type === "condition:add"),
    false,
  );
});

test("target assente o dado non valido rendono il reminder stale o invalido", () => {
  const stale = buildReminderResolutionPlan({
    notice: {
      activationId: "zone-activation",
      targets: [{ id: "missing" }],
      resolution: zoneResolution(),
    },
    items: sceneItems(),
    outcome: REMINDER_OUTCOMES.PASSED,
  });
  assert.equal(stale.status, "stale");

  const invalid = planForZone({
    outcome: REMINDER_OUTCOMES.FAILED,
    damageRoll: "-1",
    targetMeta: { hp: 20, hpMax: 20 },
  });
  assert.equal(invalid.status, "invalid");
});

test("una risoluzione aggregata multi-target resta informativa", () => {
  const result = buildReminderResolutionPlan({
    notice: {
      activationId: "zone-activation",
      targets: [{ id: "target" }, { id: "second-target" }],
      resolution: zoneResolution(),
    },
    items: sceneItems(),
    outcome: REMINDER_OUTCOMES.PASSED,
  });
  assert.equal(result.status, "unsupported");
});

test("una activation multi-target produce piani di risoluzione indipendenti", () => {
  const items = [
    token("target-a", { hp: 20, hpMax: 20 }),
    token("target-b", { hp: 20, hpMax: 20 }),
    token("caster", { initiativeCard: { spellSaveDC: 15 } }),
    {
      id: "zone",
      name: "Zona",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: {
          casterId: "caster",
          triggerRuntime: {
            pending: [{
              id: "multi-activation",
              targetIds: ["target-a", "target-b"],
            }],
          },
        },
      },
    },
  ];
  const activation = {
    id: "multi-activation",
    zoneItemId: "zone",
    casterId: "caster",
    event: "enter",
    resolution: "manual-save",
    ability: "wis",
    damage: { dice: "3d8", type: "radiosi o necrotici", onSave: "half" },
    targetIds: ["target-a", "target-b"],
  };
  const notices = zoneTriggerNoticesFromActivation(
    activation,
    new Map(items.map((item) => [item.id, item])),
  );

  assert.equal(notices.length, 2);
  for (const notice of notices) {
    const plan = buildReminderResolutionPlan({
      notice,
      items,
      outcome: REMINDER_OUTCOMES.PASSED,
      damageRoll: 8,
    });
    assert.equal(plan.status, "ready");
    assert.notEqual(plan.activationId, "multi-activation");
    assert.equal(plan.sideEffects[0].activationId, "multi-activation");
    assert.equal(plan.sideEffects[0].targetId, notice.targets[0].id);
  }
});

test("lo scaling dei reminder usa lo slot dell'istanza una sola volta", () => {
  const dust = (slotLevel) => buildZoneTriggerReminderResolution({
    activation: {
      id: "dust-activation",
      resolution: "manual-save",
      ability: "str",
      damage: {
        dice: "1d8",
        type: "contundenti",
        onSave: "half",
        additionalPerSlotAbove: 1,
        baseSlot: 2,
      },
    },
    targetId: "target",
    sourceId: "caster",
    slotLevel,
  });
  assert.equal(dust(2).damage.dice, "1d8");
  assert.equal(dust(3).damage.dice, "2d8");
  assert.equal(dust(5).damage.dice, "4d8");

  const spirit = (slotLevel) => buildZoneTriggerReminderResolution({
    activation: {
      id: "spirit-activation",
      resolution: "manual-heal",
      healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
    },
    targetId: "target",
    sourceId: "caster",
    slotLevel,
  });
  assert.equal(spirit(2).healing.dice, "1d6");
  assert.equal(spirit(3).healing.dice, "2d6");
  assert.equal(spirit(5).healing.dice, "4d6");
});

test("CH5d · Spirito Guaritore e Aura di Vita conservano slot, limiti e scelta di ignorare", () => {
  function heal(level, spirit, hp = 0, outcome = "apply") {
    const activation = {
      id: "zone-activation", resolution: "manual-heal", zoneItemId: "zone", instanceId: "spirit-1",
      spellId: spirit ? "xanathar-spirito-guaritore" : "phb2014-aura-di-vita",
      healing: spirit ? {dice:"1d6",additionalPerSlotAbove:1,baseSlot:2} : {dice:"1",baseSlot:0,additionalPerSlotAbove:0},
      resolutionData: spirit ? {} : {requiresHpZero:true,requiresNonHostile:true},
    };
    const resolution = buildZoneTriggerReminderResolution({
      activation, slotLevel: 4, targetId: "target", sourceId: "caster", metadataKey: SPELL_STATIC_ZONE_META_KEY,
    });
    const items = sceneItems({hp, hpMax:40, attitude:"pc"});
    items[1].metadata[META_KEY].initiativeCard.characterBuild = [
      {classId:"chierico",level,subclassId:"chierico-dominio-della-vita"},
    ];
    return buildReminderResolutionPlan({
      notice:{ activationId:activation.id, targets:[{id:"target"}], resolution },
      items, outcome, damageRoll:spirit ? 9 : 1,
    });
  }
  assert.deepEqual(heal(7,true).healing, {roll:9,amount:15});
  assert.deepEqual(heal(17,true).healing, {roll:18,amount:24});
  assert.equal(heal(17,true,35).hpChange.after,40);
  assert.equal(heal(17,true,0,"ignore").hpChange,null);
  assert.equal(heal(17,false).hpChange?.after,7,JSON.stringify(heal(17,false)));
  assert.equal(heal(17,false,1).status,"unsupported");
});

test("la cura manuale usa hp canonici, cap, Ignora e consumo una tantum", () => {
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "heal-activation",
      resolution: "manual-heal",
      healing: { dice: "2d6", additionalPerSlotAbove: 1, baseSlot: 2 },
      zoneItemId: "zone",
      instanceId: "spirit-1",
    },
    targetId: "target",
    sourceId: "caster",
    slotLevel: 3,
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });
  const applied = buildReminderResolutionPlan({
    notice: {
      activationId: "heal-activation",
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 8, hpMax: 10 }, "heal-activation"),
    outcome: "apply",
    damageRoll: 7,
    now: 200,
  });
  assert.equal(applied.status, "ready");
  assert.deepEqual(applied.healing, { roll: 7, amount: 2 });
  assert.deepEqual(applied.hpChange, { before: 8, after: 10, hpMax: 10 });
  assert.equal(applied.sideEffects[0].type, "reminder:consume-zone-activation");
  assert.equal(
    applied.metadataPatches[0].fields.reminderResolutions.value["heal-activation"].outcome,
    "apply",
  );

  const ignored = buildReminderResolutionPlan({
    notice: {
      activationId: "heal-activation",
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 8, hpMax: 10 }, "heal-activation"),
    outcome: "ignore",
  });
  assert.equal(ignored.status, "ready");
  assert.equal(ignored.hpChange, null);

  const construct = buildReminderResolutionPlan({
    notice: {
      activationId: "heal-activation",
      targets: [{ id: "target" }],
      resolution,
    },
    items: sceneItems({ hp: 8, hpMax: 10, creatureType: "Costrutto" }, "heal-activation"),
    outcome: "apply",
    damageRoll: 7,
  });
  assert.equal(construct.status, "unsupported");
});

test("SP-B04B — Prono da Tempesta di Nevischio è indipendente dalla zona", () => {
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "sleet-prone",
      instanceId: "sleet-1",
      triggerId: "sleet-storm-save-on-turn-start",
      resolution: "manual-save",
      ability: "dex",
      zoneItemId: "zone",
      targetIds: ["target"],
      failureCondition: {
        condition: "Prono",
        options: { parentEffectId: "" },
      },
    },
    targetId: "target",
    sourceId: "caster",
    sourceName: "Caster",
    dc: 15,
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });

  const failed = resolution.outcomes.failed.actions.find((action) => (
    action.kind === "condition" && action.action === "apply"
  ));
  assert.equal(failed.name, "Prono");
  assert.equal(failed.options.parentEffectId, "");
});

test("SP-B04B — fallire il check ambientale di concentrazione interrompe la concentrazione corrente", () => {
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "sleet-concentration",
      instanceId: "sleet-1",
      triggerId: "sleet-storm-concentration-save-on-turn-start",
      resolution: "manual-save",
      ability: "con",
      requiresConcentration: true,
      zoneItemId: "zone",
      targetIds: ["target"],
    },
    targetId: "target",
    sourceId: "caster",
    dc: 15,
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });

  assert.deepEqual(
    resolution.outcomes.failed.actions,
    [{ kind: "concentration", action: "break", targetId: "target" }],
  );

  const items = sceneItems({
    [`${ID}/concentration`]: {
      web: { name: "Ragnatela", instanceId: "web-1", targets: ["target"] },
    },
  }, "sleet-concentration");
  const plan = buildReminderResolutionPlan({
    notice: {
      activationId: "sleet-concentration",
      targets: [{ id: "target", name: "Target" }],
      resolution,
    },
    items,
    outcome: REMINDER_OUTCOMES.FAILED,
    sceneMetadata: { [STATE_KEY]: { round: 1, current: 0 } },
  });
  assert.equal(plan.status, "ready");
  assert.deepEqual(
    plan.operations.filter((operation) => operation.type === "concentration:break"),
    [{ type: "concentration:break", casterIds: ["target"], reference: "web-1" }],
  );
});

test("Ragnatela collega il fallimento a Trattenuto e descrive la liberazione RAW", () => {
  const trigger = getSpellAreaRuleById("web:cast").zonePolicy.triggers
    .find((entry) => entry.id === "web-save-on-turn-start");
  const resolution = buildZoneTriggerReminderResolution({
    activation: {
      id: "web-save",
      instanceId: "web-instance",
      triggerId: trigger.id,
      resolution: "manual-save",
      ability: trigger.ability,
      resolutionData: trigger.resolutionData,
      zoneItemId: "zone",
      targetIds: ["target"],
    },
    targetId: "target",
    sourceId: "caster",
    sourceName: "Caster",
    dc: 15,
    metadataKey: SPELL_STATIC_ZONE_META_KEY,
  });

  const failed = resolution.outcomes.failed.actions.find((action) => (
    action.kind === "condition" && action.action === "apply"
  ));
  assert.equal(failed.name, "Trattenuto");
  assert.equal(failed.options.parentEffectId, "web-instance");
  assert.equal(failed.options.effectId, "web-save-on-turn-start");
  assert.equal(failed.options.manualRemoval, true);
  assert.match(failed.options.effectDetail, /prova di Forza/u);
});

test("SP-R06A regression — un reminder ricorrente compatta i marker obsoleti della stessa istanza senza gonfiare History", () => {
  const instance = {
    id: "effect-1",
    condition: "Trattenuto",
    manualRemoval: true,
    sourceId: "caster",
    parentEffectId: "fts-1",
    saveReminder: {
      ability: "con",
      timing: "turn-end",
      success: "keep-effect",
    },
  };
  const staleMarkers = Object.fromEntries(
    Array.from({ length: 48 }, (_, index) => [
      `effect-1:turn-end:${index + 1}:target`,
      { version: 1, outcome: "failed", resolvedAt: index + 1 },
    ]),
  );
  staleMarkers["other-effect:turn-end:48:target"] = {
    version: 1,
    outcome: "passed",
    resolvedAt: 48,
  };
  const targetMeta = {
    conditions: [instance],
    reminderResolutions: staleMarkers,
  };
  const resolution = buildEffectSaveReminderResolution({
    item: token("target", targetMeta),
    instance,
    reminder: instance.saveReminder,
    dc: 17,
    activationId: "effect-1:turn-end:49:target",
    turnKey: "49:0:target",
  });
  const plan = buildReminderResolutionPlan({
    notice: {
      activationId: "effect-1:turn-end:49:target",
      targets: [{ id: "target" }],
      resolution,
    },
    items: [
      token("target", targetMeta),
      token("caster"),
    ],
    outcome: REMINDER_OUTCOMES.FAILED,
    now: 100,
  });

  assert.equal(plan.status, "ready");
  const descriptor = plan.metadataPatches[0].fields.reminderResolutions;
  assert.ok(descriptor.value["effect-1:turn-end:49:target"]);
  assert.ok(descriptor.value["other-effect:turn-end:48:target"]);
  assert.equal(
    Object.keys(descriptor.value).some((key) => key.startsWith("effect-1:turn-end:")
      && key !== "effect-1:turn-end:49:target"),
    false,
  );
  assert.equal(descriptor.historyBefore.present, true);
  assert.equal(Object.keys(descriptor.historyBefore.value).length, 48);
  assert.ok(descriptor.historyBefore.value["effect-1:turn-end:1:target"]);
  assert.ok(descriptor.historyBefore.value["effect-1:turn-end:48:target"]);
  assert.equal(descriptor.historyBefore.value["other-effect:turn-end:48:target"], undefined);
  assert.deepEqual(descriptor.historyAfter, {
    present: true,
    value: {
      "effect-1:turn-end:49:target": {
        version: 1,
        outcome: "failed",
        resolvedAt: 100,
      },
    },
  });
});

// CAP-TEMP, lotto T2a: Twilight Sanctuary at the end of a creature's turn, the manual roll of the heal reminder for
// temporary hit points: the total entered (1d6 + cleric level), a wounded or undead creature included, kept apart from
// its HP and never added to those it has.
test("Santuario del Crepuscolo: il tiro manuale dà PF temporanei, non cura", () => {
  const activation = {
    id: "twilight-end",
    resolution: "manual-heal",
    zoneItemId: "zone",
    instanceId: "twilight-instance",
    targetIds: ["target"],
    turnKey: "turn-twilight",
    resolutionData: { temporaryHp: true, healing: { dice: "1d6", baseSlot: 0, additionalPerSlotAbove: 0 } },
  };
  const resolution = buildZoneTriggerReminderResolution({ activation, targetId: "target", sourceId: "caster",
    sourceName: "Chierico", metadataKey: SPELL_STATIC_ZONE_META_KEY });
  const plan = (meta, damageRoll) => buildReminderResolutionPlan({
    notice: { activationId: activation.id, targets: [{ id: "target" }], resolution },
    items: sceneItems(meta, activation.id), outcome: "apply", damageRoll });
  const wounded = plan({ hp: 4, hpMax: 10, attitude: "pc", creatureType: "non morto" }, 9);
  assert.equal(wounded.status, "ready", wounded.message);
  assert.deepEqual([wounded.hpChange.after, wounded.hpChange.afterTempHp], [4, 9], "4 HP and 9 temporary, not 10 HP");
  const patch = wounded.metadataPatches[0].fields;
  assert.deepEqual([patch.hp.value, patch.tempHp.value], [4, 9]);
  const kept = plan({ hp: 10, hpMax: 10, tempHp: 12, attitude: "pc" }, 7);
  assert.equal(kept.hpChange?.afterTempHp ?? 12, 12, "they don't add up: the higher stays");
});
