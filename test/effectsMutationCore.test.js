import test from "node:test";
import assert from "node:assert/strict";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";

function token(id, overrides = {}) {
  return {
    id,
    name: id,
    spells: [],
    concentrations: {},
    conditions: [],
    ...overrides,
  };
}

function state(plan, id) {
  return plan.states.find((entry) => entry.id === id);
}

test("un unico piano sostituisce concentrazione, bersagli, spell e condizioni figlie", () => {
  const items = [
    token("caster", {
      concentrations: {
        vecchia: {
          name: "Vecchia",
          instanceId: "old-instance",
          targets: ["old-target"],
        },
      },
    }),
    token("old-target", {
      spells: [{
        id: "old-entry",
        name: "Vecchia",
        turns: 3,
        conc: true,
        casterId: "caster",
        instanceId: "old-instance",
      }],
      conditions: [{
        id: "old-condition",
        condition: "Accecato",
        active: true,
        type: "spell",
        parentEffectId: "old-instance",
      }],
    }),
    token("new-target"),
  ];

  const plan = buildEffectsMutationPlan(items, [
    { type: "concentration:break", casterIds: ["caster"] },
    {
      type: "spell:upsert",
      operationId: "cast",
      targetIds: ["new-target"],
      entryIds: { "new-target": "new-entry" },
      name: "Nuova",
      turns: 10,
      conc: true,
      source: "caster",
      instanceId: "new-instance",
    },
    {
      type: "condition:add",
      operationId: "condition",
      createdAt: 100,
      targetIds: ["new-target"],
      instanceIds: { "new-target": "new-condition" },
      conditionName: "Accecato",
      options: {
        sourceId: "caster",
        parentEffectId: "new-instance",
        type: "spell",
        expiry: { mode: "concentration" },
      },
    },
    {
      type: "concentration:register",
      casterId: "caster",
      targetIds: ["new-target"],
      name: "Nuova",
      instanceId: "new-instance",
      appliedAt: { round: 2, actorId: "caster", turnKey: "2:0:caster" },
    },
  ]);

  assert.deepEqual(new Set(plan.changedIds), new Set(["caster", "old-target", "new-target"]));
  assert.deepEqual(state(plan, "caster").concentrations, {
    nuova: {
      name: "Nuova",
      instanceId: "new-instance",
      targets: ["new-target"],
      appliedAt: { round: 2, actorId: "caster", turnKey: "2:0:caster" },
    },
  });
  assert.deepEqual(state(plan, "old-target").spells, []);
  assert.deepEqual(state(plan, "old-target").conditions, []);
  assert.equal(state(plan, "new-target").spells[0].instanceId, "new-instance");
  assert.equal(state(plan, "new-target").conditions[0].parentEffectId, "new-instance");
});

test("interrompere la concentrazione rimuove effetti figli anche fuori dai bersagli iniziali", () => {
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        investitura: {
          name: "Investitura del Ghiaccio",
          instanceId: "ice-instance",
          targets: ["caster"],
        },
      },
      spells: [{
        id: "ice-entry",
        name: "Investitura del Ghiaccio",
        turns: 100,
        conc: true,
        casterId: "caster",
        instanceId: "ice-instance",
      }],
    }),
    token("external-target", {
      conditions: [{
        id: "ice-slow",
        condition: "Velocità dimezzata",
        active: true,
        type: "spell",
        parentEffectId: "ice-instance",
      }],
    }),
  ], [{
    type: "concentration:break",
    casterIds: ["caster"],
    reference: "ice-instance",
  }]);

  assert.deepEqual(state(plan, "caster").spells, []);
  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "external-target").conditions, []);
  assert.deepEqual(new Set(plan.changedIds), new Set(["caster", "external-target"]));
});

test("interrompere una zona senza bersagli rimuove il record tecnico dal caster", () => {
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        maelstrom: {
          name: "Maelstrom",
          instanceId: "maelstrom-instance",
          targets: [],
        },
      },
      spells: [{
        id: "maelstrom-owner",
        name: "Maelstrom",
        turns: 10,
        conc: true,
        casterId: "caster",
        instanceId: "maelstrom-instance",
        castContext: { staticZoneOwner: true },
      }],
    }),
  ], [{
    type: "concentration:break",
    casterIds: ["caster"],
    reference: "maelstrom-instance",
  }]);

  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "caster").spells, []);
});

test("rompere la concentrazione rimuove anche l'incantesimo applicato al caster", () => {
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        benedizione: {
          name: "Benedizione",
          instanceId: "bless-instance",
          targets: ["caster"],
        },
      },
      spells: [{
        id: "bless-entry",
        name: "Benedizione",
        turns: 10,
        conc: true,
        casterId: "caster",
        instanceId: "bless-instance",
      }],
      conditions: [{
        id: "bless-effect",
        condition: "+1d4 Att/TS",
        active: true,
        type: "spell",
        parentEffectId: "bless-instance",
      }],
    }),
  ], [{
    type: "concentration:break",
    casterIds: ["caster"],
  }]);

  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "caster").spells, []);
  assert.deepEqual(state(plan, "caster").conditions, []);
});

test("il congedo di Arma Sacra conserva Accecato indipendente dalla concentrazione", () => {
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        armaSacra: {
          name: "Arma Sacra",
          instanceId: "holy-weapon-instance",
          targets: ["caster"],
        },
      },
      spells: [{
        id: "holy-weapon-entry",
        name: "Arma Sacra",
        turns: 10,
        conc: true,
        casterId: "caster",
        instanceId: "holy-weapon-instance",
      }],
    }),
    token("target"),
  ], [
    {
      type: "concentration:break",
      casterIds: ["caster"],
      reference: "holy-weapon-instance",
    },
    {
      type: "spell:remove-instance",
      targetIds: ["caster"],
      instanceId: "holy-weapon-instance",
    },
    {
      type: "condition:add",
      targetIds: ["target"],
      conditionName: "Accecato",
      instanceIds: { target: "blinded-instance" },
      options: {
        type: "spell",
        parentEffectId: "",
        effectId: "holy-weapon-blinded",
        expiry: { mode: "rounds", remaining: 10 },
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
        },
      },
    },
  ]);

  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "caster").spells, []);
  assert.equal(String(state(plan, "target").conditions[0].parentEffectId || ""), "");
  assert.deepEqual(state(plan, "target").conditions[0].expiry, {
    mode: "rounds",
    remaining: 10,
  });
});

