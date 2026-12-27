import test from "node:test";
import assert from "node:assert/strict";

import { ID } from "../src/constants.js";
import { zoneRuleForTransmutation } from "../src/metamagicDamage.js";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import {
  mergeStaticSpellZoneReminderMetadata,
  planStaticSpellZoneReminder,
  rearmedStaticSpellZoneNotices,
} from "../src/spellStaticZoneReminderCore.js";
import { consumeSpellZoneTrigger } from "../src/spellZoneTriggerCore.js";

const rule = getSpellAreaRuleById("web:cast");
const order = ["caster", "first", "second", "third"];
const itemsById = new Map(order.map((id) => [id, {
  id,
  name: id[0].toUpperCase() + id.slice(1),
  image: { url: `https://example.test/${id}.png` },
}]));

function initiativeState(current, round = 1) {
  return { order, current, round };
}

function zoneItem() {
  return {
    id: "web-zone",
    name: "Zona: Ragnatela",
    position: { x: 100, y: 200 },
    metadata: {
      [SPELL_STATIC_ZONE_META_KEY]: {
        version: 1,
        instanceId: "web-instance",
        ruleId: rule.id,
        spellId: rule.spellId,
        casterId: "caster",
        role: "root",
      },
    },
  };
}

function reconcile(item, current, round, now) {
  const preservePendingActivationIds = arguments[4] || [];
  const update = planStaticSpellZoneReminder({
    zoneItem: item,
    rule,
    desiredTargetIds: ["first", "second", "third"],
    initiativeState: initiativeState(current, round),
    preservePendingActivationIds,
    itemsById,
    now,
  });
  if (update.changed) {
    item.metadata = {
      ...item.metadata,
      [SPELL_STATIC_ZONE_META_KEY]: mergeStaticSpellZoneReminderMetadata(
        item.metadata[SPELL_STATIC_ZONE_META_KEY],
        update,
      ),
    };
  }
  return update;
}

function consume(item, activationId) {
  const metadata = item.metadata[SPELL_STATIC_ZONE_META_KEY];
  item.metadata = {
    ...item.metadata,
    [SPELL_STATIC_ZONE_META_KEY]: {
      ...metadata,
      triggerRuntime: consumeSpellZoneTrigger(
        metadata.triggerRuntime,
        activationId,
      ),
    },
  };
}

