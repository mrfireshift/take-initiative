import { BOMBARDMENT_NOTE } from "./sorcererOptions.js";
import { hasBombardment } from "./sorcererBombardment.js";
import { bondHint } from "./clericPeace.js";
import { preySaveNote } from "./rangerSlayerDefense.js";
// The turn's actions that are not an attack (docs/STUDIO_AZIONI_DI_TURNO.md, decisions D1, D3–D7, D11, D12): Dash,
// Disengage, Dodge, Help and Hide in the attack console's Azioni tab, beside Grapple and Shove. One click each, never asked
// for: the plugin counts none of the turn's actions (the action economy was dropped on 23/10). Each is a command with its
// History entry and its Undo:
// - Dash (Scatto, lot T1): one more dash in the movement panel of the creature's turn, kept in its console state with that
//   turn (pcAttackTurnDashCore.js); no pill;
// - Disengage (Disimpegno, T1): a pill until the end of its turn, which the opportunity attack prompts read
//   (opportunityAttackCore.js);
// - Dodge (Schivata, T1): a pill until the start of its next turn, the one Patient Defense puts; the console reminds whoever
//   attacks it of the disadvantage, and a Dexterity save of the advantage;
// - Help (Aiuto, T2): on an ally's ability check, «Aiutato» on the ally (as Fey Gift puts it), removed by hand; on an
//   attack, «Bersaglio dell'aiuto» on the enemy, which the first attack roll of the helper's allies spends
//   (attackAdvantagePillsCore.js). Both until the start of the helper's next turn;
// - Hide (Nascondersi, T2): «Nascosto» on the creature, with its Stealth total if the GM gives it; advantage to its attack
//   roll, which ends it; an enemy's only the GM sees (D11);
// - Ready (Preparare, T3, D8): «Azione preparata» on the creature until the start of its next turn, the pill of the card's
//   menu. What and when stay at the table. It goes off with the reaction: the card's «Innesca con un attacco» opens this
//   console off turn, and the attack registered with the reaction removes it (pcAttackExecution.js).
// Pure: no SDK, DOM or runtime state.
import { abjurerSave, SPELL_SAVE_NOTE } from "./wizardOptions.js";
import { explorerAdvantage, explorerHint, greaterSaveNote } from "./rangerRevised.js";
import { assassinView } from "./rogueAssassin.js";
import { dancingDodgeActive } from "./bardOptions.js";
import { companionOf, PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { canCamouflage, revisedHide } from "./rangerCamouflage.js";
import { etherealNote } from "./rangerHorizon.js";
import { feralSenses, detectsInvisible, umbralNote } from "./rangerSenses.js";
import { GHOST_NOTE, ghostWalking } from "./phantom.js";
import { PANACHE_NOTE, panacheAgainst } from "./roguePanache.js";
import { HAND, distracted, ambushSources, AMBUSH_NOTE } from "./arcaneTrickster.js";
import { DETAILS } from "./rogueOptions.js";
import { HANDS } from "./rogueThief.js";
import { attackAdvantageBlock, inTrance, TRANCE_ROLL_NOTE } from "./attackAdvantageBlock.js";
import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { fungalZombie, wildfireDodging, wildfireSource } from "./druidOptions.js";
import { hearsCountercharm } from "./bardSongs.js";
import { psychicDefenses, psychicSpellHint, fearHint, countercharmSpellHint, steelWill, fearSpellHint, beguiling, beguilingSpellHint } from "./rangerHunterDefense.js";
import { classSaveNote, recklessNotes } from "./barbarianCore.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { wildCastBlock } from "./druidCasting.js";
import { theftCastingBlock } from "./spellTheft.js";
import { bossConditionAppliedAt, bossGroupConditionInstanceId, bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { PC_ATTACK_HISTORY_KIND, PC_ATTACK_STATE_FIELD, PC_ATTACK_STATE_VERSION, pcAttackSave, pcAttackSpellRangeNote, pcAttackOverchannel } from "./pcAttackCore.js";
import { NEXT_OWN_TURN_START_EXPIRY, READIED_ACTION_CONDITION, conditionInstancesNamed, initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";
import { MAX_TURN_DASHES, TURN_ACTIONS_STATE_KEY, consoleDashCount } from "./pcAttackTurnDashCore.js";
import { shadowEnds } from "./warlockCombat.js";
import { DODGE_CONDITION, HELPED_CONDITION, HELP_TARGET_CONDITION, HIDDEN_CONDITION, consumedAdvantagePills, hiddenPills } from "./attackAdvantagePillsCore.js";
import { halfCoverSource } from "./psiWarrior.js";
import { CRUSHER_CRITICAL_CONDITION, FEATS_FIELD, SLASHER_CRITICAL_CONDITION, sanitizeFeats } from "./featCatalog.js";
import { getSpellDefinition } from "./spells-srd.js";
import { spellCanBeReadied } from "./spellCastPhaseCore.js";
import { buildSpellApplicationIntent, buildSpellApplicationPlan } from "./spellApplicationPlanCore.js";
import { turnedActionBlock } from "./paladinTurning.js";
import { transpositionRecharge } from "./wizardConjuration.js";
import { arcaneWard } from "./wizardWard.js";
import { divinationCost } from "./wizardDivination.js";
import { resolveOverchannel } from "./wizardOverchannel.js";
import { planSpellCastCost } from "./spellSlotSpendCore.js";
import { buildSpellCausality } from "./combatLogCausalityCore.js";
import { withSpellCastCost } from "./spellCastRecordCore.js";
import { planPcTurnActionVia } from "./pcAttackTurnActionViaCore.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { QUICK_HP_MODES, calculateQuickHPChange } from "./quickHpCore.js";
import { DEATH_SAVES_FIELD, DEATH_SAVE_STABLE_CONDITION, deathSaveConditionOperation, isDyingPC } from "./deathSaveCore.js";

const META_KEY = `${ID}/meta`;

export const PC_TURN_ACTION_KINDS = Object.freeze(["dash", "disengage", "dodge", "help", "hide", "ready", "stabilize"]);
export const PC_TURN_ACTION_KEY_PREFIX = "turn-action::";
const LABELS = Object.freeze({ wildfire:"Teletrasporto Infuocato", dash: "Scatto", disengage: "Disimpegno", dodge: "Schivata", help: "Aiuto", hide: "Nascondersi",
  spot:"Percezione", investigate:"Indagare",
  handControl:"Controlla la mano", handObject:"Prendi o riponi un oggetto", handTools:"Usa gli arnesi a distanza",
  sleight:"Rapidità di Mano", tools:"Arnesi da scasso", object:"Usare un oggetto",
  ready: "Preparare", stabilize: "Stabilizzare" });
// Stabilize a Creature (PHB 2014, p. 197; decisions S1–S3 of docs/STUDIO_STABILIZZARE_E_GRUPPO_DALLE_SCHEDE.md): a dying
// creature, a Wisdom (Medicine) check DC 10, or a healer's kit without a check. The kit's uses stay at the table.
export const PC_STABILIZE_OUTCOMES = Object.freeze(["success", "fail", "kit"]);
export const PC_STABILIZE_OUTCOME_LABELS = Object.freeze({ success: "Riuscita", fail: "Fallita", kit: "Kit da guaritore" });
export const DISENGAGE_CONDITION = "Disimpegno";
// The name Patient Defense's pill has: a Dodge from either is the same pill (attackAdvantagePillsCore.js, which the save
// panels read too).
export { DODGE_CONDITION, HELPED_CONDITION, HELP_TARGET_CONDITION, HIDDEN_CONDITION };
// Help: an ally's ability check, or an attack against an enemy (the console's «Aiuta in» buttons).
export const PC_HELP_MODES = Object.freeze(["check", "attack"]);
export const PC_HELP_MODE_LABELS = Object.freeze({ check: "Una prova", attack: "Un attacco" });
// Disengage: until the end of the turn it is taken in (the creature's own); Dodge: until the start of its next turn; Help:
// until the start of the helper's next turn (the pill is on another creature, its source the helper).
const DISENGAGE_EXPIRY = Object.freeze({ mode: "turn-end", actor: "target", remaining: 1 });
const HELP_EXPIRY = Object.freeze({ mode: "turn-start", actor: "source", remaining: 1 });
export const MAX_STEALTH = 60;
// What the card says of the action (PHB 2014, in short); the line beside Registra says what the plugin does with it.
export const PC_TURN_ACTION_NOTES = Object.freeze({
  wildfire:"Sposta lo spirito e le creature consenzienti entro 1,5 m da lui. Scegli per ciascuno una casella libera e visibile entro 4,5 m dalla sua posizione.",
  dash: "Un movimento extra pari alla velocità, per questo turno.",
  disengage: "Il movimento di questo turno non provoca attacchi di opportunità.",
  dodge: "Fino all'inizio del suo prossimo turno gli attacchi contro hanno svantaggio, se vede chi attacca, e i TS su Destrezza hanno vantaggio. Finisce prima se è incapacitato o la sua velocità scende a 0: allora toglila a mano.",
  help: "Fino all'inizio del suo prossimo turno: un alleato ha vantaggio alla prossima prova del compito in cui lo aiuta, oppure il primo attacco di un alleato contro un nemico entro 1,5 m da lui ha vantaggio. La distanza resta al tavolo.",
  hide: "Una prova di Destrezza (Furtività): il totale fa da CD per chi lo cerca. Nascosto, ha vantaggio al primo attacco e si rivela attaccando; se viene trovato, togli la pill a mano.",
  stabilize: "Primo soccorso a una creatura morente: prova di Saggezza (Medicina) con CD 10. Se riesce, o con un kit da guaritore (un uso, senza prova), la creatura è stabile: smette di tirare contro la morte e resta a 0 PF, priva di sensi. Gli usi del kit restano al tavolo.",
  ready: "Che cosa e quando si dice al tavolo. Fino all'inizio del suo prossimo turno si innesca con la reazione, dal menu della card: «Innesca con un attacco» apre questa console fuori turno, «Innesca senza attacco» segna solo la reazione.",
});
// Preparare → Un incantesimo (lots T6b–T6e): the hold is no pill to trigger but a spell to release (lot T6c, T6d).
export const PC_READY_SPELL_NOTE = "Si lancia ora e si tiene con la concentrazione fino all'inizio del suo prossimo turno. Si rilascia con la reazione: «Rilascia» nel menu della card o nel ⚡, oppure da questa console fuori turno se è d'attacco. Se la concentrazione si rompe, svanisce e lo slot resta speso.";

export function pcTurnActionLabel(kind) {
  return LABELS[kind] || "";
}

// The console's picker entries (Azioni tab, before Grapple and Shove): every creature can take them. Never part of
// pcAttackPickerEntries, which decides whether an actor has something to show (the turn's auto-open).
export function pcAttackTurnActionEntries(sourceItem) {
  const actions=wildfireSource(sourceItem?.metadata?.[META_KEY]) ? ["wildfire",...PC_TURN_ACTION_KINDS] : PC_TURN_ACTION_KINDS;
  return actions.map((kind) => ({ key: `${PC_TURN_ACTION_KEY_PREFIX}${kind}`, tab: "actions", actionId: "", spellId: "",
    turnAction: kind, label: LABELS[kind], mode: "turn-action", level: null, concentration: false, ritual: false, recordOnly: false,
    pinned: false }));
}

function conditionInstancesOf(item) {
  const value = item?.metadata?.[META_KEY]?.conditions;
  return Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
}
function activeConditions(item, condition) {
  return conditionInstancesOf(item).filter((instance) => instance && instance.active !== false && instance.condition === condition);
}
function hasActiveCondition(item, condition) {
  return activeConditions(item, condition).length > 0;
}
// The readied action as the card's menu reads it (reactionTrackerCore.js: the name, whatever its case).
function hasReadied(item) {
  return conditionInstancesNamed({ instances: conditionInstancesOf(item) }, READIED_ACTION_CONDITION).length > 0;
}
function friendly(item) {
  const attitude = String(item?.metadata?.[META_KEY]?.attitude || "neutral").toLocaleLowerCase("it");
  return attitude === "pc" || attitude === "ally";
}
// The Stealth total the GM typed: an integer, or null when there is none; NaN when it is not a number.
export function stealthTotal(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= MAX_STEALTH ? number : NaN;
}

// Why the action cannot be registered now, or "". Only in combat, on the creature's own turn: the pills count turns,
// and the dash belongs to the movement of the turn. Help needs the creature it helps (or the enemy) and its mode.
// The checks every action shares: a creature, in combat, on its own turn (lot T4a: a feature's card says them too).
// Dwarven Fortitude (lot F8-3 of docs/STUDIO_TALENTI.md, plan §7.34.4, decision P4): with the Dodge, a Hit Die spent at
// the table; the creature regains the roll the GM writes + its Constitution modifier, never below 0, up to its maximum.
// The temporary hit points do not change. Empty, the Dodge of always. In the Dodge's own command: one entry, one Undo.
export const DWARVEN_FORTITUDE_MAX_ROLL = 12;
export function pcDwarvenFortitudeOffered(sourceItem) {
  return sanitizeFeats(sourceItem?.metadata?.[META_KEY]?.initiativeCard?.[FEATS_FIELD]).some((entry) => entry.id === "tempra-nanica");
}
const fortitudeWritten = (value) => value !== null && value !== undefined && String(value).trim() !== "";
function fortitudeRoll(value) {
  const roll = Number(String(value).trim());
  return Number.isInteger(roll) && roll >= 1 && roll <= DWARVEN_FORTITUDE_MAX_ROLL ? roll : null;
}
// What the cure does: { roll, con, amount, change } or { blocker }; null when nothing is written.
export function pcDwarvenFortitudePlan(sourceItem, value) {
  if (!fortitudeWritten(value)) return null;
  if (!pcDwarvenFortitudeOffered(sourceItem)) return { blocker: "Tempra Nanica: il talento non è nella scheda." };
  const roll = fortitudeRoll(value);
  if (roll === null) return { blocker: `Tempra Nanica: il tiro del Dado Vita, un intero da 1 a ${DWARVEN_FORTITUDE_MAX_ROLL}.` };
  const meta = sourceItem.metadata?.[META_KEY] || {};
  if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax) || meta.hp < 0 || meta.hpMax < 0)
    return { blocker: `${sourceItem.name || "La creatura"} non ha PF canonici validi.` };
  const con = Number(abilityModifier(meta.initiativeCard?.abilityModifiers, "con")) || 0;
  const amount = Math.max(0, roll + con);
  return { roll, con, amount,
    change: calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: amount, hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp }) };
}