test("una pill buff collegata alla spell conserva semantica e rimozione manuale indipendente", () => {
  const applied = buildEffectsMutationPlan([token("target")], [
    {
      type: "spell:upsert",
      operationId: "cast",
      targetIds: ["target"],
      entryIds: { target: "spell-entry" },
      name: "Benedizione",
      turns: 10,
      instanceId: "bless-instance",
    },
    {
      type: "condition:add",
      operationId: "effect",
      createdAt: 100,
      targetIds: ["target"],
      instanceIds: { target: "effect-instance" },
      conditionName: "+1d4 Att/TS",
      options: {
        type: "spell",
        parentEffectId: "bless-instance",
        effectId: "attack-save-bonus",
        effectKind: "buff",
        effectDetail: "Aggiunge 1d4 ai tiri.",
        manualRemoval: true,
        expiry: { mode: "concentration" },
      },
    },
  ]);

  assert.deepEqual(state(applied, "target").conditions[0], {
    id: "effect-instance",
    condition: "+1d4 Att/TS",
    active: true,
    targetId: "target",
    expiry: { mode: "concentration" },
    createdAt: 100,
    parentEffectId: "bless-instance",
    type: "spell",
    effectId: "attack-save-bonus",
    effectKind: "buff",
    effectDetail: "Aggiunge 1d4 ai tiri.",
    manualRemoval: true,
  });

  const removed = buildEffectsMutationPlan(applied.states, [{
    type: "condition:remove-instances",
    removals: [{ itemId: "target", instanceId: "effect-instance" }],
  }]);
  assert.equal(state(removed, "target").spells.length, 1);
  assert.deepEqual(state(removed, "target").conditions, []);
});

test("Libertà di movimento blocca Paralizzato e Trattenuto magici ma non quelli non magici", () => {
  const freedom = token("target", {
    spells: [{ spellId: "freedom-of-movement", instanceId: "freedom-1" }],
  });
  const magical = buildEffectsMutationPlan([freedom], [
    {
      type: "condition:add",
      targetIds: ["target"],
      instanceIds: { target: "magical-restrained" },
      conditionName: "Trattenuto",
      options: { type: "spell" },
    },
    {
      type: "condition:add-instances",
      instancesByTarget: {
        target: [{
          id: "magical-paralyzed",
          condition: "Paralizzato",
          active: true,
          magical: true,
        }],
      },
    },
  ]);
  assert.deepEqual(state(magical, "target").conditions, []);

  const mundane = buildEffectsMutationPlan([freedom], [{
    type: "condition:add",
    targetIds: ["target"],
    instanceIds: { target: "mundane-grapple" },
    conditionName: "Trattenuto",
  }]);
  assert.equal(state(mundane, "target").conditions[0].condition, "Trattenuto");
});

test("l'automazione rimuove nello stesso piano concentrazione, spell, condizioni figlie e prese", () => {
  const items = [
    token("caster", {
      concentrations: {
        velocita: {
          name: "Velocita",
          instanceId: "spell-1",
          targets: ["target"],
        },
      },
      conditions: [{ id: "stun", condition: "Stordito", active: true }],
    }),
    token("target", {
      spells: [{
        id: "entry",
        name: "Velocita",
        turns: 4,
        conc: true,
        casterId: "caster",
        instanceId: "spell-1",
      }],
      conditions: [{
        id: "spell-condition",
        condition: "Velocizzato",
        active: true,
        type: "spell",
        parentEffectId: "spell-1",
      }],
    }),
    token("grappled", {
      conditions: [{
        id: "grapple",
        condition: "Afferrato",
        active: true,
        sourceId: "caster",
      }],
    }),
  ];

  const plan = buildEffectsMutationPlan(items, [{
    type: "condition:automate",
    subjectIds: ["caster"],
  }]);

  assert.deepEqual(new Set(plan.changedIds), new Set(["caster", "target", "grappled"]));
  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "target").spells, []);
  assert.deepEqual(state(plan, "target").conditions, []);
  assert.deepEqual(state(plan, "grappled").conditions, []);
});

test("Privo di sensi e Prono vengono pianificati insieme prima della commit", () => {
  const plan = buildEffectsMutationPlan([token("pc")], [{
    type: "condition:add",
    operationId: "zero-hp",
    createdAt: 100,
    targetIds: ["pc"],
    instanceIds: { pc: "unconscious" },
    consequenceInstanceIds: { pc: { prono: "prone" } },
    conditionName: "Privo di sensi",
    options: { type: "hp-zero", expiry: { mode: "manual" } },
  }]);

  assert.deepEqual(
    state(plan, "pc").conditions.map((entry) => [entry.id, entry.condition, entry.type]),
    [
      ["unconscious", "Privo di sensi", "hp-zero"],
      ["prone", "Prono", "automatic"],
    ]
  );
  assert.equal(plan.changes.length, 1);
  assert.equal(plan.changes[0].fields.conditions, true);
});

test("ripetere una rimozione già applicata non produce una seconda mutazione", () => {
  const operation = { type: "concentration:break", casterIds: ["caster"] };
  const first = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        prova: { name: "Prova", instanceId: "s1", targets: ["target"] },
      },
    }),
    token("target", {
      spells: [{ id: "e1", name: "Prova", instanceId: "s1", casterId: "caster", conc: true }],
    }),
  ], [operation]);
  const second = buildEffectsMutationPlan(first.states, [operation]);

  assert.ok(first.changes.length > 0);
  assert.equal(second.changes.length, 0);
  assert.deepEqual(second.changedIds, []);
});

