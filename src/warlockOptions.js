import { spellSlotStatus } from "./spellSlotCore.js";

// Optional warlock features transcribed as rules data, not enabled by adding a class.
// No private book text in the distributed catalog.
export const INVOCATIONS = "warlock-suppliche-occulte";
export const PACT = "warlock-dono-del-patto";

export function invocationRuleId(feature) {
  return feature?.featId === "adepto-occulto" ? feature.sourceFeatureId : feature?.id;
}

export function isWarlockSpell(feature) {
  return feature?.classId === "warlock" || (feature?.featId === "adepto-occulto" && !!feature.innateSpell);
}
export const ADDITIONAL = "warlock-incantesimi-aggiuntivi";
export const ARCANUM = "warlock-arcanum-mistico";
export const MASTER = "warlock-maestro-dell-occulto";
const LUCK = "warlock-l-immondo-fortuna-dell-oscuro";

export function eldritchMasterOperations(feature, profile, resources, pools, sourceId, operationId) {
  const { characterBuild, abilityModifiers } = profile;
  const pact = spellSlotStatus(characterBuild, resources).find(row => row.pact);
  if (feature.id !== MASTER || !pact || pact.current >= pact.maximum) return [];
  const common = { sourceId, characterBuild, abilityModifiers };
  return [
    { ...common, type: "class-feature:activate-state", operationId, feature,
      pools: [pools.get(feature.resourceCosts[0].poolId)], targetIds: [sourceId], instanceId: operationId },
    { ...common, type: "class-feature:adjust-resource", operationId: operationId + "-pact",
      pool: pools.get(pact.poolId), adjustment: { reset: true } },
  ];
}

const arcana = [6, 7, 8, 9];
export const arcanumPoolId = level => ARCANUM + "-livello-" + level;

export function arcanumLevels(build = []) {
  const warlock = build.find(row => row?.classId === "warlock");
  return arcana.filter(level => warlock?.level >= 2 * level - 1);
}

// Keep the total on older cards. A saved total may already be partly spent and
// the old card cannot tell us which of the four levels were used.
export function withArcanumLevels(feature, build) {
  if (feature.id !== ARCANUM) return feature;
  return { ...feature, trackedResourcePoolIds: arcanumLevels(build).map(arcanumPoolId) };
}

export function chosenArcanum(card, level, levelOf) {
  const ids = card?.spellbook?.spellIds || [];
  const explicit = card?.spellbook?.pact?.arcana?.[level];
  if (explicit) return ids.includes(explicit) && levelOf(explicit) === level ? explicit : "";
  const matches = ids.filter(id => levelOf(id) === level);
  return card?.characterBuild?.length === 1 && matches.length === 1 ? matches[0] : "";
}

