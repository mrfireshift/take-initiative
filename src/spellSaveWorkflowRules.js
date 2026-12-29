import { PRISMATIC_SPRAY_TARGET_CONTEXT } from "./prismaticSprayRules.js";

const freezeValue = (value) => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeValue(child);
  return Object.freeze(value);
};

const choiceOption = ({ value, label, spellName = "", automation = null }) => {
  const option = {
    value: String(value || "").trim(),
    label: String(label || value || "").trim(),
  };
  const semanticSpellName = String(spellName || "").trim();
  if (semanticSpellName) option.spellName = semanticSpellName;
  if (automation && typeof automation === "object") option.automation = automation;
  return freezeValue(option);
};

const castChoice = (options, required = true) => freezeValue({
  scope: "cast",
  required: required === true,
  options: options.map(choiceOption),
});

const targetContextField = ({
  id,
  label,
  type = "select",
  required = false,
  requiredWhen = null,
  dependentOutcome = null,
  options = [],
  placeholder = "",
  automatic = false,
  candidateValue = "",
}) => freezeValue({
  id: String(id || "").trim(),
  label: String(label || id || "").trim(),
  type: String(type || "select").trim(),
  required: required === true,
  ...(requiredWhen && typeof requiredWhen === "object"
    ? { requiredWhen: freezeValue(requiredWhen) }
    : {}),
  ...(dependentOutcome && typeof dependentOutcome === "object"
    ? { dependentOutcome: freezeValue(dependentOutcome) }
    : {}),
  ...(Array.isArray(options) ? { options: options.map(choiceOption) } : {}),
  ...(placeholder ? { placeholder: String(placeholder) } : {}),
  ...(automatic === true ? { automatic: true } : {}),
  ...(candidateValue ? { candidateValue: String(candidateValue).trim() } : {}),
});

const targetContext = ({
  fields = [],
  saveWhen = null,
  automatic = [],
  involvedOnOutcomes = [],
  effects = [],
  modifiers = [],
  trackInvolved = false,
  manualAction = null,
}) => freezeValue({
  scope: "target",
  fields: fields.map(targetContextField),
  ...(saveWhen && typeof saveWhen === "object"
    ? { saveWhen: freezeValue(saveWhen) }
    : {}),
  ...(Array.isArray(automatic) && automatic.length
    ? { automatic: automatic.map(freezeValue) }
    : {}),
  ...(Array.isArray(involvedOnOutcomes) && involvedOnOutcomes.length
    ? { involvedOnOutcomes: Object.freeze([...involvedOnOutcomes]) }
    : {}),
  ...(Array.isArray(effects) && effects.length
    ? { effects: effects.map(freezeValue) }
    : {}),
  ...(Array.isArray(modifiers) && modifiers.length
    ? { modifiers: modifiers.map(freezeValue) }
    : {}),
  ...(trackInvolved === true ? { trackInvolved: true } : {}),
  ...(manualAction && typeof manualAction === "object"
    ? { manualAction: freezeValue(manualAction) }
    : {}),
});

const planeOriginOptions = Object.freeze([
  choiceOption({ value: "current-plane", label: "Nativo del piano corrente" }),
  choiceOption({ value: "other-plane", label: "Originario di un altro piano" }),
]);

const commandChoice = castChoice([
  {
    value: "avvicinati",
    label: "Avvicinati",
    spellName: "Comando · Avvicinati",
    automation: { trackOutcomes: ["failed"] },
  },
  {
    value: "fermo",
    label: "Fermo",
    spellName: "Comando · Fermo",
    automation: { trackOutcomes: ["failed"] },
  },
  {
    value: "fuggi",
    label: "Fuggi",
    spellName: "Comando · Fuggi",
    automation: { trackOutcomes: ["failed"] },
  },
  {
    value: "lascia",
    label: "Lascia",
    spellName: "Comando · Lascia",
    automation: { trackOutcomes: ["failed"] },
  },
  {
    value: "supplica",
    label: "Supplica",
    spellName: "Comando · Supplica",
    automation: {
      trackOutcomes: ["failed"],
      failed: [{
        condition: "Prono",
        options: {
          parentEffectId: "",
          manualRemoval: true,
          activation: {
            mode: "turn-start",
            actor: "target",
            remaining: 1,
            anchor: "next-turn",
          },
        },
      }],
    },
  },
]);