test("la scadenza di una spell a concentrazione aggiorna caster e tutti i bersagli nello stesso piano", () => {
  const spell = (id) => ({
    id: `entry-${id}`,
    name: "Trama Ipnotica",
    turns: 1,
    conc: true,
    casterId: "caster",
    instanceId: "hypnotic-pattern",
  });
  const linked = (id) => ({
    id: `condition-${id}`,
    condition: "Incapacitato",
    active: true,
    type: "spell",
    parentEffectId: "hypnotic-pattern",
  });
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        "trama ipnotica": {
          name: "Trama Ipnotica",
          instanceId: "hypnotic-pattern",
          targets: ["a", "b"],
        },
      },
    }),
    token("a", { spells: [spell("a")], conditions: [linked("a")] }),
    token("b", { spells: [spell("b")], conditions: [linked("b")] }),
  ], [{ type: "spell:adjust", targetIds: ["a", "b"], delta: -1 }]);

  assert.deepEqual(new Set(plan.changedIds), new Set(["caster", "a", "b"]));
  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "a").spells, []);
  assert.deepEqual(state(plan, "a").conditions, []);
  assert.deepEqual(state(plan, "b").spells, []);
  assert.deepEqual(state(plan, "b").conditions, []);
});

test("terminare una concentrazione su un bersaglio lascia attivi gli altri bersagli", () => {
  const spell = (id) => ({
    id: `entry-${id}`,
    name: "Trama Ipnotica",
    turns: 1,
    conc: true,
    casterId: "caster",
    instanceId: "hypnotic-pattern",
  });
  const linked = (id) => ({
    id: `condition-${id}`,
    condition: "Incapacitato",
    active: true,
    type: "spell",
    parentEffectId: "hypnotic-pattern",
  });
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        "trama ipnotica": {
          name: "Trama Ipnotica",
          instanceId: "hypnotic-pattern",
          targets: ["a", "b"],
        },
      },
    }),
    token("a", { spells: [spell("a")], conditions: [linked("a")] }),
    token("b", { spells: [spell("b")], conditions: [linked("b")] }),
  ], [{
    type: "concentration:break-targets",
    casterIds: ["caster"],
    reference: "hypnotic-pattern",
    targetIds: ["a"],
  }]);

  assert.deepEqual(state(plan, "caster").concentrations, {
    "trama ipnotica": {
      name: "Trama Ipnotica",
      instanceId: "hypnotic-pattern",
      targets: ["b"],
    },
  });
  assert.deepEqual(state(plan, "a").spells, []);
  assert.deepEqual(state(plan, "a").conditions, []);
  assert.equal(state(plan, "b").spells[0].instanceId, "hypnotic-pattern");
  assert.deepEqual(state(plan, "b").conditions, [linked("b")]);
});


test("la X sulla pill spell: rimuovere l'ultimo target della concentrazione termina anche i child effect remoti", () => {
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        "stretta della terra di maximilian": {
          name: "Stretta della Terra di Maximilian",
          instanceId: "maximilian-instance",
          targets: ["caster"],
        },
      },
      spells: [{
        id: "maximilian-entry",
        name: "Stretta della Terra di Maximilian",
        turns: 10,
        conc: true,
        casterId: "caster",
        instanceId: "maximilian-instance",
      }],
    }),
    token("restrained-target", {
      conditions: [{
        id: "maximilian-restrained",
        condition: "Trattenuto",
        active: true,
        parentEffectId: "maximilian-instance",
        effectId: "maximilian-earth-grasp-restrained",
        expiry: { mode: "concentration" },
      }],
    }),
    token("unrelated-target", {
      conditions: [{
        id: "other-restrained",
        condition: "Trattenuto",
        active: true,
        parentEffectId: "other-instance",
        expiry: { mode: "concentration" },
      }],
    }),
  ], [
    {
      type: "concentration:break-targets",
      casterIds: ["caster"],
      reference: "maximilian-instance",
      targetIds: ["caster"],
    },
    {
      type: "spell:remove-instance",
      targetIds: ["caster"],
      instanceId: "maximilian-instance",
    },
  ]);

  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "caster").spells, []);
  assert.deepEqual(state(plan, "restrained-target").conditions, []);
  assert.equal(state(plan, "unrelated-target").conditions.length, 1);
  assert.equal(state(plan, "unrelated-target").conditions[0].parentEffectId, "other-instance");
});

test("rimuovere una condizione target-linked conserva la concentrazione sugli altri bersagli", () => {
  const spell = (id) => ({
    id: `entry-${id}`,
    name: "Trama Ipnotica",
    turns: 10,
    conc: true,
    casterId: "caster",
    instanceId: "hypnotic-pattern",
  });
  const linked = (id) => ({
    id: `condition-${id}`,
    condition: "Incapacitato",
    active: true,
    type: "spell",
    sourceId: "caster",
    parentEffectId: "hypnotic-pattern",
    endsParentOnRemoval: true,
    parentRemoval: "target",
    expiry: { mode: "concentration" },
  });
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        "trama ipnotica": {
          name: "Trama Ipnotica",
          instanceId: "hypnotic-pattern",
          targets: ["a", "b"],
        },
      },
    }),
    token("a", { spells: [spell("a")], conditions: [linked("a")] }),
    token("b", { spells: [spell("b")], conditions: [linked("b")] }),
  ], [{
    type: "condition:remove-instances",
    removals: [{ itemId: "a", instanceId: "condition-a" }],
  }]);

  assert.deepEqual(state(plan, "caster").concentrations, {
    "trama ipnotica": {
      name: "Trama Ipnotica",
      instanceId: "hypnotic-pattern",
      targets: ["b"],
    },
  });
  assert.deepEqual(state(plan, "a").spells, []);
  assert.deepEqual(state(plan, "a").conditions, []);
  assert.equal(state(plan, "b").spells[0].instanceId, "hypnotic-pattern");
  assert.deepEqual(state(plan, "b").conditions, [linked("b")]);
});

