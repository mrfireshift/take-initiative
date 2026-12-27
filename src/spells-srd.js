import { transmutedSpellEffect } from "./metamagicDamage.js";
import catalogData from "./spells-srd-5.1.json" with { type: "json" };
import italianData from "./spells-it-2014.json" with { type: "json" };
import supplementData from "./spells-supplements-runtime.json" with { type: "json" };
import phb2014ExtraData from "./spells-phb2014-extra.json" with { type: "json" };
import {
  AREA_HEALING_SPELL_ID_SET,
  AREA_POPOVER_SAVE_SPELL_ID_SET,
  AREA_POPOVER_SPELL_ID_SET,
  AREA_SAVE_AUTOMATION_RULES,
  AREA_SAVE_EFFECT_RULES,
  AREA_SAVE_RULE_CHOICES,
} from "./areaSaveSpellRules.js";
import {
  SUPPLEMENT_ACTIVE_ACTIONS,
  SUPPLEMENT_AUTOMATION,
  SUPPLEMENT_EFFECT_CHOICES,
  SUPPLEMENT_EFFECTS,
  SUPPLEMENT_EXPIRY,
  SUPPLEMENT_SAVE_AUTOMATION,
  SUPPLEMENT_SUMMARY_DEFINITIONS,
  SUPPLEMENT_TRACKING,
} from "./supplementSpellRules.js";
import {
  PHB2014_AUTOMATION,
  PHB2014_EFFECT_CHOICES,
  PHB2014_EFFECTS,
  PHB2014_EXPIRY,
  PHB2014_SAVE_AUTOMATION,
  PHB2014_TRACKING,
} from "./phb2014SpellRules.js";
import { resolveSpellEffect } from "./spellMechanicsCore.js";
import { getSpellAttackResolution as resolveSpellAttackResolution } from "./spellAttackResolutionCore.js";
import {
  getSpellSaveWorkflowChoiceAutomation,
  SPELL_SAVE_WORKFLOW_SPELL_IDS,
} from "./spellSaveWorkflowRules.js";
import {
  getSpellBoardTokenRule,
  SPELL_BOARD_TOKEN_RULES,
} from "./spellBoardTokenCore.js";
import {
  SPELL_ACTIVE_RESOLUTION_ACTIONS,
} from "./spellActiveResolutionRules.js";
import { FLESH_TO_STONE_SAVE_AUTOMATION } from "./fleshToStoneRules.js";
import { CONTAGION_EFFECT_CHOICES } from "./contagionRules.js";
import {
  DELAYED_BLAST_FIREBALL_ID,
  delayedBlastFireballSummaryParts,
} from "./delayedBlastFireballRules.js";
import { prismaticWallSummaryParts } from "./prismaticWallRules.js";
import { getSpellStructureRule, spellStructureSummaryParts } from "./spellStructureCore.js";
import { DRAGON_BREATH_SPELL_ID, DRAGON_BREATH_TYPES } from "./spellGrantedActionsCore.js";
import { blinkSummaryParts } from "./blinkRules.js";
import { telekinesisSummaryParts } from "./telekinesisRules.js";

export const SPELL_CATALOG_VERSION = 1;

const DOMINATE_CONDITION_EFFECT_ID = "dominate-charmed";

function dominateAutomation(spellLabel) {
  return {
    mode: "confirm",
    conditions: ["Affascinato"],
    conditionOptions: {
      Affascinato: {
        effectId: DOMINATE_CONDITION_EFFECT_ID,
        effectDetail: "Può impartire comandi telepatici senza azione; con un'azione può assumere il controllo totale fino alla fine del proprio turno successivo. Può imporre una reazione solo usando anche la propria.",
        summaryParts: [
          { id: "dominate-telepathic-commands", label: "Comandi telepatici" },
          { id: "dominate-total-control", label: "Azione: controllo totale" },
        ],
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "wis",
          timing: "damage",
          dcSource: "source-spell",
          label: `Se supera il TS, termina ${spellLabel}.`,
        },
      },
    },
  };
}

const ITALIAN_ALIASES = Object.freeze({
  "animal-friendship": ["Amicizia con gli Animali"],
  "animate-objects": ["Animare Oggetti"],
  "bane": ["Anatema"],
  "bless": ["Benedizione"],
  "blindness-deafness": ["Cecità/Sordità"],
  "charm-person": ["Charme su Persone"],
  "dominate-beast": ["Dominare Bestie"],
  "dominate-monster": ["Dominare Mostri"],
  "dominate-person": ["Dominare Persone"],
  "entangle": ["Intralciare"],
  "faerie-fire": ["Luminescenza"],
  "fear": ["Paura"],
  "fly": ["Volare"],
  "greater-invisibility": ["Invisibilità Superiore"],
  "haste": ["Velocità"],
  "hideous-laughter": ["Risata Incontenibile"],
  "hold-monster": ["Blocca Mostri"],
  "hold-person": ["Blocca Persone"],
  "hunters-mark": ["Marchio del Cacciatore"],
  "hypnotic-pattern": ["Trama Ipnotica"],
  "invisibility": ["Invisibilità"],
  "mage-armor": ["Armatura Magica"],
  "moonbeam": ["Raggio Lunare", "Raggio di Luna"],
  "polymorph": ["Metamorfosi"],
  "protection-from-evil-and-good": ["Protezione dal Bene e dal Male"],
  "shield": ["Scudo"],
  "shield-of-faith": ["Scudo della Fede"],
  "silence": ["Silenzio"],
  "sleep": ["Sonno"],
  "slow": ["Lentezza"],
  "spirit-guardians": ["Spiriti Guardiani"],
  "stoneskin": ["Pelle di Pietra"],
  "tiny-hut": ["Capanna di Leomund"],
  "web": ["Ragnatela"],
});

const AUTOMATION = Object.freeze({
  "animal-friendship": { mode: "confirm", conditions: ["Affascinato"] },
  "blindness-deafness": {
    mode: "choice",
    choices: ["Accecato", "Assordato"],
    conditionOptions: {
      Accecato: {
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Cecità/Sordità su di sé.",
        },
      },
      Assordato: {
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Cecità/Sordità su di sé.",
        },
      },
    },
  },
  "charm-person": { mode: "confirm", conditions: ["Affascinato"] },
  "dominate-beast": dominateAutomation("Dominare Bestie"),
  "dominate-monster": dominateAutomation("Dominare Mostri"),
  "dominate-person": dominateAutomation("Dominare Persone"),
  "entangle": {
    mode: "confirm",
    conditions: ["Trattenuto"],
    targetMode: "area",
    conditionOptions: {
      Trattenuto: {
        effectId: "entangle-restrained",
        effectDetail: "I vegetali trattengono il bersaglio. Può usare un'azione per effettuare una prova di Forza contro la CD dell'incantesimo e liberarsi.",
        summaryParts: [
          { id: "entangle-escape-action", label: "Azione: prova For" },
        ],
      },
    },
  },
  "fear": {
    mode: "confirm",
    conditions: ["Spaventato"],
    targetMode: "area",
    conditionOptions: {
      Spaventato: {
        summaryParts: [
          { id: "fear-flight", label: "Scatto: allontanati dal caster" },
        ],
        saveReminder: {
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Effettua questo TS solo se il caster non è in vista. Se lo supera, termina Paura su di sé.",
        },
      },
    },
  },
  "greater-invisibility": { mode: "automatic", conditions: ["Invisibile"] },
  "hideous-laughter": {
    mode: "confirm",
    conditions: ["Prono", "Incapacitato"],
    conditionOptions: {
      // It cannot stand up for the duration; once the spell ends it is still prone, until it gets up.
      Prono: { options: { parentEffectId: "" }, expiry: { mode: "manual" } },
      Incapacitato: {
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: [
          {
            ability: "wis",
            timing: "turn-end",
            dcSource: "source-spell",
            label: "Se supera il TS, termina Risata Incontenibile.",
          },
          {
            ability: "wis",
            timing: "damage",
            dcSource: "source-spell",
            label: "TS con vantaggio; se supera, termina Risata Incontenibile.",
          },
        ],
      },
    },
  },
  "hold-monster": {
    mode: "confirm",
    conditions: ["Paralizzato"],
    conditionOptions: {
      Paralizzato: {
        saveReminder: {
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Blocca Mostri.",
        },
      },
    },
  },
  "hold-person": {
    mode: "confirm",
    conditions: ["Paralizzato"],
    conditionOptions: {
      Paralizzato: {
        saveReminder: {
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Blocca Persone.",
        },
      },
    },
  },
  "hypnotic-pattern": {
    mode: "confirm",
    conditions: ["Affascinato", "Incapacitato"],
    targetMode: "area",
  },
  // 2014: it ends for a target that attacks or casts a spell (CAP-LINK): removing its pill ends the spell on that
  // target only.
  "invisibility": {
    mode: "automatic",
    conditions: ["Invisibile"],
    conditionOptions: {
      Invisibile: {
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
      },
    },
  },
  "irresistible-dance": {
    mode: "confirm",
    conditions: ["Danza: sul posto · svant. TS DES/att. · attacchi contro con vant."],
    conditionOptions: {
      "Danza: sul posto · svant. TS DES/att. · attacchi contro con vant.": {
        effectId: "irresistible-dance",
        effectKind: "debuff",
        effectDetail: "Usa tutto il movimento per danzare; ha svantaggio ai TS Destrezza e ai tiri per colpire, mentre gli attacchi contro di lui hanno vantaggio.",
        summaryParts: [
          { id: "irresistible-dance-in-place", label: "Danza sul posto" },
          { id: "irresistible-dance-penalties", label: "TS Des/att. −" },
          { id: "irresistible-dance-incoming-advantage", label: "Attacchi contro vant." },
        ],
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "wis",
          timing: "turn-start",
          dcSource: "source-spell",
          label: "Può usare un'azione per effettuare il TS Saggezza; se supera, termina Danza Irresistibile su di sé.",
        },
      },
    },
  },
  "phantasmal-killer": {
    mode: "confirm",
    conditions: ["Spaventato"],
    conditionOptions: {
      Spaventato: {
        summaryParts: [
          { id: "phantasmal-killer-psychic-damage", label: "Danni psichici se fallisce" },
        ],
        expiry: { mode: "concentration" },
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "spell",
        saveReminder: {
          ability: "wis",
          timing: "turn-end",
          dcSource: "source-spell",
          // 2014: +1d10 for each slot level above 4th.
          damage: {
            dice: "4d10",
            type: "psichici",
            onSave: "none",
            baseSlot: 4,
            additionalPerSlotAbove: 1,
          },
          label: "Danni psichici se fallisce; se supera, termina l'incantesimo.",
        },
      },
    },
  },
  "power-word-stun": {
    mode: "confirm",
    conditions: ["Stordito"],
    conditionOptions: {
      Stordito: {
        expiry: { mode: "manual" },
        manualRemoval: true,
        endsParentOnRemoval: true,
        parentRemoval: "target",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Stordito su di sé.",
        },
      },
    },
  },
  "ray-of-enfeeblement": {
    mode: "confirm",
    conditions: ["Danni da Forza dimezzati"],
    conditionOptions: {
      "Danni da Forza dimezzati": {
        effectId: "ray-of-enfeeblement-penalty",
        effectKind: "debuff",
        effectDetail: "Gli attacchi con arma basati su Forza infliggono metà danni.",
        summaryParts: [
          { id: "ray-of-enfeeblement-strength-damage", label: "Danni Forza dimezzati" },
        ],
        endsParentOnRemoval: true,
        parentRemoval: "spell",
        saveReminder: {
          ability: "con",
          timing: "turn-end",
          dcSource: "source-spell",
          label: "Se supera il TS, termina Raggio di Affaticamento.",
        },
      },
    },
  },
  "sleep": { mode: "confirm", conditions: ["Privo di sensi"], targetMode: "area" },
  "web": {
    mode: "confirm",
    conditions: ["Trattenuto"],
    targetMode: "area",
    conditionOptions: {
      Trattenuto: {
        effectId: "web-restrained",
        effectDetail: "Le ragnatele trattengono il bersaglio. Può usare un'azione per effettuare una prova di Forza contro la CD dell'incantesimo e liberarsi.",
        summaryParts: [
          { id: "web-escape-action", label: "Azione: prova For" },
        ],
      },
    },
  },
  ...SUPPLEMENT_AUTOMATION,
  ...PHB2014_AUTOMATION,
});

// The forms of Alter Self: the variant chosen at the cast (SPELL_EFFECT_CHOICES) and the pill an action swaps for
// another (SRD_ACTIVE_ACTIONS), both lasting with the concentration.
const ALTER_SELF_EFFECTS = Object.freeze({
  "aquatic-adaptation": Object.freeze({
    id: "aquatic-adaptation",
    kind: "buff",
    label: "Respirare sott'acqua · nuotare = base",
    detail: "Concede respirazione subacquea e una velocità di nuotare pari alla velocità base.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "alter-self-water-breathing", label: "Respira sott'acqua" }),
      Object.freeze({ id: "alter-self-swim-speed", label: "Nuoto = Vel. base" }),
    ]),
    mechanics: Object.freeze({
      movement: Object.freeze({
        modes: Object.freeze({
          swim: Object.freeze({ copyFrom: "walk" }),
        }),
        label: "Alterare sé stesso: nuotare",
      }),
    }),
  }),
  "natural-weapons": Object.freeze({
    id: "alter-self-natural-weapons",
    kind: "buff",
    label: "Armi naturali magiche · +1",
    detail: "Concede un'arma naturale magica, competenza e +1 ai tiri per colpire e per i danni.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "alter-self-natural-weapon", label: "Arma nat. magica" }),
      Object.freeze({ id: "alter-self-natural-weapon-proficiency", label: "Comp. arma" }),
      Object.freeze({ id: "alter-self-natural-weapon-bonus", label: "+1 Att/danni" }),
    ]),
  }),
  "change-appearance": Object.freeze({
    id: "alter-self-appearance",
    kind: "buff",
    label: "Aspetto alterato",
    detail: "L'aspetto fisico è alterato senza modificare le statistiche.",
    summaryParts: Object.freeze([
      Object.freeze({ id: "alter-self-appearance-changed", label: "Aspetto alterato" }),
    ]),
  }),
});
const ALTER_SELF_EFFECT_IDS = Object.freeze(Object.values(ALTER_SELF_EFFECTS).map((effect) => effect.id));
const alterSelfForm = (formId, label) => Object.freeze({
  id: `alter-self-form-${formId}`,
  label: `Forma: ${label}`,
  buttonLabel: label,
  detail: "Con un'azione termina la forma attuale e ne ottiene un'altra; l'incantesimo e la concentrazione restano.",
  economy: "action",
  subjectMode: "caster",
  showInOverview: true,
  repeatableThisTurn: true,
  requiresParentInstance: true,
  // CAP-MODE: only one form at a time; the one in place, whichever it is, makes way.
  replacesEffectIds: ALTER_SELF_EFFECT_IDS,
  effects: Object.freeze([Object.freeze({ ...ALTER_SELF_EFFECTS[formId], expiry: Object.freeze({ mode: "concentration" }) })]),
});

