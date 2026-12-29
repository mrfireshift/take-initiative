const nextTurn = (mode, actor = "source") => Object.freeze({
  mode,
  actor,
  remaining: 1,
  anchor: "next-turn",
});

const rounds = (remaining) => Object.freeze({ mode: "rounds", remaining });
const manual = Object.freeze({ mode: "manual" });
const concentration = Object.freeze({ mode: "concentration" });
// The damage types of damageDefensesCore.js DAMAGE_TYPES (not imported: the spell catalog stays free of the class
// feature core); test/spellPassiveBenefits.test.js checks they match.
export const ALL_DAMAGE_TYPES = Object.freeze([
  "acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
  "piercing", "poison", "psychic", "radiant", "slashing", "thunder",
]);

export const SUPPLEMENT_TRACKING = Object.freeze({
  "xanathar-cerimonia": Object.freeze({ trackable: true, defaultTurns: 14400 }),
  "xanathar-fortezza-possente": Object.freeze({ trackable: true, defaultTurns: 100800 }),
  "xanathar-gabbia-dellanima": Object.freeze({ trackable: true, defaultTurns: 4800 }),
  "xanathar-morsa-del-gelo": Object.freeze({ trackable: true, defaultTurns: 1 }),
  "xanathar-parola-del-potere-dolore": Object.freeze({ trackable: true, defaultTurns: 1 }),
  "xanathar-pirotecnica": Object.freeze({ trackable: true, defaultTurns: 1 }),
  "xanathar-scossa-sinaptica": Object.freeze({ trackable: true, defaultTurns: 10 }),
  // Instantaneous, but its difficult terrain stays until cleared (lotto L3).
  "xanathar-scossa-tellurica": Object.freeze({ trackable: true, defaultTurns: 10 }),
  // Until dispelled: the mud's zone stays until the GM takes it off (CAP-TERRAIN).
  "xanathar-trasmutare-roccia": Object.freeze({ trackable: true, defaultTurns: 14400 }),
  // Instantaneous, but its pillars stand until destroyed: their pill stays until the GM takes it off (CAP-STRUCTURE, D8).
  "xanathar-ossa-della-terra": Object.freeze({ trackable: true, defaultTurns: 14400 }),
  "xanathar-urlo-psichico": Object.freeze({ trackable: true, defaultTurns: 1 }),
});

export const SUPPLEMENT_AUTOMATION = Object.freeze({
  "xanathar-charme-sui-mostri": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Affascinato"]),
  }),
  "xanathar-drago-illusorio": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Spaventato"]),
    targetMode: "area",
    conditionOptions: Object.freeze({
      Spaventato: Object.freeze({
        expiry: rounds(10),
        parentEffectId: "",
        saveReminder: Object.freeze({
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "TS solo senza linea di vista sull'illusione; se supera, termina l'effetto.",
        }),
      }),
    }),
  }),
  "xanathar-incuti-paura": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Spaventato"]),
    conditionOptions: Object.freeze({
      Spaventato: Object.freeze({
        // Who shakes it off keeps no pill of the spell, as for Hold Person; the others stay frightened.
        parentRemoval: "target",
        saveReminder: Object.freeze({
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          success: "remove-effect",
          label: "Se supera il TS, termina Spaventato su di sé.",
        }),
      }),
    }),
  }),
  "xanathar-muro-di-luce": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Accecato"]),
    targetMode: "area",
    conditionOptions: Object.freeze({
      Accecato: Object.freeze({
        expiry: rounds(10),
        parentEffectId: "",
        manualRemoval: true,
        saveReminder: Object.freeze({
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Accecato su di sé.",
        }),
      }),
    }),
  }),
  "xanathar-prigione-mentale": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Trattenuto"]),
  }),
  "xanathar-sfera-acquea": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Trattenuto"]),
    targetMode: "area",
    conditionOptions: Object.freeze({
      Trattenuto: Object.freeze({
        effectId: "watery-sphere-restrained",
        // CAP-CARRIAGE: four Medium or smaller, or one Large; a Huge or larger is not held (zoneCarriageCore.js). Those that
        // make the save, and the Huge, leave it; one that falls out lands within 1.5 m (zoneEjectionCore.js, SA-D1, SA-D2).
        mechanics: Object.freeze({
          carriage: Object.freeze({ capacity: 4, largeUnits: 4, exitOnSave: true, fallWithinSquares: 1 }),
          // H-3, H-4: let go, it comes down to the ground; only the one that leaves with its save falls (zoneLandingCore.js).
          landing: Object.freeze({ fall: "on-exit" }),
        }),
        effectDetail: "La sfera trattiene il bersaglio, immerso nell'acqua, e lo porta con sé. Alla fine di ogni suo turno ripete il TS su Forza e, se lo supera, ne esce. Sta alla quota della sfera, fino a 3 m da terra («Imposta quota…» sulla sfera).",
        summaryParts: Object.freeze([
          Object.freeze({ id: "watery-sphere-escape-save", label: "TS For a fine turno" }),
        ]),
        saveReminder: Object.freeze({
          ability: "str",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, esce dalla sfera e termina Trattenuto.",
        }),
      }),
    }),
  }),
  // As for Sleep: the sleeper wakes if it takes damage or someone shakes it awake (removed by hand), on that creature only.
  "xanathar-sonnellino": Object.freeze({
    mode: "automatic",
    conditions: Object.freeze(["Privo di sensi"]),
    conditionOptions: Object.freeze({
      "Privo di sensi": Object.freeze({
        manualRemoval: true,
        endsParentOnRemoval: true,
        mechanics: Object.freeze({ endsOnDamage: true }),
      }),
    }),
  }),
  "xanathar-urlo-psichico": Object.freeze({
    mode: "confirm",
    conditions: Object.freeze(["Stordito"]),
    conditionOptions: Object.freeze({
      Stordito: Object.freeze({
        expiry: manual,
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: Object.freeze({
          ability: "int",
          timing: "turn-end",
          dcSource: "source-spell",
          success: "remove-effect",
          label: "Se supera il TS, termina Urlo Psichico su di sé.",
        }),
      }),
    }),
  }),
  "tasha-sogno-del-velo-celeste": Object.freeze({
    mode: "automatic",
    conditions: Object.freeze(["Privo di sensi"]),
  }),
});