export function pcTurnActionTurnBlocker({ sourceItem = null, turnState = null } = {}) {
  if (!sourceItem?.id) return "Nessuna creatura per questa azione.";
  const order = Array.isArray(turnState?.order) ? turnState.order.filter(Boolean) : [];
  if (!order.length) return "Solo in combattimento, con un ordine di iniziativa.";
  if (initiativeTurnCreatureId(turnState) !== sourceItem.id) return "Solo nel turno della creatura.";
  return "";
}

export function pcTurnActionBlocker({ commanderId = "", kind = "", sourceItem = null, turnState = null, targetItem = null, mode = "", stealth = null, camouflage = false,
  fortitude = null } = {}) {
  if (!LABELS[kind]) return "Azione non valida.";
  const spiritMeta=sourceItem?.metadata?.[META_KEY];
  if (kind==="wildfire" && !wildfireSource(spiritMeta)) return "Serve lo Spirito della Fiamma.";
  if (wildfireSource(spiritMeta)) {
    if (hasEffectiveCondition(conditionInstancesOf(sourceItem),"Incapacitato")) return "Lo spirito è incapacitato.";
    const spent=spiritMeta.pcAttackState?.monkTurn;
    if (spent?.turnKey && spent.turnKey===currentInitiativeTurnKey(turnState) && (spent.attacks || spent.actionFeature))
      return "Azione dello spirito già usata.";
  }
  if (spiritMeta.shadowHound) return "Il Segugio può usare solo Morso.";
  if (fungalZombie(sourceItem?.metadata?.[META_KEY])) return "Lo zombi può usare solo Schianto.";
  if (wildfireDodging(sourceItem?.metadata?.[META_KEY]) && turnState?.order?.length)
    return "Senza ordini lo spirito usa Schivata.";
  if (dancingDodgeActive(sourceItem?.metadata?.[META_KEY]) && turnState?.order?.length)
    return "Senza ordini l’oggetto usa Schivata.";
  const turned=turnedActionBlock(sourceItem,turnState,kind);
  if (turned) return turned;
  const turn = pcTurnActionTurnBlocker({ sourceItem, turnState });
  const bond=commanderId && companionOf(sourceItem?.metadata?.[META_KEY]);
  if (turn && !(bond && (["dash","disengage","help"].includes(kind) ||
      bond.effectId===PRIMAL_BEAST && ["hide","ready","stabilize"].includes(kind))
    && initiativeTurnCreatureId(turnState)===commanderId && bond.sourceId===commanderId)) return turn;
  if (kind === "disengage" && hasActiveCondition(sourceItem, DISENGAGE_CONDITION)) return "Ha già il Disimpegno in questo turno.";
  if (kind === "dodge" && hasActiveCondition(sourceItem, DODGE_CONDITION)) return "È già in Schivata.";
  if (kind === "dodge") {
    const cure = pcDwarvenFortitudePlan(sourceItem, fortitude);
    if (cure?.blocker) return cure.blocker;
  }
  if (kind === "dash" && consoleDashCount(sourceItem, resolveSpeedCheckTurn(turnState).turnKey) >= MAX_TURN_DASHES)
    return `Già ${MAX_TURN_DASHES} scatti in questo turno.`;
  if (kind === "help") {
    if (!PC_HELP_MODES.includes(mode)) return "Scegli se aiuta una prova o un attacco.";
    if (!targetItem?.id) return mode === "attack" ? "Scegli il nemico." : "Scegli l'alleato da aiutare.";
    if (targetItem.id === sourceItem.id) return "Si aiuta un'altra creatura.";
    const condition = mode === "attack" ? HELP_TARGET_CONDITION : HELPED_CONDITION;
    if (activeConditions(targetItem, condition).some((instance) => String(instance.sourceId || "") === sourceItem.id))
      return `${targetItem.name || "La creatura"} ha già il suo aiuto.`;
  }
  if (kind === "ready" && hasReadied(sourceItem)) return "Ha già un'azione preparata.";
  if (kind === "stabilize") {
    if (!targetItem?.id) return "Scegli la creatura morente.";
    if (targetItem.id === sourceItem.id) return "Si stabilizza un'altra creatura.";
    if (!isDyingPC(targetItem.metadata?.[META_KEY] || {}, conditionInstancesOf(targetItem)))
      return `${targetItem.name || "La creatura"} non sta morendo: serve una creatura a 0 PF che tira contro la morte, né stabile né morta.`;
    if (!PC_STABILIZE_OUTCOMES.includes(mode)) return "Scegli l'esito: Riuscita, Fallita o Kit da guaritore.";
  }
  if (kind === "hide") {
    if (hasActiveCondition(sourceItem, HIDDEN_CONDITION)) return "È già nascosto.";
    if (camouflage && !canCamouflage(sourceItem)) return "Nascondersi in Piena Vista non disponibile.";
    if (camouflage && stealthTotal(stealth)===null) return "Inserisci il totale di Furtività senza modifiche.";
    if (Number.isNaN(stealthTotal(stealth))) return `Furtività: un numero intero da 0 a ${MAX_STEALTH}, o niente.`;
  }
  return "";
}

