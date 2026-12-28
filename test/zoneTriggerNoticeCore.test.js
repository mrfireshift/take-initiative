import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeZoneTriggerNotice,
  planZoneTriggerNoticeDelivery,
  shouldClearZoneNoticeAtTurn,
  zoneTriggerNoticeDetail,
  zoneTriggerNoticeFromActivation,
  zoneTriggerNoticesFromActivation,
} from "../src/zoneTriggerNoticeCore.js";
import { consumeSpellZoneTrigger } from "../src/spellZoneTriggerCore.js";
import { ID } from "../src/constants.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";

const META_KEY = `${ID}/meta`;

test("MG5q · il massimo dipende dall’istanza della zona e dallo slot del lancio, prima di TS e Interdizione",async()=>{
  const {getSpellAreaRules}=await import("../src/spellAreaRules.js");
  const {reminderResolutionDamage}=await import("../src/reminderResolutionCore.js");
  const {overchannelZoneMaximum}=await import("../src/zoneTriggerNoticeCore.js");
  for (const [spellId,slotLevel,maximum] of [["flaming-sphere",4,24],["phb2014-nube-di-pugnali",5,40],
    ["cloudkill",5,40],["wall-of-fire",5,48],["black-tentacles",4,18],["xanathar-diavoletto-di-polvere",4,24],
    ["xanathar-muro-di-luce",5,32],["xanathar-sfera-della-tempesta",5,18],["xanathar-alba",5,40],
    ["phb2014-allucinazione-di-forza",2,6],["xanathar-fulgore-nauseante",4,40],["control-water",4,16]]) {
    const trigger=getSpellAreaRules(spellId).flatMap(r=>r.zonePolicy?.triggers || []).find(t=>t.damage || t.resolutionData?.damage);
    const activation={...trigger,triggerId:trigger.id,id:"hit",casterId:"a",instanceId:"cast",spellId,zoneItemId:"area",targetIds:["b"]};
    const context={slotLevel,overchannel:true};
    const entry={instanceId:"cast",spellId,castContext:context};
    const actor={id:"a",metadata:{[META_KEY]:{[ID+"/spells"]:[{...entry,instanceId:"other",castContext:{slotLevel:2}},entry]}}};
    const items=new Map([["a",actor],["b",{id:"b",name:"B"}]]);
    const get=()=>normalizeZoneTriggerNotice(zoneTriggerNoticeFromActivation(activation,items))?.resolution;
    const resolution=get();
    const amount=resolution?.activation?.resolutionData?.suggestedAmount;
    assert.equal(amount,maximum,spellId);
    assert.equal(overchannelZoneMaximum(actor,spellId,activation),amount);
    if (spellId==="flaming-sphere") {
      assert.equal(reminderResolutionDamage(resolution,"passed",amount,null,false,5).amount,7);
      assert.equal(reminderResolutionDamage(resolution,"failed",19).amount,19);
    }
    for(const bad of [{instanceId:"other"},{instanceId:"missing"},{casterId:"c"},{spellId:"shield"},{damage:{dice:"?"}}])
      assert.equal(overchannelZoneMaximum(actor,spellId,{...activation,...bad}),null);
    context.slotLevel=6;
    assert.equal(get()?.activation?.resolutionData?.suggestedAmount,undefined);
    context.slotLevel=slotLevel;
    context.overchannel=false;
    assert.equal(get()?.activation?.resolutionData?.suggestedAmount,undefined);
  }
});

function validNotice(activationId, targetId = "target-1") {
  return {
    activationId,
    spellName: "Ragnatela",
    label: "TS Destrezza richiesto",
    targets: [{
      id: targetId,
      name: `Token ${targetId}`,
      portrait: `https://example.test/${targetId}.png`,
    }],
  };
}

test("consegna più notice valide consecutive mantenendone l'ordine", () => {
  const result = planZoneTriggerNoticeDelivery([
    validNotice("activation-1", "target-1"),
    validNotice("activation-2", "target-2"),
    validNotice("activation-3", "target-3"),
  ]);

  assert.deepEqual(
    result.notices.map((notice) => notice.activationId),
    ["activation-1", "activation-2", "activation-3"],
  );
  assert.deepEqual(
    result.announcedIds,
    ["activation-1", "activation-2", "activation-3"],
  );
});