export const SUPPLEMENT_SAVE_AUTOMATION = Object.freeze({
  "xanathar-prigione-mentale": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Trattenuto",
      expiry: concentration,
    })]),
  }),
  "xanathar-drago-illusorio": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Spaventato",
      expiry: rounds(10),
      options: Object.freeze({ parentEffectId: "" }),
      saveReminder: Object.freeze({
        ability: "wis",
        timing: "turn-end",
        dcSource: "source-spell",
        label: "TS solo senza linea di vista sull'illusione; se supera, termina l'effetto.",
      }),
    })]),
  }),
  "xanathar-muro-di-luce": Object.freeze({
    // La spell persistente appartiene alla zona/caster. I bersagli mantengono
    // solo Accecato; la pill "Muro di Luce" viene gestita dalla membership
    // geometrica della zona e segue ingressi/uscite in tempo reale.
    trackOutcomes: Object.freeze([]),
    failed: Object.freeze([Object.freeze({
      condition: "Accecato",
      expiry: rounds(10),
      options: Object.freeze({ parentEffectId: "" }),
      manualRemoval: true,
      saveReminder: Object.freeze({
        ability: "con",
        timing: "turn-end",
        dcSource: "source-spell",
        label: "Se supera il TS, termina Accecato su di sé.",
      }),
    })]),
  }),
  "xanathar-sfera-acquea": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Trattenuto",
      effectId: "watery-sphere-restrained",
      // CAP-CARRIAGE: four Medium or smaller, or one Large; a Huge or larger is not held (zoneCarriageCore.js). Those that
      // make the save, and the Huge, leave it; one that falls out lands within 1.5 m (zoneEjectionCore.js, SA-D1, SA-D2).
      mechanics: Object.freeze({
        carriage: Object.freeze({ capacity: 4, largeUnits: 4, exitOnSave: true, fallWithinSquares: 1 }),
        // H-3, H-4: let go, it comes down to the ground; only the one that leaves with its save falls (zoneLandingCore.js).
        landing: Object.freeze({ fall: "on-exit" }),
      }),
      effectDetail: "La sfera trattiene il bersaglio, immerso nell'acqua, e lo porta con sé. Alla fine di ogni suo turno ripete il TS su Forza e, se lo supera, ne esce. Sta alla quota della sfera, fino a 3 m da terra («Imposta quota…» sulla sfera).",
      summaryParts: Object.freeze([
        Object.freeze({ id: "watery-sphere-escape-save", label: "TS For a fine turno" }),
      ]),
      expiry: concentration,
      saveReminder: Object.freeze({
        ability: "str",
        timing: "turn-end",
        dcSource: "source-spell",
        label: "Se supera il TS, esce dalla sfera e termina Trattenuto.",
      }),
      manualRemoval: true,
      endsParentOnRemoval: true,
      parentRemoval: "target",
      parentEndCondition: Object.freeze({
        condition: "Prono",
        expiry: manual,
      }),
    })]),
  }),
  "xanathar-urlo-psichico": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Stordito",
      expiry: manual,
      saveReminder: Object.freeze({
        ability: "int",
        timing: "turn-end",
        dcSource: "source-spell",
        success: "remove-effect",
        label: "Se supera il TS, termina Urlo Psichico su di sé.",
      }),
      manualRemoval: true,
      endsParentOnRemoval: true,
      parentRemoval: "target",
    })]),
  }),
  "xanathar-stretta-della-terra-di-maximilian": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Trattenuto",
      effectId: "maximilian-earth-grasp-restrained",
      effectDetail: "La mano di terra trattiene il bersaglio. Può usare un'azione per effettuare una prova di Forza contro la CD dell'incantesimo e liberarsi.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "maximilian-escape-action", label: "Azione: prova For" }),
      ]),
      expiry: concentration,
      manualRemoval: true,
    })]),
  }),
  "tasha-scheggia-della-mente": Object.freeze({
    trackOutcomes: Object.freeze(["passed", "failed"]),
  }),
  "xanathar-immolazione": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "In fiamme · 4d6 a fine turno",
      effectId: "immolation-burning",
      effectKind: "debuff",
      effectDetail: "A fine turno ripete il TS Destrezza: 4d6 fuoco se fallisce, fine dell'incantesimo se supera.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "immolation-fire-damage", label: "4d6 fuoco/fine turno" }),
      ]),
      expiry: concentration,
      saveReminder: Object.freeze({
        ability: "dex",
        timing: "turn-end",
        dcSource: "source-spell",
        success: "remove-effect",
        damage: Object.freeze({
          dice: "4d6",
          type: "fuoco",
          onSave: "none",
        }),
        label: "4d6 fuoco se fallisce; se supera, termina l'incantesimo.",
      }),
      manualRemoval: true,
      endsParentOnRemoval: true,
    })]),
  }),
});

// CAP-REACTION (Xanathar 2014): taking damage of one of its five types, the caster may use its reaction to be
// immune to that type, the triggering damage included; the resistances end, the immunity lasts until the end of its
// next turn and the spell ends with it. One action per type: one click from the pill's ⚡.
const primordialWardImmunity = (type, label) => Object.freeze({
  id: `primordial-ward-immunity-${type}`,
  label: `Immunità: ${label}`,
  buttonLabel: `Immunità: ${label}`,
  detail: `Reazione, quando subisce danni da ${label}: immunità a quel tipo, anche contro il danno che l'ha innescata, fino alla fine del suo prossimo turno; le resistenze finiscono e l'incantesimo termina con l'immunità.`,
  subjectMode: "caster",
  showInOverview: true,
  repeatableThisTurn: true,
  spendsReaction: true,
  consumesEffectIds: Object.freeze(["elemental-resistances"]),
  effects: Object.freeze([Object.freeze({
    id: `primordial-ward-immunity-${type}`,
    kind: "buff",
    label: `Imm. ${label}`,
    detail: `Immune ai danni da ${label} fino alla fine del prossimo turno del caster; poi Interdizione primordiale termina.`,
    summaryParts: Object.freeze([
      Object.freeze({ id: `primordial-ward-immunity-${type}`, label: `Imm. ${label}` }),
    ]),
    mechanics: Object.freeze({ damageDefenses: Object.freeze({ immunities: Object.freeze([type]) }) }),
    endsParentOnRemoval: true,
    // Lot L17 (SP-4): the spell ends with the immunity, removed by hand or run out at the end of the next turn.
    endsParentOnExpiry: true,
    expiry: nextTurn("turn-end"),
  })]),
});