// The dash count of this turn in the actor's console state; the other fields (last attack, uses, open cast) stay.
function dashStatePatch(sourceItem, turnKey, dashes, monkTurn) {
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const current = sourceMeta[PC_ATTACK_STATE_FIELD];
  const state = { ...(current && typeof current === "object" ? structuredClone(current) : {}), version: PC_ATTACK_STATE_VERSION,
    ...(dashes ? { [TURN_ACTIONS_STATE_KEY]: { ...(current?.[TURN_ACTIONS_STATE_KEY]?.turnKey===turnKey ? current[TURN_ACTIONS_STATE_KEY] : {}), turnKey, dashes } } : {}),
    ...(monkTurn ? { monkTurn } : {}) };
  return { id: sourceItem.id, fields: { [PC_ATTACK_STATE_FIELD]: { value: state, expected: bossMetadataSnapshot(sourceMeta, PC_ATTACK_STATE_FIELD) } } };
}

// The pill an action puts, and on whom: { condition, holder, options } or null (Dash).
function actionPill({ kind, sourceItem, targetItem, mode, stealth, sourceName }) {
  if (kind === "disengage") return { condition: DISENGAGE_CONDITION, holder: sourceItem, options: { expiry: { ...DISENGAGE_EXPIRY } } };
  if (kind === "dodge") return { condition: DODGE_CONDITION, holder: sourceItem, options: { expiry: { ...NEXT_OWN_TURN_START_EXPIRY } } };
  // The card menu's own pill and expiry (initiativeList.js, reactionConditionOptions).
  if (kind === "ready") return { condition: READIED_ACTION_CONDITION, holder: sourceItem, options: { expiry: { ...NEXT_OWN_TURN_START_EXPIRY } } };
  if (kind === "help" && mode === "attack") return { condition: HELP_TARGET_CONDITION, holder: targetItem, options: {
    expiry: { ...HELP_EXPIRY },
    effectDetail: `Il primo attacco di un alleato di ${sourceName} contro questa creatura, prima del prossimo turno di ${sourceName}, ha vantaggio. Si toglie da sola con quell'attacco.`,
  } };
  if (kind === "help") return { condition: HELPED_CONDITION, holder: targetItem, options: {
    expiry: { ...HELP_EXPIRY },
    effectDetail: `Vantaggio alla prossima prova del compito in cui ${sourceName} lo aiuta, prima del prossimo turno di ${sourceName}. Togli la pill dopo la prova.`,
  } };
  if (kind === "hide") return { condition: HIDDEN_CONDITION, holder: sourceItem, options: {
    expiry: { mode: "manual" },
    ...(stealth !== null ? { displayLabel: `${HIDDEN_CONDITION} · Furtività ${stealth}` } : {}),
    effectDetail: `Vantaggio al primo attacco; attaccando si rivela. Chi lo cerca confronta la sua Percezione con ${stealth !== null ? `la Furtività ${stealth}` : "la sua Furtività"}. Se viene trovato, togli la pill.`,
    // An enemy's hiding place is the GM's to know (D11).
    ...(friendly(sourceItem) ? {} : { mechanics: { gmOnly: true } }),
  } };
  return null;
}