test("la baseline non mostra e non marca come annunciati i reminder pendenti", () => {
  const result = planZoneTriggerNoticeDelivery(
    [validNotice("activation-live", "target-1")],
    [],
    { baseline: true },
  );

  assert.deepEqual(result.notices, []);
  assert.deepEqual(result.announcedIds, []);

  const live = planZoneTriggerNoticeDelivery(
    [validNotice("activation-live", "target-1")],
    result.announcedIds,
  );
  assert.deepEqual(
    live.notices.map((notice) => notice.activationId),
    ["activation-live"],
  );
});

test("deduplica gli ID già annunciati e i duplicati nello stesso batch", () => {
  const result = planZoneTriggerNoticeDelivery([
    validNotice("already-announced"),
    validNotice("new-activation", "target-2"),
    validNotice("new-activation", "target-3"),
  ], ["already-announced"]);

  assert.deepEqual(
    result.notices.map((notice) => notice.activationId),
    ["new-activation"],
  );
  assert.deepEqual(
    result.announcedIds,
    ["already-announced", "new-activation"],
  );
  assert.equal(result.notices[0].targets[0].id, "target-2");
});

test("una notice invalida non viene marcata e resta recuperabile", () => {
  const invalid = planZoneTriggerNoticeDelivery([{
    activationId: "recoverable",
    spellName: "Ragnatela",
    targets: [],
  }]);

  assert.deepEqual(invalid.notices, []);
  assert.deepEqual(invalid.announcedIds, []);

  const recovered = planZoneTriggerNoticeDelivery(
    [validNotice("recoverable", "target-later")],
    invalid.announcedIds,
  );

  assert.deepEqual(
    recovered.notices.map((notice) => notice.activationId),
    ["recoverable"],
  );
  assert.deepEqual(recovered.announcedIds, ["recoverable"]);
});

test("normalizza i target, scarta quelli senza ID e applica i fallback", () => {
  const notice = normalizeZoneTriggerNotice({
    activationId: "  activation-normalized  ",
    event: "turn-start",
    spellName: "   ",
    label: "",
    failureEffect: "  Trattenuto dalla Ragnatela.  ",
    targets: [
      {
        id: "  target-valid  ",
        name: "   ",
        portrait: "  https://example.test/portrait.png  ",
      },
      {
        id: "   ",
        name: "Da scartare",
      },
      null,
    ],
  });

  assert.deepEqual(notice, {
    activationId: "activation-normalized",
    timing: "turn-start",
    spellName: "Incantesimo",
    label: "Tiro salvezza richiesto",
    failureEffect: "Trattenuto dalla Ragnatela.",
    targets: [{
      id: "target-valid",
      name: "Token",
      portrait: "https://example.test/portrait.png",
    }],
  });
});

test("costruisce una notice persistita usando zona e token correnti", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Zona: Ragnatela",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      name: "Lavera",
      metadata: {
        [META_KEY]: { initiativeCard: { spellSaveDC: 19 } },
      },
    }],
    ["target", {
      id: "target",
      name: "(6) Nothic",
      image: { url: "https://example.test/nothic.png" },
    }],
  ]);
  const notice = zoneTriggerNoticeFromActivation({
    id: "activation-2",
    zoneItemId: "zone",
    turnKey: "2:1:target",
    noticeTurnKey: "2:2:next",
    event: "turn-start",
    label: "TS Destrezza a inizio turno",
    failureEffect: "Trattenuto dalla Ragnatela.",
    targetIds: ["target"],
  }, itemsById);

  assert.equal(notice.activationId, "activation-2");
  assert.equal(notice.turnKey, "2:2:next");
  assert.equal(notice.timing, "turn-start");
  assert.equal(notice.spellName, "Ragnatela");
  assert.equal(notice.dc, 19);
  assert.equal(notice.casterName, "Lavera");
  assert.equal(notice.failureEffect, "Trattenuto dalla Ragnatela.");
  assert.equal(notice.targets[0].name, "(6) Nothic");
  assert.equal(
    notice.targets[0].portrait,
    "https://example.test/nothic.png",
  );

  itemsById.get("caster").metadata[META_KEY]
    .initiativeCard.spellSaveDC = 14;
  const updatedNotice = zoneTriggerNoticeFromActivation({
    id: "activation-3",
    zoneItemId: "zone",
    label: "TS Destrezza a inizio turno",
    targetIds: ["target"],
  }, itemsById);
  assert.equal(updatedNotice.dc, 14);
});