test("Sfera Acquea applica Prono solo ai bersagli ancora trattenuti quando termina", () => {
  const sphereSpell = (id) => ({
    id: `sphere-${id}`,
    name: "Sfera Acquea",
    turns: 10,
    conc: true,
    casterId: "caster",
    instanceId: "sphere-instance",
  });
  const restrained = (id) => ({
    id: `restrained-${id}`,
    condition: "Trattenuto",
    active: true,
    targetId: id,
    type: "spell",
    sourceId: "caster",
    parentEffectId: "sphere-instance",
    parentRemoval: "target",
    parentEndCondition: {
      condition: "Prono",
      expiry: { mode: "manual" },
    },
    expiry: { mode: "concentration" },
  });
  const items = [
    token("caster", {
      concentrations: {
        "sfera acquea": {
          name: "Sfera Acquea",
          instanceId: "sphere-instance",
          targets: ["a", "b"],
        },
      },
    }),
    token("a", {
      spells: [sphereSpell("a")],
      conditions: [restrained("a")],
    }),
    token("b", {
      spells: [sphereSpell("b")],
      conditions: [restrained("b")],
    }),
  ];

  const escaped = buildEffectsMutationPlan(items, [{
    type: "condition:remove-instances",
    removals: [{ itemId: "a", instanceId: "restrained-a" }],
  }]);
  assert.deepEqual(state(escaped, "a").conditions, []);
  assert.deepEqual(
    state(escaped, "caster").concentrations["sfera acquea"].targets,
    ["b"],
  );

  const ended = buildEffectsMutationPlan(escaped.states, [{
    type: "concentration:break",
    casterIds: ["caster"],
    reference: "sphere-instance",
  }]);
  assert.deepEqual(state(ended, "a").conditions, []);
  assert.deepEqual(
    state(ended, "b").conditions.map((entry) => entry.condition),
    ["Prono"],
  );
  assert.deepEqual(state(ended, "b").conditions[0].expiry, { mode: "manual" });
});

test("la scadenza naturale di Sfera Acquea applica la stessa caduta Prono", () => {
  const linked = {
    id: "restrained-target",
    condition: "Trattenuto",
    active: true,
    targetId: "target",
    type: "spell",
    parentEffectId: "sphere-instance",
    parentEndCondition: {
      condition: "Prono",
      expiry: { mode: "manual" },
    },
    expiry: { mode: "concentration" },
  };
  const plan = buildEffectsMutationPlan([
    token("caster", {
      concentrations: {
        "sfera acquea": {
          name: "Sfera Acquea",
          instanceId: "sphere-instance",
          targets: ["target"],
        },
      },
    }),
    token("target", {
      spells: [{
        id: "sphere-target",
        name: "Sfera Acquea",
        turns: 1,
        conc: true,
        casterId: "caster",
        instanceId: "sphere-instance",
      }],
      conditions: [linked],
    }),
  ], [{
    type: "effects:tick-round",
    targetIds: ["target"],
    delta: -1,
  }]);

  assert.deepEqual(state(plan, "caster").concentrations, {});
  assert.deepEqual(state(plan, "target").spells, []);
  assert.deepEqual(
    state(plan, "target").conditions.map((entry) => entry.condition),
    ["Prono"],
  );
});

test("le opzioni di fonte e durata vengono materializzate nel piano, non durante la commit", () => {
  const plan = buildEffectsMutationPlan([token("target")], [{
    type: "condition:add",
    operationId: "manual-condition",
    createdAt: 200,
    targetIds: ["target"],
    instanceIds: { target: "condition-1" },
    conditionName: "Accecato",
    options: {
      sourceId: "source",
      sourceName: "Mago",
      turns: 3,
      appliedAt: { round: 2, actorId: "source", phase: "turn" },
    },
  }]);

  assert.deepEqual(state(plan, "target").conditions[0], {
    id: "condition-1",
    condition: "Accecato",
    active: true,
    targetId: "target",
    sourceId: "source",
    sourceName: "Mago",
    expiry: { mode: "rounds", remaining: 3 },
    appliedAt: { round: 2, actorId: "source", phase: "turn" },
    createdAt: 200,
  });
});

test("effects:tick-round aggiorna sia incantesimi che durate delle condizioni a round nello stesso piano", () => {
  const items = [
    token("creature", {
      spells: [{
        id: "spell-1",
        name: "Benedizione",
        turns: 3,
      }],
      conditions: [
        {
          id: "cond-1",
          condition: "Spaventato",
          active: true,
          expiry: { mode: "rounds", remaining: 2 },
        },
        {
          id: "cond-2",
          condition: "Lotta",
          active: true,
          expiry: { mode: "manual" },
        },
      ],
    }),
  ];

  const plan = buildEffectsMutationPlan(items, [{
    type: "effects:tick-round",
    targetIds: ["creature"],
    delta: -1,
  }]);

  assert.deepEqual(plan.changedIds, ["creature"]);
  assert.equal(state(plan, "creature").spells[0].turns, 2);
  assert.equal(state(plan, "creature").conditions.find((c) => c.id === "cond-1").expiry.remaining, 1);
  assert.equal(state(plan, "creature").conditions.find((c) => c.id === "cond-2").expiry.mode, "manual");
});

test("effects:tick-round non consuma una spell a rimozione manuale", () => {
  const cast = buildEffectsMutationPlan([token("target")], [{
    type: "spell:upsert",
    operationId: "pain",
    targetIds: ["target"],
    entryIds: { target: "pain-entry" },
    name: "Parola del Potere Dolore",
    turns: 1,
    instanceId: "pain-instance",
    expiry: { mode: "manual" },
  }]);
  assert.deepEqual(state(cast, "target").spells[0].expiry, { mode: "manual" });

  const plan = buildEffectsMutationPlan(cast.states, [{
    type: "effects:tick-round",
    targetIds: ["target"],
    delta: -1,
  }]);

  assert.equal(state(plan, "target").spells.length, 1);
});