// One Dash, Disengage, Dodge, Help, Hide or Ready of the creature whose turn it is. targetItem and mode: Help's; stealth:
// Hide's.
// via (lot T4a): the feature that grants the action as a bonus action (pcAttackTurnActionViaCore.js), its cost and its
// name in the same command; Adrenaline Rush's temporary hit points too.
// fortitude (lot F8-3): Dwarven Fortitude's roll with the Dodge.
export function buildPcTurnActionMutation({ commanderId = "", kind = "", sourceItem, attackInstanceId, turnState = null, targetItem = null, mode = "", stealth = null, camouflage = false,
  via = "", fortitude = null } = {}) {
  if (!attackInstanceId || typeof attackInstanceId !== "string") throw new Error("Identità dell'azione mancante.");
  const blocker = pcTurnActionBlocker({ commanderId, kind, sourceItem, turnState, targetItem, mode, stealth, camouflage, fortitude });
  if (blocker) throw new Error(blocker);
  if (kind==="wildfire") throw new Error("Scegli le destinazioni del teletrasporto.");
  if (["spot","investigate"].includes(kind) && via!==DETAILS) throw new Error("Richiede Occhio per i Dettagli.");
  if (["handControl","handObject","handTools"].includes(kind) && via!==HAND) throw new Error("Richiede Gioco di Prestigio della Mano Magica.");
  if (["sleight","tools","object"].includes(kind) && via!==HANDS) throw new Error("Richiede Mani Veloci.");
  if (kind==="stabilize" && via===HANDS && mode!=="kit") throw new Error("Mani Veloci richiede un kit da guaritore.");
  const viaPlan = via ? planPcTurnActionVia({ featureId: via, kind, sourceItem, turnState, eventId: attackInstanceId }) : null;
  const cure = kind === "dodge" ? pcDwarvenFortitudePlan(sourceItem, fortitude) : null;
  const name = LABELS[kind];
  const viaText = viaPlan ? ` (${viaPlan.name})` : "";
  const sourceName = sourceItem.name || sourceItem.id;
  const appliedAt = bossConditionAppliedAt(turnState);
  const turn = appliedAt?.turnKey ? appliedAt : null;
  const base = kind === "hide" ? stealthTotal(stealth) : null;
  const revised=camouflage && revisedHide(sourceItem);
  const total = base!==null && camouflage && !revised ? base+10 : base;
  const pill = actionPill({ kind, sourceItem, targetItem, mode, stealth: total, sourceName });
  if (commanderId && pill?.options?.expiry) pill.options.expiry.actorId=commanderId;
  if (kind==="hide" && revised) {
    pill.options.mechanics={...pill.options.mechanics,camouflage:{base,revised:true}};
    pill.options.displayLabel+=" · Percezione −10";
    pill.options.effectDetail+=" Percezione −10 finché resta immobile e nascosto. Il beneficio termina anche se cade prono.";
  } else if (kind==="hide" && camouflage) {
    pill.options.mechanics={...pill.options.mechanics,camouflage:{base}};
    pill.options.effectDetail+=" Il +10 termina con movimento, azione o reazione.";
  }
  // Stabilize: no pill of its own; on a success or with the kit, «Stabile» on the dying creature and its tally emptied.
  const stabilized = kind === "stabilize" && (mode === "success" || mode === "kit");
  const holder = pill?.holder || (kind === "stabilize" ? targetItem : sourceItem);
  const holderName = holder.name || holder.id;
  const instanceId = pill ? bossGroupConditionInstanceId(attackInstanceId, pill.condition, holder.id) : "";
  const speedTurnKey = resolveSpeedCheckTurn(turnState).turnKey;
  const dashes = kind === "dash" ? consoleDashCount(sourceItem, speedTurnKey) + 1 : 0;
  const label = kind === "help" ? `${sourceName}: ${name}${viaText} → ${holderName}`
    : kind === "stabilize" ? `${sourceName}: ${name} → ${holderName} (${PC_STABILIZE_OUTCOME_LABELS[mode].toLocaleLowerCase("it")})`
      : `${sourceName}: ${name}${viaText}`;
  const holderMeta = holder.metadata?.[META_KEY] || {};
  const causality = {
    actor: { id: sourceItem.id, tokenId: sourceItem.id, name: sourceName, role: "attacker" },
    cause: { kind: PC_ATTACK_HISTORY_KIND, actionName: name, attackInstanceId, turnAction: kind },
    action: { id: `turn-action:${kind}`, label: name },
    turnAction: { kind, ...(kind === "dash" ? { dashes } : pill ? { condition: pill.condition } : {}), ...(kind === "help" ? { mode } : {}),
      ...(kind === "stabilize" ? { outcome: mode, ...(stabilized ? { condition: DEATH_SAVE_STABLE_CONDITION } : {}) } : {}),
      ...(total !== null && kind === "hide" ? { stealth: total } : {}),
      ...(viaPlan ? { via: { featureId: viaPlan.featureId, name: viaPlan.name, ...(viaPlan.spent ? { spent: viaPlan.spent } : {}),
        ...(viaPlan.tempHp ? { tempHp: viaPlan.tempHp } : {}), ...(viaPlan.warning ? { warning: viaPlan.warning } : {}) } } : {}),
      ...(cure ? { fortitude: { name: "Tempra Nanica", roll: cure.roll, con: cure.con, amount: cure.amount, before: cure.change.hp,
        after: cure.change.afterHP } } : {}) },
    ...(turn ? { turn } : {}),
    targets: [{ id: holder.id, name: holderName, ...(pill ? { conditions: [{ condition: pill.condition, instanceId }] } : {}),
      ...(stabilized ? { conditions: [{ condition: DEATH_SAVE_STABLE_CONDITION }] } : {}) }],
  };
  const operations = [...shadowEnds(sourceItem), ...(pill ? [{
    type: "condition:add", targetIds: [holder.id], conditionName: pill.condition, instanceIds: { [holder.id]: instanceId },
    options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", manualRemoval: true, ...pill.options,
      ...(appliedAt ? { appliedAt } : {}) },
  }, { type: "condition:automate", subjectIds: [holder.id] }] : []), ...(viaPlan?.operations || []),
    // Stabilize: the death saves' own pill, as three successes put it (deathSaveCore.js).
    ...(stabilized ? [deathSaveConditionOperation(holder.id, DEATH_SAVE_STABLE_CONDITION,
      mode === "kit" ? `Stabilizzata da ${sourceName} con un kit da guaritore.` : `Stabilizzata da ${sourceName} (Medicina CD 10).`)] : []),
    // Dwarven Fortitude's cure (lot F8-3), as a species' cure writes it.
    ...(cure?.change?.changed ? [{ type: "hp:set", updates: [{ itemId: sourceItem.id, hp: cure.change.afterHP, hpMax: cure.change.hpMax,
      tempHp: cure.change.afterTempHp, hpIntent: { mode: QUICK_HP_MODES.HEAL, amount: cure.amount, eventId: attackInstanceId },
      expectedHP: bossMetadataSnapshot(sourceItem.metadata?.[META_KEY] || {}, "hp"),
      expectedHPMax: bossMetadataSnapshot(sourceItem.metadata?.[META_KEY] || {}, "hpMax") }] }] : [])];
  // A stable creature's tally goes back to none (deathSaveCore.js: «both counts go back to zero when it becomes stable»).
  const tallyPatch = stabilized && Object.hasOwn(holderMeta, DEATH_SAVES_FIELD)
    ? { id: holder.id, fields: { [DEATH_SAVES_FIELD]: { mode: "delete", expected: bossMetadataSnapshot(holderMeta, DEATH_SAVES_FIELD) } } }
    : null;
  return {
    condition: pill?.condition || (stabilized ? DEATH_SAVE_STABLE_CONDITION : ""), causality, manualText: "",
    labelTargetIds: pill || stabilized ? [holder.id] : [],
    operations,
    options: {
      commandId: attackInstanceId, correlationId: attackInstanceId, sourceId: sourceItem.id, targetIds: [holder.id],
      kind: PC_ATTACK_HISTORY_KIND, label,
      ...(kind === "dash" || viaPlan?.monkTurn || tallyPatch ? { metadataPatches: [
        ...(kind === "dash" || viaPlan?.monkTurn ? [dashStatePatch(sourceItem, speedTurnKey, dashes, viaPlan?.monkTurn)] : []),
        ...(tallyPatch ? [tallyPatch] : []),
      ] } : {}),
      history: { kind: PC_ATTACK_HISTORY_KIND, label, payload: { causality, damageComponents: [] } },
    },
  };
}