test("espande una activation multi-target in notice risolvibili indipendentemente", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Aura mobile: Guardiani Spirituali",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      name: "Lavera",
      metadata: {
        [META_KEY]: { initiativeCard: { spellSaveDC: 19 } },
      },
    }],
    ["target-a", { id: "target-a", name: "Bersaglio A" }],
    ["target-b", { id: "target-b", name: "Bersaglio B" }],
  ]);
  const notices = zoneTriggerNoticesFromActivation({
    id: "multi-activation",
    zoneItemId: "zone",
    event: "enter",
    resolution: "manual-save",
    ability: "wis",
    damage: { dice: "3d8", type: "radiosi o necrotici", onSave: "half" },
    targetIds: ["target-a", "target-b"],
  }, itemsById);

  assert.equal(notices.length, 2);
  assert.deepEqual(notices.map((notice) => notice.targets[0].id), ["target-a", "target-b"]);
  assert.equal(new Set(notices.map((notice) => notice.activationId)).size, 2);
  for (const notice of notices) {
    assert.equal(notice.resolution.activation.sourceActivationId, "multi-activation");
    assert.equal(notice.resolution.activation.activationId, notice.activationId);
  }
});

test("il consumo parziale mantiene l'ID scoped della riga rimasta", () => {
  const itemsById = new Map([
    ["target-a", { id: "target-a", name: "Bersaglio A" }],
    ["target-b", { id: "target-b", name: "Bersaglio B" }],
  ]);
  const activation = {
    id: "multi-activation",
    targetIds: ["target-a", "target-b"],
    resolution: "manual-save",
    ability: "dex",
    damage: { dice: "10d6", type: "contundenti", onSave: "half" },
  };

  const initialNotices = zoneTriggerNoticesFromActivation(
    activation,
    itemsById,
  );
  const partialRuntime = consumeSpellZoneTrigger(
    { pending: [activation] },
    activation.id,
    "target-a",
  );
  const remainingNotices = zoneTriggerNoticesFromActivation(
    partialRuntime.pending[0],
    itemsById,
  );

  assert.deepEqual(
    initialNotices.map((notice) => notice.activationId),
    ["multi-activation:target:target-a", "multi-activation:target:target-b"],
  );
  assert.deepEqual(
    remainingNotices.map((notice) => notice.activationId),
    ["multi-activation:target:target-b"],
  );
  assert.equal(
    remainingNotices[0].resolution.activation.sourceActivationId,
    "multi-activation",
  );
});

test("compone TS, CD e nome del caster su una sola riga", () => {
  const notice = {
    ...validNotice("activation-detail"),
    label: "TS Destrezza a inizio turno nella Ragnatela",
    failureEffect: "Trattenuto dalla Ragnatela.",
    casterName: "Lavera",
    targets: [{
      id: "nothic",
      name: "Nothic",
      portrait: "",
    }],
  };
  assert.equal(
    zoneTriggerNoticeDetail({ ...notice, dc: 19 }),
    "TS Destrezza CD 19 (Lavera) — Fallimento: Trattenuto dalla Ragnatela.",
  );
  assert.equal(
    zoneTriggerNoticeDetail(notice),
    "TS Destrezza (Lavera) — Fallimento: Trattenuto dalla Ragnatela.",
  );
});