export function arcanumSpellFeature(feature, spellId, level, card, levelOf) {
  if (!spellId || chosenArcanum(card, level, levelOf) !== spellId) return null;
  if (feature?.id !== ARCANUM || !card?.spellbook?.spellIds?.includes(spellId) ||
      !arcanumLevels(card.characterBuild).includes(level)) return null;
  return {
    ...feature,
    resourceCosts: [{ poolId: arcanumPoolId(level), amount: 1 }],
    trackedResourcePoolIds: [],
    innateSpell: { spellId, slotLevel: level, self: false, ability: "cha", arcanum: true },
  };
}
const TALISMAN = PACT + "-patto-del-talismano";
const GENIE_TABLE = "warlock-il-genio-lista-degli-incantesimi-espansa";
const OPTIONS = [
  [ADDITIONAL, "Incantesimi del Warlock Aggiuntivi", 1, "passiva",
    "Nel libro trovi altri incantesimi tra cui scegliere. Non sono appresi automaticamente."],
  [TALISMAN, "Patto del Talismano", 3, "innesco",
    "Chi lo indossa può aggiungere 1d4 a una prova di caratteristica fallita. Un rituale di un’ora sostituisce il talismano perduto e distrugge il precedente. Alla tua morte il talismano si dissolve.", "competenza"],
  ["warlock-versatilita-occulta", "Versatilità Occulta", 4, "passiva",
    "Al 4°, 8°, 12°, 16° e 19° livello da warlock puoi cambiare un trucchetto del Patto o il dono. Dal 12° puoi invece cambiare un Arcano con uno dello stesso livello. Sostituisci le suppliche incompatibili."],
  [INVOCATIONS + "-castigo-del-talismano", "Castigo del Talismano", 2, "reazione",
    "Se vedi entro 9 m chi ha colpito il portatore, puoi infliggergli danni psichici pari alla tua competenza e spingerlo fino a 3 m lontano dal portatore."],
  [INVOCATIONS + "-dono-del-protettore", "Dono del Protettore", 9, "innesco",
    "Nel Tomo registra fino al tuo bonus di competenza in nomi. Un’azione per scrivere o cancellare. Se uno dei firmatari scende a 0 PF senza morire, portalo a 1 PF. L’uso è comune alla pagina. Seleziona il firmatario collegato oppure correggi i PF a mano.", "singolo"],
  [INVOCATIONS + "-investitura-del-signore-delle-catene", "Investitura del Signore delle Catene", 2, "passiva",
    "Il famiglio vola o nuota a 12 m, usa attacchi magici e la tua CD. Con un’azione bonus puoi ordinargli di attaccare. Con la reazione puoi dargli resistenza al danno che subisce."],
  [INVOCATIONS + "-legame-del-talismano", "Legame del Talismano", 12, "azione",
    "Tu o l’altro portatore potete teletrasportarvi nello spazio libero più vicino all’altro sullo stesso piano. Riserva condivisa.", "competenza"],
  [INVOCATIONS + "-mente-occulta", "Mente Occulta", 2, "passiva",
    "Vantaggio ai TS su Costituzione per mantenere la concentrazione."],
  [INVOCATIONS + "-protezione-del-talismano", "Protezione del Talismano", 7, "innesco",
    "Il portatore può aggiungere 1d4 a un tiro salvezza fallito.", "competenza"],
  [INVOCATIONS + "-schiavitu-immortale", "Schiavitù Immortale", 5, "azione",
    "Animare Morti senza slot una volta per riposo lungo."],
  [INVOCATIONS + "-scrittura-lontana", "Scrittura Lontana", 5, "azione",
    "Inviare senza slot né materiali a un firmatario della pagina. Massimo di nomi pari alla competenza. Un’azione per aggiungerne o cancellarne uno. La risposta rimane per un minuto."],
];

function usePool(id, name, capacity) {
  return { id: id + "-usi", name, capacity: capacity === "competenza"
    ? { type: "formula", expression: "bonus_competenza" } : { type: "fixed", value: 1 },
    refresh: [{ event: "riposo_lungo", amount: "massimo" }] };
}