export const SUPPLEMENT_ACTIVE_ACTIONS = Object.freeze({
  "xanathar-interdizione-primordiale": Object.freeze([
    primordialWardImmunity("acid", "acido"),
    primordialWardImmunity("cold", "freddo"),
    primordialWardImmunity("fire", "fuoco"),
    primordialWardImmunity("lightning", "fulmine"),
    primordialWardImmunity("thunder", "tuono"),
  ]),
  "tasha-sudario-spirituale": Object.freeze([Object.freeze({
    id: "spirit-shroud-mark-hit",
    label: "Segna bersaglio colpito",
    buttonLabel: "Segna bersaglio colpito",
    detail: "Comando GM: dopo un attacco che ha beneficiato del bonus damage di Sudario Spirituale, registra il divieto RAW di recuperare PF fino all'inizio del prossimo turno del caster. Il bonus damage e l'enforcement della guarigione restano manuali al tavolo.",
    subjectMode: "selected",
    maxTargets: 1,
    rejectActiveEffectIds: Object.freeze(["spirit-shroud-anti-healing"]),
    showInOverview: true,
    economy: "Comando GM",
    effects: Object.freeze([Object.freeze({
      id: "spirit-shroud-anti-healing",
      kind: "debuff",
      label: "No recupero PF",
      detail: "Il bersaglio non può recuperare punti ferita fino all'inizio del prossimo turno del caster; il marker ricorda il divieto RAW, ma il gate globale della guarigione resta manuale.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "spirit-shroud-anti-healing", label: "No recupero PF" }),
      ]),
      expiry: Object.freeze({
        mode: "turn-start",
        actor: "source",
        remaining: 1,
        anchor: "next-turn",
      }),
    })]),
  })]),
  "xanathar-frecce-infuocate": Object.freeze([Object.freeze({
    id: "flame-arrows-consume",
    label: "Consuma munizione",
    buttonLabel: "Consuma munizione",
    detail: "Dopo aver effettuato l'attacco, consuma una munizione infuocata. Il tiro per colpire e il danno restano risolti manualmente al tavolo.",
    subjectMode: "none",
    availableAfterCast: true,
    repeatableThisTurn: true,
    showInOverview: true,
    resource: Object.freeze({
      key: "ammunition",
      consume: 1,
      endSpellAtZero: true,
      endConcentrationAtZero: true,
    }),
  })]),
  "xanathar-collera-della-natura": Object.freeze([
    Object.freeze({
      id: "wrath-of-nature-vines-failed",
      label: "Liane: TS fallito",
      buttonLabel: "Liane: Trattenuto",
      detail: "Dopo il TS Forza fallito, applica Trattenuto alla creatura a terra scelta nella zona.",
      emptySelectionTitle: "Seleziona la creatura che ha fallito il TS delle liane.",
      tooManySelectionTitle: "Le liane possono trattenere una sola creatura per attivazione.",
      subjectMode: "selected",
      maxTargets: 1,
      rememberTargets: true,
      effects: Object.freeze([Object.freeze({
        id: "wrath-of-nature-vines-restrained",
        kind: "debuff",
        label: "Trattenuto",
        detail: "Può usare un'azione per effettuare una prova di Forza (Atletica) contro la CD dell'incantesimo e liberarsi.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "wrath-of-nature-escape-action", label: "Azione: prova For" }),
        ]),
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
      })]),
    }),
    Object.freeze({
      id: "wrath-of-nature-rocks-failed",
      label: "Rocce: colpito e TS fallito",
      buttonLabel: "Rocce: Prono",
      detail: "Dopo l'attacco con incantesimo a distanza colpito, infliggi 3d8 contundenti non magici; se fallisce anche il TS Forza, applica Prono.",
      emptySelectionTitle: "Seleziona la creatura colpita che ha fallito il TS delle rocce.",
      tooManySelectionTitle: "Le rocce possono rendere Prona una sola creatura per attivazione.",
      subjectMode: "selected",
      maxTargets: 1,
      effects: Object.freeze([Object.freeze({
        id: "wrath-of-nature-rocks-prone",
        kind: "debuff",
        label: "Prono",
        detail: "Caduto Prono dopo l'attacco delle rocce.",
        parentEffectId: "",
        manualRemoval: true,
      })]),
    }),
  ]),
  "xanathar-controllare-venti": Object.freeze([
    Object.freeze({
      id: "control-winds-gusts",
      label: "Passa a Folate",
      buttonLabel: "Folate",
      detail: "Usa l'azione per attivare Folate / Vento moderato o forte: svantaggio agli attacchi con armi a distanza / Vento forte: movimento controvento a costo raddoppiato.",
      subjectMode: "caster",
      economy: "action",
      availableAfterCast: true,
      turnStartPrompt: true,
      showInOverview: true,
      zoneRuleChoice: "gusts",
      effects: Object.freeze([]),
    }),
    Object.freeze({
      id: "control-winds-downdraft",
      label: "Passa a Corrente Discendente",
      buttonLabel: "Discendente",
      detail: "Usa l'azione per attivare Corrente Discendente / Svantaggio agli attacchi con armi a distanza / TS Forza alle creature in volo entrando o a inizio turno.",
      subjectMode: "caster",
      economy: "action",
      availableAfterCast: true,
      turnStartPrompt: true,
      showInOverview: true,
      zoneRuleChoice: "downdraft",
      effects: Object.freeze([]),
    }),
    Object.freeze({
      id: "control-winds-updraft",
      label: "Passa a Corrente Ascendente",
      buttonLabel: "Ascendente",
      detail: "Usa l'azione per attivare Corrente Ascendente / Danni da caduta dimezzati / Salti in alto fino a 3 m aggiuntivi.",
      subjectMode: "caster",
      economy: "action",
      availableAfterCast: true,
      turnStartPrompt: true,
      showInOverview: true,
      zoneRuleChoice: "updraft",
      effects: Object.freeze([]),
    }),
    Object.freeze({
      id: "control-winds-pause",
      label: "Interrompi temporaneamente",
      buttonLabel: "Sospendi venti",
      detail: "Usa l'azione per interrompere temporaneamente l'effetto dei venti / Mantieni la concentrazione / Riavvia l'effetto in un turno successivo.",
      subjectMode: "caster",
      economy: "action",
      availableAfterCast: true,
      turnStartPrompt: true,
      showInOverview: true,
      zoneRuleChoice: "paused",
      effects: Object.freeze([]),
    }),
  ]),
  "xanathar-colpo-dello-zefiro": Object.freeze([Object.freeze({
    id: "zephyr-strike-attack",
    label: "Colpo dello Zefiro",
    buttonLabel: "Usa colpo",
    detail: "Consuma il vantaggio e il +1d8 forza; applica +9 m alla velocità base sul terreno fino alla fine del turno.",
    subjectMode: "caster",
    consumesEffectIds: Object.freeze(["zephyr-strike"]),
    effects: Object.freeze([Object.freeze({
      id: "zephyr-strike-speed",
      kind: "buff",
      label: "Velocità base +9 m",
      detail: "La velocità base sul terreno aumenta di 9 metri fino alla fine del turno.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "zephyr-strike-speed", label: "Vel +9 m" }),
      ]),
      expiry: Object.freeze({ mode: "turn-end", actor: "source", remaining: 1 }),
      mechanics: Object.freeze({
        movement: Object.freeze({
          addMeters: 9,
          appliesTo: Object.freeze(["walk"]),
          label: "Colpo dello Zefiro (+9 m)",
        }),
      }),
    })]),
  })]),
});