// A spell readied straight from the Azioni tab (Preparare → Un incantesimo, after lot T6e of docs/STUDIO_AZIONI_DI_TURNO.md):
// the hold of the spell panel's «Prepara» (lot T6b), without the panel, which had nothing to ask but the slot. One command,
// one Undo: the pill «Azione preparata · Palla di fuoco (3°)», the spell record and its concentration, the other
// concentrations ended (the console asks first), the slot spent (P3: none for a cantrip; castWithoutSlot when the GM
// prepares it anyway); a creature not on the players' side keeps its hold to the GM (P10). instanceId: the hold's.
export function buildPcReadiedSpellMutation({ sourceItem, wardChoice, overchannel, recoverSlot = "", spellId = "", slotLevel = null, pact = false, castWithoutSlot = false,
  turnState = null, instanceId = "", attackInstanceId = "" } = {}) {
  if (!attackInstanceId || !instanceId) throw new Error("Identità della preparazione mancante.");
  const blocker = pcTurnActionBlocker({ kind: "ready", sourceItem, turnState });
  if (blocker) throw new Error(blocker);
  const spell = getSpellDefinition(spellId);
  if (!spell || !spellCanBeReadied(spell)) throw new Error("Si prepara solo un incantesimo da 1 azione.");
  const meta = sourceItem.metadata?.[`${ID}/meta`] || {};
  const card = meta.initiativeCard || {};
  const castingBlock=rageCastingBlock(meta) || theftCastingBlock(meta,spell.id) || wildCastBlock(meta,spell.id);
  if (castingBlock) throw new Error(castingBlock);
  const payment = planSpellCastCost({ card,spellId:spell.id,sourceId: sourceItem.id, characterBuild: card.characterBuild, abilityModifiers: card.abilityModifiers || null,
    resources: meta.classFeatureState?.resources || {}, spellLevel: spell.level, slotLevel, source: pact ? "pact" : "", phase: "prepare" });
  const cost=divinationCost(meta,spell,payment,recoverSlot);
  if (cost.question) throw new Error("Scegli lo slot da recuperare con Divinazione Esperta.");
  if (cost.exhausted && !castWithoutSlot) throw new Error(`${cost.message} Conferma la preparazione senza slot.`);
  const level = Math.max(0, Math.floor(Number(spell.level) || 0));
  const requested = Math.floor(Number(slotLevel));
  const heldLevel = level > 0 ? (cost.slotLevel || (Number.isInteger(requested) ? Math.max(level, Math.min(9, requested)) : level)) : null;
  const ward=arcaneWard(sourceItem,spell,heldLevel,wardChoice);
  if (ward.question) throw new Error("Conferma se creare Interdizione Arcana.");
  const gmOnly = !["pc", "ally"].includes(String(meta.attitude || "").trim().toLowerCase());
  // Pay at the cast even if the trigger never happens. The hold carries only the resolved choice.
  if (overchannel && !pcAttackOverchannel(sourceItem,spell.id,heldLevel))
    throw new Error("Saturazione Magica non disponibile per questa preparazione.");
  const boost=overchannel ? resolveOverchannel(sourceItem,spell,{phase:"cast",slotLevel:heldLevel},overchannel,overchannel.roll,attackInstanceId) : null;
  const castContext = { readied: true, phase: "prepare", ...(boost?{overchannel:true}:{}), ...(heldLevel ? { slotLevel: heldLevel } : {}), ...(gmOnly ? { readiedGmOnly: true } : {}) };
  const sourceName = sourceItem.name || sourceItem.id;
  const intent = buildSpellApplicationIntent({ spell, enteredName: spell.displayName || spell.name, turns: 1, casterId: sourceItem.id,
    targetIds: [sourceItem.id], castContext });
  const plan = buildSpellApplicationPlan({ intent, instanceId, appliedAt: bossConditionAppliedAt(turnState), casterName: sourceName });
  const label = plan.historyLabel;
  const causality = withSpellCastCost(buildSpellCausality({ eventType: "prepare", spellId: spell.id, spellName: spell.displayName || spell.name,
    instanceId, slotLevel: heldLevel || undefined, phase: "prepare", casterId: sourceItem.id, casterName: sourceName, targetIds: [sourceItem.id],
    actionLabel: label, concentrationAction: plan.concentrationAction, concentrationInstanceId: instanceId, targets: [sourceItem.id] }), cost.spent);
  return {
    hold: { instanceId, spellId: spell.id, name: spell.displayName || spell.name, ...(heldLevel ? { slotLevel: heldLevel } : {}) },
    spent: cost.spent, labelTargetIds: [sourceItem.id],
    ...(boost?.change ? {overchannelDamage:boost.change} : {}),
    operations: [...plan.operations, cost.operation, cost.recovery, ward.operation, transpositionRecharge(sourceItem,spell),...(boost?.operations || [])].filter(Boolean),
    options: {
      commandId: attackInstanceId, correlationId: attackInstanceId, sourceId: sourceItem.id, targetIds: [sourceItem.id],
      kind: "spell", label, history: { kind: "spell", label, payload: { causality } },
    },
  };
}