const elementalBaneChoice = castChoice([
  { value: "acido", label: "Acido" },
  { value: "freddo", label: "Freddo" },
  { value: "fulmine", label: "Fulmine" },
  { value: "fuoco", label: "Fuoco" },
  { value: "tuono", label: "Tuono" },
]);

const blindnessDeafnessChoice = castChoice([
  {
    value: "accecato",
    label: "Accecato",
    automation: {
      trackOutcomes: ["failed"],
      failed: [{
        condition: "Accecato",
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Cecità/Sordità su di sé.",
        },
      }],
    },
  },
  {
    value: "assordato",
    label: "Assordato",
    automation: {
      trackOutcomes: ["failed"],
      failed: [{
        condition: "Assordato",
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Cecità/Sordità su di sé.",
        },
      }],
    },
  },
]);

const eyebiteNauseaReminder = Object.freeze({
  ability: "wis",
  timing: "turn-end",
  dcSource: "source-spell",
  label: "Se supera il TS Saggezza, termina Nauseato e non può più essere bersagliato da questo lancio.",
  resolution: Object.freeze({
    success: Object.freeze({
      mode: "remove-effect",
      actions: Object.freeze([Object.freeze({
        kind: "condition",
        action: "apply",
        targetId: "$target",
        parentEffectId: "$parent",
        name: "Immune a Sguardo penetrante",
        options: Object.freeze({
          effectId: "eyebite-resisted",
          type: "spell",
          expiry: Object.freeze({ mode: "concentration" }),
        }),
      })]),
    }),
    failure: "keep-effect",
  }),
});

const eyebiteResistedRule = Object.freeze({
  condition: "Immune a Sguardo penetrante",
  effectId: "eyebite-resisted",
  effectDetail: "Ha superato un TS contro questo lancio e non può più essere bersagliato da Sguardo penetrante finché l'incantesimo resta attivo.",
  expiry: Object.freeze({ mode: "concentration" }),
});

const eyebiteChoice = castChoice([
  {
    value: "eyebite-asleep",
    label: "Addormentato",
    automation: {
      trackOutcomes: ["passed", "failed"],
      passed: [eyebiteResistedRule],
      failed: [{
        condition: "Privo di sensi",
        effectId: "eyebite-asleep",
        mechanics: { endsOnDamage: true },
        manualRemoval: true,
      }],
    },
  },
  {
    value: "eyebite-panicked",
    label: "In preda al panico",
    automation: {
      trackOutcomes: ["passed", "failed"],
      passed: [eyebiteResistedRule],
      failed: [{
        condition: "Spaventato",
        effectId: "eyebite-panicked",
        manualRemoval: true,
        saveReminder: {
          timing: "turn-start",
          mode: "consume",
          label: "Deve usare Scatto e allontanarsi dal caster lungo il percorso più breve e sicuro possibile.",
        },
      }],
    },
  },
  {
    value: "eyebite-sickened",
    label: "Nauseato",
    automation: {
      trackOutcomes: ["passed", "failed"],
      passed: [eyebiteResistedRule],
      failed: [{
        condition: "Nauseato",
        effectId: "eyebite-sickened",
        effectDetail: "Svantaggio ai tiri per colpire e alle prove di caratteristica.",
        manualRemoval: true,
        saveReminder: eyebiteNauseaReminder,
      }],
    },
  },
]);