export const SUPPLEMENT_EXPIRY = Object.freeze({
  "xanathar-trasmutare-roccia": Object.freeze({ mode: "manual" }),
  "xanathar-ossa-della-terra": manual,
  "xanathar-morsa-del-gelo": nextTurn("turn-end", "target"),
  "xanathar-parola-del-potere-dolore": manual,
  "xanathar-urlo-psichico": manual,
  "xanathar-scossa-tellurica": manual,
});

const SKILL_EMPOWERMENT_OPTIONS = Object.freeze([
  Object.freeze({ id: "acrobazia", label: "Acrobazia" }),
  Object.freeze({ id: "addestrare-animali", label: "Addestrare Animali" }),
  Object.freeze({ id: "arcano", label: "Arcano" }),
  Object.freeze({ id: "atletica", label: "Atletica" }),
  Object.freeze({ id: "furtivita", label: "Furtività" }),
  Object.freeze({ id: "indagare", label: "Indagare" }),
  Object.freeze({ id: "inganno", label: "Inganno" }),
  Object.freeze({ id: "intimidire", label: "Intimidire" }),
  Object.freeze({ id: "intrattenere", label: "Intrattenere" }),
  Object.freeze({ id: "intuizione", label: "Intuizione" }),
  Object.freeze({ id: "medicina", label: "Medicina" }),
  Object.freeze({ id: "natura", label: "Natura" }),
  Object.freeze({ id: "percezione", label: "Percezione" }),
  Object.freeze({ id: "persuasione", label: "Persuasione" }),
  Object.freeze({ id: "rapidita-di-mano", label: "Rapidità di Mano" }),
  Object.freeze({ id: "religione", label: "Religione" }),
  Object.freeze({ id: "sopravvivenza", label: "Sopravvivenza" }),
  Object.freeze({ id: "storia", label: "Storia" }),
]);