// What the console reminds about a single attack (decisions D5, D7, A4), never a roll of its own: the dice stay the table's.
// - the target in Dodge: disadvantage to an attack roll against it, if it sees the attacker; advantage on a Dexterity save;
// - an attack roll this attacker makes with a pill's advantage (Help, Distracting Strike, Guiding Bolt), which it spends;
// - the attacker hidden: advantage, and the attack gives it away; the target hidden: disadvantage, if it is not seen.
// Nothing about the roll for an attack without one (Magic Missile, an arrow that replaces the roll).
// FV-10b of the VTT (EV-D3 (a): line of sight and cover are proposed): `map`, what the map says ({ cover, sees } from
// spatial.cover and spatial.canSee; "unknown" on Owlbear, where nothing is added).
export function ignoresAttackCover(attack,sourceItem) {
  if (attack?.range!=="ranged") return false;
  const feat=attack.cantrip || attack.spell ? "cecchino-magico" : "tiratore-scelto";
  return sanitizeFeats(sourceItem?.metadata?.[META_KEY]?.initiativeCard?.[FEATS_FIELD]).some(entry=>entry.id===feat);
}
export function pcAttackTargetNotes({ distance = null, attack = null, targetItem = null, sourceItem = null, items = [], map = null, turnState = null } = {}) {
  if (!attack || !targetItem) return [];
  const plane=etherealNote(sourceItem,targetItem,distance);
  const shield=halfCoverSource(targetItem.metadata?.[META_KEY]);
  if (shield && map?.cover==="half") map={...map,cover:null};
  const stronger=shield && map?.cover==="three-quarters"?" Sostituisce il +2 della mezza copertura.":"";
  const save = pcAttackSave(attack);
  if (save) {
    const notes = save === "dex" && hasActiveCondition(targetItem, DODGE_CONDITION) ? ["Schivata: vantaggio al TS su Destrezza."] : [];
    if (plane) notes.push(plane);
    if ((attack.cantrip || attack.spell) && abjurerSave(targetItem.metadata?.[META_KEY]?.initiativeCard)) notes.push(SPELL_SAVE_NOTE);
    if ((attack.cantrip || attack.spell) && ambushSources(targetItem).includes(sourceItem?.id)) notes.push(AMBUSH_NOTE);
    const fear=fearHint(targetItem,attack.monster?.onFail) ||
      (psychicDefenses(targetItem.metadata?.[META_KEY]) && psychicSpellHint(attack.spell?.spellId || attack.cantrip?.spellId)) ||
      (beguiling(targetItem.metadata?.[META_KEY]) && beguilingSpellHint(attack.spell?.spellId || attack.cantrip?.spellId)) ||
      (hearsCountercharm(targetItem.metadata?.[META_KEY]) && countercharmSpellHint(attack.spell?.spellId || attack.cantrip?.spellId)) ||
      (steelWill(targetItem.metadata?.[META_KEY]) && fearSpellHint(attack.spell?.spellId || attack.cantrip?.spellId));
    if (fear) notes.push(fear);
    const greater=greaterSaveNote(targetItem,sourceItem);
    if (greater) notes.push(greater);
    const bond=bondHint(targetItem,items,distance);
    if (bond) notes.push(bond);
    const prey=preySaveNote(targetItem,sourceItem?.id);
    if (prey) notes.push(prey);
    const hint = classSaveNote(targetItem,save,items);
    if (hint) notes.push(hint);
    if (save === "dex" && COVER_SAVE_NOTES[map?.cover]) notes.push(COVER_SAVE_NOTES[map.cover]+stronger);
    return notes;
  }
  if (attack.mode || attack.spell?.delivery === "auto") return plane?[plane]:[];
  const notes = recklessNotes(sourceItem,targetItem,attack,turnState);
  const bond=bondHint(sourceItem,items,distance);
  if (bond) notes.push(bond);
  if (plane) notes.push(plane);
  if (inTrance(sourceItem)) notes.push(TRANCE_ROLL_NOTE);
  const blocked = attackAdvantageBlock(targetItem);
  if (blocked) notes.push(blocked);
  if (ghostWalking(targetItem.metadata?.[META_KEY])) notes.push(GHOST_NOTE);
  if (panacheAgainst(sourceItem,targetItem)) notes.push(PANACHE_NOTE);
  if (!blocked && hasActiveCondition(targetItem,"Maestro di Imboscate"))
    notes.push("Maestro di Imboscate · vantaggio agli attacchi fino all’inizio del prossimo turno dell’Esploratore.");
  if (!blocked && distracted(targetItem,sourceItem)) notes.push("Ingannatore Versatile · vantaggio agli attacchi fino a fine turno.");
  if (!blocked && explorerAdvantage(sourceItem,targetItem,turnState)) notes.push(explorerHint);
  const assassin=assassinView(sourceItem,targetItem,turnState);
  if (assassin && !blocked) notes.push("Assassinare · vantaggio contro chi non ha ancora svolto il proprio turno.");
  if (assassin?.alert) notes.push("Allerta · bersaglio cosciente, niente sorpresa.");
  // Spell Sniper and Sharpshooter bypass partial cover for the corresponding ranged attack.
  const sniper = ignoresAttackCover(attack,sourceItem);
  if (COVER_ATTACK_NOTES[map?.cover] && !(sniper && map.cover !== "total")) notes.push(COVER_ATTACK_NOTES[map.cover]+stronger);
  const feral=feralSenses(sourceItem);
  const unseen=!feral && umbralNote(targetItem,sourceItem,map,distance,false);
  const ambusher=!blocked && map?.sees!=="no" && umbralNote(sourceItem,targetItem,map?.reverse,distance,true);
  if (unseen) notes.push(unseen);
  if (ambusher) notes.push(ambusher);
  if (feral && (map?.sees==="no" || hiddenPills(targetItem).length || hasActiveCondition(targetItem,"Invisibile"))) {
    notes.push("Sensi Ferini · non vedere il bersaglio non penalizza il tiro per colpire.");
    if (detectsInvisible(sourceItem,targetItem,distance)) notes.push("Invisibile entro 9 m · posizione nota.");
  }
  if (!feral && map?.sees === "no") notes.push("Non lo vede (proposta): svantaggio all'attacco.");
  if (hasActiveCondition(targetItem, DODGE_CONDITION)) notes.push("Schivata: svantaggio all'attacco, se il bersaglio vede chi attacca.");
  if (!feral && hiddenPills(targetItem).length) notes.push("Bersaglio nascosto: svantaggio all'attacco, se chi attacca non lo vede.");
  // Skulker (lot F8-1 of docs/STUDIO_TALENTI.md): a ranged weapon's miss does not reveal it.
  // Grappler (lot F8-2 of docs/STUDIO_TALENTI.md): advantage against the creature it holds.
  if (!blocked && sourceItem && sanitizeFeats(sourceItem.metadata?.[META_KEY]?.initiativeCard?.[FEATS_FIELD]).some((entry) => entry.id === "lottatore")
    && (Array.isArray(targetItem.metadata?.[META_KEY]?.conditions?.instances) ? targetItem.metadata[META_KEY].conditions.instances : [])
      .some((entry) => entry?.active !== false && entry.condition === "Afferrato" && String(entry.sourceId || "") === sourceItem.id))
    notes.push("Lottatore: vantaggio all'attacco, lo afferri.");
  if (sourceItem && hiddenPills(sourceItem).length) notes.push((blocked ? "Nascosto: " : "Nascosto: vantaggio all'attacco; ") + (attack.range === "ranged" && !attack.cantrip && !attack.spell
    && sanitizeFeats(sourceItem.metadata?.[META_KEY]?.initiativeCard?.[FEATS_FIELD]).some((entry) => entry.id === "appostato")
    ? "se manca, resta nascosto (Appostato)." : "attaccando si rivela."));
  if (sourceItem) {
    for (const pill of consumedAdvantagePills({ attackerItem: sourceItem, targetItem, items })) {
      notes.push(blocked ? `${pill.name} termina con l’attacco.` : `${pill.name}: vantaggio all'attacco; registrato, la pill si toglie.`);
    }
  }
  notes.push(...featAttackNotes({ attack, targetItem, sourceItem }));
  return notes;
}