const SRD_ACTIVE_ACTIONS = Object.freeze({
  // CAP-MODE (2014): the caster can end a form with an action to gain another.
  "alter-self": Object.freeze([
    alterSelfForm("aquatic-adaptation", "Adattamento acquatico"),
    alterSelfForm("natural-weapons", "Armi naturali"),
    alterSelfForm("change-appearance", "Cambiare aspetto"),
  ]),
  // CAP-RESOURCE (2014): an attack that hits a duplicate destroys it; the spell ends with the last one.
  "mirror-image": Object.freeze([
    Object.freeze({
      id: "mirror-image-duplicate-destroyed",
      label: "Duplicato distrutto",
      buttonLabel: "Duplicato colpito",
      detail: "Quando una creatura attacca il caster, tira un d20: con 3 duplicati serve 6 o più, con 2 serve 8 o più, con 1 serve 11 o più perché l'attacco bersagli un duplicato (CA 10 + mod. Destrezza del caster). Se l'attacco lo colpisce, il duplicato è distrutto.",
      economy: "gm",
      subjectMode: "none",
      repeatableThisTurn: true,
      showInOverview: true,
      resource: Object.freeze({ key: "duplicates", consume: 1, endSpellAtZero: true }),
    }),
  ]),
  // CAP-LINK (2014): the mark moves to a new creature once the marked one drops to 0 hit points. The new target gets
  // the spell instance and the pills of the cast; the old one leaves the concentration.
  "hunters-mark": Object.freeze([
    Object.freeze({
      id: "hunters-mark-move",
      label: "Sposta il Marchio del cacciatore",
      buttonLabel: "Sposta il marchio",
      detail: "Azione bonus, in un turno successivo al lancio: se la creatura marchiata è scesa a 0 PF, sposta il marchio su una nuova creatura. La concentrazione resta la stessa.",
      economy: "bonus-action",
      showInOverview: true,
      availableAfterCast: true,
      subjectMode: "selected",
      requiresTargets: true,
      maxTargets: 1,
      forbidCasterTarget: true,
      requiresParentInstance: true,
      replaceSpellTargets: true,
      effectsFromCast: true,
    }),
  ]),
  "phb2014-sortilegio": Object.freeze([
    Object.freeze({
      id: "hex-move",
      label: "Sposta il Sortilegio",
      buttonLabel: "Sposta il sortilegio",
      detail: "Azione bonus, in un turno successivo al lancio: se la creatura maledetta è scesa a 0 PF, sposta la maledizione su una nuova creatura, con la stessa caratteristica. La concentrazione resta la stessa.",
      economy: "bonus-action",
      showInOverview: true,
      availableAfterCast: true,
      subjectMode: "selected",
      requiresTargets: true,
      maxTargets: 1,
      forbidCasterTarget: true,
      requiresParentInstance: true,
      replaceSpellTargets: true,
      effectsFromCast: true,
    }),
  ]),
  // CAP-ORIGIN, D7: who holds Freezing Sphere's kept globe, written on the caster's pill ("In mano a: Mira") without
  // moving it: the throw (the prepared resolution) finds the globe on the caster. Given back to the caster, the line goes.
  "freezing-sphere": Object.freeze([
    Object.freeze({
      id: "freezing-sphere-hand-over",
      label: "Consegna il globo",
      buttonLabel: "Consegna il globo",
      detail: "Il globo passa alla creatura selezionata: la pill del caster dice chi lo tiene. Lo si lancia sempre con «Lancia il globo», entro 12 m da chi lo tiene.",
      economy: "gm",
      showInOverview: true,
      subjectMode: "selected",
      requiresTargets: true,
      maxTargets: 1,
      requiresParentInstance: true,
      holder: true,
    }),
  ]),
  // CAP-ORIGIN, lotto O6 (XGtE): a creature that examined the dragon with an action and beat the caster's DC with its
  // Intelligence (Investigation) sees through it, with advantage on the saves against its breath: the GM marks it here,
  // and the breath's popup says "vantaggio" in its row (saveAdvantageEffectId). It lasts as long as the spell.
  "xanathar-drago-illusorio": Object.freeze([
    Object.freeze({
      id: "illusory-dragon-discern",
      label: "Ha scoperto l'illusione",
      buttonLabel: "Ha scoperto l'illusione",
      detail: "Dopo una prova di Intelligenza (Indagare) riuscita contro la CD del caster, fatta con un'azione: la creatura vede attraverso il drago e ha vantaggio ai TS contro il suo soffio.",
      economy: "gm",
      showInOverview: true,
      subjectMode: "selected",
      requiresTargets: true,
      maxTargets: 1,
      forbidCasterTarget: true,
      requiresParentInstance: true,
      rejectActiveEffectIds: Object.freeze(["illusory-dragon-discerned"]),
      effects: Object.freeze([Object.freeze({
        id: "illusory-dragon-discerned",
        kind: "buff",
        label: "Vede oltre il drago",
        detail: "Ha scoperto l'illusione del Drago illusorio: lo vede in trasparenza e ha vantaggio ai TS contro il suo soffio.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "illusory-dragon-discerned", label: "Vant. TS soffio" }),
        ]),
        expiry: Object.freeze({ mode: "concentration" }),
      })]),
    }),
  ]),
  // CAP-ORIGIN, lotto O2 (D5): the caster dismisses the hound with an action, and the spell ends when the caster is
  // farther than 30 m from it. In the ⚡ menu, and in the turn prompt instead of the bite when the caster starts a turn
  // beyond 30 m (callLightningTurnPromptCore.js).
  "faithful-hound": Object.freeze([
    Object.freeze({
      id: "faithful-hound-dismiss",
      label: "Congeda il segugio",
      buttonLabel: "Congeda il segugio",
      detail: "L'incantesimo finisce: il caster congeda il segugio con un'azione, o si è allontanato a più di 30 m da lui.",
      economy: "gm",
      showInOverview: true,
      subjectMode: "caster",
      requiresTargets: false,
      requiresParentInstance: true,
      requiresZoneRoot: false,
      termination: true,
    }),
  ]),
  "blink": Object.freeze([
    Object.freeze({
      id: "blink-terminate",
      label: "Termina Intermittenza",
      buttonLabel: "Termina Intermittenza",
      detail: "Azione: termina Intermittenza. Se sei sul Piano Etereo, torna prima in uno spazio valido.",
      economy: "action",
      showInOverview: true,
      availableAfterCast: false,
      subjectMode: "caster",
      requiresTargets: false,
      requiresParentInstance: true,
      requiresZoneRoot: false,
      termination: true,
    }),
  ]),
  "control-water": Object.freeze([
    Object.freeze({
      id: "control-water-flood",
      label: "Passa a Inondazione",
      buttonLabel: "Inondazione",
      detail: "Usa l'azione per attivare Inondazione.",
      subjectMode: "caster",
      zoneRuleChoice: "flood",
      clearChildZones: true,
      effects: Object.freeze([]),
    }),
    Object.freeze({
      id: "control-water-redirect",
      label: "Passa a Deviare corrente",
      buttonLabel: "Devia corrente",
      detail: "Usa l'azione per far scorrere l'acqua nella direzione scelta.",
      subjectMode: "caster",
      zoneRuleChoice: "redirect",
      clearChildZones: true,
      effects: Object.freeze([]),
    }),
    Object.freeze({
      id: "control-water-part",
      label: "Passa a Separare le acque",
      buttonLabel: "Separa acque",
      detail: "Usa l'azione per creare un varco nell'acqua.",
      subjectMode: "caster",
      zoneRuleChoice: "part",
      clearChildZones: true,
      effects: Object.freeze([]),
    }),
  ]),
});

const TARGET_MODE_OVERRIDES = Object.freeze({
  "dimension-door": "self",
  "sunbeam": "selected",
  "phb2014-punizione-collerica": "selected",
  "phb2014-punizione-tonante": "selected",
  "phb2014-allucinazione-di-forza": "selected",
  "xanathar-immolazione": "selected",
  "etherealness": "selected",
  // Nothing to choose: a phantom watchdog stands where the caster puts it, the pill stays with the caster. Wall of Stone
  // draws its panels since CAP-STRUCTURE (lotto S1).
  "faithful-hound": "self",
  // The owner's decision, 5/11: not a spell for a fight, only its pill and its 10 days. A mile's square would be 1.1 million cells.
  "mirage-arcane": "self",
  // Lotto P3-8: no creature in the text. Lights, a hand, an illusion, a disc, a script, pebbles, the caster's own stick:
  // the pill stays with the caster, who ends them.
  "dancing-lights": "self",
  "floating-disk": "self",
  "illusory-script": "self",
  "light": "self",
  "mage-hand": "self",
  "minor-illusion": "self",
  "prestidigitation": "self",
  "shillelagh": "self",
  "silent-image": "self",
  "thaumaturgy": "self",
  "xanathar-pietra-magica": "self",
  // Lotto P3-9, the same: a sensor, an eye, an object, a rope, a steed that appears, beasts with no token, words in the sky.
  "animal-messenger": "self",
  "arcane-eye": "self",
  "arcane-lock": "self",
  "clairvoyance": "self",
  "continual-flame": "self",
  "giant-insect": "self",
  "magic-mouth": "self",
  "major-image": "self",
  "meld-into-stone": "self",
  "phantom-steed": "self",
  "rope-trick": "self",
  "unseen-servant": "self",
  "xanathar-scritta-celeste": "self",
  "xanathar-servitore-minuscolo": "self",
  // What they conjure is not on the map at the cast.
  "conjure-animals": "self",
  "conjure-minor-elementals": "self",
  "conjure-woodland-beings": "self",
  "xanathar-evoca-demoni-minori": "self",
  "tasha-evocare-bestia": "self",
  "tasha-evoca-bestia-dombra": "self",
  "tasha-evoca-folletto": "self",
  "tasha-evoca-non-morto": "self",
  "conjure-celestial": "self",
  "conjure-elemental": "self",
  "conjure-fey": "self",
  "xanathar-evoca-demone-maggiore": "self",
  "xanathar-richiamo-infernale": "self",
  "tasha-evoca-aberrazione": "self",
  "tasha-evoca-celestiale": "self",
  "tasha-evoca-costrutto": "self",
  "tasha-evoca-elementale": "self",
  "tasha-evoca-immondo": "self",
  // The corpses rise as new creatures at the caster's command; the soul goes into the caster's cage; a copy is a new creature.
  "xanathar-danza-macabra": "self",
  "xanathar-gabbia-dellanima": "self",
  "simulacrum": "self",
  // Lotto P3-10, the same: an object, a passage, a dwelling, an illusion, a linked plant, a warded place.
  "creation": "self",
  "guards-and-wards": "self",
  "instant-summons": "self",
  "magnificent-mansion": "self",
  "passwall": "self",
  "programmed-illusion": "self",
  "project-image": "self",
  "transport-via-plants": "self",
  // Lotto P3-11, the same: a door, a gate, a fortress.
  "demiplane": "self",
  "gate": "self",
  "xanathar-fortezza-possente": "self",
  // Xanathar: the creature touched breathes the cone later, with its action; at the cast there is no cone to place.
  "xanathar-soffio-del-drago": "selected",
  "spiritual-weapon": "self",
  "arcane-sword": "self",
  "arcane-hand": "self",
  "tasha-lama-del-disastro": "self",
  "xanathar-arma-sacra": "self",
  "xanathar-lama-dombra": "self",
  "phb2014-aura-di-purezza": "self",
  "phb2014-aura-di-vita": "self",
  "legacy-crusaders-mantle": "self",
  "phb2014-aura-di-vitalita": "self",
  // CAP-RESOURCE: the berries appear in the caster's hand, the pill counts them.
  "goodberry": "self",
});

const TARGETING_OVERRIDES = Object.freeze({
  "bless": Object.freeze({
    baseMaximum: 3,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
  }),
  // CAP-TEMP, lotto T3d (2014): one more creature for each slot level above the 1st.
  "heroism": Object.freeze({
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
  }),
  // Mantiene la superficie targeting dichiarata per il picker; il cap 1
  // proviene dal contratto discrete di default, non da un override numerico.
  "magic-weapon": Object.freeze({}),
  "heat-metal": Object.freeze({
    spatial: Object.freeze({ mode: "caster-range", maxMeters: 18 }),
  }),
  "contagion": Object.freeze({
    spatial: Object.freeze({ mode: "caster-range", maxMeters: 1.5, requiresCaster: true }),
  }),
  "aid": Object.freeze({ maximum: 3 }),
  // One creature, or two within 1,5 m of each other (the distance stays at the table).
  "acid-splash": Object.freeze({ maximum: 2 }),
  // "Any number of creatures" (2014 texts).
  "beacon-of-hope": Object.freeze({ unbounded: true }),
  "mass-heal": Object.freeze({ unbounded: true }),
  "seeming": Object.freeze({ unbounded: true }),
  // Xanathar: six columns, two more for each slot level above the 6th. Under a creature, one each.
  "xanathar-ossa-della-terra": Object.freeze({ baseMaximum: 6, additionalPerSlotAbove: 2, baseSlot: 6 }),
  "feather-fall": Object.freeze({ maximum: 5 }),
  "prayer-of-healing": Object.freeze({ maximum: 6 }),
  "mass-healing-word": Object.freeze({ maximum: 6 }),
  "water-breathing": Object.freeze({ maximum: 10 }),
  "water-walk": Object.freeze({ maximum: 10 }),
  "telepathic-bond": Object.freeze({ maximum: 8 }),
  "xanathar-colpo-del-vento-dacciaio": Object.freeze({ maximum: 5 }),
  // One more creature for each slot level above the base one (texts of 2014 and of the supplements).
  "longstrider": Object.freeze({ baseMaximum: 1, additionalPerSlotAbove: 1, baseSlot: 1 }),
  "enhance-ability": Object.freeze({ baseMaximum: 1, additionalPerSlotAbove: 1, baseSlot: 2 }),
  "fly": Object.freeze({ baseMaximum: 1, additionalPerSlotAbove: 1, baseSlot: 3 }),
  // With more than one target, within 9 m of each other (Tasha's Cauldron).
  "tasha-fortezza-della-mente": Object.freeze({
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 3,
    spatial: Object.freeze({ mode: "pairwise-distance", maxMeters: 9 }),
  }),
  "xanathar-sonnellino": Object.freeze({ baseMaximum: 3, additionalPerSlotAbove: 1, baseSlot: 3 }),
  "xanathar-metamorfosi-di-massa": Object.freeze({ maximum: 10 }),
  "magic-missile": Object.freeze({
    baseMaximum: 3,
    additionalPerSlotAbove: 1,
    baseSlot: 1,
  }),
  "scorching-ray": Object.freeze({
    baseMaximum: 3,
    additionalPerSlotAbove: 1,
    baseSlot: 2,
  }),
  "eldritch-blast": Object.freeze({
    resolver: "eldritch-blast-beams",
  }),
  "etherealness": Object.freeze({
    resolver: "etherealness-passengers",
    baseSlot: 7,
  }),
  "animal-shapes": Object.freeze({ unbounded: true }),
  // 2014: the caster and up to eight willing creatures.
  "teleport": Object.freeze({ maximum: 9 }),
  "dimension-door": Object.freeze({ resolver: "passenger-capacity" }),
  "astral-projection": Object.freeze({ maximum: 9 }),
  "plane-shift": Object.freeze({ maximum: 9 }),
  "tasha-sogno-del-velo-celeste": Object.freeze({ maximum: 9 }),
  // 2014: the caster and up to five willing creatures.
  "word-of-recall": Object.freeze({ maximum: 6 }),
  // Xanathar: up to five creatures.
  "xanathar-disperdere": Object.freeze({ maximum: 5 }),
  // 2014: one corpse or pile of bones, two more for each slot level above the 3rd.
  "animate-dead": Object.freeze({ baseMaximum: 1, additionalPerSlotAbove: 2, baseSlot: 3 }),
  // 2014: three corpses, and one more for each slot level above the 6th.
  "create-undead": Object.freeze({ baseMaximum: 3, additionalPerSlotAbove: 1, baseSlot: 6 }),
  // 2014: the caster and up to ten willing creatures.
  "wind-walk": Object.freeze({ maximum: 11 }),
  "mass-cure-wounds": Object.freeze({ maximum: 6 }),
  // 2014: one more creature for each slot level above 2nd.
  "invisibility": Object.freeze({
    baseMaximum: 1,
    additionalPerSlotAbove: 1,
    baseSlot: 2,
  }),
});