test("Scudo ignora il cambio round e scade solo all'inizio del turno del caster", () => {
  const cast = buildEffectsMutationPlan([
    token("caster"),
    token("target"),
  ], [
    {
      type: "spell:upsert",
      operationId: "shield",
      targetIds: ["target"],
      entryIds: { target: "shield-entry" },
      name: "Scudo",
      turns: 1,
      source: "caster",
      instanceId: "shield-instance",
      expiry: { mode: "turn-start", actor: "source", remaining: 1 },
    },
    {
      type: "condition:add",
      operationId: "shield-effect",
      createdAt: 100,
      targetIds: ["target"],
      instanceIds: { target: "shield-ac" },
      conditionName: "+5 CA",
      options: {
        sourceId: "caster",
        type: "spell",
        parentEffectId: "shield-instance",
        expiry: { mode: "turn-start", actor: "source", remaining: 1 },
      },
    },
  ]);

  assert.deepEqual(state(cast, "target").spells[0].expiry, {
    mode: "turn-start",
    remaining: 1,
    actor: "source",
    actorId: "caster",
  });

  const roundTick = buildEffectsMutationPlan(cast.states, [{
    type: "effects:tick-round",
    targetIds: ["caster", "target"],
    delta: -1,
  }]);
  assert.equal(state(roundTick, "target").spells.length, 1);
  assert.equal(state(roundTick, "target").conditions.length, 1);

  const otherTurn = buildEffectsMutationPlan(roundTick.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster", "target"],
    boundaries: [{ phase: "start", actorId: "target" }],
  }]);
  assert.equal(state(otherTurn, "target").spells.length, 1);

  const casterTurn = buildEffectsMutationPlan(otherTurn.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster", "target"],
    boundaries: [{ phase: "start", actorId: "caster" }],
  }]);
  assert.deepEqual(state(casterTurn, "target").spells, []);
  assert.deepEqual(state(casterTurn, "target").conditions, []);
});

test("lo slow di Sudario Spirituale scade al turno del caster e il refresh non accumula", () => {
  const appliedAt = {
    round: 1,
    actorId: "target",
    phase: "turn",
    turnKey: "1:1:target",
  };
  const slowOperation = (instanceId, nextAppliedAt = appliedAt) => ({
    type: "condition:add",
    operationId: `spirit-slow-${instanceId}`,
    createdAt: 100,
    targetIds: ["target"],
    instanceIds: { target: instanceId },
    conditionName: "Velocità -3 m",
    options: {
      sourceId: "caster",
      type: "spell",
      parentEffectId: "spirit-instance",
      effectId: "spirit-shroud-slow",
      effectKind: "debuff",
      mechanics: {
        movement: {
          addMeters: -3,
          label: "Sudario Spirituale: -3 m velocità",
        },
      },
      appliedAt: nextAppliedAt,
      expiry: {
        mode: "turn-start",
        actor: "source",
        remaining: 1,
        anchor: "next-turn",
      },
    },
  });
  const applied = buildEffectsMutationPlan([
    token("caster"),
    token("target"),
  ], [slowOperation("slow-1")]);
  assert.equal(state(applied, "target").conditions.length, 1);
  assert.equal(state(applied, "target").conditions[0].parentEffectId, "spirit-instance");
  assert.equal(state(applied, "target").conditions[0].mechanics.movement.addMeters, -3);

  const refreshed = buildEffectsMutationPlan(applied.states, [
    slowOperation("slow-2", {
      round: 1,
      actorId: "target",
      phase: "turn",
      turnKey: "1:1:target:refresh",
    }),
  ]);
  assert.equal(state(refreshed, "target").conditions.length, 1);
  assert.equal(state(refreshed, "target").conditions[0].id, "slow-1");

  const otherTurn = buildEffectsMutationPlan(refreshed.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster", "target"],
    boundaries: [{ phase: "start", actorId: "target", turnKey: "1:1:target" }],
  }]);
  assert.equal(state(otherTurn, "target").conditions.length, 1);

  const casterTurn = buildEffectsMutationPlan(otherTurn.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster", "target"],
    boundaries: [{ phase: "start", actorId: "caster", turnKey: "2:0:caster" }],
  }]);
  assert.equal(state(casterTurn, "target").conditions.length, 0);
});

test("la concentrazione di Sudario Spirituale rimuove slow child e stato parent", () => {
  const cast = buildEffectsMutationPlan([
    token("caster"),
    token("target"),
  ], [
    {
      type: "spell:upsert",
      operationId: "spirit-cast",
      targetIds: ["caster"],
      entryIds: { caster: "spirit-entry" },
      name: "Sudario Spirituale",
      turns: 10,
      conc: true,
      source: "caster",
      instanceId: "spirit-instance",
      spellId: "tasha-sudario-spirituale",
      expiry: { mode: "concentration" },
    },
    {
      type: "concentration:register",
      casterId: "caster",
      targetIds: ["caster"],
      name: "Sudario Spirituale",
      instanceId: "spirit-instance",
      spellId: "tasha-sudario-spirituale",
    },
    {
      type: "condition:add",
      operationId: "spirit-slow-child",
      targetIds: ["target"],
      instanceIds: { target: "spirit-slow-child" },
      conditionName: "Velocità -3 m",
      options: {
        sourceId: "caster",
        type: "spell",
        parentEffectId: "spirit-instance",
        effectId: "spirit-shroud-slow",
        effectKind: "debuff",
        mechanics: { movement: { addMeters: -3 } },
        expiry: {
          mode: "turn-start",
          actor: "source",
          remaining: 1,
          anchor: "next-turn",
        },
      },
    },
  ]);
  const ended = buildEffectsMutationPlan(cast.states, [{
    type: "concentration:break",
    casterIds: ["caster"],
    reference: "spirit-instance",
  }]);

  assert.deepEqual(state(ended, "caster").spells, []);
  assert.deepEqual(state(ended, "caster").concentrations, {});
  assert.deepEqual(state(ended, "target").conditions, []);
});