test("ST3e4 · Nube Incendiaria mantiene il tipo del lancio, dal primo avviso fino alla riapertura",()=>{
  const area=getSpellAreaRuleById("incendiary-cloud:cast");
  const source={...itemsById.get("caster"),metadata:{[ID+"/meta"]:{[ID+"/spells"]:[
    {instanceId:"other",castContext:{transmutedType:"lightning"}},
    {instanceId:"cloud",castContext:{transmutedType:"cold"}},
  ]}}};
  const items=new Map(itemsById).set("caster",source);
  const item=zoneItem(),meta=item.metadata[SPELL_STATIC_ZONE_META_KEY];
  Object.assign(meta,{ruleId:area.id,spellId:area.spellId,instanceId:"cloud",targetIds:["first"]});
  const run=current=>planStaticSpellZoneReminder({zoneItem:item,rule:area,desiredTargetIds:["first"],
    initiativeState:initiativeState(current),itemsById:items,now:100+current});
  const start=run(1);
  item.metadata[SPELL_STATIC_ZONE_META_KEY]=mergeStaticSpellZoneReminderMetadata(meta,start);
  const update=run(2);
  assert.equal(update.newActivations.length,1);
  const [activation]=update.newActivations;
  assert.equal(activation.damage.type,"freddo");
  assert.equal(activation.resolutionData.damage.type,"freddo");
  assert.match(activation.failureEffect,/danni da freddo/);
  assert.equal(update.notices[0].resolution.damage.type,"freddo");
  const [reopened]=rearmedStaticSpellZoneNotices({zoneItem:item,pendingActivations:update.newActivations,
    rearmActivationIds:[activation.id],itemsById:items});
  assert.equal(reopened.resolution.damage.type,"freddo");
  assert.equal(reopened.resolution.damage.onPassed,"half");
  assert.equal(area.zonePolicy.triggers[0].damage.type,"fuoco");
});
test("ST3e4 · i muri e il falò conservano frequenza, dadi e geometria",()=>{
  for (const id of ["wall-of-fire:cast","wall-of-ice:frigid-air","xanathar-creare-falo:cast"]){
    const area=getSpellAreaRuleById(id);
    assert.equal(zoneRuleForTransmutation(area,"force"),area);
    const triggers=zoneRuleForTransmutation(area,"acid").zonePolicy.triggers;
    assert.ok(triggers.length);
    triggers.forEach((trigger,i)=>{
      const original=area.zonePolicy.triggers[i];
      assert.deepEqual(trigger.damage,{...original.damage,type:"acido"});
      assert.match(trigger.label+" "+trigger.failureEffect,/danni da acido/);
      assert.equal(trigger.frequency,original.frequency);
      assert.equal(trigger.targetArea,original.targetArea);
    });
  }
});
test("Ragnatela consegna reminder persistiti a token e turni successivi", () => {
  const item = zoneItem();
  assert.deepEqual(reconcile(item, 0, 1, 100).notices, []);

  const first = reconcile(item, 1, 1, 200);
  assert.deepEqual(first.notices.map((notice) =>
    notice.targets.map((target) => target.id)
  ), [["first"]]);
  consume(item, first.notices[0].activationId);

  const second = reconcile(item, 2, 1, 300);
  assert.deepEqual(second.notices.map((notice) =>
    notice.targets.map((target) => target.id)
  ), [["second"]]);
  consume(item, second.notices[0].activationId);

  const third = reconcile(item, 3, 1, 400);
  assert.deepEqual(third.notices.map((notice) =>
    notice.targets.map((target) => target.id)
  ), [["third"]]);
  consume(item, third.notices[0].activationId);

  const nextRound = reconcile(item, 1, 2, 500);
  assert.deepEqual(nextRound.notices.map((notice) =>
    notice.targets.map((target) => target.id)
  ), [["first"]]);
  assert.equal(
    item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime.pending.length,
    1,
  );
});

test("SP-B04A — i token già presenti nell'Unto al cast non generano un falso ingresso", () => {
  const greaseRule = getSpellAreaRuleById("grease:cast");
  const item = {
    id: "grease-zone",
    name: "Zona: Unto",
    position: { x: 100, y: 200 },
    metadata: {
      [SPELL_STATIC_ZONE_META_KEY]: {
        version: 1,
        instanceId: "grease-instance",
        ruleId: greaseRule.id,
        spellId: greaseRule.spellId,
        casterId: "caster",
        role: "root",
        targetIds: ["first", "second"],
      },
    },
  };

  const update = planStaticSpellZoneReminder({
    zoneItem: item,
    rule: greaseRule,
    desiredTargetIds: ["first", "second"],
    initiativeState: initiativeState(0, 1),
    itemsById,
    now: 100,
  });

  assert.deepEqual(update.newActivations, []);
  assert.deepEqual(update.runtime.memberIds, ["first", "second"]);
});

test("SP-B04A — Unto non perde il primo ingresso se avviene prima del primo reconcile", () => {
  const greaseRule = getSpellAreaRuleById("grease:cast");
  const item = {
    id: "grease-zone",
    name: "Zona: Unto",
    position: { x: 100, y: 200 },
    metadata: {
      [SPELL_STATIC_ZONE_META_KEY]: {
        version: 1,
        instanceId: "grease-instance",
        ruleId: greaseRule.id,
        spellId: greaseRule.spellId,
        casterId: "caster",
        role: "root",
        // target presente al momento del cast: deve essere la baseline,
        // non anche la creatura entrata subito dopo.
        targetIds: ["first"],
      },
    },
  };

  const update = planStaticSpellZoneReminder({
    zoneItem: item,
    rule: greaseRule,
    desiredTargetIds: ["first", "second"],
    initiativeState: initiativeState(0, 1),
    itemsById,
    now: 100,
  });

  assert.deepEqual(
    update.newActivations.map((activation) => ({
      triggerId: activation.triggerId,
      targetIds: activation.targetIds,
    })),
    [{ triggerId: "grease-save-on-entry", targetIds: ["second"] }],
  );
});