export const SUPPLEMENT_EFFECTS = Object.freeze({
  // Immune to every damage type, applied to damage (damageDefensesCore.js: the PC attack and boss consoles); the mini
  // pill keeps the id the defenses derive for "all", so it shows once.
  "xanathar-invulnerabilita": Object.freeze([Object.freeze({
    id: "invulnerability-immunity",
    kind: "buff",
    label: "Immune a tutti i danni",
    detail: "Immunità a tutti i danni finché l'incantesimo dura.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "damage-defense-immunity-all", label: "Imm. tutti i danni" }),
    ]),
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({ immunities: ALL_DAMAGE_TYPES }),
    }),
  })]),
  "xanathar-prigione-mentale": Object.freeze([Object.freeze({
    id: "mental-prison-link",
    kind: "debuff",
    label: "Isolamento illusorio",
    detail: "Il bersaglio non può vedere né sentire nulla oltre l'illusione. Se viene mosso fuori, attacca in mischia attraverso l'illusione o vi protende una parte del corpo, subisce 10d10 psichici e l'incantesimo termina.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "mental-prison-senses", label: "Non vede/sente oltre l'illusione" }),
      Object.freeze({ id: "mental-prison-break", label: "Attraversamento: 10d10 e fine" }),
    ]),
    manualRemoval: true,
    endsParentOnRemoval: true,
    parentRemoval: "spell",
  })]),
  "xanathar-aculeo-mentale": Object.freeze([Object.freeze({
    id: "location-known",
    kind: "debuff",
    label: "Localizzato · invis. inefficace",
    detail: "Il caster conosce la posizione del bersaglio, che non può nascondersi e non beneficia dell'invisibilità contro di lui.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "mind-spike-location", label: "Localizzato" }),
      Object.freeze({ id: "mind-spike-no-hiding", label: "No nascondersi" }),
      Object.freeze({ id: "mind-spike-no-invisibility", label: "No invis." }),
    ]),
  })]),
  "xanathar-arma-sacra": Object.freeze([Object.freeze({
    id: "holy-weapon",
    kind: "buff",
    mechanics: Object.freeze({
      weaponBecomesMagical: true,
      damageBonus: Object.freeze({ dice: "2d8", type: "radiosi" }),
    }),
    label: "Arma magica · +2d8 radiosi",
    detail: "L'arma diventa magica e infligge 2d8 danni radiosi extra.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "holy-weapon-magical", label: "Arma magica" }),
      Object.freeze({ id: "holy-weapon-radiant-damage", label: "+2d8 radiosi" }),
    ]),
  })]),
  "xanathar-colpo-dello-zefiro": Object.freeze([
    Object.freeze({
      id: "no-opportunity-attacks",
      kind: "buff",
      label: "Movimento: no AdO",
      detail: "Il movimento del caster non provoca attacchi di opportunità.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "zephyr-no-opportunity-attacks", label: "Movimento: no AdO" }),
      ]),
    }),
    Object.freeze({
      id: "zephyr-strike",
      kind: "buff",
      label: "1 attacco: vant. · +1d8 forza",
      detail: "Una volta dispone di vantaggio a un attacco con arma e infligge 1d8 danni da forza extra se colpisce.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "zephyr-strike-attack-advantage", label: "1 attacco: vant." }),
        Object.freeze({ id: "zephyr-strike-force-damage", label: "+1d8 forza" }),
      ]),
      manualRemoval: true,
    }),
  ]),
  "xanathar-debilitazione": Object.freeze([Object.freeze({
    id: "enervation-link",
    kind: "debuff",
    label: "Debilitazione: danni e cura",
    detail: "Il caster può ripetere i danni necrotici e recupera metà dei danni inflitti.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "enervation-repeat-damage", label: "Azione: ripeti danni" }),
      Object.freeze({ id: "enervation-heal-half", label: "Cura metà danni" }),
    ]),
    manualRemoval: true,
    endsParentOnRemoval: true,
    parentRemoval: "spell",
  })]),
  "xanathar-immolazione": Object.freeze([Object.freeze({
    id: "immolation-burning",
    kind: "debuff",
    label: "In fiamme · 4d6 a fine turno",
    detail: "A fine turno ripete il TS Destrezza: 4d6 fuoco se fallisce, fine dell'incantesimo se supera.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "immolation-end-turn-save", label: "TS Des fine turno" }),
      Object.freeze({ id: "immolation-fire-damage", label: "4d6 fuoco" }),
    ]),
    saveReminder: Object.freeze({
      ability: "dex",
      timing: "turn-end",
      dcSource: "source-spell",
      success: "remove-effect",
      damage: Object.freeze({
        dice: "4d6",
        type: "fuoco",
        onSave: "none",
      }),
      label: "4d6 fuoco se fallisce; se supera, termina l'incantesimo.",
    }),
    manualRemoval: true,
    endsParentOnRemoval: true,
  })]),
  "xanathar-interdizione-primordiale": Object.freeze([Object.freeze({
    id: "elemental-resistances",
    kind: "buff",
    label: "Res. acido/freddo/fulmine/fuoco/tuono",
    detail: "Resistenza ai cinque tipi di danno elementale finché non viene attivata l'immunità con una reazione.",
    summaryParts: Object.freeze([
      ...["acid", "cold", "fire", "lightning", "thunder"].map((type) => Object.freeze({
        id: `damage-defense-resistance-${type}`,
        label: `Res. ${{ acid: "acido", cold: "freddo", fire: "fuoco", lightning: "fulmine", thunder: "tuono" }[type]}`,
      })),
      Object.freeze({ id: "elemental-resistances-reaction-immunity", label: "Reaz.: Imm. tipo" }),
    ]),
    // CAP-REACTION: real resistances, read by the attack consoles.
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({ resistances: Object.freeze(["acid", "cold", "fire", "lightning", "thunder"]) }),
    }),
  })]),
  "xanathar-investitura-del-ghiaccio": Object.freeze([Object.freeze({
    id: "ice-investiture",
    kind: "buff",
    label: "Imm. freddo · Res. fuoco · aura ghiaccio",
    detail: "Immunità al freddo, resistenza al fuoco e terreno difficile ghiacciato attorno al caster.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "damage-defense-immunity-cold", label: "Imm. freddo" }),
      Object.freeze({ id: "damage-defense-resistance-fire", label: "Res. fuoco" }),
      Object.freeze({ id: "ice-investiture-difficult-terrain-aura", label: "Terreno diff. aura" }),
    ]),
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({
        immunities: Object.freeze(["cold"]),
        resistances: Object.freeze(["fire"]),
      }),
    }),
  })]),
  "xanathar-investitura-del-vento": Object.freeze([Object.freeze({
    id: "wind-investiture",
    kind: "buff",
    label: "Volo · attacchi distanza svant.",
    detail: "Velocità di volare e svantaggio agli attacchi con arma a distanza contro il caster.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "wind-investiture-flight", label: "Volo 18 m" }),
      Object.freeze({ id: "wind-investiture-ranged-disadvantage", label: "Svant. att. distanza" }),
    ]),
    mechanics: Object.freeze({
      movement: Object.freeze({
        modes: Object.freeze({
          fly: Object.freeze({ grantMeters: 18 }),
        }),
        label: "Investitura del Vento: volo 18 m",
      }),
    }),
  })]),
  "xanathar-investitura-della-fiamma": Object.freeze([Object.freeze({
    id: "flame-investiture",
    kind: "buff",
    label: "Imm. fuoco · Res. freddo",
    detail: "L'incantatore è immune ai danni da fuoco e possiede resistenza ai danni da freddo.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "damage-defense-immunity-fire", label: "Imm. fuoco" }),
      Object.freeze({ id: "damage-defense-resistance-cold", label: "Res. freddo" }),
    ]),
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({
        immunities: Object.freeze(["fire"]),
        resistances: Object.freeze(["cold"]),
      }),
    }),
  })]),
  "xanathar-investitura-della-pietra": Object.freeze([Object.freeze({
    id: "stone-investiture",
    kind: "buff",
    label: "Res. armi non magiche · passo nella roccia",
    detail: "Resistenza ai danni fisici da attacchi non magici e movimento attraverso terra e pietra.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "stone-investiture-weapon-resistance", label: "Res. armi non magiche" }),
      Object.freeze({ id: "stone-investiture-rock-walk", label: "Passo nella roccia" }),
    ]),
  })]),
  "xanathar-legame-con-le-bestie": Object.freeze([Object.freeze({
    id: "beast-attack-advantage",
    kind: "buff",
    label: "Bestia: vant. attacchi vicino al caster",
    detail: "La bestia dispone di vantaggio contro creature entro 1,5 metri dal caster.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "beast-attack-advantage-near-caster", label: "Bestia: vant. att. entro 1,5 m" }),
    ]),
  })]),
  "xanathar-morsa-del-gelo": Object.freeze([Object.freeze({
    id: "next-weapon-attack-disadvantage",
    kind: "debuff",
    label: "Prossimo attacco con arma: svant.",
    detail: "Svantaggio al prossimo attacco con arma prima della fine del turno successivo del bersaglio.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "frost-morsel-next-weapon-attack", label: "Pross. attacco arma: svant." }),
    ]),
    manualRemoval: true,
    endsParentOnRemoval: true,
    expiry: nextTurn("turn-end", "target"),
  })]),
  "xanathar-nemici-in-abbondanza": Object.freeze([Object.freeze({
    id: "cannot-distinguish-allies",
    kind: "debuff",
    label: "Tutti considerati nemici",
    detail: "Il bersaglio non distingue alleati e nemici; può ripetere il TS ogni volta che subisce danni.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "enemies-abound-hostile-targets", label: "Tutti nemici" }),
    ]),
    saveReminder: Object.freeze({
      ability: "int",
      timing: "damage",
      dcSource: "source-spell",
      success: "remove-effect",
      label: "Se supera il TS, termina l'effetto su di sé.",
    }),
    endsParentOnRemoval: true,
    parentRemoval: "spell",
  })]),
  "xanathar-ombra-di-moil": Object.freeze([Object.freeze({
    id: "shadow-of-moil",
    kind: "buff",
    label: "Oscurato · Res. radiosi · ritorsione",
    detail: "Il caster è pesantemente oscurato, resiste ai radiosi e danneggia chi lo colpisce da entro 3 metri, anche a distanza.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "shadow-of-moil-obscured", label: "Oscurato" }),
      Object.freeze({ id: "damage-defense-resistance-radiant", label: "Res. radiosi" }),
      Object.freeze({ id: "shadow-of-moil-melee-retaliation", label: "Ritorsione entro 3 m" }),
    ]),
    // CAP-REACTION: a real resistance; an attacker within 3 m that hits takes 2d8 necrotic (offered by the consoles).
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({ resistances: Object.freeze(["radiant"]) }),
      retaliation: Object.freeze({ dice: "2d8", type: "necrotic", meleeOnly: false, reachMeters: 3, label: "Ombra di Moil" }),
    }),
  })]),
  "xanathar-parola-del-potere-dolore": Object.freeze([Object.freeze({
    id: "power-word-pain",
    kind: "debuff",
    label: "Vel. max 3m · svantaggi · rischio incantesimi",
    detail: "Velocità massima 3 metri, svantaggio ad attacchi, prove e TS non-Cos; TS Cos per lanciare incantesimi. TS Cos a fine turno per terminare.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "power-word-pain-speed-limit", label: "Vel max 3m" }),
      Object.freeze({ id: "power-word-pain-penalties", label: "Att/prove/TS −" }),
    ]),
    mechanics: Object.freeze({
      movement: Object.freeze({
        maximumMeters: 3,
        label: "Parola del Potere Dolore (max 3m)",
      }),
    }),
    saveReminder: Object.freeze({
      ability: "con",
      timing: "turn-end",
      dcSource: "source-spell",
      success: "remove-effect",
      label: "Se supera il TS, termina Parola del Potere Dolore.",
    }),
    manualRemoval: true,
    endsParentOnRemoval: true,
    expiry: manual,
  })]),
  "xanathar-scossa-sinaptica": Object.freeze([Object.freeze({
    id: "synaptic-static-penalty",
    kind: "debuff",
    label: "-1d6 Att/prove/TS concentrazione",
    detail: "Sottrae 1d6 ad attacchi, prove e TS Costituzione per mantenere concentrazione; TS Int a fine turno per terminare.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "synaptic-attack-penalty", label: "Att −1d6" }),
      Object.freeze({ id: "synaptic-check-penalty", label: "Prove −1d6" }),
      Object.freeze({ id: "synaptic-concentration-save-penalty", label: "TS concentrazione −1d6" }),
    ]),
    saveReminder: Object.freeze({
      ability: "int",
      timing: "turn-end",
      dcSource: "source-spell",
      success: "remove-effect",
      label: "Se supera il TS, termina la penalità.",
    }),
    manualRemoval: true,
    endsParentOnRemoval: true,
    expiry: rounds(10),
  })]),
  // Dragon's Breath (CAP-ORIGIN, lotto O3): its pill comes from the type chosen at the cast (SPELL_EFFECT_CHOICES in
  // spells-srd.js), which the creature touched breathes in its attack console (spellGrantedActionsCore.js).
  "xanathar-trasformazione-di-tenser": Object.freeze([Object.freeze({
    id: "tensers-transformation",
    kind: "buff",
    label: "Tenser: 50 PFt · vant. · +2d12 forza",
    detail: "Conferisce 50 PF temporanei, vantaggio agli attacchi con armi, danni da forza extra e competenze marziali.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "tensers-temporary-hit-points", label: "50 PF temp." }),
      Object.freeze({ id: "tensers-weapon-attack-advantage", label: "Vant. att. armi" }),
      Object.freeze({ id: "tensers-force-damage", label: "+2d12 forza" }),
      Object.freeze({ id: "tensers-martial-proficiency", label: "Comp. marziali" }),
    ]),
  })]),
  "xanathar-vincolo-della-terra": Object.freeze([Object.freeze({
    id: "flying-speed-zero",
    kind: "debuff",
    label: "Velocità di volare: 0",
    detail: "La velocità di volare del bersaglio è ridotta a 0.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "earthbind-flying-speed-zero", label: "Vel volo 0" }),
    ]),
    mechanics: Object.freeze({
      movement: Object.freeze({
        modes: Object.freeze({
          fly: Object.freeze({ maximumMeters: 0 }),
        }),
        label: "Vincolo della Terra: volo 0",
      }),
    }),
  })]),
  "tasha-fortezza-della-mente": Object.freeze([Object.freeze({
    id: "intellect-fortress",
    kind: "buff",
    label: "Res. psichici · vant. TS Int/Sag/Car",
    detail: "Resistenza ai danni psichici e vantaggio ai tiri salvezza su Intelligenza, Saggezza e Carisma.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "damage-defense-resistance-psychic", label: "Res. psichici" }),
      Object.freeze({ id: "intellect-fortress-mental-save-advantage", label: "Vant. TS Int/Sag/Car" }),
    ]),
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({ resistances: Object.freeze(["psychic"]) }),
    }),
  })]),
  "tasha-miscela-caustica-di-tasha": Object.freeze([Object.freeze({
    id: "caustic-acid",
    kind: "debuff",
    label: "Acido a inizio turno",
    detail: "Subisce danni da acido all'inizio di ogni suo turno: 2d4, più 2d4 per ogni slot oltre il 1°. Con un'azione una creatura toglie l'acido da sé o da un'altra.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "caustic-acid-remove-action", label: "Azione: rimuovi" }),
    ]),
    manualRemoval: true,
    saveReminder: Object.freeze({
      timing: "turn-start",
      mode: "manual-damage",
      damage: Object.freeze({
        dice: "2d4",
        type: "acido",
        baseSlot: 1,
        additionalPerSlotAbove: 2,
      }),
      label: "Subisce danni da acido all'inizio di ogni proprio turno.",
    }),
  })]),
});