// Only the costs of the invocation go here. The spell panel resolves the spell itself.
const spells = new Map([
  ["armatura-delle-ombre", "mage-armor", 1, "free", true],
  ["lingue-delle-bestie", "speak-with-animals", 1, "free", true],
  ["maschera-dei-molti-volti", "disguise-self", 1, "free", true],
  ["vigore-immondo", "false-life", 1, "free", true],
  ["visioni-velate", "silent-image", 1],
  ["vista-dell-occulto", "detect-magic", 1, "free", true],
  ["balzo-ultraterreno", "jump", 1, "free", true],
  ["passo-ascendente", "levitate", 2, "free", true],
  ["sussurri-dalla-tomba", "speak-with-dead", 3],
  ["maestro-di-mille-forme", "alter-self", 2, "free", true],
  ["visione-dei-reami-lontani", "arcane-eye", 4],
  ["ladro-dei-cinque-fati", "bane", 1, "pact"],
  ["fardello-mentale", "slow", 3, "pact"],
  ["presagio-di-sventura", "bestow-curse", 3, "pact"],
  ["parola-temibile", "confusion", 4, "pact"],
  ["scultore-della-carne", "polymorph", 4, "pact"],
  ["sussurri-stregati", "compulsion", 4, "pact"],
  ["servitori-del-caos", "conjure-elemental", 5, "pact"],
  ["catene-di-carceri", "hold-monster", 5, "free", false,
    "Verifica che il bersaglio sia un celestiale, un immondo o un elementale. Una volta per bersaglio a riposo lungo."],
  ["schiavitu-immortale", "animate-dead", 3, "daily"],
  ["scrittura-lontana", "sending", 3, "free", false, "Verifica che il destinatario abbia firmato la pagina."],
  ["dono-delle-profondita", "water-breathing", 3, "daily"],
  ["fuga-dell-ingannatore", "freedom-of-movement", 4, "daily", true],
  ["sudario-delle-ombre", "invisibility", 2, "free", true],
].map(([slug, spellId, slotLevel, cost = "free", self = false, note = ""]) => [
  INVOCATIONS + "-" + slug,
  Object.freeze({ spellId, slotLevel, self, note, ability: "cha", pact: cost === "pact", daily: cost !== "free" }),
]));

export function withWarlockRules(feature) {
  if (feature.id === "warlock-l-immondo-benedizione-dell-oscuro") {
    return {
      ...feature, trackingMode: "instant", activation: { primary: "innesco" },
      runtimeSupport: { status:"implemented", adapter:"resource-only" },
      automationLevel:"assistita", completenessStatus:"partial", missingForExecution:[],
      targetMode:"self", targeting:{mode:"self",maxTargets:1,excludeSource:false},
      effectPlan:{kind:"none",temporaryHp:{applyTo:"source",amount:{plusClassLevel:true,plusAbility:"cha",minimum:1}}},
    };
  }
  const shadows = feature.id === INVOCATIONS + "-tutt-uno-con-le-ombre";
  if (shadows || feature.id === INVOCATIONS + "-sguardo-delle-due-menti") {
    return {
      ...feature, trackingMode: "active", quickActionEligible: true,
      activation: { primary: "azione" }, targetMode: "self",
      targeting: { mode: "self", rangeMeters: null, maxTargets: 1, excludeSource: false },
      automationLevel: "assistita", completenessStatus: "partial", missingForExecution: [],
      runtimeSupport: { status: "implemented", adapter: "condition" },
      duration: shadows ? { rounds: null } : { rounds: null, timing: "next-turn-end" },
      effectPlan: shadows ? {
        kind: "condition", conditionName: "Invisibile", displayLabel: "Invisibile · Tutt’Uno con le Ombre",
        detail: "Attiva in luce fioca o al buio. Termina se ti muovi o usi un’azione o reazione. La console termina l’effetto sugli attacchi, negli altri casi rimuovilo tu.",
      } : {
        kind: "condition", conditionName: "Sguardo delle Due Menti",
        detail: "Tocca un umanoide consenziente. Usi i suoi sensi, inclusi quelli speciali, e sei cieco e sordo rispetto a ciò che ti circonda. Per proseguire sullo stesso piano rinnova con un’azione prima della scadenza.",
      },
    };
  }
  if (feature.id === ARCANUM || feature.id === MASTER || feature.id === LUCK) {
    const poolId = feature.id + "-usi";
    return {
      ...feature, trackingMode: "instant", automationLevel: "manuale", completenessStatus: "partial",
      runtimeSupport: { status: "implemented", adapter: "resource-only" },
      activation: { primary: feature.id === LUCK ? "innesco" : "azione" },
      resourceCosts: [{ poolId, amount: 1 }], trackedResourcePoolIds: [poolId],
      quickActionEligible: feature.id === LUCK,
    };
  }
  const innateSpell = spells.get(feature.id);
  if (!innateSpell) return feature;
  const poolId = feature.id + "-usi";
  return {
    ...feature, innateSpell, quickActionEligible: true, trackingMode: "instant", automationLevel: "manuale",
    runtimeSupport: { status: "implemented", adapter: "resource-only" },
    activation: { primary: "azione" },
    trackedResourcePoolIds: innateSpell.daily ? [poolId] : [],
    resourceCosts: innateSpell.daily ? [{ poolId, amount: 1 }] : [],
  };
}