const workflowRule = ({
  spellId,
  ability,
  maximum = null,
  baseMaximum,
  additionalPerSlotAbove,
  baseSlot,
  choice = null,
  spatial = null,
  context = null,
  persistence = null,
  manualSaveAtTable = false,
  assumedOutcome = "failed",
  outcomeOptions = null,
  outcomeLabels = null,
  preserveTargetsOnChoiceChange = false,
  unlimitedTargets = false,
}) => Object.freeze({
  spellId,
  timing: "cast",
  ability,
  targeting: Object.freeze({
    mode: "selected",
    ...(maximum !== null && maximum !== undefined ? { maximum } : {}),
    ...(baseMaximum !== null && baseMaximum !== undefined ? { baseMaximum } : {}),
    ...(additionalPerSlotAbove !== null && additionalPerSlotAbove !== undefined
      ? { additionalPerSlotAbove }
      : {}),
    ...(baseSlot !== null && baseSlot !== undefined ? { baseSlot } : {}),
    consent: "all-save",
    ...(unlimitedTargets === true ? { unlimitedTargets: true } : {}),
    ...(spatial && typeof spatial === "object"
      ? { spatial: freezeValue(spatial) }
      : {}),
    ...(context && typeof context === "object"
      ? { context: freezeValue(context) }
      : {}),
  }),
  choice,
  ...(persistence && typeof persistence === "object"
    ? { persistence: freezeValue(persistence) }
    : {}),
  ...(manualSaveAtTable === true
    ? { manualSaveAtTable: true, assumedOutcome: String(assumedOutcome || "failed").trim() || "failed" }
    : {}),
  ...(Array.isArray(outcomeOptions) && outcomeOptions.length
    ? { outcomeOptions: Object.freeze(outcomeOptions.map((value) => String(value || "").trim()).filter(Boolean)) }
    : {}),
  ...(outcomeLabels && typeof outcomeLabels === "object"
    ? { outcomeLabels: freezeValue(outcomeLabels) }
    : {}),
  ...(preserveTargetsOnChoiceChange === true ? { preserveTargetsOnChoiceChange: true } : {}),
});