const SLOT_DURATION_OVERRIDES = Object.freeze({
  // 2014: concentration up to 1 minute, up to 10 minutes with a 4th-level slot; from the 5th no concentration, 8 hours,
  // 24 hours with a 7th-level slot, until dispelled with a 9th-level one.
  "bestow-curse": Object.freeze({
    baseSlot: 3,
    turnsBySlot: Object.freeze({ 3: 10, 4: 100, 5: 4800, 7: 14400 }),
    concentrationBelowSlot: 5,
    manualFromSlot: 9,
  }),
  // 2014: concentration up to 1 hour; 8 hours with a 3rd or 4th-level slot, 24 hours with a 5th-level slot or higher.
  "hunters-mark": Object.freeze({
    baseSlot: 1,
    turnsBySlot: Object.freeze({ 1: 600, 3: 4800, 5: 14400 }),
  }),
  // 2014: 1 hour, +1 hour for each slot level above 3rd (lotto L3).
  "magic-circle": Object.freeze({
    baseSlot: 3,
    turnsBySlot: Object.freeze({ 3: 600, 4: 1200, 5: 1800, 6: 2400, 7: 3000, 8: 3600, 9: 4200 }),
  }),
  "dominate-beast": Object.freeze({
    baseSlot: 4,
    turnsBySlot: Object.freeze({ 4: 10, 5: 100, 6: 600, 7: 4800 }),
  }),
  "dominate-person": Object.freeze({
    baseSlot: 5,
    turnsBySlot: Object.freeze({ 5: 10, 6: 100, 7: 600, 8: 4800 }),
  }),
  "dominate-monster": Object.freeze({
    baseSlot: 8,
    turnsBySlot: Object.freeze({ 8: 600, 9: 4800 }),
  }),
  // 2014: 24 hours; 10 days with a 7th-level slot, 30 days with an 8th, a year and a day with a 9th.
  "mass-suggestion": Object.freeze({
    baseSlot: 6,
    turnsBySlot: Object.freeze({ 6: 14400, 7: 144000, 8: 432000, 9: 5270400 }),
  }),
  // 2014: 24 hours; 10 days with a 6th-level slot, 30 with a 7th, 180 with an 8th, a year and a day with a 9th.
  "planar-binding": Object.freeze({
    baseSlot: 5,
    turnsBySlot: Object.freeze({ 5: 14400, 6: 144000, 7: 432000, 8: 2592000, 9: 5270400 }),
  }),
  // 2014: 24 hours, 48 more for each slot level above the 2nd.
  "animal-messenger": Object.freeze({
    baseSlot: 2,
    turnsBySlot: Object.freeze({ 2: 14400, 3: 43200, 4: 72000, 5: 100800, 6: 129600, 7: 158400, 8: 187200, 9: 216000 }),
  }),
  // 2014: concentration up to 10 minutes; from the 6th level until dispelled, with no concentration.
  "major-image": Object.freeze({
    baseSlot: 3,
    turnsBySlot: Object.freeze({ 3: 100 }),
    concentrationBelowSlot: 6,
    manualFromSlot: 6,
  }),
  // 2014: 30 days; a year with a 7th or 8th-level slot; until dispelled with a 9th-level one.
  "geas": Object.freeze({
    baseSlot: 5,
    turnsBySlot: Object.freeze({ 5: 432000, 7: 5256000 }),
    manualFromSlot: 9,
  }),
});

const CONCENTRATION_EXPIRY = Object.freeze({ mode: "concentration" });
const SAVE_AUTOMATION = Object.freeze({
  "flesh-to-stone": FLESH_TO_STONE_SAVE_AUTOMATION,
  "entangle": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Trattenuto",
      effectId: "entangle-restrained",
      effectDetail: "I vegetali trattengono il bersaglio. Può usare un'azione per effettuare una prova di Forza contro la CD dell'incantesimo e liberarsi.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "entangle-escape-action", label: "Azione: prova For" }),
      ]),
      expiry: CONCENTRATION_EXPIRY,
      manualRemoval: true,
      endsParentOnRemoval: true,
    })]),
  }),
  "fear": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Spaventato",
      expiry: CONCENTRATION_EXPIRY,
      saveReminder: Object.freeze({
        ability: "wis",
        timing: "turn-end",
        dcSource: "source-spell",
        label: "Effettua questo TS solo se il caster non è in vista. Se lo supera, termina Paura su di sé.",
      }),
      manualRemoval: true,
      endsParentOnRemoval: true,
    })]),
  }),
  // 2014: it ends for a creature that takes damage or is shaken awake (removed by hand); the removal is scoped
  // to that creature (scopedParentRemovalRule).
  "hypnotic-pattern": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([
      Object.freeze({
        condition: "Affascinato",
        expiry: CONCENTRATION_EXPIRY,
        manualRemoval: true,
        endsParentOnRemoval: true,
        mechanics: Object.freeze({ endsOnDamage: true }),
      }),
      Object.freeze({
        condition: "Incapacitato",
        expiry: CONCENTRATION_EXPIRY,
        manualRemoval: true,
        endsParentOnRemoval: true,
        mechanics: Object.freeze({ endsOnDamage: true }),
      }),
    ]),
  }),
  "slow": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
  }),
  "web": Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze([Object.freeze({
      condition: "Trattenuto",
      effectId: "web-restrained",
      effectDetail: "Le ragnatele trattengono il bersaglio. Può usare un'azione per effettuare una prova di Forza contro la CD dell'incantesimo e liberarsi.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "web-escape-action", label: "Azione: prova For" }),
      ]),
      expiry: CONCENTRATION_EXPIRY,
      manualRemoval: true,
      endsParentOnRemoval: true,
    })]),
  }),
  ...SUPPLEMENT_SAVE_AUTOMATION,
  ...PHB2014_SAVE_AUTOMATION,
});