test("Undo di una resolution static-zone riproietta la stessa activation pending", () => {
  const item = zoneItem();
  const initialized = reconcile(item, 0, 1, 100);
  const triggered = reconcile(item, 1, 1, 200);
  const activationId = triggered.notices[0].activationId;
  consume(item, activationId);

  const restoredItem = {
    ...item,
    metadata: {
      ...item.metadata,
      [SPELL_STATIC_ZONE_META_KEY]: {
        ...item.metadata[SPELL_STATIC_ZONE_META_KEY],
        triggerRuntime: triggered.runtime,
      },
    },
  };
  const notices = rearmedStaticSpellZoneNotices({
    zoneItem: restoredItem,
    pendingActivations: triggered.runtime.pending,
    rearmActivationIds: [activationId],
    itemsById,
  });

  assert.equal(initialized.notices.length, 0);
  assert.deepEqual(notices.map((notice) => notice.activationId), [activationId]);
  assert.deepEqual(
    rearmedStaticSpellZoneNotices({
      zoneItem: restoredItem,
      pendingActivations: triggered.runtime.pending,
      rearmActivationIds: [],
      itemsById,
    }),
    [],
  );
});

test("il restore geometrico aggiorna membership senza creare un nuovo enter", () => {
  const greaseRule = getSpellAreaRuleById("grease:cast");
  const item = {
    id: "grease-zone",
    name: "Zona: Unto",
    position: { x: 100, y: 200 },
    metadata: {
      [SPELL_STATIC_ZONE_META_KEY]: {
        version: 1,
        instanceId: "grease-instance",
        ruleId: greaseRule.id,
        spellId: greaseRule.spellId,
        casterId: "caster",
        role: "root",
      },
    },
  };
  const outside = planStaticSpellZoneReminder({
    zoneItem: item,
    rule: greaseRule,
    desiredTargetIds: [],
    initiativeState: initiativeState(0, 1),
    itemsById,
    now: 100,
  });
  item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime = outside.runtime;
  const restored = planStaticSpellZoneReminder({
    zoneItem: item,
    rule: greaseRule,
    runtime: outside.runtime,
    desiredTargetIds: ["first"],
    initiativeState: initiativeState(0, 1),
    suppressGeometricActivationTargetIds: ["first"],
    itemsById,
    now: 200,
  });
  assert.deepEqual(restored.runtime.memberIds, ["first"]);
  assert.deepEqual(restored.newActivations, []);

  item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime = outside.runtime;
  const normal = planStaticSpellZoneReminder({
    zoneItem: item,
    rule: greaseRule,
    runtime: outside.runtime,
    desiredTargetIds: ["first"],
    initiativeState: initiativeState(0, 1),
    itemsById,
    now: 300,
  });
  assert.deepEqual(
    normal.newActivations.map((activation) => activation.triggerId),
    ["grease-save-on-entry"],
  );
});

test("una activation static-zone restaurata resta pending dopo reconcile ripetuti di un turno vecchio", () => {
  const item = zoneItem();
  reconcile(item, 0, 1, 100);
  const triggered = reconcile(item, 1, 1, 200);
  const activationId = triggered.notices[0].activationId;
  consume(item, activationId);
  item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime = triggered.runtime;

  // Real ▶ steps (lot L15: a jump that skips turns now starts the skipped members' turns too, AV-04): the restored
  // activation is never announced again and stays pending whatever else the later turns bring.
  for (const [current, round] of [[2, 1], [3, 1], [0, 2], [1, 2]]) {
    const update = reconcile(item, current, round, 300 + (round * 10) + current, [activationId]);
    assert.equal(update.notices.some((notice) => notice.activationId === activationId), false);
    assert.ok(
      item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime.pending.some((entry) => entry.id === activationId),
    );
  }
  assert.equal(
    rearmedStaticSpellZoneNotices({
      zoneItem: item,
      pendingActivations: item.metadata[SPELL_STATIC_ZONE_META_KEY].triggerRuntime.pending,
      rearmActivationIds: [activationId],
      itemsById,
    }).length,
    1,
  );
});