export const SUPPLEMENT_SUMMARY_DEFINITIONS = Object.freeze({
  "xanathar-lama-dombra": Object.freeze({
    id: "xanathar-lama-dombra-damage",
    summaryParts: Object.freeze([
      Object.freeze({
        id: "xanathar-lama-dombra-psychic-damage",
        label: "2d8 psichici",
      }),
    ]),
    mechanics: Object.freeze({
      deriveLabel: true,
      damageBonus: Object.freeze({
        total: true,
        dice: Object.freeze({
          count: Object.freeze({
            base: 2,
            baseSlot: 2,
            firstIncrementAt: 3,
            perSlotAbove: 1,
            step: 2,
            max: 5,
          }),
          sides: 8,
        }),
        type: "psichici",
      }),
    }),
  }),
});

export const SUPPLEMENT_EFFECT_CHOICES = Object.freeze({
  "xanathar-abilita-potenziata": Object.freeze(
    SKILL_EMPOWERMENT_OPTIONS.map(({ id, label }) => Object.freeze({
      id,
      label,
      effects: Object.freeze([Object.freeze({
        id: `chosen-skill-expertise-${id}`,
        kind: "buff",
        label: `Maestria: ${label}`,
        detail: `Raddoppia il bonus di competenza nelle prove di ${label}.`,
        summaryParts: Object.freeze([
          Object.freeze({ id: `chosen-skill-expertise-summary-${id}`, label: `Maestria: ${label}` }),
        ]),
      })]),
    })),
  ),
  "xanathar-anatema-elementale": Object.freeze(
    ["acido", "freddo", "fulmine", "fuoco", "tuono"].map((type) => Object.freeze({
      id: type,
      label: `Anatema: ${type}`,
      effects: Object.freeze([Object.freeze({
        id: `elemental-bane-${type}`,
        kind: "debuff",
        label: `Niente res. ${type} · +2d6/turno`,
        detail: `Perde la resistenza ai danni da ${type}; la prima volta in ogni turno in cui li subisce, riceve 2d6 danni extra.`,
        summaryParts: Object.freeze([
          Object.freeze({ id: `elemental-bane-resistance-${type}`, label: `No res. ${type}` }),
          Object.freeze({ id: "elemental-bane-damage", label: "+2d6/turno" }),
        ]),
      })]),
    }))
  ),
  "xanathar-cerimonia": Object.freeze([
    Object.freeze({
      id: "dedication",
      label: "Dedizione · 24 ore",
      defaultTurns: 14400,
      effects: Object.freeze([Object.freeze({
        id: "saving-throw-bonus",
        kind: "buff",
        label: "+1d4 TS",
        detail: "Aggiunge 1d4 ai tiri salvezza per 24 ore.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "ceremony-saving-throw-bonus", label: "TS +1d4" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "coming-of-age",
      label: "Età adulta · 24 ore",
      defaultTurns: 14400,
      effects: Object.freeze([Object.freeze({
        id: "ability-check-bonus",
        kind: "buff",
        label: "+1d4 prove",
        detail: "Aggiunge 1d4 alle prove di caratteristica per 24 ore.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "ceremony-ability-check-bonus", label: "Prove +1d4" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "wedding",
      label: "Matrimonio · 7 giorni",
      defaultTurns: 100800,
      effects: Object.freeze([Object.freeze({
        id: "wedding-armor-class",
        kind: "buff",
        label: "+2 CA entro 9m dal coniuge",
        detail: "Bonus di 2 alla CA mentre si trova entro 9 metri dall'altro bersaglio.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "ceremony-wedding-armor-class", label: "+2 CA entro 9 m" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "funeral-rite",
      label: "Rito funebre · 7 giorni",
      defaultTurns: 100800,
      effects: Object.freeze([Object.freeze({
        id: "cannot-become-undead",
        kind: "buff",
        label: "Non può diventare non morto",
        detail: "Il cadavere non può diventare non morto per 7 giorni, salvo Desiderio.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "ceremony-no-undead-transformation", label: "No trasform. non morto" }),
        ]),
      })]),
    }),
  ]),
  "xanathar-guardiano-della-natura": Object.freeze([
    Object.freeze({
      id: "primal-beast",
      label: "Bestia Primordiale",
      effects: Object.freeze([Object.freeze({
        id: "primal-beast-benefits",
        kind: "buff",
        label: "Bestia: +3m · scurovisione · vant. For · +1d6",
        detail: "Velocità aumentata, scurovisione, vantaggio agli attacchi basati su Forza e danni da forza extra.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "primal-beast-speed", label: "Vel +3 m" }),
          Object.freeze({ id: "primal-beast-darkvision", label: "Scurovisione" }),
          Object.freeze({ id: "primal-beast-strength-advantage", label: "Vant. att. Forza" }),
          Object.freeze({ id: "primal-beast-force-damage", label: "+1d6 forza" }),
        ]),
        mechanics: Object.freeze({
          movement: Object.freeze({
            addMeters: 3,
            appliesTo: Object.freeze(["walk"]),
            label: "Guardiano della Natura (+3m)",
          }),
        }),
      })]),
    }),
    Object.freeze({
      id: "great-tree",
      label: "Grande Albero",
      effects: Object.freeze([Object.freeze({
        id: "great-tree-benefits",
        kind: "buff",
        label: "Albero: 10 PFt · vant. Cos · Des/Sag · terreno diff.",
        detail: "Punti ferita temporanei, vantaggio ai TS Costituzione, vantaggio ad attacchi Des/Sag e terreno difficile attorno al caster.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "great-tree-temporary-hit-points", label: "10 PF temp." }),
          Object.freeze({ id: "great-tree-constitution-save-advantage", label: "Vant. TS Cos" }),
          Object.freeze({ id: "great-tree-dex-wis-attack-advantage", label: "Vant. att. Des/Sag" }),
          Object.freeze({ id: "great-tree-difficult-terrain-aura", label: "Terreno diff. aura" }),
        ]),
      })]),
    }),
  ]),
  "xanathar-pirotecnica": Object.freeze([
    Object.freeze({
      id: "fireworks",
      label: "Fuochi d'Artificio",
      defaultTurns: 1,
      spellExpiry: nextTurn("turn-end", "source"),
      effects: Object.freeze([Object.freeze({
        id: "fireworks-blinded",
        kind: "debuff",
        label: "Accecato",
        detail: "Accecato fino alla fine del turno successivo del caster.",
        expiry: nextTurn("turn-end", "source"),
      })]),
    }),
    Object.freeze({
      id: "smoke",
      label: "Fumo · 1 minuto",
      defaultTurns: 10,
      spellExpiry: null,
      effects: Object.freeze([Object.freeze({
        id: "heavy-smoke",
        kind: "debuff",
        label: "Fumo: area oscurata",
        detail: "L'area è pesantemente oscurata per 1 minuto o finché un vento forte non disperde il fumo.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "pyrotechnics-heavy-smoke", label: "Area oscurata" }),
        ]),
        manualRemoval: true,
        endsParentOnRemoval: true,
      })]),
    }),
  ]),
  "tasha-abito-ultraterreno-di-tasha": Object.freeze([
    Object.freeze({
      id: "lower-planes",
      label: "Piani Inferiori",
      effects: Object.freeze([Object.freeze({
        id: "lower-planes-benefits",
        kind: "buff",
        label: "+2 CA · volo · Imm. fuoco/veleno",
        detail: "Bonus di 2 alla CA, volo, immunità al fuoco, al veleno e alla condizione avvelenato, attacchi magici e attacco extra.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "lower-planes-armor-class", label: "+2 CA" }),
          Object.freeze({ id: "lower-planes-flight", label: "Volo 12 m" }),
          Object.freeze({ id: "damage-defense-immunity-fire", label: "Imm. fuoco" }),
          Object.freeze({ id: "damage-defense-immunity-poison", label: "Imm. veleno" }),
          Object.freeze({ id: "lower-planes-poisoned-immunity", label: "Imm. avvelenato" }),
          Object.freeze({ id: "lower-planes-magical-attacks", label: "Attacchi magici" }),
          Object.freeze({ id: "lower-planes-extra-attack", label: "Attacco extra" }),
        ]),
        mechanics: Object.freeze({
          damageDefenses: Object.freeze({ immunities: Object.freeze(["fire", "poison"]) }),
          movement: Object.freeze({
            modes: Object.freeze({
              fly: Object.freeze({ grantMeters: 12 }),
            }),
            label: "Abito Ultraterreno: volo 12 m",
          }),
        }),
      })]),
    }),
    Object.freeze({
      id: "upper-planes",
      label: "Piani Superiori",
      effects: Object.freeze([Object.freeze({
        id: "upper-planes-benefits",
        kind: "buff",
        label: "+2 CA · volo · Imm. radiosi/necrotici",
        detail: "Bonus di 2 alla CA, volo, immunità ai radiosi, ai necrotici e alla condizione affascinato, attacchi magici e attacco extra.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "upper-planes-armor-class", label: "+2 CA" }),
          Object.freeze({ id: "upper-planes-flight", label: "Volo 12 m" }),
          Object.freeze({ id: "damage-defense-immunity-necrotic", label: "Imm. necrotici" }),
          Object.freeze({ id: "damage-defense-immunity-radiant", label: "Imm. radiosi" }),
          Object.freeze({ id: "upper-planes-charmed-immunity", label: "Imm. affascinato" }),
          Object.freeze({ id: "upper-planes-magical-attacks", label: "Attacchi magici" }),
          Object.freeze({ id: "upper-planes-extra-attack", label: "Attacco extra" }),
        ]),
        mechanics: Object.freeze({
          damageDefenses: Object.freeze({ immunities: Object.freeze(["necrotic", "radiant"]) }),
          movement: Object.freeze({
            modes: Object.freeze({
              fly: Object.freeze({ grantMeters: 12 }),
            }),
            label: "Abito Ultraterreno: volo 12 m",
          }),
        }),
      })]),
    }),
  ]),
  "tasha-sudario-spirituale": Object.freeze(
    ["radiosi", "necrotici", "freddo"].map((type) => Object.freeze({
      id: type,
      label: `Sudario: ${type}`,
      effects: Object.freeze([Object.freeze({
        id: `spirit-shroud-${type}`,
        kind: "buff",
        label: `+1d8 ${type} entro 3m`,
        detail: `Gli attacchi infliggono 1d8 danni ${type} extra contro creature entro 3 metri.`,
        summaryParts: Object.freeze([
          Object.freeze({
            id: `spirit-shroud-${type}-damage`,
            label: `+1d8 ${type} entro 3m`,
          }),
        ]),
        mechanics: Object.freeze({
          deriveLabel: true,
          damageBonus: Object.freeze({
            dice: Object.freeze({
              count: Object.freeze({ base: 1, baseSlot: 3, perSlotAbove: 1, step: 2 }),
              sides: 8,
            }),
            type,
          }),
        }),
      })]),
    }))
  ),
});