// FV-10b: the cover the map proposes (spatial.cover, by the method of the DMG).
const COVER_ATTACK_NOTES = Object.freeze({
  half: "Mezza copertura (proposta): +2 alla CA.",
  "three-quarters": "Tre quarti di copertura (proposta): +5 alla CA.",
  total: "Copertura totale (proposta): non si può bersagliare.",
});
const COVER_SAVE_NOTES = Object.freeze({
  half: "Mezza copertura (proposta): +2 al TS su Destrezza.",
  "three-quarters": "Tre quarti di copertura (proposta): +5 al TS su Destrezza.",
  total: "Copertura totale (proposta): non si può bersagliare.",
});

// Lot F1 of docs/STUDIO_TALENTI.md: what the feats remind about an attack roll and its damage, never a roll of their own.
// Crusher's critical gives advantage to the attacks against its target, Slasher's critical disadvantage to its target's
// attacks; Savage Attacker and Piercer reroll dice once per turn, at the table.
function featAttackNotes({ attack, targetItem, sourceItem }) {
  const notes = [];
  if (!attackAdvantageBlock(targetItem) && hasActiveCondition(targetItem, CRUSHER_CRITICAL_CONDITION)) notes.push("Martello Vivente: vantaggio all'attacco.");
  if (sourceItem && hasActiveCondition(sourceItem, SLASHER_CRITICAL_CONDITION)) notes.push("Bisturi da Battaglia: svantaggio all'attacco.");
  const feats = new Set(sanitizeFeats(sourceItem?.metadata?.[META_KEY]?.initiativeCard?.[FEATS_FIELD]).map((entry) => entry.id));
  const weapon = !attack.cantrip && !attack.spell;
  if (!weapon && attack.components?.some(c=>/\d+d\d+/i.test(c.formula)) &&
      hasBombardment(sourceItem?.metadata?.[META_KEY]?.initiativeCard)) notes.push(BOMBARDMENT_NOTE);
  if (weapon && attack.range === "melee" && feats.has("aggressore-selvaggio")) {
    notes.push("Aggressore Selvaggio: una volta per turno puoi ritirare i dadi dell'arma e tenere il totale che preferisci.");
  }
  if (weapon && (attack.components || []).some((component) => component?.type === "piercing") && feats.has("stile-penetrante")) {
    notes.push("Stile Penetrante: una volta per turno puoi ritirare un dado di danno perforante.");
  }
  // Lot F3b-3: Spell Sniper's range and cover, on a spell's attack roll.
  const sniper = weapon ? "" : pcAttackSpellRangeNote(attack, sourceItem?.metadata?.[META_KEY]?.initiativeCard, feats.has("cecchino-magico"));
  if (sniper) notes.push(sniper);
  return notes;
}