export const SPELL_SAVE_WORKFLOW_RULES = Object.freeze({
  "xanathar-prigione-mentale": workflowRule({
    spellId: "xanathar-prigione-mentale",
    ability: "int",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 6,
    spatial: { mode: "caster-range", maxMeters: 18 },
    outcomeOptions: ["passed", "failed"],
    persistence: { endOnNoTargets: true },
  }),
  "xanathar-turbine": workflowRule({
    spellId: "xanathar-turbine",
    ability: "dex",
    unlimitedTargets: true,
    context: targetContext({
      fields: [
        targetContextField({
          id: "turbineSize",
          label: "Taglia",
          automatic: true,
          candidateValue: "turbineSize",
          options: [
            { value: "large-or-smaller", label: "Grande o inferiore" },
            { value: "huge-or-gargantuan", label: "Enorme/Gargantua" },
          ],
        }),
        targetContextField({
          id: "turbineStrengthOutcome",
          label: "TS Forza",
          requiredWhen: { field: "turbineSize", equals: "large-or-smaller" },
          dependentOutcome: { primaryOutcome: "failed" },
          options: [
            { value: "passed", label: "Superato" },
            { value: "failed", label: "Fallito" },
          ],
        }),
      ],
    }),
    outcomeOptions: ["passed", "failed"],
  }),
  "prismatic-spray": workflowRule({
    spellId: "prismatic-spray",
    ability: "dex",
    baseSlot: 7,
    unlimitedTargets: true,
    context: PRISMATIC_SPRAY_TARGET_CONTEXT,
    outcomeOptions: ["passed", "failed"],
  }),
  "flesh-to-stone": workflowRule({
    spellId: "flesh-to-stone",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 6,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  "bane": workflowRule({
    spellId: "bane",
    ability: "cha",
    baseMaximum: 3,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
  }),
  "blindness-deafness": workflowRule({
    spellId: "blindness-deafness",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 2,
    choice: blindnessDeafnessChoice,
    spatial: {
      mode: "caster-range",
      maxMeters: 9,
    },
  }),
  "slow": workflowRule({
    spellId: "slow",
    ability: "wis",
    baseMaximum: 6,
    additionalPerSlotAbove: 0,
    baseSlot: 3,
  }),
  "legacy-tashas-mind-whip": workflowRule({
    spellId: "legacy-tashas-mind-whip",
    ability: "int",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 2,
  }),
  "xanathar-aculeo-mentale": workflowRule({
    spellId: "xanathar-aculeo-mentale",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 2,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  "xanathar-debilitazione": workflowRule({
    spellId: "xanathar-debilitazione",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 5,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    outcomeOptions: ["passed", "failed"],
  }),
  "xanathar-immolazione": workflowRule({
    spellId: "xanathar-immolazione",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 5,
    spatial: {
      mode: "caster-range",
      maxMeters: 27,
    },
  }),
  "xanathar-urlo-psichico": workflowRule({
    spellId: "xanathar-urlo-psichico",
    ability: "int",
    baseMaximum: 10,
    additionalPerSlotAbove: 0,
    baseSlot: 9,
    spatial: {
      mode: "caster-range",
      maxMeters: 27,
    },
  }),
  "tasha-scheggia-della-mente": workflowRule({
    spellId: "tasha-scheggia-della-mente",
    ability: "int",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 0,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  "vicious-mockery": workflowRule({
    spellId: "vicious-mockery",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 0,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  "xanathar-morsa-del-gelo": workflowRule({
    spellId: "xanathar-morsa-del-gelo",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 0,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  // An attack roll: a hit is the branch of a failed save, a miss the branch of an immune creature (nothing happens and no
  // concentration stays). The ability is the workflow's own, no save is asked.
  "phb2014-dardo-stregato": workflowRule({
    spellId: "phb2014-dardo-stregato",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 9,
    },
    outcomeOptions: ["failed", "immune"],
    outcomeLabels: { failed: "Colpito", immune: "Mancato" },
  }),
  "ray-of-enfeeblement": workflowRule({
    spellId: "ray-of-enfeeblement",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 2,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    outcomeOptions: ["failed", "immune"],
    outcomeLabels: { failed: "Colpito", immune: "Mancato" },
  }),
  // A save with damage on one creature (lotto L2, 2014 texts); the damage by outcome is in spellCastResolutionRules.js.
  // The 18 m are for the object, which then flies up to 27 m: the creature it strikes can be up to 45 m from the caster.
  "xanathar-catapulta": workflowRule({
    spellId: "xanathar-catapulta",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 45,
    },
  }),
  "hellish-rebuke": workflowRule({
    spellId: "hellish-rebuke",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  "phb2014-sussurri-dissonanti": workflowRule({
    spellId: "phb2014-sussurri-dissonanti",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  // CAP-HP-BRANCH (2014 texts): hpBranchSpellRules.js reads the hit points of the creature.
  "disintegrate": workflowRule({
    spellId: "disintegrate",
    ability: "dex",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 6,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  // CAP-MAXHP, lotto X2 (2014): one creature it can see within 60 feet; its reduction is in hpBranchSpellRules.js.
  "harm": workflowRule({
    spellId: "harm",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 6,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  "finger-of-death": workflowRule({
    spellId: "finger-of-death",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 7,
    spatial: { mode: "caster-range", maxMeters: 18 },
    // A humanoid it kills rises as a zombie; left empty, the creature type on the token decides.
    context: targetContext({
      fields: [targetContextField({
        id: "creatureKind",
        label: "Tipo",
        options: [
          { value: "humanoid", label: "Umanoide" },
          { value: "other", label: "Non umanoide" },
        ],
        placeholder: "Dal token",
      })],
    }),
  }),
  // CAP-TEMP, lotto T3e (Xanathar): the third outcome is an undead's, with no save.
  "xanathar-flusso-di-energia-negativa": workflowRule({
    spellId: "xanathar-flusso-di-energia-negativa",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 5,
    spatial: { mode: "caster-range", maxMeters: 18 },
    outcomeLabels: { immune: "Non morto" },
  }),
  "feeblemind": workflowRule({
    spellId: "feeblemind",
    ability: "int",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 8,
    spatial: { mode: "caster-range", maxMeters: 45 },
  }),
  // No save: the creature with 100 hit points or fewer dies.
  "power-word-kill": workflowRule({
    spellId: "power-word-kill",
    ability: "con",
    maximum: 1,
    baseSlot: 9,
    spatial: { mode: "caster-range", maxMeters: 18 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  // CAP-CLEANSE (2014 texts): no save; cleanseSpellRules.js ends the pills and spells.
  "heal": workflowRule({
    spellId: "heal",
    ability: "con",
    maximum: 1,
    baseSlot: 6,
    spatial: { mode: "caster-range", maxMeters: 18 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  // CAP-STABILIZE (2014 texts): no save; stabilizeSpellRules.js reads whether the creature is dying or dead.
  "spare-the-dying": workflowRule({
    spellId: "spare-the-dying",
    ability: "con",
    maximum: 1,
    baseSlot: 0,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "revivify": workflowRule({
    spellId: "revivify",
    ability: "con",
    maximum: 1,
    baseSlot: 3,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "raise-dead": workflowRule({
    spellId: "raise-dead",
    ability: "con",
    maximum: 1,
    baseSlot: 5,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "resurrection": workflowRule({
    spellId: "resurrection",
    ability: "con",
    maximum: 1,
    baseSlot: 7,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "reincarnate": workflowRule({
    spellId: "reincarnate",
    ability: "con",
    maximum: 1,
    baseSlot: 5,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "true-resurrection": workflowRule({
    spellId: "true-resurrection",
    ability: "con",
    maximum: 1,
    baseSlot: 9,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  "phb2014-parola-del-potere-guarire": workflowRule({
    spellId: "phb2014-parola-del-potere-guarire",
    ability: "con",
    maximum: 1,
    baseSlot: 9,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  // The GM chooses the condition (or the disease) it ends.
  "lesser-restoration": workflowRule({
    spellId: "lesser-restoration",
    ability: "con",
    maximum: 1,
    baseSlot: 2,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "cleanseCondition",
        label: "Termina",
        required: true,
        options: [
          { value: "Accecato", label: "Accecato" },
          { value: "Assordato", label: "Assordato" },
          { value: "Avvelenato", label: "Avvelenato" },
          { value: "Paralizzato", label: "Paralizzato" },
          { value: "disease", label: "Una malattia" },
        ],
        placeholder: "Scegli la condizione",
      })],
    }),
  }),
  // CAP-MAXHP, lotto X3 (2014): the creature it touches loses one level of exhaustion, or one effect of the GM's choice ends
  // (cleanseSpellRules.js).
  "greater-restoration": workflowRule({
    spellId: "greater-restoration",
    ability: "con",
    maximum: 1,
    baseSlot: 5,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "cleanseCondition",
        label: "Termina",
        required: true,
        options: [
          { value: "exhaustion", label: "Un livello di indebolimento" },
          { value: "Affascinato", label: "Affascinato" },
          { value: "Pietrificato", label: "Pietrificato" },
          { value: "curse", label: "Una maledizione" },
          { value: "max-hp", label: "Una riduzione dei PF massimi" },
          { value: "ability", label: "Una riduzione di caratteristica" },
        ],
        placeholder: "Scegli l'effetto",
      })],
    }),
  }),
  // CAP-MAXHP, lotto X4 (2014): the caster and up to twelve other creatures eat; each one's 2d10 in its row (decision M6).
  "heroes-feast": workflowRule({
    spellId: "heroes-feast",
    ability: "con",
    maximum: 13,
    baseSlot: 6,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "feastRoll",
        label: "2d10",
        type: "number",
        required: true,
      })],
    }),
  }),
  // Trasformazioni, lotto W7 (docs/PIANO_TRASFORMAZIONI.md): the form each target takes, in its row; the pills come from
  // transformationSpellsCore.js. Polymorph and True Polymorph: a Wisdom save only for an unwilling creature, rolled at the
  // table (a creature that makes it is left out of the cast, as a willing one asks none); Animal Shapes: willing creatures,
  // no save; Shapechange: the caster itself.
  polymorph: workflowRule({
    spellId: "polymorph",
    // The save is named once, by the spell (spellCastResolutionRules.js), and rolled at the table.
    ability: undefined,
    maximum: 1,
    baseSlot: 4,
    spatial: { mode: "caster-range", maxMeters: 18 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({ fields: [targetContextField({ id: "form", label: "Forma", type: "transformation-form", required: true })] }),
  }),
  "true-polymorph": workflowRule({
    spellId: "true-polymorph",
    // The save is named once, by the spell (spellCastResolutionRules.js), and rolled at the table.
    ability: undefined,
    maximum: 1,
    baseSlot: 9,
    spatial: { mode: "caster-range", maxMeters: 9 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({ fields: [targetContextField({ id: "form", label: "Forma", type: "transformation-form", required: true })] }),
  }),
  "animal-shapes": workflowRule({
    spellId: "animal-shapes",
    ability: "wis",
    unlimitedTargets: true,
    baseSlot: 8,
    spatial: { mode: "caster-range", maxMeters: 9 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({ fields: [targetContextField({ id: "form", label: "Forma", type: "transformation-form", required: true })] }),
  }),
  // Lotto W7e (Xanathar): up to ten creatures within 36 m, each its own beast; the save, rolled at the table, only for an
  // unwilling one (its Wisdom is named by spellCastResolutionRules.js).
  "xanathar-metamorfosi-di-massa": workflowRule({
    spellId: "xanathar-metamorfosi-di-massa",
    ability: undefined,
    maximum: 10,
    baseSlot: 9,
    spatial: { mode: "caster-range", maxMeters: 36 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({ fields: [targetContextField({ id: "form", label: "Forma", type: "transformation-form", required: true })] }),
  }),
  shapechange: workflowRule({
    spellId: "shapechange",
    ability: "wis",
    maximum: 1,
    baseSlot: 9,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({ fields: [targetContextField({ id: "form", label: "Forma", type: "transformation-form", required: true })] }),
  }),
  // All the curses on the creature it touches (cleanseSpellRules.js): nothing to choose.
  "remove-curse": workflowRule({
    spellId: "remove-curse",
    ability: "con",
    maximum: 1,
    baseSlot: 3,
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  // Spells above the limit need the caster's check (DC 10 + their level): one per active spell.
  "dispel-magic": workflowRule({
    spellId: "dispel-magic",
    ability: "con",
    maximum: 1,
    baseSlot: 3,
    spatial: { mode: "caster-range", maxMeters: 36 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "dispelCheck",
        label: "Prova",
        options: [
          { value: "passed", label: "Superata" },
          { value: "failed", label: "Fallita" },
        ],
        placeholder: "Per gli incantesimi sopra il limite",
      })],
    }),
  }),
  // Any number of creatures within 9 m that can hear; celestials, elementals, fey and fiends are sent home.
  "divine-word": workflowRule({
    spellId: "divine-word",
    ability: "cha",
    unlimitedTargets: true,
    context: targetContext({
      fields: [targetContextField({
        id: "creatureKind",
        label: "Tipo",
        options: [
          { value: "outsider", label: "Celestiale, elementale, folletto o immondo" },
          { value: "other", label: "Altro" },
        ],
        placeholder: "Dal token",
      })],
    }),
  }),
  // CAP-RELATION (Xanathar): no save; one creature within 9 m regains twice the damage the caster takes, and the caster
  // cannot choose itself (the area command refuses it: spellHpRelationCore.js).
  "xanathar-trasferimento-di-vita": workflowRule({
    spellId: "xanathar-trasferimento-di-vita",
    ability: "con",
    maximum: 1,
    baseSlot: 3,
    spatial: { mode: "caster-range", maxMeters: 9 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
  }),
  // CAP-ALLOCATION (PHB 2014): no save; any number of creatures within 18 m, each with its share of the 700 hit points.
  // An empty box takes what the creature misses from what is left (massHealCore.js).
  "mass-heal": workflowRule({
    spellId: "mass-heal",
    ability: "con",
    baseSlot: 9,
    unlimitedTargets: true,
    spatial: { mode: "caster-range", maxMeters: 18 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "share",
        label: "PF",
        type: "number",
      })],
    }),
  }),
  // No save: every dart hits (magicMissileCore.js). Each target lists the damage of its darts, one roll each.
  "magic-missile": workflowRule({
    spellId: "magic-missile",
    ability: "con",
    baseMaximum: 3,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
    spatial: { mode: "caster-range", maxMeters: 36 },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    context: targetContext({
      fields: [targetContextField({
        id: "darts",
        label: "Danni dei dardi",
        type: "text",
        placeholder: "Es. 4 3",
      })],
    }),
  }),
  "blight": workflowRule({
    spellId: "blight",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 4,
    spatial: {
      mode: "caster-range",
      maxMeters: 9,
    },
  }),
  "phb2014-allucinazione-di-forza": workflowRule({
    spellId: "phb2014-allucinazione-di-forza",
    ability: "int",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 2,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
  }),
  // An attack roll, then a save: only a hit reaches the save, and a miss deals nothing.
  "phb2014-raggio-di-infermita": workflowRule({
    spellId: "phb2014-raggio-di-infermita",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    outcomeLabels: { immune: "Mancato" },
  }),
  "eyebite": workflowRule({
    spellId: "eyebite",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 0,
    baseSlot: 6,
    choice: eyebiteChoice,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    persistence: { owner: "caster" },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    outcomeOptions: ["passed", "failed"],
    preserveTargetsOnChoiceChange: true,
  }),
  "telekinesis": workflowRule({
    spellId: "telekinesis",
    ability: "str",
    maximum: 1,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    manualSaveAtTable: true,
    assumedOutcome: "failed",
    outcomeOptions: ["passed", "failed"],
    outcomeLabels: {
      passed: "Contesa vinta",
      failed: "Contesa persa",
    },
  }),
  "command": workflowRule({
    spellId: "command",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
    choice: commandChoice,
  }),
  "compulsion": workflowRule({
    spellId: "compulsion",
    ability: "wis",
    baseSlot: 4,
    unlimitedTargets: true,
    spatial: {
      mode: "caster-range",
      maxMeters: 9,
    },
  }),
  "xanathar-anatema-elementale": workflowRule({
    spellId: "xanathar-anatema-elementale",
    ability: "con",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 4,
    choice: elementalBaneChoice,
    spatial: {
      mode: "pairwise-distance",
      maxMeters: 9,
    },
  }),
  // Decision D6 of docs/PIANO_POLISH_INCANTESIMI.md: limits and distances of the 2014 texts and of the supplements.
  "animal-friendship": workflowRule({
    spellId: "animal-friendship",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
  }),
  "bestow-curse": workflowRule({ spellId: "bestow-curse", ability: "wis", maximum: 1 }),
  "charm-person": workflowRule({
    spellId: "charm-person",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
    spatial: { mode: "pairwise-distance", maxMeters: 9 },
  }),
  "dominate-beast": workflowRule({
    spellId: "dominate-beast",
    ability: "wis",
    maximum: 1,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  "dominate-monster": workflowRule({
    spellId: "dominate-monster",
    ability: "wis",
    maximum: 1,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  "dominate-person": workflowRule({
    spellId: "dominate-person",
    ability: "wis",
    maximum: 1,
    spatial: { mode: "caster-range", maxMeters: 18 },
  }),
  "enthrall": workflowRule({ spellId: "enthrall", ability: "wis", unlimitedTargets: true }),
  "geas": workflowRule({ spellId: "geas", ability: "wis", maximum: 1 }),
  "hideous-laughter": workflowRule({ spellId: "hideous-laughter", ability: "wis", maximum: 1 }),
  "imprisonment": workflowRule({ spellId: "imprisonment", ability: "wis", maximum: 1 }),
  "mass-suggestion": workflowRule({ spellId: "mass-suggestion", ability: "wis", maximum: 12 }),
  "modify-memory": workflowRule({ spellId: "modify-memory", ability: "wis", maximum: 1 }),
  "phantasmal-killer": workflowRule({ spellId: "phantasmal-killer", ability: "wis", maximum: 1 }),
  "planar-binding": workflowRule({ spellId: "planar-binding", ability: "cha", maximum: 1 }),
  "suggestion": workflowRule({ spellId: "suggestion", ability: "wis", maximum: 1 }),
  "xanathar-charme-sui-mostri": workflowRule({
    spellId: "xanathar-charme-sui-mostri",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 4,
    spatial: { mode: "pairwise-distance", maxMeters: 9 },
  }),
  "xanathar-incuti-paura": workflowRule({
    spellId: "xanathar-incuti-paura",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
    spatial: { mode: "pairwise-distance", maxMeters: 9 },
  }),
  "xanathar-nemici-in-abbondanza": workflowRule({ spellId: "xanathar-nemici-in-abbondanza", ability: "int", maximum: 1 }),
  "xanathar-vincolo-della-terra": workflowRule({ spellId: "xanathar-vincolo-della-terra", ability: "str", maximum: 1 }),
  "phb2014-corona-di-follia": workflowRule({ spellId: "phb2014-corona-di-follia", ability: "wis", maximum: 1 }),
  "phb2014-duello-obbligato": workflowRule({ spellId: "phb2014-duello-obbligato", ability: "wis", maximum: 1 }),
  "hold-person": workflowRule({
    spellId: "hold-person",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 2,
    spatial: {
      mode: "pairwise-distance",
      maxMeters: 9,
    },
  }),
  "hold-monster": workflowRule({
    spellId: "hold-monster",
    ability: "wis",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 5,
    spatial: {
      mode: "pairwise-distance",
      maxMeters: 9,
    },
  }),
  "banishment": workflowRule({
    spellId: "banishment",
    ability: "cha",
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 4,
    spatial: {
      mode: "caster-range",
      maxMeters: 18,
    },
    context: targetContext({
      fields: [targetContextField({
        id: "planeOrigin",
        label: "Origine del bersaglio",
        required: true,
        options: planeOriginOptions,
        placeholder: "Seleziona l'origine",
      })],
      modifiers: [
        {
          outcome: "failed",
          condition: "Incapacitato",
          field: "planeOrigin",
          values: {
            "current-plane": {
              parentEndCondition: {
                condition: "Esilio terminato · ritorno",
                naturalOnly: true,
                expiry: { mode: "manual" },
              },
            },
            "other-plane": {
              parentEndCondition: {
                condition: "Esiliato · non ritorna",
                naturalOnly: true,
                expiry: { mode: "manual" },
              },
            },
          },
        },
      ],
    }),
  }),
});

export const SPELL_SAVE_WORKFLOW_SPELL_IDS = Object.freeze(
  Object.keys(SPELL_SAVE_WORKFLOW_RULES),
);

export function getSpellSaveWorkflowRule(spellId) {
  const normalizedSpellId = String(spellId || "").trim();
  return SPELL_SAVE_WORKFLOW_RULES[normalizedSpellId] || null;
}

function resolveRule(ruleOrSpellId) {
  return ruleOrSpellId && typeof ruleOrSpellId === "object"
    ? ruleOrSpellId
    : getSpellSaveWorkflowRule(ruleOrSpellId);
}

export function getSpellSaveWorkflowChoiceOptions(ruleOrSpellId) {
  const options = resolveRule(ruleOrSpellId)?.choice?.options;
  return Array.isArray(options) ? options : [];
}

export function getSpellSaveWorkflowTargetContext(ruleOrSpellId) {
  const context = resolveRule(ruleOrSpellId)?.targeting?.context;
  return context && typeof context === "object" ? context : null;
}

export function validateSpellSaveWorkflowChoice(ruleOrSpellId, choiceValue = "") {
  const rule = resolveRule(ruleOrSpellId);
  const choice = rule?.choice && typeof rule.choice === "object"
    ? rule.choice
    : null;
  const value = String(choiceValue || "").trim();
  const options = getSpellSaveWorkflowChoiceOptions(rule);
  const option = options.find((entry) => entry.value === value) || null;
  const errors = [];

  if (choice?.required === true && !value) errors.push("choice-required");
  if (value && choice && !option) errors.push("choice-invalid");

  return {
    valid: errors.length === 0,
    errors,
    required: choice?.required === true,
    value,
    option,
    contract: choice,
  };
}

export function getSpellSaveWorkflowChoice(ruleOrSpellId, choiceValue = "") {
  const result = validateSpellSaveWorkflowChoice(ruleOrSpellId, choiceValue);
  return result.valid ? result.option : null;
}

export function getSpellSaveWorkflowChoiceAutomation(ruleOrSpellId, choiceValue = "") {
  return getSpellSaveWorkflowChoice(ruleOrSpellId, choiceValue)?.automation || null;
}