test("un danno automatico produce una notice informativa senza TS o CD", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Zona: Muro di Luce",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      name: "Lavera",
      metadata: {
        [META_KEY]: { initiativeCard: { spellSaveDC: 19 } },
      },
    }],
    ["target", {
      id: "target",
      name: "Nothic",
    }],
  ]);
  const notice = zoneTriggerNoticeFromActivation({
    id: "automatic-damage",
    zoneItemId: "zone",
    event: "turn-end",
    resolution: "informational",
    label: "4d8 danni radiosi automatici a fine turno nel Muro di Luce.",
    targetIds: ["target"],
  }, itemsById);

  assert.equal(notice.kind, "zone-effect");
  assert.equal(
    zoneTriggerNoticeDetail(notice),
    "4d8 danni radiosi automatici a fine turno nel Muro di Luce.",
  );
});

test("Investitura della Fiamma espone il danno manuale con Conferma senza CD o fallimento", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Aura mobile: Investitura della Fiamma",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      name: "Lavera",
      metadata: {
        [META_KEY]: { initiativeCard: { spellSaveDC: 19 } },
      },
    }],
    ["target", { id: "target", name: "Duergar Artificer" }],
  ]);
  const notice = zoneTriggerNoticeFromActivation({
    id: "flame-damage",
    zoneItemId: "zone",
    spellName: "Investitura della Fiamma",
    event: "turn-end",
    resolution: "manual-effect",
    label: "1d10 fuoco a fine turno nell'aura",
    failureEffect: "1d10 danni da fuoco (nessun TS).",
    damage: { dice: "1d10", type: "fuoco", onSave: "none" },
    targetIds: ["target"],
  }, itemsById);

  assert.equal(notice.kind, "zone-effect");
  assert.equal(notice.resolution.mode, "manual-damage");
  assert.equal(notice.resolution.damage.dice, "1d10");
  assert.equal(zoneTriggerNoticeDetail(notice), "1d10 fuoco a fine turno nell'aura");
  assert.doesNotMatch(zoneTriggerNoticeDetail(notice), /CD|Fallimento/);
});

test("un TS informativo conserva istruzione, CD e caster", () => {
  const notice = {
    ...validNotice("concentration-save"),
    kind: "zone-effect",
    label: "TS Costituzione per mantenere la concentrazione; se fallisce, la perde.",
    dc: 18,
    casterName: "Lavera",
  };

  assert.equal(
    zoneTriggerNoticeDetail(notice),
    "TS Costituzione CD 18 (Lavera) per mantenere la concentrazione; se fallisce, la perde.",
  );
});

test("il reminder dello Spirito legge lo slot dell'istanza e avvisa sul tipo sconosciuto", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Zona: Spirito Guaritore",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      metadata: {
        [META_KEY]: {
          [ID + "/spells"]: [{
            instanceId: "spirit-1",
            castContext: { slotLevel: 3 },
          }],
        },
      },
    }],
    ["target", {
      id: "target",
      name: "Bersaglio",
      metadata: { [META_KEY]: { hp: 4, hpMax: 10 } },
    }],
  ]);
  const notice = zoneTriggerNoticeFromActivation({
    id: "heal-activation",
    zoneItemId: "zone",
    instanceId: "spirit-1",
    resolution: "manual-heal",
    healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
    targetIds: ["target"],
  }, itemsById);

  assert.equal(notice.resolution.mode, "manual-heal");
  assert.equal(notice.resolution.healing.dice, "2d6");
  assert.match(notice.instruction, /Costrutti e Non Morti/);
});

test("il cambio turno conserva un reminder già arrivato per lo stesso turno", () => {
  assert.equal(
    shouldClearZoneNoticeAtTurn("2:1:nothic", "2:1:nothic"),
    false,
  );
  assert.equal(
    shouldClearZoneNoticeAtTurn("2:0:lavera", "2:1:nothic"),
    true,
  );
  assert.equal(
    shouldClearZoneNoticeAtTurn("", "2:1:nothic"),
    true,
  );
});