const SPELL_EXPIRY = Object.freeze({
  "xanathar-assorbire-elementi": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "chill-touch": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "ice-storm": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  // 2014: blinded "until the end of your next turn", like its area condition.
  "color-spray": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "command": Object.freeze({ mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" }),
  "guiding-bolt": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "message": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "ray-of-frost": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "shocking-grasp": Object.freeze({ mode: "turn-start", actor: "target", remaining: 1, anchor: "next-turn" }),
  "vicious-mockery": Object.freeze({ mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" }),
  "sending": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "shield": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "power-word-stun": Object.freeze({ mode: "manual" }),
  // CAP-MAXHP, decision M8: 8 hours, ended by hand. A count of rounds would end it in a command without Undo.
  "aid": Object.freeze({ mode: "manual" }),
  // 2014: until it is dispelled.
  "imprisonment": Object.freeze({ mode: "manual" }),
  // Lotto P3-8: until dispelled, or until something the plugin does not see. With no rounds to count, their pill fell back
  // on one round and vanished at the next turn of the caster: it stays until the GM takes it away.
  "arcane-lock": Object.freeze({ mode: "manual" }),
  "astral-projection": Object.freeze({ mode: "manual" }),
  "continual-flame": Object.freeze({ mode: "manual" }),
  "creation": Object.freeze({ mode: "manual" }),
  "instant-summons": Object.freeze({ mode: "manual" }),
  "magic-jar": Object.freeze({ mode: "manual" }),
  "magic-mouth": Object.freeze({ mode: "manual" }),
  "programmed-illusion": Object.freeze({ mode: "manual" }),
  "sequester": Object.freeze({ mode: "manual" }),
  "simulacrum": Object.freeze({ mode: "manual" }),
  "teleportation-circle": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "transport-via-plants": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "true-strike": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "tasha-lama-roboante": Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
  "tasha-scheggia-della-mente": Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
  "legacy-tashas-mind-whip": Object.freeze({ mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" }),
  ...SUPPLEMENT_EXPIRY,
  ...PHB2014_EXPIRY,
  "plant-growth": Object.freeze({ mode: "manual" }),
});

const SPELL_END_CONSEQUENCES = Object.freeze({
  haste: Object.freeze([Object.freeze({
    id: "haste-post-expiry-fatigue",
    target: "self",
    condition: "Spossatezza da Velocità",
    effectKind: "debuff",
    effectDetail: "Fino alla fine del prossimo turno non può muoversi o effettuare azioni.",
    effectId: "haste-post-expiry-fatigue",
    manualRemoval: true,
    options: Object.freeze({
      expiry: Object.freeze({
        mode: "turn-end",
        actor: "target",
        remaining: 1,
        anchor: "next-turn",
      }),
      mechanics: Object.freeze({
        movement: Object.freeze({
          maximumMeters: 0,
          label: "Spossatezza da Velocità: velocità 0 m",
        }),
      }),
    }),
  })]),
  // CAP-CARRIAGE (decision SA-D4 of 12/11/2026): when the spell ends the sphere falls and puts out the normal flames within
  // 9 m of it. The plugin tracks none (torches and braziers are drawn on the map; Immolation's fire is magical): a
  // reminder on the caster, gone at the end of its turn.
  "xanathar-sfera-acquea": Object.freeze([Object.freeze({
    id: "watery-sphere-flames-out",
    target: "source",
    condition: "Fiamme spente (9 m)",
    effectDetail: "La Sfera Acquea è caduta: le fiamme normali entro 9 m da lei si spengono; quelle magiche no.",
    effectId: "watery-sphere-flames-out",
    manualRemoval: true,
    options: Object.freeze({
      expiry: Object.freeze({ mode: "turn-end", actor: "target", remaining: 1 }),
    }),
  })]),
  "xanathar-trasformazione-di-tenser": Object.freeze([Object.freeze({
    id: "tensers-transformation-end-save",
    target: "self",
    condition: "TS Costituzione CD 15",
    effectDetail: "Alla fine di Trasformazione di Tenser effettua il TS prima di rimuovere il promemoria.",
    options: Object.freeze({
      expiry: Object.freeze({ mode: "manual" }),
      deferredEffect: Object.freeze({
        id: "tensers-transformation-end-save",
        timing: "immediate",
        actor: "target",
        reminder: "TS Costituzione CD 15",
        save: Object.freeze({ ability: "con", dc: 15 }),
        resolution: Object.freeze({
          outcomes: Object.freeze({
            passed: Object.freeze({ actions: Object.freeze([]) }),
            failed: Object.freeze({
              actions: Object.freeze([Object.freeze({
                kind: "condition",
                action: "reconcile-exhaustion",
                options: Object.freeze({ delta: 1 }),
              })]),
            }),
            immune: Object.freeze({ actions: Object.freeze([]) }),
          }),
        }),
        provenance: Object.freeze({
          spellId: "xanathar-trasformazione-di-tenser",
          spellName: "Trasformazione di Tenser",
        }),
      }),
    }),
  })]),
});

const SPELL_EFFECTS = Object.freeze({
  // CAP-MAXHP, lotto X1 (2014, docs/PIANO_CAP_MAXHP.md): +5 to the hit point maximum and to the hit points for 8 hours,
  // 5 more for each slot above the 2nd. The pill keeps the amount of its cast (maxHpModifierCore.js); the coordinator
  // writes the maximum when it arrives and when it ends. It ends only by hand (decision M8: no rounds to count).
  "aid": Object.freeze([
    Object.freeze({
      id: "aid-vitality",
      kind: "buff",
      label: "Aiuto",
      detail: "PF massimi e PF attuali aumentati per 8 ore: il bonus è già compreso nel massimo. Quando l'incantesimo finisce togli la pill e il massimo torna com'era; il riposo lungo del gruppo la chiude da solo.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "aid-max-hp", label: "PF max +5" }),
      ]),
      mechanics: Object.freeze({
        // restEnds (decision M11): the party's long rest outlasts its 8 hours and ends it.
        maxHp: Object.freeze({ base: 5, baseSlot: 2, perSlotAbove: 5, raisesCurrent: true, restEnds: "long" }),
      }),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  // CAP-REACTION, lotto 2 (2014): the first drop to 0 hit points leaves 1, a death without damage is negated, and the
  // ward ends (reactionHpCore.js, in the command of the damage).
  "death-ward": Object.freeze([
    Object.freeze({
      id: "death-ward-ward",
      kind: "buff",
      label: "Interdizione alla morte",
      detail: "La prima volta che scenderebbe a 0 PF per un danno, resta a 1 PF; un effetto che lo ucciderebbe senza danni non ha effetto. In entrambi i casi l'interdizione termina.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "death-ward-one-hit-point", label: "0 PF → 1 PF" }),
      ]),
      mechanics: Object.freeze({ deathWard: true }),
      endsParentOnRemoval: true,
    }),
  ]),
  // CAP-REACTION (2014): an attacker of the warded creature saves on Wisdom first (the consoles show it); the spell
  // ends when the warded creature attacks.
  // CAP-TEMP, lotto T3b (2014): the pill that holds False Life's temporary hit points; when it ends (1 hour, or by
  // hand) the ones left go with it (spellTemporaryHpRules.js).
  "false-life": Object.freeze([
    Object.freeze({
      id: "false-life-temporary-hit-points",
      kind: "buff",
      label: "Vita falsata",
      detail: "1d4 + 4 PF temporanei per la durata, 5 in più per ogni slot sopra il 1°: dati al lancio, spariscono con l'incantesimo.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "false-life-temporary-hit-points", label: "PF temporanei" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  // CAP-TEMP, lotto T3d (2014): immune to frightened; at the start of each of its turns the GM applies the temporary
  // hit points, the caster's spellcasting modifier (decision E3: a reminder, not automatic). The pill is their source:
  // when it ends, with the concentration, the ones left go with it.
  "heroism": Object.freeze([
    Object.freeze({
      id: "heroism-courage",
      kind: "buff",
      label: "Eroismo",
      detail: "Immune a spaventato. All'inizio di ogni suo turno ottiene PF temporanei pari al modificatore da incantatore del lanciatore; quelli rimasti spariscono al termine dell'incantesimo.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "heroism-frightened-immunity", label: "Imm. Spaventato" }),
        Object.freeze({ id: "heroism-temporary-hit-points", label: "PF temp. a inizio turno" }),
      ]),
      mechanics: Object.freeze({
        conditionImmunities: Object.freeze({
          names: Object.freeze(["Spaventato"]),
          label: "Eroismo: immune a spaventato",
        }),
      }),
      saveReminder: Object.freeze({
        mode: "manual-heal",
        timing: "turn-start",
        temporaryHp: "source-spell-modifier",
      }),
    }),
  ]),
  // CAP-REPEAT-HEAL (2014): 4d8 + 15 at the cast (spellTemporaryHpRules.js), then 1 hit point at the start of each of its
  // turns: a reminder with the 1 entered (decision R3), as Heroism's, not on the dead or at full hit points (R4).
  "regenerate": Object.freeze([
    Object.freeze({
      id: "regenerate-healing",
      kind: "buff",
      label: "Rigenerazione",
      detail: "All'inizio di ogni suo turno recupera 1 PF. Le parti del corpo recise ricrescono dopo 2 minuti.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "regenerate-healing-per-turn", label: "+1 PF a inizio turno" }),
      ]),
      saveReminder: Object.freeze({
        mode: "manual-heal",
        timing: "turn-start",
        fixedHealing: 1,
      }),
    }),
  ]),
  "sanctuary": Object.freeze([
    Object.freeze({
      id: "sanctuary-ward",
      kind: "buff",
      label: "Santuario",
      detail: "Chi lo bersaglia con un attacco o un incantesimo che infligge danni fa prima un TS Saggezza: se fallisce, sceglie un altro bersaglio o perde l'attacco. Termina se il protetto attacca o lancia un incantesimo su un nemico.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "sanctuary-wisdom-save", label: "TS Sag per attaccarlo" }),
      ]),
      mechanics: Object.freeze({ sanctuary: true }),
      endsParentOnRemoval: true,
    }),
  ]),
  // CAP-REACTION (2014): within 18 m of the caster, +1 AC and saves and resistance to all damage; the caster takes the
  // same damage (lotto 2).
  "warding-bond": Object.freeze([
    Object.freeze({
      id: "warding-bond-ward",
      kind: "buff",
      label: "Vincolo di interdizione · +1 CA e TS · Res. tutti",
      detail: "Entro 18 m dal caster: +1 alla CA e ai tiri salvezza, resistenza a tutti i danni. Ogni danno subito lo subisce anche il caster.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "warding-bond-armor-class", label: "+1 CA e TS" }),
        Object.freeze({ id: "damage-defense-resistance-all", label: "Res. tutti i danni" }),
        Object.freeze({ id: "warding-bond-shared-damage", label: "Danni anche al caster" }),
      ]),
      mechanics: Object.freeze({
        // The caster takes the same damage (reactionHpCore.js, lotto 2).
        wardingBond: true,
        armorClass: Object.freeze({ bonus: 1 }),
        damageDefenses: Object.freeze({ resistances: Object.freeze(["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"]) }),
      }),
    }),
  ]),
  "freedom-of-movement": Object.freeze([
    Object.freeze({
      id: "freedom-of-movement-immunities",
      kind: "buff",
      mapVisible: false,
      label: "Libertà di movimento",
      detail: "Ignora il terreno difficile e le riduzioni magiche della velocità; può spendere 1,5 m per sfuggire alle restrizioni non magiche.",
      mechanics: Object.freeze({
        conditionImmunities: Object.freeze({
          names: Object.freeze(["Paralizzato", "Trattenuto"]),
          magicalOnly: true,
          label: "Libertà di movimento: immunità agli effetti magici",
        }),
        movement: Object.freeze({
          immunities: Object.freeze([
            "difficult-terrain",
            "magical-speed-reduction",
          ]),
          escape: Object.freeze({
            costMeters: 1.5,
            conditions: Object.freeze(["Afferrato", "Trattenuto"]),
            prompt: "Spendere 1,5 m di movimento per liberarsi?",
          }),
          label: "Libertà di movimento: immunità selettive",
        }),
      }),
      summaryParts: Object.freeze([
        Object.freeze({ id: "freedom-of-movement-difficult-terrain", label: "No terreno diff." }),
        Object.freeze({ id: "freedom-of-movement-speed-reduction", label: "No riduz. velocità mag." }),
        Object.freeze({ id: "freedom-of-movement-condition-immunity", label: "Imm. Par./Tratt. mag." }),
        Object.freeze({ id: "freedom-of-movement-escape", label: "Libera con 1,5 m" }),
      ]),
    }),
  ]),
  "fly": Object.freeze([
    Object.freeze({
      id: "flying-speed-18",
      kind: "buff",
      label: "Velocità di volare: 18 m",
      detail: "Concede una velocità di volare di 18 metri.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "fly-speed", label: "Volo 18 m" }),
      ]),
      mechanics: Object.freeze({
        movement: Object.freeze({
          modes: Object.freeze({
            fly: Object.freeze({ grantMeters: 18 }),
          }),
          label: "Volare: 18 m",
        }),
      }),
    }),
  ]),
  "gaseous-form": Object.freeze([
    Object.freeze({
      id: "gaseous-form-movement",
      kind: "buff",
      label: "Forma gassosa · solo volo 3 m",
      detail: "La velocità di volare di 3 metri è l'unico metodo di movimento. Resistenza ai danni non magici e vantaggio ai TS su Forza, Destrezza e Costituzione. Non può attaccare, lanciare incantesimi, parlare né manipolare oggetti. L'incantesimo termina se scende a 0 PF.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "gaseous-form-fly-only", label: "Solo volo 3 m" }),
        Object.freeze({ id: "gaseous-form-nonmagical-resistance", label: "Res. danni non magici" }),
        Object.freeze({ id: "gaseous-form-save-advantage", label: "Vant. TS For/Des/Cos" }),
        Object.freeze({ id: "gaseous-form-no-attacks-spells", label: "No attacchi né incantesimi" }),
      ]),
      mechanics: Object.freeze({
        movement: Object.freeze({
          modes: Object.freeze({
            fly: Object.freeze({ grantMeters: 3 }),
          }),
          exclusiveModes: Object.freeze(["fly"]),
          label: "Forma Gassosa: solo volo 3 m",
        }),
      }),
    }),
  ]),
  haste: Object.freeze([
    Object.freeze({
      id: "haste-buff",
      kind: "buff",
      label: "Velocità ×2 · +2 CA · vant. TS Des · azione extra",
      detail: "La velocità è raddoppiata; ottiene +2 alla CA e vantaggio ai tiri salvezza su Destrezza. Può effettuare una sola azione aggiuntiva in ogni turno, limitata a Attacco (un solo attacco con arma), Scatto, Disimpegno, Nascondersi o Usare un Oggetto.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "haste-speed-double", label: "Vel ×2" }),
        Object.freeze({ id: "haste-armor-class", label: "CA +2" }),
        Object.freeze({ id: "haste-dexterity-save-advantage", label: "Vant. TS Des" }),
        Object.freeze({ id: "haste-extra-action", label: "Azione extra" }),
      ]),
    }),
  ]),
  "spider-climb": Object.freeze([
    Object.freeze({
      id: "spider-climb-speed",
      kind: "buff",
      label: "Scalare = velocità base",
      detail: "Concede una velocità di scalare pari alla velocità base sul terreno.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "spider-climb-speed-mode", label: "Scalare = Vel base" }),
      ]),
      mechanics: Object.freeze({
        movement: Object.freeze({
          modes: Object.freeze({
            climb: Object.freeze({ copyFrom: "walk" }),
          }),
          label: "Movimenti del Ragno",
        }),
      }),
    }),
  ]),
  "wind-walk": Object.freeze([
    Object.freeze({
      id: "wind-walk-form",
      kind: "buff",
      label: "Forma del vento · solo volo 90 m",
      detail: "In forma gassosa, volare 90 metri è l'unico metodo di movimento. Rimuovere questa etichetta quando si torna alla forma normale.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "wind-walk-exclusive-flight", label: "Solo volo 90 m" }),
      ]),
      manualRemoval: true,
      mechanics: Object.freeze({
        movement: Object.freeze({
          modes: Object.freeze({
            fly: Object.freeze({ grantMeters: 90 }),
          }),
          exclusiveModes: Object.freeze(["fly"]),
          label: "Camminare nel Vento: solo volo 90 m",
        }),
      }),
    }),
  ]),
  "bane": Object.freeze([
    Object.freeze({
      id: "attack-save-penalty",
      kind: "debuff",
      label: "-1d4 Att/TS",
      detail: "Sottrae 1d4 ai tiri per colpire e ai tiri salvezza.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "bane-attack-penalty", label: "Att −1d4" }),
        Object.freeze({ id: "bane-save-penalty", label: "TS −1d4" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        attackRoll: Object.freeze({ modifierDice: "-1d4" }),
        savingThrow: Object.freeze({ modifierDice: "-1d4" }),
      }),
    }),
  ]),
  "bless": Object.freeze([
    Object.freeze({
      id: "attack-save-bonus",
      kind: "buff",
      label: "+1d4 Att/TS",
      detail: "Aggiunge 1d4 ai tiri per colpire e ai tiri salvezza.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "bless-attack-bonus", label: "Att +1d4" }),
        Object.freeze({ id: "bless-save-bonus", label: "TS +1d4" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        attackRoll: Object.freeze({ modifierDice: "1d4" }),
        savingThrow: Object.freeze({ modifierDice: "1d4" }),
      }),
    }),
  ]),
  "blur": Object.freeze([
    Object.freeze({
      id: "incoming-attack-disadvantage",
      kind: "buff",
      label: "Attacchi contro: svant.",
      detail: "Gli attacchi contro il bersaglio subiscono svantaggio quando dipendono dalla vista.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "blur-incoming-attack-disadvantage", label: "Att. contro svant. (vista)" }),
      ]),
    }),
  ]),
  "chill-touch": Object.freeze([
    Object.freeze({
      id: "healing-blocked",
      kind: "debuff",
      label: "Niente recupero PF",
      detail: "Il bersaglio non può recuperare punti ferita. Un non morto ha anche svantaggio ai tiri per colpire contro il caster fino alla fine del prossimo turno del caster.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "chill-touch-healing-blocked", label: "No recupero PF" }),
      ]),
    }),
  ]),
  // Ray of Frost: −3 m (10 ft) of walking speed until the start of the caster's next turn (spell expiry).
  // A magical reduction: Freedom of Movement ignores it.
  "ray-of-frost": Object.freeze([
    Object.freeze({
      id: "speed-reduced",
      kind: "debuff",
      label: "Velocità −3 m",
      detail: "La velocità del bersaglio è ridotta di 3 metri.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "ray-of-frost-speed-reduced", label: "Vel −3 m" }),
      ]),
      mechanics: Object.freeze({
        movement: Object.freeze({
          addMeters: -3,
          appliesTo: Object.freeze(["walk"]),
          label: "Raggio di gelo (−3 m)",
        }),
      }),
    }),
  ]),
  // Shocking Grasp: no reactions until the start of the target's next turn (spell expiry).
  "shocking-grasp": Object.freeze([
    Object.freeze({
      id: "reactions-blocked",
      kind: "debuff",
      label: "Niente reazioni",
      detail: "Il bersaglio non può effettuare reazioni.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "shocking-grasp-reactions-blocked", label: "No reazioni" }),
      ]),
    }),
  ]),
  // Vicious Mockery: disadvantage on the next attack roll before the end of the target's next turn; the pill is
  // removed by hand once that attack is made.
  "vicious-mockery": Object.freeze([
    Object.freeze({
      id: "next-attack-disadvantage",
      kind: "debuff",
      label: "Prossimo attacco: svant.",
      detail: "Svantaggio al prossimo tiro per colpire prima della fine del suo prossimo turno; rimuovere l'etichetta dopo l'attacco.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "vicious-mockery-next-attack", label: "Pross. attacco: svant." }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  "divine-favor": Object.freeze([
    Object.freeze({
      id: "radiant-damage-bonus",
      kind: "buff",
      label: "+1d4 danni radiosi",
      detail: "Gli attacchi con arma infliggono 1d4 danni radiosi extra.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "divine-favor-radiant-damage", label: "+1d4 radiosi" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        damageBonus: Object.freeze({ dice: "1d4", type: "danni radiosi" }),
      }),
    }),
  ]),
  "faerie-fire": Object.freeze([
    Object.freeze({
      id: "incoming-attack-advantage",
      kind: "debuff",
      label: "Attacchi contro: vant.",
      detail: "Gli attacchi contro il bersaglio dispongono di vantaggio se l'attaccante può vederlo; il bersaglio non beneficia dell'invisibilità.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "faerie-fire-incoming-advantage", label: "Attacchi contro vant." }),
        Object.freeze({ id: "faerie-fire-no-invisibility", label: "No invis." }),
      ]),
    }),
  ]),
  "guidance": Object.freeze([
    Object.freeze({
      id: "ability-check-bonus",
      kind: "buff",
      label: "+1d4 prova",
      detail: "Aggiunge 1d4 a una prova di caratteristica; rimuovere l'etichetta dopo l'uso.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "guidance-ability-check-bonus", label: "Prova +1d4" }),
      ]),
      manualRemoval: true,
      mechanics: Object.freeze({
        deriveLabel: true,
        abilityCheck: Object.freeze({ modifierDice: "1d4" }),
      }),
    }),
  ]),
  "guiding-bolt": Object.freeze([
    Object.freeze({
      id: "next-attack-advantage",
      kind: "debuff",
      label: "Prossimo attacco: vant.",
      detail: "Il prossimo attacco contro il bersaglio dispone di vantaggio; rimuovere l'etichetta dopo l'attacco.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "guiding-bolt-next-attack-advantage", label: "Pross. attacco: vant." }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  "hunters-mark": Object.freeze([
    Object.freeze({
      id: "weapon-damage-bonus",
      kind: "debuff",
      label: "+1d6 danni dal caster",
      detail: "Il caster infligge 1d6 danni extra al bersaglio quando lo colpisce con un attacco con arma.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "hunters-mark-weapon-damage", label: "+1d6 danni dal caster" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        damageBonus: Object.freeze({ dice: "1d6", type: "danni", sourceOnly: true }),
      }),
    }),
  ]),
  "holy-aura": Object.freeze([
    Object.freeze({
      id: "holy-aura-protection",
      kind: "buff",
      label: "Vantaggio TS · svantaggio Att",
      detail: "Vantaggio ai tiri salvezza; gli attacchi contro il bersaglio hanno svantaggio. Un immondo o un non morto che lo colpisce in mischia fa un TS Costituzione: se fallisce, è accecato fino alla fine dell'incantesimo.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "holy-aura-saving-throw-advantage", label: "Vant. TS" }),
        Object.freeze({ id: "holy-aura-incoming-attack-disadvantage", label: "Attacchi contro svant." }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  "magic-weapon": Object.freeze([
    Object.freeze({
      id: "magic-weapon-bonus",
      kind: "buff",
      label: "Arma magica · +1",
      detail: "L'arma diventa magica e riceve un bonus di +1 ai tiri per colpire e ai danni.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "magic-weapon-magical", label: "Arma magica" }),
        Object.freeze({ id: "magic-weapon-attack-damage-bonus", label: "+1 Att/danni" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        weaponBonus: Object.freeze({
          label: "Arma magica",
          bonus: Object.freeze({
            base: 1,
            baseSlot: 2,
            perSlotAbove: 1,
            step: 2,
            max: 3,
          }),
        }),
      }),
    }),
  ]),
  "pass-without-trace": Object.freeze([
    Object.freeze({
      id: "stealth-bonus",
      kind: "buff",
      label: "+10 Furtività",
      detail: "Aggiunge 10 alle prove di Destrezza (Furtività).",
      summaryParts: Object.freeze([
        Object.freeze({ id: "pass-without-trace-stealth", label: "Furtività +10" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        abilityCheck: Object.freeze({ bonus: 10, skill: "Furtività" }),
      }),
    }),
  ]),
  "resistance": Object.freeze([
    Object.freeze({
      id: "saving-throw-bonus",
      kind: "buff",
      label: "+1d4 TS",
      detail: "Aggiunge 1d4 a un tiro salvezza; rimuovere l'etichetta dopo l'uso.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "resistance-saving-throw-bonus", label: "TS +1d4" }),
      ]),
      manualRemoval: true,
      mechanics: Object.freeze({
        deriveLabel: true,
        savingThrow: Object.freeze({ modifierDice: "1d4" }),
      }),
    }),
  ]),
  "shield": Object.freeze([
    Object.freeze({
      id: "armor-class-bonus",
      kind: "buff",
      label: "+5 CA",
      detail: "Aggiunge 5 alla Classe Armatura e protegge da Dardo Incantato.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "shield-armor-class", label: "+5 CA" }),
        Object.freeze({ id: "shield-magic-missile-immunity", label: "Imm. Dardo Incantato" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        armorClass: Object.freeze({ bonus: 5 }),
        immunities: Object.freeze(["magic-missile"]),
      }),
    }),
  ]),
  "shield-of-faith": Object.freeze([
    Object.freeze({
      id: "armor-class-bonus",
      kind: "buff",
      label: "+2 CA",
      detail: "Aggiunge 2 alla Classe Armatura.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "shield-of-faith-armor-class", label: "CA +2" }),
      ]),
      mechanics: Object.freeze({
        deriveLabel: true,
        armorClass: Object.freeze({ bonus: 2 }),
      }),
    }),
  ]),
  "true-strike": Object.freeze([
    Object.freeze({
      id: "first-attack-advantage",
      kind: "debuff",
      label: "Primo attacco: vant.",
      detail: "Il primo attacco del caster contro il bersaglio dispone di vantaggio; rimuovere l'etichetta dopo l'attacco.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "true-strike-first-attack-advantage", label: "Primo attacco: vant." }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  "tasha-lama-roboante": Object.freeze([
    Object.freeze({
      id: "movement-triggered-thunder-damage",
      kind: "debuff",
      label: "Movimento: danni tuono",
      detail: "Se il bersaglio si muove di almeno 1,5 metri, subisce i danni da tuono; rimuovere l'etichetta dopo l'attivazione.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "booming-blade-movement-trigger", label: "Movimento: danni tuono" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
      expiry: Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
    }),
  ]),
  "tasha-scheggia-della-mente": Object.freeze([
    Object.freeze({
      id: "next-saving-throw-penalty",
      kind: "debuff",
      label: "-1d4 prossimo TS",
      detail: "Sottrae 1d4 al prossimo tiro salvezza; rimuovere l'etichetta dopo il tiro.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "mind-shard-next-saving-throw-penalty", label: "Pross. TS −1d4" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
      expiry: Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
    }),
  ]),
  "legacy-tashas-mind-whip": Object.freeze([
    Object.freeze({
      id: "no-reaction-and-limited-turn-options",
      kind: "debuff",
      label: "No reazioni · turno limitato",
      detail: "Niente reazioni; nel turno successivo può scegliere soltanto movimento, azione o azione bonus.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "mind-whip-no-reactions", label: "No reaz." }),
        Object.freeze({ id: "mind-whip-limited-turn", label: "Solo mov./az./bonus" }),
      ]),
      expiry: Object.freeze({ mode: "turn-end", actor: "target", remaining: 1, anchor: "next-turn" }),
    }),
  ]),
  // Passive benefits of the 2014 texts (lotto L1 of docs/PIANO_AUTOMAZIONE_INCANTESIMI.md): what the spell grants,
  // as pills. Armour Class, rolls and defenses stay the table's: no mechanics change damage or HP.
  "mage-armor": Object.freeze([
    Object.freeze({
      id: "mage-armor-ac",
      kind: "buff",
      label: "CA 13 + Des",
      detail: "Senza armatura, la CA base del bersaglio diventa 13 + il suo modificatore di Destrezza. Termina se indossa un'armatura o se il caster la congeda.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "mage-armor-armor-class", label: "CA 13 + Des" }),
      ]),
    }),
  ]),
  "barkskin": Object.freeze([
    Object.freeze({
      id: "barkskin-ac",
      kind: "buff",
      label: "CA minima 16",
      detail: "La CA del bersaglio non può essere inferiore a 16, qualunque armatura indossi.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "barkskin-armor-class-floor", label: "CA min 16" }),
      ]),
    }),
  ]),
  "beacon-of-hope": Object.freeze([
    Object.freeze({
      id: "beacon-of-hope-benefits",
      kind: "buff",
      label: "Vant. TS Sag/morte · cure max",
      detail: "Vantaggio ai tiri salvezza su Saggezza e ai tiri salvezza contro la morte; ogni cura gli fa recuperare il massimo dei punti ferita possibili.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "beacon-of-hope-wisdom-save-advantage", label: "Vant. TS Sag" }),
        Object.freeze({ id: "beacon-of-hope-death-save-advantage", label: "Vant. TS morte" }),
        Object.freeze({ id: "beacon-of-hope-maximum-healing", label: "Cure al massimo" }),
      ]),
    }),
  ]),
  // The creatures that failed the Wisdom save at the cast.
  "enthrall": Object.freeze([
    Object.freeze({
      id: "enthrall-perception-disadvantage",
      kind: "debuff",
      label: "Svant. Percezione verso altri",
      detail: "Svantaggio alle prove di Saggezza (Percezione) per notare creature diverse dal caster, finché l'incantesimo dura o finché non può più sentirlo.",
      expiry: Object.freeze({ mode: "rounds", remaining: 10 }),
      summaryParts: Object.freeze([
        Object.freeze({ id: "enthrall-perception-disadvantage", label: "Svant. Percezione" }),
      ]),
    }),
  ]),
  "expeditious-retreat": Object.freeze([
    Object.freeze({
      id: "expeditious-retreat-dash",
      kind: "buff",
      label: "Scatto come azione bonus",
      detail: "Può effettuare l'azione di Scatto come azione bonus in ciascuno dei suoi turni.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "expeditious-retreat-bonus-dash", label: "Scatto: az. bonus" }),
      ]),
    }),
  ]),
  // 2014: immune to psychic damage (a real defense, for the consoles) and to being charmed. The rest stays at the table.
  "mind-blank": Object.freeze([
    Object.freeze({
      id: "mind-blank-immunities",
      kind: "buff",
      label: "Imm. psichici · Affascinato",
      detail: "Immune ai danni psichici e alla condizione affascinato. Nessun effetto ne percepisce le emozioni o ne legge i pensieri, e gli incantesimi di divinazione non lo raggiungono.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "damage-defense-immunity-psychic", label: "Imm. psichici" }),
        Object.freeze({ id: "mind-blank-charmed-immunity", label: "Imm. Affascinato" }),
        Object.freeze({ id: "mind-blank-no-divination", label: "No divinazione" }),
      ]),
      mechanics: Object.freeze({
        damageDefenses: Object.freeze({ immunities: Object.freeze(["psychic"]) }),
        conditionImmunities: Object.freeze({
          names: Object.freeze(["Affascinato"]),
          label: "Vuoto mentale: immunità",
        }),
      }),
    }),
  ]),
  "foresight": Object.freeze([
    Object.freeze({
      id: "foresight-benefits",
      kind: "buff",
      label: "Vant. tiri e TS · att. contro svant.",
      detail: "Non può essere sorpreso; vantaggio ai tiri per colpire, alle prove di caratteristica e ai tiri salvezza; le altre creature hanno svantaggio ai tiri per colpire contro di lui.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "foresight-no-surprise", label: "Non sorpreso" }),
        Object.freeze({ id: "foresight-roll-advantage", label: "Vant. att./prove/TS" }),
        Object.freeze({ id: "foresight-incoming-attack-disadvantage", label: "Att. contro svant." }),
      ]),
    }),
  ]),
  "jump": Object.freeze([
    Object.freeze({
      id: "jump-distance",
      kind: "buff",
      label: "Salto triplicato",
      detail: "La distanza di salto del bersaglio è triplicata.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "jump-distance-tripled", label: "Salto ×3" }),
      ]),
    }),
  ]),
  // An unwilling creature makes a Constitution save at the cast: the pill goes on the creatures that are lifted.
  "levitate": Object.freeze([
    Object.freeze({
      id: "levitate-lifted",
      kind: "debuff",
      label: "Levita: ±6 m in verticale",
      detail: "Fluttua in verticale: il caster può alzarlo o abbassarlo fino a 6 metri per turno. Si sposta in orizzontale solo spingendo o tirando un oggetto o una superficie a portata, come se scalasse; alla fine dell'incantesimo scende dolcemente a terra.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "levitate-vertical", label: "±6 m in verticale" }),
        Object.freeze({ id: "levitate-horizontal-by-pushing", label: "Orizzontale solo spingendo" }),
      ]),
    }),
  ]),
  // Suggestion ends when the caster or a companion damages the creature, not on any damage: the pill is removed by
  // hand (endsOnDamage would end it on every hit).
  "suggestion": Object.freeze([
    Object.freeze({
      id: "suggestion-compelled",
      kind: "debuff",
      label: "Segue la suggestione",
      detail: "Segue il corso d'azione suggerito dal caster finché l'incantesimo dura o finché non lo ha completato. Termina se il caster o un suo compagno lo danneggia: rimuovere l'etichetta.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "suggestion-follows", label: "Segue il suggerimento" }),
        Object.freeze({ id: "suggestion-ends-on-ally-damage", label: "Danno dal caster o alleati: fine" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  // Mass Suggestion ends for one creature at a time: removing its pill leaves the others under the spell.
  "mass-suggestion": Object.freeze([
    Object.freeze({
      id: "mass-suggestion-compelled",
      kind: "debuff",
      label: "Segue la suggestione",
      detail: "Segue il corso d'azione suggerito dal caster per tutta la durata o finché non lo ha completato. Per questa creatura termina se il caster o un suo compagno la danneggia: rimuovere l'etichetta.",
      expiry: Object.freeze({ mode: "rounds", remaining: 14400 }),
      summaryParts: Object.freeze([
        Object.freeze({ id: "mass-suggestion-follows", label: "Segue il suggerimento" }),
        Object.freeze({ id: "mass-suggestion-ends-on-ally-damage", label: "Danno dal caster o alleati: fine" }),
      ]),
      manualRemoval: true,
    }),
  ]),
  "protection-from-evil-and-good": Object.freeze([
    Object.freeze({
      id: "protection-from-evil-and-good-ward",
      kind: "buff",
      label: "Svant. ai loro att. · no charme/paura",
      detail: "Aberrazioni, celestiali, elementali, folletti, immondi e non morti hanno svantaggio ai tiri per colpire contro il bersaglio, che non può essere affascinato, spaventato né posseduto da loro; se lo è già, ha vantaggio al nuovo tiro salvezza.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "protection-from-evil-and-good-attack-disadvantage", label: "Svant. att. da 6 tipi" }),
        Object.freeze({ id: "protection-from-evil-and-good-no-charm-fear-possession", label: "No charme/paura/possessione" }),
      ]),
    }),
  ]),
  // The poison resistance is applied to damage (damageDefensesCore.js: the PC attack and boss consoles); its mini
  // pill keeps the id the defenses derive, so it shows once.
  "protection-from-poison": Object.freeze([
    Object.freeze({
      id: "protection-from-poison-ward",
      kind: "buff",
      label: "Vant. TS veleno · res. veleno",
      detail: "Al lancio toglie Avvelenato, un veleno solo se ne ha più d'uno. Vantaggio ai tiri salvezza per non essere avvelenato e resistenza ai danni da veleno.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "protection-from-poison-save-advantage", label: "Vant. TS avvelenato" }),
        Object.freeze({ id: "damage-defense-resistance-poison", label: "Res. veleno" }),
      ]),
      mechanics: Object.freeze({
        damageDefenses: Object.freeze({ resistances: Object.freeze(["poison"]) }),
      }),
    }),
  ]),
  // An unwilling creature makes a Dexterity save at the cast: the pill goes on the creature enclosed.
  "resilient-sphere": Object.freeze([
    Object.freeze({
      id: "resilient-sphere-enclosed",
      kind: "debuff",
      label: "Chiuso nella sfera",
      detail: "Racchiuso in una sfera di forza: nulla la attraversa, né dentro né fuori, e i danni non la colpiscono. Con un'azione può farla rotolare a metà della sua velocità; Disintegrazione la distrugge senza danneggiare chi è dentro.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "resilient-sphere-nothing-passes", label: "Nulla entra né esce" }),
        Object.freeze({ id: "resilient-sphere-roll", label: "Rotola a metà vel." }),
      ]),
    }),
  ]),
  "stoneskin": Object.freeze([
    Object.freeze({
      id: "stoneskin-resistance",
      kind: "buff",
      label: "Res. C/P/T non magici",
      detail: "Resistenza ai danni contundenti, perforanti e taglienti non magici.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "stoneskin-nonmagical-resistance", label: "Res. C/P/T non magici" }),
      ]),
    }),
  ]),
  // Lotto L2 (2014 texts). Awaken: charmed for 30 days or until the caster or a companion harms it, not on any
  // damage, so its pill is removed by hand.
  "awaken": Object.freeze([
    Object.freeze({
      id: "awaken-charmed",
      kind: "debuff",
      label: "Affascinato dal caster",
      detail: "La bestia o il vegetale risvegliato ha Intelligenza 10 ed è affascinato dal caster per 30 giorni. Termina prima se il caster o un suo compagno gli fanno qualcosa di dannoso: rimuovere l'etichetta. Dopo, sceglie da sé se restare amichevole.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "awaken-charmed-by-caster", label: "Affascinato dal caster" }),
        Object.freeze({ id: "awaken-ends-on-harm", label: "Danno dal caster o alleati: fine" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  // Maze: banished to a labyrinth; a DC 20 Intelligence check as an action frees it and ends the spell.
  "maze": Object.freeze([
    Object.freeze({
      id: "maze-banished",
      kind: "debuff",
      label: "Nel labirinto",
      detail: "Esiliato in un semipiano labirintico finché dura l'incantesimo. Con un'azione può tentare di uscire con una prova di Intelligenza CD 20: se riesce, l'incantesimo termina e ricompare dove era (o nello spazio libero più vicino). Minotauri e demoni goristro riescono automaticamente.",
      summaryParts: Object.freeze([
        Object.freeze({ id: "maze-banished-state", label: "Esiliato" }),
        Object.freeze({ id: "maze-escape-check", label: "Azione: prova Int CD 20" }),
      ]),
      manualRemoval: true,
      endsParentOnRemoval: true,
    }),
  ]),
  ...SUPPLEMENT_EFFECTS,
  ...PHB2014_EFFECTS,
});

const SPELL_SUMMARY_DEFINITIONS = Object.freeze({
  "hypnotic-pattern": Object.freeze({
    id: "hypnotic-pattern",
    summaryParts: Object.freeze([
      Object.freeze({ id: "hypnotic-pattern-speed-zero", label: "Vel 0" }),
    ]),
  }),
  // CAP-TERRAIN, lotto G1 (decision T3): what the wall does to what crosses it, to read at the table.
  "xanathar-muro-dacqua": Object.freeze({
    id: "xanathar-muro-dacqua",
    summaryParts: Object.freeze([
      Object.freeze({ id: "wall-of-water-ranged", label: "A distanza: svant." }),
      Object.freeze({ id: "wall-of-water-fire", label: "Fuoco ½" }),
    ]),
  }),
  "antilife-shell": Object.freeze({
    id: "antilife-shell",
    summaryParts: Object.freeze([
      Object.freeze({ id: "antilife-shell-no-crossing", label: "Non attraversabile" }),
    ]),
  }),
  "wind-wall": Object.freeze({
    id: "wind-wall",
    summaryParts: Object.freeze([
      Object.freeze({ id: "wind-wall-length", label: "15 m" }),
      Object.freeze({ id: "wind-wall-ordinary-projectiles", label: "Proiettili ordinari: miss" }),
      Object.freeze({ id: "wind-wall-no-gas", label: "No gas" }),
      Object.freeze({ id: "wind-wall-small-flying", label: "Piccoli volanti: no pass" }),
    ]),
  }),
  "phb2014-aura-di-vitalita": Object.freeze({
    id: "aura-of-vitality",
    summaryParts: Object.freeze([
      Object.freeze({ id: "aura-of-vitality-radius", label: "9 m" }),
      Object.freeze({ id: "aura-of-vitality-bonus-heal", label: "Bonus · Cura 2d6" }),
    ]),
  }),
  "flame-blade": Object.freeze({
    id: "flame-blade-damage",
    summaryParts: Object.freeze([
      Object.freeze({ id: "flame-blade-fire-damage", label: "3d6 fuoco" }),
    ]),
    mechanics: Object.freeze({
      deriveLabel: true,
      damageBonus: Object.freeze({
        total: true,
        dice: Object.freeze({
          count: Object.freeze({
            base: 3,
            baseSlot: 2,
            perSlotAbove: 1,
            step: 2,
            max: 6,
          }),
          sides: 6,
        }),
        type: "fuoco",
      }),
    }),
  }),
  ...SUPPLEMENT_SUMMARY_DEFINITIONS,
});

// Absorb Elements: the Italian label of its choice and the damage type of the resistance.
const ABSORB_ELEMENTS_TYPE_IDS = Object.freeze({
  acido: "acid", freddo: "cold", fulmine: "lightning", fuoco: "fire", tuono: "thunder",
});
// CAP-REACTION (2014): the attacker within reach that hits the creature takes the damage (the consoles offer it).
const fireShieldChoice = (id, label, resistance, damageType, damageLabel) => Object.freeze({
  id,
  label,
  effects: Object.freeze([Object.freeze({
    id: `fire-shield-${id}`,
    kind: "buff",
    label: `${label} · Res. ${resistance.label}`,
    detail: `Resistenza ai danni da ${resistance.label}; chi lo colpisce con un attacco in mischia entro 1,5 m subisce 2d8 danni da ${damageLabel}.`,
    summaryParts: Object.freeze([
      Object.freeze({ id: `damage-defense-resistance-${resistance.id}`, label: `Res. ${resistance.label}` }),
      Object.freeze({ id: `fire-shield-${id}-retaliation`, label: `Ritorsione 2d8 ${damageLabel}` }),
    ]),
    mechanics: Object.freeze({
      damageDefenses: Object.freeze({ resistances: Object.freeze([resistance.id]) }),
      retaliation: Object.freeze({ dice: "2d8", type: damageType, meleeOnly: true, reachMeters: 1.5, label: "Scudo di fuoco" }),
    }),
  })]),
});

const SPELL_EFFECT_CHOICES = Object.freeze({
  "fire-shield": Object.freeze([
    fireShieldChoice("warm", "Scudo ardente", { id: "cold", label: "freddo" }, "fire", "fuoco"),
    fireShieldChoice("chill", "Scudo gelido", { id: "fire", label: "fuoco" }, "cold", "freddo"),
  ]),
  "acid-arrow": Object.freeze([
    Object.freeze({ id: "hit", label: "Colpito" }),
    Object.freeze({ id: "miss", label: "Mancato" }),
  ]),
  "alter-self": Object.freeze([
    Object.freeze({
      id: "aquatic-adaptation",
      label: "Adattamento acquatico",
      effects: Object.freeze([ALTER_SELF_EFFECTS["aquatic-adaptation"]]),
    }),
    Object.freeze({
      id: "natural-weapons",
      label: "Armi naturali",
      effects: Object.freeze([ALTER_SELF_EFFECTS["natural-weapons"]]),
    }),
    Object.freeze({
      id: "change-appearance",
      label: "Cambiare aspetto",
      effects: Object.freeze([ALTER_SELF_EFFECTS["change-appearance"]]),
    }),
  ]),
  // CAP-ORIGIN, lotto O3: the energy of the breath, chosen at the cast. The creature touched breathes it with its action,
  // in its attack console, with the caster's DC (spellGrantedActionsCore.js).
  [DRAGON_BREATH_SPELL_ID]: Object.freeze(DRAGON_BREATH_TYPES.map((type) => Object.freeze({
    id: type.id,
    label: `${type.label.charAt(0).toUpperCase()}${type.label.slice(1)}`,
    effects: Object.freeze([Object.freeze({
      id: "dragon-breath-action",
      kind: "buff",
      label: `Azione: soffio (${type.label})`,
      detail: `Con un'azione la creatura soffia un cono di 4,5 m di ${type.label}: TS Destrezza con la CD del caster, metà danni se lo supera. Si risolve nella sua console attacchi.`,
      summaryParts: Object.freeze([
        Object.freeze({ id: "dragon-breath-available-action", label: `Soffio: ${type.label}` }),
      ]),
    })]),
  }))),
  "xanathar-assorbire-elementi": Object.freeze([
    ...["acido", "freddo", "fulmine", "fuoco", "tuono"].map((type) => Object.freeze({
      id: type,
      label: `Assorbi: ${type}`,
      effects: Object.freeze([
        Object.freeze({
          id: `resistance-${type}`,
          kind: "buff",
          label: `Res. ${type}`,
          detail: `Resistenza ai danni da ${type} fino all'inizio del prossimo turno del caster.`,
          summaryParts: Object.freeze([
            Object.freeze({ id: `damage-defense-resistance-${ABSORB_ELEMENTS_TYPE_IDS[type]}`, label: `Res. ${type}` }),
          ]),
          // CAP-REACTION: a real resistance, applied by the attack consoles to the triggering damage too.
          mechanics: Object.freeze({
            damageDefenses: Object.freeze({ resistances: Object.freeze([ABSORB_ELEMENTS_TYPE_IDS[type]]) }),
          }),
          expiry: Object.freeze({ mode: "turn-start", actor: "source", remaining: 1, anchor: "next-turn" }),
        }),
        Object.freeze({
          id: `next-melee-hit-${type}`,
          kind: "buff",
          label: `+1d6 ${type} in mischia`,
          detail: `Il prossimo colpo in mischia nel turno successivo infligge 1d6 danni da ${type}; rimuovere l'etichetta dopo il colpo.`,
          summaryParts: Object.freeze([
            Object.freeze({
              id: `absorb-elements-melee-damage-${type}`,
              label: `+1d6 ${type} in mischia`,
            }),
          ]),
          mechanics: Object.freeze({
            deriveLabel: true,
            damageBonus: Object.freeze({
              dice: Object.freeze({
                count: Object.freeze({ base: 1, baseSlot: 1, perSlotAbove: 1 }),
                sides: 6,
              }),
              type,
            }),
          }),
          manualRemoval: true,
          endsParentOnRemoval: true,
          expiry: Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" }),
        }),
      ]),
    })),
  ]),
  "bestow-curse": Object.freeze([
    Object.freeze({
      id: "ability-strength",
      label: "Svantaggio Forza",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-strength",
        kind: "debuff",
        label: "Svant. prove/TS For",
        detail: "Svantaggio alle prove e ai tiri salvezza su Forza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-strength-checks", label: "Svant. prove For" }),
          Object.freeze({ id: "curse-strength-saves", label: "Svant. TS For" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "ability-dexterity",
      label: "Svantaggio Destrezza",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-dexterity",
        kind: "debuff",
        label: "Svant. prove/TS Des",
        detail: "Svantaggio alle prove e ai tiri salvezza su Destrezza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-dexterity-checks", label: "Svant. prove Des" }),
          Object.freeze({ id: "curse-dexterity-saves", label: "Svant. TS Des" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "ability-constitution",
      label: "Svantaggio Costituzione",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-constitution",
        kind: "debuff",
        label: "Svant. prove/TS Cos",
        detail: "Svantaggio alle prove e ai tiri salvezza su Costituzione.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-constitution-checks", label: "Svant. prove Cos" }),
          Object.freeze({ id: "curse-constitution-saves", label: "Svant. TS Cos" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "ability-intelligence",
      label: "Svantaggio Intelligenza",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-intelligence",
        kind: "debuff",
        label: "Svant. prove/TS Int",
        detail: "Svantaggio alle prove e ai tiri salvezza su Intelligenza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-intelligence-checks", label: "Svant. prove Int" }),
          Object.freeze({ id: "curse-intelligence-saves", label: "Svant. TS Int" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "ability-wisdom",
      label: "Svantaggio Saggezza",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-wisdom",
        kind: "debuff",
        label: "Svant. prove/TS Sag",
        detail: "Svantaggio alle prove e ai tiri salvezza su Saggezza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-wisdom-checks", label: "Svant. prove Sag" }),
          Object.freeze({ id: "curse-wisdom-saves", label: "Svant. TS Sag" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "ability-charisma",
      label: "Svantaggio Carisma",
      effects: Object.freeze([Object.freeze({
        id: "curse-ability-charisma",
        kind: "debuff",
        label: "Svant. prove/TS Car",
        detail: "Svantaggio alle prove e ai tiri salvezza su Carisma.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-charisma-checks", label: "Svant. prove Car" }),
          Object.freeze({ id: "curse-charisma-saves", label: "Svant. TS Car" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "attacks-against-caster",
      label: "Svantaggio contro il caster",
      effects: Object.freeze([Object.freeze({
        id: "curse-attacks-against-caster",
        kind: "debuff",
        label: "Svant. attacchi vs caster",
        detail: "Svantaggio ai tiri per colpire contro il caster.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-attacks-against-caster-penalty", label: "Svant. attacchi vs caster" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "wasted-action",
      label: "Possibile azione sprecata",
      effects: Object.freeze([Object.freeze({
        id: "curse-wasted-action",
        kind: "debuff",
        label: "TS Sag o perde azione",
        detail: "All'inizio del turno effettua un TS Saggezza; se fallisce, spreca l'azione.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-wasted-action-consequence", label: "Azione persa se fallisce" }),
        ]),
        saveReminder: Object.freeze({
          ability: "wis",
          timing: "turn-start",
          dcSource: "source-spell",
          success: "keep-effect",
          label: "Se fallisce, spreca l'azione; la maledizione permane.",
        }),
        manualRemoval: true,
      })]),
    }),
    Object.freeze({
      id: "extra-necrotic-damage",
      label: "Danni necrotici extra",
      effects: Object.freeze([Object.freeze({
        id: "curse-extra-necrotic-damage",
        kind: "debuff",
        label: "+1d8 necrotici dal caster",
        detail: "Gli attacchi e gli incantesimi del caster infliggono 1d8 danni necrotici extra.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "curse-extra-necrotic-damage-bonus", label: "+1d8 necrotici dal caster" }),
        ]),
      })]),
    }),
  ]),
  "enhance-ability": Object.freeze([
    Object.freeze({
      id: "fox-cunning",
      label: "Astuzia della volpe",
      effects: Object.freeze([Object.freeze({
        id: "intelligence-check-advantage",
        kind: "buff",
        label: "Vant. prove Int",
        detail: "Vantaggio alle prove di Intelligenza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-intelligence-checks", label: "Vant. prove Int" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "bull-strength",
      label: "Forza del toro",
      effects: Object.freeze([Object.freeze({
        id: "strength-check-advantage",
        kind: "buff",
        label: "Vant. prove For · Trasporto x2",
        detail: "Vantaggio alle prove di Forza e capacità di trasporto raddoppiata.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-strength-checks", label: "Vant. prove For" }),
          Object.freeze({ id: "enhance-strength-carrying", label: "Trasporto ×2" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "cats-grace",
      label: "Grazia del gatto",
      effects: Object.freeze([Object.freeze({
        id: "dexterity-check-advantage",
        kind: "buff",
        label: "Vant. prove Des · Cadute 6m",
        detail: "Vantaggio alle prove di Destrezza e nessun danno dalle cadute fino a 6 metri.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-dexterity-checks", label: "Vant. prove Des" }),
          Object.freeze({ id: "enhance-dexterity-falling", label: "Cadute ≤6 m: 0 danni" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "bears-endurance",
      label: "Resistenza dell'orso",
      effects: Object.freeze([Object.freeze({
        id: "constitution-check-advantage",
        kind: "buff",
        label: "Vant. prove Cos · 2d6 PF temp",
        detail: "Vantaggio alle prove di Costituzione e 2d6 punti ferita temporanei.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-constitution-checks", label: "Vant. prove Cos" }),
          Object.freeze({ id: "enhance-constitution-temporary-hit-points", label: "2d6 PF temp." }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "owls-wisdom",
      label: "Saggezza del gufo",
      effects: Object.freeze([Object.freeze({
        id: "wisdom-check-advantage",
        kind: "buff",
        label: "Vant. prove Sag",
        detail: "Vantaggio alle prove di Saggezza.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-wisdom-checks", label: "Vant. prove Sag" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "eagles-splendor",
      label: "Splendore dell'aquila",
      effects: Object.freeze([Object.freeze({
        id: "charisma-check-advantage",
        kind: "buff",
        label: "Vant. prove Car",
        detail: "Vantaggio alle prove di Carisma.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enhance-charisma-checks", label: "Vant. prove Car" }),
        ]),
      })]),
    }),
  ]),
  "enlarge-reduce": Object.freeze([
    Object.freeze({
      id: "enlarge",
      label: "Ingrandire",
      effects: Object.freeze([Object.freeze({
        id: "enlarged",
        kind: "buff",
        label: "Taglia +1 · Vant. For/TS · +1d4",
        detail: "Taglia aumentata, vantaggio a prove e TS Forza, 1d4 danni extra con le armi.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "enlarged-size", label: "Taglia +1" }),
          Object.freeze({ id: "enlarged-strength", label: "Vant. For/TS" }),
          Object.freeze({ id: "enlarged-weapon-damage", label: "+1d4 armi" }),
        ]),
      })]),
    }),
    Object.freeze({
      id: "reduce",
      label: "Ridurre",
      effects: Object.freeze([Object.freeze({
        id: "reduced",
        kind: "debuff",
        label: "Taglia -1 · Svant. For/TS · -1d4",
        detail: "Taglia ridotta, svantaggio a prove e TS Forza, 1d4 danni in meno con le armi.",
        summaryParts: Object.freeze([
          Object.freeze({ id: "reduced-size", label: "Taglia −1" }),
          Object.freeze({ id: "reduced-strength", label: "Svant. For/TS" }),
          Object.freeze({ id: "reduced-weapon-damage", label: "−1d4 armi" }),
        ]),
      })]),
    }),
  ]),
  // The resistance of the type chosen is applied to damage (damageDefensesCore.js), with the defenses' own mini pill id.
  "protection-from-energy": Object.freeze([
    ...[["acido", "acid"], ["freddo", "cold"], ["fulmine", "lightning"], ["fuoco", "fire"], ["tuono", "thunder"]]
      .map(([type, damageType]) => Object.freeze({
        id: type,
        label: `Resistenza: ${type}`,
        effects: Object.freeze([Object.freeze({
          id: `resistance-${type}`,
          kind: "buff",
          label: `Res. ${type}`,
          detail: `Resistenza ai danni da ${type}.`,
          summaryParts: Object.freeze([
            Object.freeze({ id: `damage-defense-resistance-${damageType}`, label: `Res. ${type}` }),
          ]),
          mechanics: Object.freeze({
            damageDefenses: Object.freeze({ resistances: Object.freeze([damageType]) }),
          }),
        })]),
      })),
  ]),
  contagion: CONTAGION_EFFECT_CHOICES,
  ...SUPPLEMENT_EFFECT_CHOICES,
  ...PHB2014_EFFECT_CHOICES,
});

const SUPPLEMENT_BY_ID = new Map(
  (Array.isArray(supplementData?.spells) ? supplementData.spells : [])
    .map((spell) => [spell.id, spell])
);

function supplementRuntimeSpell(id) {
  const spell = SUPPLEMENT_BY_ID.get(id);
  if (!spell) throw new Error(`Missing normalized supplement spell: ${id}`);
  const tracking = SUPPLEMENT_TRACKING[id] || null;
  const catalogLabel = spell.review?.nameCollisionWith
    ? `${spell.name} (${spell.sourceTitle.replace(/^Calderone Omnicomprensivo di\s+/u, "")})`
    : spell.name;
  return Object.freeze({
    id: spell.id,
    name: spell.name,
    level: spell.level,
    duration: spell.duration,
    defaultTurns: tracking?.defaultTurns ?? spell.defaultTurns,
    concentration: spell.concentration,
    trackable: tracking?.trackable === true,
    catalogLabel,
    range: spell.range,
    area: spell.areaCandidate,
    targetModeCandidate: spell.targetModeCandidate,
    source: spell.source,
    sourceTitle: spell.sourceTitle,
    italianReference: Object.freeze({
      id: spell.id,
      name: spell.name,
      level: spell.level,
      school: spell.school,
      ritual: spell.ritual,
      castingTime: spell.castingTime,
      range: spell.range,
      components: spell.components,
      duration: spell.duration,
      concentration: spell.concentration,
      // The text is in the GM's private pack of the manual (compendio delle regole, fase 2), read by spellbookCatalog.js.
      privateSource: spell.source,
      privateTextId: spell.id,
      sourceTitle: spell.sourceTitle,
      sourcePageRange: spell.sourcePageRange,
    }),
  });
}

const SUPPLEMENT_RUNTIME = Object.freeze([
  ...Array.from(SUPPLEMENT_BY_ID.keys())
    .filter((id) => id !== "tasha-scudiscio-mentale-di-tasha")
    .map(supplementRuntimeSpell),
]);

const PHB2014_EXTRA_BY_ID = new Map(
  (Array.isArray(phb2014ExtraData?.spells) ? phb2014ExtraData.spells : [])
    .map((spell) => [spell.id, spell])
);

function phb2014ExtraRuntimeSpell(id) {
  const spell = PHB2014_EXTRA_BY_ID.get(id);
  if (!spell) throw new Error(`Missing normalized PHB 2014 spell: ${id}`);
  const tracking = PHB2014_TRACKING[id] || null;
  return Object.freeze({
    id: spell.id,
    name: spell.name,
    level: spell.level,
    duration: spell.duration,
    defaultTurns: tracking?.defaultTurns ?? spell.defaultTurns,
    concentration: spell.concentration,
    trackable: tracking?.trackable === true,
    catalogLabel: spell.name,
    range: spell.range,
    area: spell.areaCandidate,
    targetModeCandidate: spell.targetModeCandidate,
    source: spell.source,
    sourceTitle: spell.sourceTitle,
    italianReference: Object.freeze({
      id: spell.id,
      name: spell.name,
      level: spell.level,
      school: spell.school,
      ritual: spell.ritual,
      castingTime: spell.castingTime,
      range: spell.range,
      components: spell.components,
      duration: spell.duration,
      concentration: spell.concentration,
      // The text is in the GM's private pack of the manual (compendio delle regole, fase 2), read by spellbookCatalog.js.
      privateSource: spell.source,
      privateTextId: spell.id,
      sourceTitle: spell.sourceTitle,
      sourcePageRange: spell.sourcePageRange,
    }),
  });
}

const PHB2014_EXTRA_RUNTIME = Object.freeze(
  Array.from(PHB2014_EXTRA_BY_ID.keys()).map(phb2014ExtraRuntimeSpell)
);

const TASHAS_MIND_WHIP = supplementRuntimeSpell("tasha-scudiscio-mentale-di-tasha");

const LEGACY_MANUAL = Object.freeze([
  {
    id: "legacy-crusaders-mantle",
    name: "Manto del Crociato",
    level: 3,
    duration: "Up to 1 minute",
    concentration: true,
    range: "Self",
    area: Object.freeze({ type: "radius", sizeText: "9 metri", confidence: "candidate" }),
    source: "legacy",
    sourceTitle: "Manuale del Giocatore 2014",
    italianReference: Object.freeze({
      id: "legacy-crusaders-mantle",
      name: "Manto del Crociato",
      level: 3,
      school: "Invocazione",
      ritual: false,
      castingTime: "1 azione",
      range: "Incantatore (raggio di 9 metri)",
      components: "V",
      duration: "Concentrazione, fino a 1 minuto",
      concentration: true,
      privateSource: "phb2014",
      privateTextId: "legacy-crusaders-mantle",
      sourceTitle: "Manuale del Giocatore 2014",
    }),
  },
  {
    id: "legacy-tashas-mind-whip",
    name: "Scudiscio Mentale di Tasha",
    level: 2,
    duration: "1 round",
    defaultTurns: 1,
    concentration: false,
    damageType: "psychic",
    range: TASHAS_MIND_WHIP.range,
    area: null,
    source: "legacy",
    sourceTitle: TASHAS_MIND_WHIP.sourceTitle,
    italianReference: Object.freeze({
      ...TASHAS_MIND_WHIP.italianReference,
      id: "legacy-tashas-mind-whip",
    }),
  },
]);

function normalizeLookup(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function durationToRounds(duration) {
  const clean = String(duration || "").trim().toLocaleLowerCase();
  const match = clean.match(/^(?:up to\s+)?(\d+)\s+(round|minute|hour|day)s?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  const multiplier = {
    round: 1,
    minute: 10,
    hour: 600,
    day: 14400,
  }[match[2]];
  return Number.isFinite(amount) && multiplier ? amount * multiplier : null;
}

function durationTurnsForSlot(spell, castContext = {}) {
  const rule = spell?.durationBySlot;
  if (!rule || !rule.turnsBySlot || typeof rule.turnsBySlot !== "object") return null;
  const baseSlot = Math.max(
    1,
    Math.floor(Number(rule.baseSlot) || Number(spell?.level) || 1),
  );
  const requestedSlot = Math.floor(Number(castContext?.slotLevel));
  const slotLevel = Number.isFinite(requestedSlot)
    ? Math.max(baseSlot, Math.min(9, requestedSlot))
    : baseSlot;
  const levels = Object.keys(rule.turnsBySlot)
    .map(Number)
    .filter((level) => Number.isInteger(level) && level <= slotLevel)
    .sort((left, right) => left - right);
  const selectedLevel = levels.length ? levels[levels.length - 1] : null;
  const turns = selectedLevel === null ? null : Number(rule.turnsBySlot[selectedLevel]);
  return Number.isFinite(turns) && turns > 0 ? Math.floor(turns) : null;
}

export function getSpellDurationTurns(value, castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  const turns=durationTurnsForSlot(spell, castContext)
    ?? (Number.isFinite(Number(spell?.defaultTurns)) && Number(spell.defaultTurns) > 0
      ? Math.floor(Number(spell.defaultTurns))
      : null)
    ?? durationToRounds(spell?.duration)
    ?? null;
  return castContext?.extendedSpell ? extendedSpellTurns(spell,turns,castContext) ?? turns : turns;
}

// Some instantaneous spells track a secondary effect. Its lifetime is not the duration of the spell.
export function extendedSpellTurns(spell,turns,castContext = {}) {
  if (Number(spell?.durationBySlot?.manualFromSlot) <= Number(castContext?.slotLevel)) return null;
  if (!Number.isInteger(turns) || turns<10 || turns>=14400 ||
      !/\b(?:minutes?|hours?|minut[oi]|or[ae]|rounds?)\b/i.test(spell?.duration || "")) return null;
  return Math.min(14400,turns*2);
}

const RAW_SPELLS = Array.isArray(catalogData?.spells) ? catalogData.spells : [];
const SPELL_TRACKING_OVERRIDES = Object.freeze({
  "blink": Object.freeze({ trackable: true, defaultTurns: 10 }),
  "acid-arrow": Object.freeze({ trackable: true, defaultTurns: 1 }),
  "power-word-stun": Object.freeze({ trackable: true, defaultTurns: 1 }),
  "ray-of-frost": Object.freeze({ trackable: true, defaultTurns: 1 }),
  // Instantaneous, but its difficult terrain lasts until the end of the caster's next turn (lotto L3).
  "ice-storm": Object.freeze({ trackable: true, defaultTurns: 1 }),
  // Instantaneous, but its charm lasts 30 days (lotto L2).
  "awaken": Object.freeze({ trackable: true, defaultTurns: 30 * 14400 }),
  // Instantaneous, but its berries keep their potency for 24 hours (CAP-RESOURCE).
  "goodberry": Object.freeze({ trackable: true, defaultTurns: 14400 }),
  // Instantaneous, but its overgrowth stays until the GM takes it off (CAP-TERRAIN, decision T2).
  "plant-growth": Object.freeze({ trackable: true, defaultTurns: 14400 }),
  // The sphere of the triggered glyph lasts 10 minutes; the glyph itself has its own expiry (spellCastPhaseCore.js).
  "symbol": Object.freeze({ trackable: true, defaultTurns: 100 }),
});
const ITALIAN_NAMES = italianData?.names && typeof italianData.names === "object"
  ? italianData.names
  : {};
const MISSING_ITALIAN_NAMES = RAW_SPELLS.filter((spell) => !ITALIAN_NAMES[spell.id]);
if (MISSING_ITALIAN_NAMES.length) {
  throw new Error(
    "Missing Italian spell names: "
    + MISSING_ITALIAN_NAMES.map((spell) => spell.id).join(", ")
  );
}

// A pill that counts the spell's whole duration by itself follows the duration of this cast (Mass Suggestion: 10 days with a
// 7th-level slot; Geas: until dispelled with a 9th-level one).
function effectForCastDuration(effect, spell, castContext = {}) {
  const rule = spell?.durationBySlot;
  if ((!rule && !castContext?.extendedSpell) || effect?.expiry?.mode !== "rounds" || Number(effect.expiry.remaining) !== Number(spell?.defaultTurns)) return effect;
  if (Number(rule?.manualFromSlot) <= Math.floor(Number(castContext?.slotLevel))) return { ...effect, expiry: { mode: "manual" } };
  const turns = getSpellDurationTurns(spell, castContext);
  return turns ? { ...effect, expiry: { ...effect.expiry, remaining: turns } } : effect;
}

function effectSaveRule(effect, spell) {
  const expiry = effect?.expiry
    || (spell?.concentration ? CONCENTRATION_EXPIRY : spell?.expiry)
    || null;
  return Object.freeze({
    condition: String(effect?.label || "").trim(),
    effectId: String(effect?.id || "").trim(),
    effectKind: effect?.kind,
    effectDetail: String(effect?.detail || "").trim(),
    ...(effect?.mechanics && typeof effect.mechanics === "object"
      ? { mechanics: effect.mechanics }
      : {}),
    ...(Array.isArray(effect?.summaryParts)
      ? { summaryParts: effect.summaryParts }
      : {}),
    ...(effect?.saveReminder && typeof effect.saveReminder === "object"
      ? { saveReminder: effect.saveReminder }
      : {}),
    ...(effect?.deferredEffects !== undefined || effect?.deferredEffect !== undefined
      ? { deferredEffects: effect.deferredEffects ?? effect.deferredEffect }
      : {}),
    ...(effect?.manualRemoval === true ? { manualRemoval: true } : {}),
    ...(effect?.endsParentOnRemoval === true ? { endsParentOnRemoval: true } : {}),
    ...(effect?.parentRemoval === "target" || effect?.parentRemoval === "spell"
      ? { parentRemoval: effect.parentRemoval }
      : {}),
    ...(expiry ? { expiry } : {}),
  });
}

function scopedParentRemovalRule(rule, spell) {
  if (
    !AREA_POPOVER_SAVE_SPELL_ID_SET.has(spell?.id)
    || spell?.concentration !== true
    || rule?.endsParentOnRemoval !== true
    || rule?.options?.parentEffectId === ""
    || rule?.parentRemoval === "target"
    || rule?.parentRemoval === "spell"
  ) {
    return rule;
  }
  return Object.freeze({ ...rule, parentRemoval: "target" });
}

// D6: these spells keep their conditions in AUTOMATION, where the other surfaces read them; who fails the save gets them.
const SAVE_RULES_FROM_AUTOMATION = new Set([
  "animal-friendship",
  "charm-person",
  "dominate-beast",
  "dominate-monster",
  "dominate-person",
  "hideous-laughter",
  "phantasmal-killer",
  "ray-of-enfeeblement",
  "xanathar-charme-sui-mostri",
  "xanathar-incuti-paura",
]);

function automationSaveRules(spell) {
  if (!SAVE_RULES_FROM_AUTOMATION.has(spell?.id)) return null;
  const automation = AUTOMATION[spell.id];
  const expiry = spell.concentration
    ? CONCENTRATION_EXPIRY
    : Object.freeze({ mode: "rounds", remaining: spell.defaultTurns });
  return Object.freeze({
    trackOutcomes: Object.freeze(["failed"]),
    failed: Object.freeze(automation.conditions.map((condition) => Object.freeze({
      condition,
      expiry,
      ...(automation.conditionOptions?.[condition] || {}),
    }))),
  });
}

function areaSaveAutomationForSpell(spell, choiceValue = "", castContext = {}) {
  if (!spell) return null;
  const areaChoices = Array.isArray(AREA_SAVE_RULE_CHOICES[spell.id])
    ? AREA_SAVE_RULE_CHOICES[spell.id]
    : [];
  const selectedAreaChoice = areaChoices.find((choice) => choice.id === choiceValue)
    || areaChoices[0]
    || null;
  const base = selectedAreaChoice?.replaceBase === true
    ? null
    : SAVE_AUTOMATION[spell.id] || automationSaveRules(spell) || null;
  const declared = selectedAreaChoice
    ? selectedAreaChoice.automation || null
    : AREA_SAVE_AUTOMATION_RULES[spell.id] || null;
  const workflowChoiceAutomation = getSpellSaveWorkflowChoiceAutomation(
    spell.id,
    choiceValue,
  );
  const effectRule = AREA_SAVE_EFFECT_RULES[spell.id] || null;
  const failedEffectIds = new Set(effectRule?.failedEffectIds || []);
  const fixedEffects = SPELL_EFFECTS[spell.id] || [];
  const choices = SPELL_EFFECT_CHOICES[spell.id] || [];
  // The variant chosen; a rule's choiceId is the one used when no known variant is chosen.
  const selectedChoice = choices.find((choice) => choice.id === choiceValue)
    || choices.find((choice) => choice.id === effectRule?.choiceId)
    || null;
  const failedEffects = [...fixedEffects, ...(selectedChoice?.effects || [])]
    .filter((effect) => failedEffectIds.has(effect.id))
    .map((effect) => effectSaveRule(effect, spell))
    .filter((rule) => rule.condition && rule.effectKind);

  if (!base && !declared && !workflowChoiceAutomation && !failedEffects.length) return null;
  const automationSources = [base, declared, workflowChoiceAutomation].filter(Boolean);
  const hasExplicitTrackOutcomes = automationSources.some((source) =>
    Object.prototype.hasOwnProperty.call(source, "trackOutcomes")
  );
  const trackOutcomes = Array.from(new Set([
    ...automationSources.flatMap((source) => source.trackOutcomes || []),
    ...(failedEffects.length ? ["failed"] : []),
  ]));
  const merged = {};
  const concentrationAction = [...automationSources].reverse()
    .map((source) => String(source.concentrationAction || "").trim())
    .find((value) => ["replace", "dismiss"].includes(value));
  if (concentrationAction) merged.concentrationAction = concentrationAction;
  if (automationSources.some((source) => source.applyOnSpellCast === true)) {
    merged.applyOnSpellCast = true;
  }
  for (const outcome of ["passed", "failed", "immune"]) {
    const rules = [
      ...automationSources.flatMap((source) => source[outcome] || []),
      ...(outcome === "failed" ? failedEffects : []),
    ];
    if (rules.length) {
      merged[outcome] = Object.freeze(
        rules.map((rule) => {
          const timed = effectForCastDuration(rule, spell, castContext);
          return scopedParentRemovalRule(transmutedSpellEffect(timed, castContext?.transmutedType), spell);
        })
      );
    }
  }
  if (hasExplicitTrackOutcomes || failedEffects.length) {
    merged.trackOutcomes = Object.freeze(trackOutcomes);
  }
  return Object.freeze(merged);
}

const ALL_SPELLS = [
  ...RAW_SPELLS,
  ...LEGACY_MANUAL,
  ...SUPPLEMENT_RUNTIME,
  ...PHB2014_EXTRA_RUNTIME,
].map((spell) => {
  const tracking = SPELL_TRACKING_OVERRIDES[spell.id] || null;
  const italianName = String(ITALIAN_NAMES[spell.id] || "").trim();
  const aliases = Array.from(new Set([
    italianName,
    ...(ITALIAN_ALIASES[spell.id] || []),
  ].filter(Boolean)));
  const automation = AUTOMATION[spell.id] || null;
  const exactSelf = String(spell.range || "").trim().toLocaleLowerCase() === "self";
  const normalizedSpell = {
    ...spell,
    aliases: Object.freeze([...aliases]),
    displayName: italianName || aliases[0] || spell.name,
    defaultTurns: tracking?.defaultTurns ?? spell.defaultTurns ?? durationToRounds(spell.duration),
    ...(SLOT_DURATION_OVERRIDES[spell.id]
      ? { durationBySlot: SLOT_DURATION_OVERRIDES[spell.id] }
      : {}),
    trackable: tracking?.trackable === true || spell.trackable === true,
    targetMode: TARGET_MODE_OVERRIDES[spell.id]
      || automation?.targetMode
      || spell.targetModeCandidate
      || (exactSelf ? "self" : "selected"),
    ...(TARGETING_OVERRIDES[spell.id]
      ? { targeting: TARGETING_OVERRIDES[spell.id] }
      : {}),
    automation,
    activeActions: Object.freeze([
      ...(SPELL_ACTIVE_RESOLUTION_ACTIONS[spell.id] || []),
      ...(SRD_ACTIVE_ACTIONS[spell.id] || []),
      ...(!SRD_ACTIVE_ACTIONS[spell.id] && !SPELL_ACTIVE_RESOLUTION_ACTIONS[spell.id]
        ? (SUPPLEMENT_ACTIVE_ACTIONS[spell.id] || SPELL_BOARD_TOKEN_RULES[spell.id]?.actions || [])
        : []),
    ]),
    boardToken: getSpellBoardTokenRule(spell.id),
    effects: SPELL_EFFECTS[spell.id] || Object.freeze([]),
    effectChoices: SPELL_EFFECT_CHOICES[spell.id] || Object.freeze([]),
    expiry: SPELL_EXPIRY[spell.id] || null,
    onSpellEnd: SPELL_END_CONSEQUENCES[spell.id] || null,
  };
  return Object.freeze({
    ...normalizedSpell,
    saveAutomation: areaSaveAutomationForSpell(normalizedSpell),
  });
});

// Lotto P2 of docs/PIANO_POLISH_INCANTESIMI.md: they change the surroundings, with no creature to carry a pill. Their cast
// is recorded instead of promising an Apply that leaves no trace.
const ENVIRONMENT_CANTRIP_IDS = new Set([
  "xanathar-controllare-fiamme",
  "xanathar-modellare-acqua",
  "xanathar-modellare-terra",
]);

const TRACKABLE_SPELLS = ALL_SPELLS.filter((spell) => !ENVIRONMENT_CANTRIP_IDS.has(spell.id)).filter((spell) =>
  spell.trackable === true ||
  spell.source === "legacy" ||
  !["instantaneous", "istantanea"].includes(String(spell.duration).toLocaleLowerCase())
);

// The spells the plugin neither tracks nor places: instantaneous, without an area (Counterspell, Wish, Magic
// Missile...). Their cast is recorded (spellCastRecord.js): the slot it spends and a combat log entry, no pill.
// The discrete heals (Cure Wounds...) resolve in the area command, like the spells of the area popover.
const TRACKABLE_SPELL_IDS = new Set(TRACKABLE_SPELLS.map((spell) => spell.id));
const resolvedByAreaCommand = (spellId) => AREA_POPOVER_SPELL_ID_SET.has(spellId) || AREA_HEALING_SPELL_ID_SET.has(spellId);
const RECORD_ONLY_SPELL_IDS = new Set(ALL_SPELLS
  .filter((spell) => !TRACKABLE_SPELL_IDS.has(spell.id) && !resolvedByAreaCommand(spell.id))
  .map((spell) => spell.id));

// The English names of spells outside the SRD (Xanathar, the PHB 2014 extras), which a stat block pasted in English or a
// 5eTools monster names (27/11, the Wizard of Wines and Ezmerelda of Strahd Reloaded): found by them, never shown. The SRD
// spells are found by their English name already.
const ENGLISH_LOOKUP_NAMES = Object.freeze({
  "legacy-crusaders-mantle": ["Crusader's Mantle"],
  "phb2014-frusta-di-spine": ["Thorn Whip"],
  "phb2014-cordone-di-frecce": ["Cordon of Arrows"],
  "xanathar-folata": ["Gust"],
  "xanathar-infestazione": ["Infestation"],
  "xanathar-trabocchetto": ["Snare"],
  "xanathar-colpo-dello-zefiro": ["Zephyr Strike"],
  "xanathar-assorbire-elementi": ["Absorb Elements"],
});

const BY_LOOKUP = new Map();
for (const spell of ALL_SPELLS) {
  for (const value of [spell.id, spell.name, spell.displayName, spell.catalogLabel, ...spell.aliases, ...(ENGLISH_LOOKUP_NAMES[spell.id] || [])]) {
    const key = normalizeLookup(value);
    if (key && !BY_LOOKUP.has(key)) BY_LOOKUP.set(key, spell);
  }
}

export const SPELLS_5E_SRD = Object.freeze(TRACKABLE_SPELLS.map((spell) => spell.displayName));

export function getTrackableSpellOptions() {
  return TRACKABLE_SPELLS.map((spell) => ({
    id: spell.id,
    value: spell.catalogLabel || spell.displayName,
    label: spell.catalogLabel || spell.displayName,
    level: spell.level,
    source: spell.source || "",
    concentration: spell.concentration === true,
    area: AREA_POPOVER_SPELL_ID_SET.has(spell.id),
    automated: !!(
      spell.automation
      || spell.saveAutomation
      || spell.activeActions?.length
      || spell.effects?.length
      || spell.effectChoices?.length
    ),
  }));
}

// Every spell of the catalog can be launched from a quick action or the spellbook. recordOnly: the plugin only
// records its cast (isSpellCastRecordOnly).
export function getQuickActionSpellOptions() {
  return ALL_SPELLS
    .map((spell) => ({
      id: spell.id,
      value: spell.catalogLabel || spell.displayName,
      label: spell.catalogLabel || spell.displayName,
      level: spell.level,
      source: spell.source || "",
      concentration: spell.concentration === true,
      area: AREA_POPOVER_SPELL_ID_SET.has(spell.id),
      automated: !!(
        spell.automation
        || spell.saveAutomation
        || spell.activeActions?.length
        || spell.effects?.length
        || spell.effectChoices?.length
        || AREA_HEALING_SPELL_ID_SET.has(spell.id)
      ),
      recordOnly: RECORD_ONLY_SPELL_IDS.has(spell.id),
    }));
}

// The spells whose cast the plugin only records, for the spell panel's catalog.
export function getRecordOnlySpellOptions() {
  return getQuickActionSpellOptions().filter((option) => option.recordOnly);
}

export function isSpellCastRecordOnly(value) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  return RECORD_ONLY_SPELL_IDS.has(String(spell?.id || ""));
}

export function getAreaSaveSpellOptions() {
  return ALL_SPELLS
    .filter((spell) => resolvedByAreaCommand(spell.id) || !!spell.boardToken)
    .map((spell) => ({
      id: spell.id,
      value: spell.catalogLabel || spell.displayName,
      label: spell.catalogLabel || spell.displayName,
      level: spell.level,
      concentration: spell.concentration === true,
      automated: !!spell.saveAutomation
        || SPELL_SAVE_WORKFLOW_SPELL_IDS.includes(spell.id)
        || AREA_HEALING_SPELL_ID_SET.has(spell.id)
        || !!spell.boardToken,
    }));
}

export function getSpellCatalog() {
  return ALL_SPELLS.map((spell) => ({ ...spell }));
}

export function getSpellDefinition(value) {
  return BY_LOOKUP.get(normalizeLookup(value)) || null;
}

export function getAreaSaveAutomation(value, choiceValue = "", castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  return areaSaveAutomationForSpell(spell, choiceValue, castContext);
}

export function getAreaSaveRuleChoices(value) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  const choices = Array.isArray(AREA_SAVE_RULE_CHOICES[spell?.id])
    ? AREA_SAVE_RULE_CHOICES[spell?.id]
    : [];
  return choices.map((choice) => ({ value: choice.id, label: choice.label }));
}

export function getSpellEffectChoices(value) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  return Array.isArray(spell?.effectChoices)
    ? spell.effectChoices.map((choice) => ({ value: choice.id, label: choice.label }))
    : [];
}

export function getSpellChoiceTiming(value, choiceValue = "", castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  const choices = Array.isArray(spell?.effectChoices) ? spell.effectChoices : [];
  const selected = choices.find((choice) => choice.id === choiceValue) || choices[0] || null;
  const timing = {};
  if (Number.isFinite(Number(selected?.defaultTurns)) && Number(selected.defaultTurns) > 0) {
    timing.defaultTurns = Math.floor(Number(selected.defaultTurns));
  }
  const scaledDefaultTurns = durationTurnsForSlot(spell, castContext);
  if (scaledDefaultTurns !== null) timing.defaultTurns = scaledDefaultTurns;
  if (selected && Object.prototype.hasOwnProperty.call(selected, "spellExpiry")) {
    timing.spellExpiry = selected.spellExpiry ? { ...selected.spellExpiry } : null;
  }
  if (selected?.concentrationAction === "dismiss") {
    timing.concentrationAction = "dismiss";
  }
  if (spell?.id === "phb2014-sortilegio") {
    const baseLevel = Math.max(1, Math.floor(Number(spell.level) || 1));
    const requestedLevel = Math.floor(Number(castContext?.slotLevel));
    const slotLevel = Number.isFinite(requestedLevel)
      ? Math.max(baseLevel, Math.min(9, requestedLevel))
      : baseLevel;
    timing.defaultTurns = slotLevel >= 5 ? 14400 : slotLevel >= 3 ? 4800 : 600;
  }
  if (castContext?.extendedSpell && timing.defaultTurns)
    timing.defaultTurns=extendedSpellTurns(spell,timing.defaultTurns,castContext) ?? timing.defaultTurns;
  return Object.keys(timing).length ? timing : null;
}

export function getSpellEffects(value, choiceValue = "", castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  const fixed = Array.isArray(spell?.effects) ? spell.effects : [];
  const choices = Array.isArray(spell?.effectChoices) ? spell.effectChoices : [];
  const selected = choices.find((choice) => choice.id === choiceValue) || choices[0] || null;
  return [...fixed, ...(selected?.effects || [])]
    .map((effect) => resolveSpellEffect(effectForCastDuration(effect, spell, castContext), castContext))
    .map((effect) => transmutedSpellEffect(effect, castContext?.transmutedType));
}

export function getSpellSummaryParts(value, choiceValue = "", castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  if (spell?.id === "blink") {
    return blinkSummaryParts(castContext);
  }
  if (spell?.id === "telekinesis") {
    return telekinesisSummaryParts(castContext);
  }
  if (spell?.id === DELAYED_BLAST_FIREBALL_ID) {
    return delayedBlastFireballSummaryParts(castContext);
  }
  if (spell?.id === "prismatic-wall") {
    return prismaticWallSummaryParts(castContext);
  }
  // CAP-STRUCTURE: how many panels or pillars still stand ("9/10 pannelli").
  const structure = getSpellStructureRule(spell?.id);
  if (structure && castContext?.structure) {
    return spellStructureSummaryParts(structure, castContext.structure);
  }
  // CAP-ORIGIN, lotto O6: a choice of the cast that the pill says (the Illusory Dragon's breath, "Soffio: necrotici").
  const castChoice = (Array.isArray(AREA_SAVE_RULE_CHOICES[spell?.id]) ? AREA_SAVE_RULE_CHOICES[spell.id] : [])
    .find((choice) => choice.summaryLabel && choice.id === String(choiceValue || castContext?.choice || "").trim());
  const definition = SPELL_SUMMARY_DEFINITIONS[spell?.id];
  if (!definition) {
    return castChoice ? [{ id: `${spell.id}-choice`, label: castChoice.summaryLabel }] : [];
  }
  return resolveSpellEffect(definition, castContext).summaryParts || [];
}

export function getSpellAttackResolution(value, choiceValue = "", castContext = {}) {
  const spell = value && typeof value === "object" ? value : getSpellDefinition(value);
  return resolveSpellAttackResolution(spell, choiceValue, castContext);
}

export function getProposedConditions(spell, choice = "") {
  const automation = spell?.automation;
  if (!automation) return [];
  const withOptions = (conditionNames) => conditionNames.map((conditionName) => {
    const options = automation.conditionOptions?.[conditionName];
    return options ? { name: conditionName, options: { ...options } } : conditionName;
  });
  if (automation.mode === "choice") {
    const selected = String(choice || "").trim();
    return automation.choices?.includes(selected) ? withOptions([selected]) : [];
  }
  return Array.isArray(automation.conditions) ? withOptions(automation.conditions) : [];
}

export { durationToRounds };