test("una scadenza sul bersaglio usa la fine del suo turno", () => {
  const item = token("target", {
    spells: [{
      id: "command-entry",
      name: "Comando",
      turns: 1,
      casterId: "caster",
      instanceId: "command-instance",
      expiry: {
        mode: "turn-end",
        actor: "target",
        actorId: "target",
        remaining: 1,
      },
    }],
  });

  const atStart = buildEffectsMutationPlan([item], [{
    type: "effects:tick-boundaries",
    targetIds: ["target"],
    boundaries: [{ phase: "start", actorId: "target" }],
  }]);
  assert.equal(state(atStart, "target").spells.length, 1);

  const atEnd = buildEffectsMutationPlan(atStart.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["target"],
    boundaries: [{ phase: "end", actorId: "target" }],
  }]);
  assert.deepEqual(state(atEnd, "target").spells, []);
});

test("Assorbire Elementi conserva il colpo caricato dopo la scadenza della resistenza", () => {
  const appliedAt = {
    round: 1,
    actorId: "caster",
    phase: "turn",
    turnKey: "1:0:caster",
  };
  const cast = buildEffectsMutationPlan([
    token("caster"),
  ], [
    {
      type: "spell:upsert",
      operationId: "absorb",
      targetIds: ["caster"],
      entryIds: { caster: "absorb-entry" },
      name: "Assorbire Elementi",
      turns: 1,
      source: "caster",
      instanceId: "absorb-instance",
      expiry: { mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" },
      appliedAt,
    },
    {
      type: "condition:add",
      operationId: "resistance",
      createdAt: 100,
      targetIds: ["caster"],
      instanceIds: { caster: "resistance-fire" },
      conditionName: "Res. fuoco",
      options: {
        sourceId: "caster",
        type: "spell",
        parentEffectId: "absorb-instance",
        effectKind: "buff",
        appliedAt,
        expiry: { mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" },
      },
    },
    {
      type: "condition:add",
      operationId: "charged-hit",
      createdAt: 100,
      targetIds: ["caster"],
      instanceIds: { caster: "charged-fire" },
      conditionName: "+1d6 fuoco in mischia",
      options: {
        sourceId: "caster",
        type: "spell",
        parentEffectId: "absorb-instance",
        effectKind: "buff",
        manualRemoval: true,
        endsParentOnRemoval: true,
        appliedAt,
        expiry: { mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" },
      },
    },
  ]);

  const currentTurnEnd = buildEffectsMutationPlan(cast.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster"],
    boundaries: [{ phase: "end", actorId: "caster", turnKey: "1:0:caster" }],
  }]);
  assert.equal(state(currentTurnEnd, "caster").spells.length, 1);
  assert.deepEqual(
    state(currentTurnEnd, "caster").conditions.map((condition) => condition.id),
    ["resistance-fire", "charged-fire"]
  );

  const atStart = buildEffectsMutationPlan(currentTurnEnd.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster"],
    boundaries: [{ phase: "start", actorId: "caster", turnKey: "2:0:caster" }],
  }]);
  assert.equal(state(atStart, "caster").spells.length, 1);
  assert.deepEqual(
    state(atStart, "caster").conditions.map((condition) => condition.id),
    ["charged-fire"]
  );

  const consumed = buildEffectsMutationPlan(atStart.states, [{
    type: "condition:remove-instances",
    removals: [{ itemId: "caster", instanceId: "charged-fire" }],
  }]);
  assert.deepEqual(state(consumed, "caster").spells, []);
  assert.deepEqual(state(consumed, "caster").conditions, []);

  const atEnd = buildEffectsMutationPlan(atStart.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster"],
    boundaries: [{ phase: "end", actorId: "caster", turnKey: "2:0:caster" }],
  }]);
  assert.deepEqual(state(atEnd, "caster").spells, []);
  assert.deepEqual(state(atEnd, "caster").conditions, []);
});

test("una scadenza turn-end non viene rinviata se l'effetto nasce fuori dal turno dell'attore", () => {
  const cast = buildEffectsMutationPlan([
    token("caster"),
    token("target"),
  ], [{
    type: "spell:upsert",
    operationId: "command",
    targetIds: ["target"],
    entryIds: { target: "command-entry" },
    name: "Comando",
    turns: 1,
    source: "caster",
    instanceId: "command-instance",
    expiry: { mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" },
    appliedAt: {
      round: 1,
      actorId: "caster",
      phase: "turn",
      turnKey: "1:0:caster",
    },
  }]);

  const targetTurnEnd = buildEffectsMutationPlan(cast.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster", "target"],
    boundaries: [{ phase: "end", actorId: "target", turnKey: "1:1:target" }],
  }]);
  assert.deepEqual(state(targetTurnEnd, "target").spells, []);
});

test("una condizione applicata durante il turno del bersaglio ignora quella fine turno", () => {
  const applied = buildEffectsMutationPlan([token("target")], [{
    type: "condition:add",
    operationId: "condition",
    createdAt: 100,
    targetIds: ["target"],
    instanceIds: { target: "condition-entry" },
    conditionName: "Turno limitato",
    options: {
      appliedAt: {
        round: 1,
        actorId: "target",
        phase: "turn",
        turnKey: "1:1:target",
      },
      expiry: { mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" },
    },
  }]);

  const currentEnd = buildEffectsMutationPlan(applied.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["target"],
    boundaries: [{ phase: "end", actorId: "target", turnKey: "1:1:target" }],
  }]);
  assert.equal(state(currentEnd, "target").conditions.length, 1);

  const nextEnd = buildEffectsMutationPlan(currentEnd.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["target"],
    boundaries: [{ phase: "end", actorId: "target", turnKey: "2:1:target" }],
  }]);
  assert.deepEqual(state(nextEnd, "target").conditions, []);
});