export function warlockPools(features) {
  const luck = usePool(LUCK, "Fortuna dell'Oscuro", "singolo");
  luck.refresh.unshift({ event: "riposo_breve", amount: "massimo" });
  return [
    luck, usePool(MASTER, "Maestro dell'Occulto", "singolo"),
    ...arcana.map(level => ({ ...usePool(ARCANUM, "Arcano di " + level + "°", "singolo"), id: arcanumPoolId(level) })),
    ...OPTIONS.filter(row => row[5]).map(row => usePool(row[0], row[1], row[5])),
    ...features.filter(f => spells.get(f.id)?.daily).map(f => usePool(f.id, f.name, "singolo")),
  ];
}

export const OPTIONAL_WARLOCK_FEATURES = OPTIONS.map(([id, name, minimumLevel, primary, description, capacity]) => {
  const parentFeatureId = id.startsWith(INVOCATIONS + "-") ? INVOCATIONS : id === TALISMAN ? PACT : "";
  return {
    id, name, minimumLevel, description, parentFeatureId, classId: "warlock", subclassId: "",
    ...(id === TALISMAN ? { optionGroup: PACT } : {}),
    source: "tasha", sourceLabel: "Calderone Omnicomprensivo di Tasha · opzionale",
    defaultEnabled: false, collection: parentFeatureId ? "opzioni" : "privilegi",
    activation: { primary }, trackingMode: "instant", targetMode: "self",
    resourceCosts: capacity ? [{ poolId: id + "-usi", amount: 1 }] : [],
    runtimeSupport: capacity ? { status: "implemented", adapter: "resource-only" }
      : { status: "not-automated", adapter: null, reason: "adapter-not-implemented" },
    automationLevel: capacity ? "risorsa" : "riferimento",
  };
});

const extra = [
  "tasha-lama-roboante", "tasha-lama-verdefiamma", "tasha-lenza-elettrizzante", "tasha-scheggia-della-mente", "tasha-turbine-di-spade",
  "tasha-evoca-bestia-dombra", "tasha-evoca-folletto", "tasha-evoca-non-morto", "tasha-fortezza-della-mente", "tasha-sudario-spirituale",
  "tasha-evoca-aberrazione", "teleportation-circle", "mislead", "planar-binding", "tasha-abito-ultraterreno-di-tasha",
  "tasha-evoca-immondo", "tasha-sogno-del-velo-celeste", "weird", "tasha-lama-del-disastro", "gate",
];
const genies = {
  dao: ["sanctuary", "spike-growth", "meld-into-stone", "stone-shape", "wall-of-stone"],
  djinni: ["thunderwave", "gust-of-wind", "wind-wall", "greater-invisibility", "seeming"],
  efreeti: ["burning-hands", "scorching-ray", "fireball", "fire-shield", "flame-strike"],
  marid: ["fog-cloud", "blur", "sleet-storm", "control-water", "cone-of-cold"],
};
export function warlockSpellOptions(features, subclassId) {
  const result = [];
  if (subclassId === "warlock-il-genio") {
    const kind = features.find(f => f.parentFeatureId === GENIE_TABLE);
    const column = kind && genies[kind.id.slice(GENIE_TABLE.length + 1)];
    const common = ["detect-evil-and-good", "phb2014-allucinazione-di-forza", "create-food-and-water", "phantasmal-killer", "creation", "wish"];
    result.push(...[...common, ...(column || [])].map(spellId => ({ spellId, source: kind?.name || "Il Genio" })));
  }
  if (features.some(f => f.id === ADDITIONAL)) {
    result.push(...extra.map(spellId => ({ spellId, source: "Tasha" })));
  }
  return result;
}