test("Nube di Pugnali e Tentacoli Neri aprono il box danno senza TS", () => {
  const itemsById = new Map([
    ["zone", {
      id: "zone",
      name: "Zona",
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" },
      },
    }],
    ["caster", {
      id: "caster",
      name: "Caster",
      metadata: {
        [META_KEY]: {
          [ID + "/spells"]: [{
            instanceId: "cloud-1",
            castContext: { slotLevel: 3 },
          }],
        },
      },
    }],
    ["target", { id: "target", name: "Target" }],
  ]);

  const cloud = zoneTriggerNoticeFromActivation({
    id: "cloud-damage",
    zoneItemId: "zone",
    instanceId: "cloud-1",
    resolution: "manual-effect",
    damage: {
      dice: "4d4",
      type: "taglienti",
      onSave: "none",
      baseSlot: 2,
      additionalPerSlotAbove: 2,
    },
    targetIds: ["target"],
  }, itemsById);
  assert.equal(cloud.kind, "zone-effect");
  assert.equal(cloud.resolution.mode, "manual-damage");
  assert.equal(cloud.resolution.damage.dice, "6d4");

  const tentacles = zoneTriggerNoticeFromActivation({
    id: "tentacles-damage",
    zoneItemId: "zone",
    instanceId: "tentacles-1",
    resolution: "manual-effect",
    damage: { dice: "3d6", type: "contundenti", onSave: "none" },
    targetIds: ["target"],
  }, itemsById);
  assert.equal(tentacles.kind, "zone-effect");
  assert.equal(tentacles.resolution.mode, "manual-damage");
  assert.equal(tentacles.resolution.damage.dice, "3d6");
});

// The caster's spell save DC belongs to a saving throw only (docs/STUDIO_SANTUARIO_HOMEBREW.md, «Esito»): a heal or
// temporary hit points showed it after their label (Twilight Sanctuary, Healing Spirit, Aura of Life).
test("una cura o dei PF temporanei non mostrano la CD del caster, un tiro salvezza sì", () => {
  const itemsById = new Map([
    ["zone", { id: "zone", name: "Zona", metadata: { [SPELL_STATIC_ZONE_META_KEY]: { casterId: "caster" } } }],
    ["caster", { id: "caster", name: "Sera", metadata: { [META_KEY]: { initiativeCard: { spellSaveDC: 15 } } } }],
    ["target", { id: "target", name: "Mira", metadata: { [META_KEY]: { hp: 4, hpMax: 10 } } }],
  ]);
  const notice = (activation) => zoneTriggerNoticeFromActivation({
    zoneItemId: "zone",
    targetIds: ["target"],
    event: "turn-start",
    ...activation,
  }, itemsById);

  const heal = notice({
    id: "heal",
    resolution: "manual-heal",
    label: "Il caster può far recuperare 1d6 PF.",
    healing: { dice: "1d6", baseSlot: 0, additionalPerSlotAbove: 0 },
  });
  const tempHp = notice({
    id: "temp-hp",
    event: "turn-end",
    resolution: "manual-heal",
    label: "Santuario: PF temporanei pari a 1d6 + livello da Chierico, oppure togli Affascinato o Spaventato.",
    resolutionData: { temporaryHp: true, healing: { dice: "1d6", baseSlot: 0, additionalPerSlotAbove: 0 } },
  });
  for (const value of [heal, tempHp]) {
    assert.equal(value.dc, undefined, value.activationId);
    assert.doesNotMatch(zoneTriggerNoticeDetail(value), /CD/u, value.activationId);
  }

  const save = notice({ id: "save", resolution: "manual-save", ability: "con", label: "TS Costituzione nella zona" });
  assert.equal(save.dc, 15);
  assert.equal(zoneTriggerNoticeDetail(save), "TS Costituzione CD 15 (Sera)");
  // A save told only by its label keeps the caster's DC too.
  const told = notice({ id: "told", label: "TS Saggezza entrando nell'aura" });
  assert.equal(told.dc, 15);
  // A DC written in the trigger stays, whatever the reminder.
  assert.equal(notice({ id: "written", resolution: "manual-heal", dc: 12, healing: { dice: "1d6", baseSlot: 0, additionalPerSlotAbove: 0 } }).dc, 12);
});