test("un salto di iniziativa ignora solo la fine del turno di applicazione", () => {
  const cast = buildEffectsMutationPlan([token("caster")], [{
    type: "spell:upsert",
    operationId: "guiding-bolt",
    targetIds: ["caster"],
    entryIds: { caster: "guiding-bolt-entry" },
    name: "Dardo Tracciante",
    turns: 1,
    source: "caster",
    instanceId: "guiding-bolt-instance",
    expiry: { mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" },
    appliedAt: {
      round: 1,
      actorId: "caster",
      phase: "turn",
      turnKey: "1:0:caster",
    },
  }]);

  const jumped = buildEffectsMutationPlan(cast.states, [{
    type: "effects:tick-boundaries",
    targetIds: ["caster"],
    boundaries: [
      { phase: "end", actorId: "caster", turnKey: "1:0:caster" },
      { phase: "start", actorId: "caster", turnKey: "2:0:caster" },
      { phase: "end", actorId: "caster", turnKey: "2:0:caster" },
    ],
  }]);
  assert.deepEqual(state(jumped, "caster").spells, []);
});

test("una condizione persiste il contratto normalizzato del reminder TS", () => {
  const plan = buildEffectsMutationPlan([token("target")], [{
    type: "condition:add",
    operationId: "save-reminder",
    createdAt: 100,
    targetIds: ["target"],
    instanceIds: { target: "save-reminder-instance" },
    conditionName: "Spaventato",
    options: {
      sourceId: "caster",
      saveReminder: {
        ability: "Saggezza",
        timing: "turn-end",
        dcSource: "source-spell",
        success: "remove-effect",
        label: "Se supera, termina l'effetto.",
      },
    },
  }]);

  assert.deepEqual(state(plan, "target").conditions[0].saveReminder, {
    ability: "wis",
    timing: "turn-end",
    actor: "target",
    success: "remove-effect",
    dcSource: "source-spell",
    label: "Se supera, termina l'effetto.",
  });
});

test("una condizione può persistere reminder distinti per fine turno e danno", () => {
  const plan = buildEffectsMutationPlan([token("target")], [{
    type: "condition:add",
    operationId: "multi-save-reminder",
    createdAt: 100,
    targetIds: ["target"],
    instanceIds: { target: "multi-save-reminder-instance" },
    conditionName: "Incapacitato",
    options: {
      saveReminder: [
        { ability: "wis", timing: "turn-end" },
        { ability: "wis", timing: "damage" },
      ],
    },
  }]);

  assert.deepEqual(
    state(plan, "target").conditions[0].saveReminder
      .map((reminder) => reminder.timing),
    ["turn-end", "damage"],
  );
});

test("multi-caster isolation: interrompere la concentrazione di un caster lascia intatta la stessa spell di un altro caster sullo stesso target", () => {
  const items = [
    token("caster-A", {
      concentrations: {
        benedizione: {
          name: "Benedizione",
          instanceId: "bless-A",
          targets: ["target-1"],
        },
      },
    }),
    token("caster-B", {
      concentrations: {
        benedizione: {
          name: "Benedizione",
          instanceId: "bless-B",
          targets: ["target-1"],
        },
      },
    }),
    token("target-1", {
      spells: [
        {
          id: "entry-bless-A",
          name: "Benedizione",
          turns: 10,
          conc: true,
          casterId: "caster-A",
          instanceId: "bless-A",
        },
        {
          id: "entry-bless-B",
          name: "Benedizione",
          turns: 10,
          conc: true,
          casterId: "caster-B",
          instanceId: "bless-B",
        },
      ],
      conditions: [
        {
          id: "cond-bless-A",
          condition: "+1d4 Att/TS",
          active: true,
          type: "spell",
          parentEffectId: "bless-A",
          sourceId: "caster-A",
        },
        {
          id: "cond-bless-B",
          condition: "+1d4 Att/TS",
          active: true,
          type: "spell",
          parentEffectId: "bless-B",
          sourceId: "caster-B",
        },
      ],
    }),
  ];

  const plan = buildEffectsMutationPlan(items, [{
    type: "concentration:break",
    casterIds: ["caster-A"],
    reference: "bless-A",
  }]);

  assert.deepEqual(state(plan, "caster-A").concentrations, {});
  assert.deepEqual(state(plan, "caster-B").concentrations, {
    benedizione: {
      name: "Benedizione",
      instanceId: "bless-B",
      targets: ["target-1"],
    },
  });

  const targetState = state(plan, "target-1");
  assert.equal(targetState.spells.length, 1);
  assert.equal(targetState.spells[0].instanceId, "bless-B");
  assert.equal(targetState.spells[0].casterId, "caster-B");

  assert.equal(targetState.conditions.length, 1);
  assert.equal(targetState.conditions[0].parentEffectId, "bless-B");
  assert.equal(targetState.conditions[0].sourceId, "caster-B");

  assert.deepEqual(new Set(plan.changedIds), new Set(["caster-A", "target-1"]));
});

test("a turn boundary does not rewrite a concentration whose cast context only differs in key order (Mano arcana)", () => {
  const items = [token("alane", {
    spells: [{
      id: "hand-spell", name: "Mano arcana", spellId: "arcane-hand", conc: true, casterId: "alane", instanceId: "hand-1",
      castContext: { phase: "cast", slotLevel: 5, boardToken: true }, expiry: { mode: "concentration" },
    }],
    concentrations: {
      "mano arcana": {
        targets: ["alane"], name: "Mano arcana", instanceId: "hand-1", spellId: "arcane-hand",
        castContext: { slotLevel: 5, phase: "cast", boardToken: true },
      },
    },
  })];
  const tick = buildEffectsMutationPlan(items, [{
    type: "effects:tick-boundaries",
    targetIds: ["alane"],
    boundaries: [{ phase: "start", actorId: "edelbrand" }],
  }]);
  assert.deepEqual(tick.changes.filter((change) => change.id === "alane" && Object.values(change.fields || {}).some(Boolean)), [],
    "the same context is no change: no History entry at every turn");
  assert.deepEqual(Object.keys(state(tick, "alane").concentrations["mano arcana"].castContext), ["slotLevel", "phase", "boardToken"]);

  const changed = buildEffectsMutationPlan([{ ...items[0], concentrations: { "mano arcana": {
    ...items[0].concentrations["mano arcana"], castContext: { slotLevel: 4, phase: "cast", boardToken: true },
  } } }], [{ type: "effects:tick-boundaries", targetIds: ["alane"], boundaries: [{ phase: "start", actorId: "edelbrand" }] }]);
  assert.equal(state(changed, "alane").concentrations["mano arcana"].castContext.slotLevel, 5, "a real difference is still synced");
});

// Lot L5 of the bugfix pass (EF-02, EF-05, EF-07).
const manual = (id, condition, extra = {}) => ({ id, condition, active: true, targetId: "pc", expiry: { mode: "manual" }, ...extra });

test("L5: una condizione personalizzata non toglie effetti di incantesimi, capacità o la reazione usata", () => {
  const items = [token("pc", { conditions: [
    manual("bless-child", "Benedizione", { parentEffectId: "bless-1" }),
    manual("dodge", "Schivata", { type: "class-feature" }),
    manual("reaction", "Reazione usata"),
  ] })];
  const plan = buildEffectsMutationPlan(items, [{
    type: "condition:add-custom", targetIds: ["pc"], conditionName: "Santuario del Crepuscolo", instanceIds: { pc: "custom-1" },
  }], { knownConditionNames: ["Prono"], maxCustomConditions: 3 });
  assert.deepEqual(state(plan, "pc").conditions.map((entry) => entry.condition),
    ["Benedizione", "Schivata", "Reazione usata", "Santuario del Crepuscolo"]);
  assert.equal(state(plan, "pc").conditions.at(-1).type, "custom");
});

test("L5: oltre tre personalizzate la nuova sostituisce l'ultima personalizzata", () => {
  const items = [token("pc", { conditions: [
    manual("c1", "Marchiato", { type: "custom" }),
    manual("reaction", "Reazione usata"),
    manual("c2", "In fiamme", { type: "custom" }),
    manual("legacy:custom:0:Bagnato", "Bagnato"),
  ] })];
  const plan = buildEffectsMutationPlan(items, [{
    type: "condition:add-custom", targetIds: ["pc"], conditionName: "Nuova", instanceIds: { pc: "custom-new" },
  }], { knownConditionNames: ["Prono"], maxCustomConditions: 3 });
  assert.deepEqual(state(plan, "pc").conditions.map((entry) => entry.id), ["c1", "reaction", "c2", "custom-new"]);
});

test("L5: «Rimuovi condizioni» conserva l'Indebolimento della scheda", () => {
  const items = [token("pc", { conditions: [
    manual("exhaustion", "Indebolimento", { type: "initiative-card", level: 2 }),
    manual("prone", "Prono"),
  ] })];
  const plan = buildEffectsMutationPlan(items, [{ type: "condition:clear", targetIds: ["pc"] }]);
  assert.deepEqual(state(plan, "pc").conditions.map((entry) => entry.id), ["exhaustion"]);
});

test("L5: Afferrato con fonte la creatura stessa resta quando questa va a 0 PF", () => {
  const items = [token("goblin", { conditions: [
    manual("self-grapple", "Afferrato", { targetId: "goblin", sourceId: "goblin" }),
    manual("ko", "Privo di sensi", { targetId: "goblin" }),
  ] }), token("pc", { conditions: [manual("grappled-by-goblin", "Afferrato", { sourceId: "goblin" })] })];
  const plan = buildEffectsMutationPlan(items, [{ type: "condition:automate", subjectIds: ["goblin"] }]);
  assert.ok(state(plan, "goblin").conditions.some((entry) => entry.id === "self-grapple"), "the goblin is still grappled");
  assert.deepEqual(state(plan, "pc").conditions, [], "the goblin's own grapple ends");
});

// 19/12: a copy of an affected token carries the spell but is not in the caster's list of targets.
test("la fine della concentrazione libera anche le copie dei bersagli, non gli altri lanci", () => {
  const held = (instanceId, casterId = "mago", conc = true) => ({ id: `${instanceId}-${casterId}`, name: "Luminescenza", turns: 10, conc, casterId, instanceId });
  const outlined = (instanceId) => ({ id: `c-${instanceId}`, condition: "Attacchi contro: vant.", active: true, type: "spell", parentEffectId: instanceId });
  const items = [
    token("mago", { spells: [held("ff")], concentrations: { luminescenza: { name: "Luminescenza", instanceId: "ff", targets: ["mago", "g1"] } } }),
    token("g1", { spells: [held("ff")], conditions: [outlined("ff")] }),
    token("copia", { spells: [held("ff")], conditions: [outlined("ff")] }),
    token("altro", { spells: [held("ff2", "bardo")], conditions: [outlined("ff2")] }),
  ];
  const plan = buildEffectsMutationPlan(items, [{ type: "concentration:break", casterIds: ["mago"], reference: "ff" }]);
  for (const id of ["mago", "g1", "copia"]) {
    assert.deepEqual(state(plan, id).spells, [], id);
    assert.deepEqual(state(plan, id).conditions, [], id);
  }
  assert.deepEqual(state(plan, "mago").concentrations, {});
  assert.equal(state(plan, "altro").spells.length, 1);
  assert.equal(state(plan, "altro").conditions.length, 1);
});
