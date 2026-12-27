import OBR from "@owlbear-rodeo/sdk";
import { improvedAbjuration } from "./wizardOptions.js";
import { askGame } from "./gameQuestion.js";
import { reactionTurn } from "./spellReactionResume.js";
import { ID } from "./constants.js";
import { getQuickActionSpellOptions, getSpellDefinition } from "./spells-srd.js";
import { spellSlotChoices } from "./spellSlotSpendCore.js";
import {
  COUNTERSPELL_OUTCOMES,
  counterspellCheck,
  counterspellOutcome,
  counterspellSuggestedSpellIds,
} from "./counterspellCore.js";
import { castCounterspell, counteredFeatureCost, counterspellSlotOptions, loadCounterspellScene } from "./counterspellRuntime.js";
import { COUNTERSPELL_POPOVER_ID, COUNTERSPELL_RESULT_CHANNEL } from "./counterspellLauncher.js";
import "./popoverDrag.js";

// Counterspell's popup: who is casting, which spell at which level, the slot it is countered with; the verdict follows
// the PHB 2014 rule (counterspellCore.js) and Lancia casts it with its slot and the reaction (counterspellRuntime.js).
const META_KEY = `${ID}/meta`;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const casterId = params.get("source") || "";
const quickActionId = params.get("quickAction") || "";
const requestedSlotLevel = Number(params.get("slotLevel")) || null;
const requestedSlotSource = params.get("slotSource") || "";
// Avvisi di reazione, lot R2: opened from a reaction prompt, the cast that triggered it and who waits for the result.
const requestedTargetId = params.get("target") || "";
const targetFeatureId = params.get("targetFeature") || "";
const requestedSpellId = params.get("spell") || "";
const requestedSpellLevel = params.get("spellLevel") ?? "";
const requestId = params.get("request") || "";
let resultSent = false;

// The spell panel that waits: how the popup ended. Sent once; nothing when nobody waits.
function sendResult(outcome) {
  if (!requestId || resultSent) return;
  resultSent = true;
  void OBR.broadcast.sendMessage(COUNTERSPELL_RESULT_CHANNEL, { requestId, outcome }, { destination: "LOCAL" }).catch(() => {});
}
const catalog = getQuickActionSpellOptions();
let scene = { caster: null, candidates: [], unit: "", rangeLimit: 18 };
let slotOptions = [];
let checkResult = "";
let busy = false;
let done = false;

function setStatus(message, kind = "") {
  $("status").textContent = message || "";
  $("status").hidden = !message;
  $("status").dataset.kind = kind;
}

const levelLabel = (level) => (level === 0 ? "Trucchetto" : `${level}° liv.`);
const selectedTarget = () => scene.candidates.find((entry) => entry.item.id === $("target").value) || null;
const selectedSlot = () => slotOptions.find((option) => option.value === $("slot").value) || null;
const selectedSpell = () => getSpellDefinition(targetFeatureId ? requestedSpellId : $("spell").value.trim());
const selectedLevel = () => ($("spellLevel").value === "" ? null : Number($("spellLevel").value));

function renderSpellList() {
  const target = selectedTarget()?.item;
  const suggested = new Set(counterspellSuggestedSpellIds(target, META_KEY));
  const ordered = [
    ...catalog.filter((option) => suggested.has(option.id)),
    ...catalog.filter((option) => !suggested.has(option.id)),
  ];
  $("spellList").replaceChildren(...ordered.map((option) => {
    const element = document.createElement("option");
    element.value = option.label;
    element.label = `${suggested.has(option.id) ? "★ " : ""}${levelLabel(option.level)}`;
    return element;
  }));
  $("spellHint").textContent = suggested.size ? `★ in cima: gli incantesimi della scheda di ${target.name}.` : "";
}

function targetSlotRows(target) {
  const card = target?.metadata?.[META_KEY]?.initiativeCard || {};
  const spell=selectedSpell();
  return spellSlotChoices({ card,spellId:spell?.id,characterBuild:card.characterBuild,
    resources:target?.metadata?.[META_KEY]?.classFeatureState?.resources,spellLevel:spell?.level || 1 });
}

function render() {
  const entry = selectedTarget();
  const level = selectedLevel();
  const slot = selectedSlot();
  // The menu says how far it is: only what is out of range needs a line.
  $("rangeHint").textContent = !entry || entry.inRange || entry.distance === null || entry.distance === undefined
    ? ""
    : `Fuori gittata: ${entry.distance} ${scene.unit || ""} dal lanciatore (Controincantesimo: ${scene.rangeLimit} ${scene.unit}).`;
  $("rangeHint").dataset.tone = entry && !entry.inRange ? "warn" : "";
  const check = counterspellCheck({ slotLevel: slot?.level, spellLevel: level });
  const outcome = counterspellOutcome({ check, checkResult, checkTotal: $("checkTotal").value });
  $("checkBlock").hidden = !check.known || check.automatic;
  const proficiency = improvedAbjuration(scene.caster?.metadata?.[META_KEY]?.initiativeCard);
  for (const button of document.querySelectorAll(".outcomes button")) {
    button.setAttribute("aria-pressed", String(button.dataset.result === checkResult));
  }
  const spellName = $("spell").value.trim() || "l'incantesimo";
  $("verdict").dataset.state = outcome || "pending";
  $("verdictText").replaceChildren(
    document.createTextNode(!check.known ? "Scegli l'incantesimo e il suo livello."
      : check.automatic ? `Annulli ${spellName}.`
        : outcome === COUNTERSPELL_OUTCOMES.COUNTERED ? `Prova riuscita: annulli ${spellName}.`
          : outcome === COUNTERSPELL_OUTCOMES.FAILED ? `Prova fallita: ${spellName} ha effetto.`
            : `Prova di caratteristica da incantatore, CD ${check.dc}.`),
    Object.assign(document.createElement("small"), {
      textContent: !check.known ? "Fino al livello dello slot è automatico."
        : check.automatic ? `Slot ${check.slotLevel}° ≥ ${level === 0 ? "trucchetto" : `${level}°`}: annullamento automatico.`
          : proficiency ? `Includi la competenza (+${proficiency}) nel totale.`
          : `${level}° livello oltre lo slot ${check.slotLevel}°: serve la prova.`,
    }),
  );
  const target = entry?.item;
  const slots = targetSlotRows(target);
  $("targetSlotRow").hidden = !target || !slots.length || !(level >= 1) || outcome === COUNTERSPELL_OUTCOMES.FAILED;
  const benefit=slots.find(s=>s.level===level)?.benefit;
  $("targetSlotText").textContent = benefit ? `${target.name} · ${benefit.label} senza slot` : `${target?.name || "Il lanciatore"} perde lo slot di ${level}° livello`;
  if (targetFeatureId) {
    const cost = counteredFeatureCost(target,targetFeatureId,requestedSpellId,level);
    $("targetSlotRow").hidden = !target || outcome === COUNTERSPELL_OUTCOMES.FAILED;
    $("targetSlot").hidden = true;
    $("targetSlotText").textContent = cost.message || (cost.operation
      ? `Se annullato, ${target?.name} spende ${cost.spent}.` : "Nessuno slot o uso da spendere per il bersaglio.");
  }
  $("cast").disabled = busy || done || !entry || !$("spell").value.trim() || level === null || !outcome;
  // Beside the button: what is still missing, or what it spends.
  $("summary").textContent = !entry ? "Manca la creatura."
    : !$("spell").value.trim() ? "Manca l'incantesimo."
      : level === null ? "Manca il livello."
        : !outcome ? "Manca l'esito della prova."
          : slot?.source === "none" ? "Spende la reazione."
            : `Spende la reazione e lo slot di ${slot?.level}° livello.`;
}

let expectedTurn = "";
async function cast() {
  if (busy || done) return;
  busy = true;
  render();
  setStatus("Registrazione…");
  try {
    const spell = selectedSpell();
    const result = await castCounterspell({
      casterId, expectedTurn,
      quickActionId,
      slot: selectedSlot(),
      targetId: $("target").value, targetFeatureId,
      spell,
      spellName: $("spell").value.trim(),
      spellLevel: selectedLevel(),
      checkResult,
      checkTotal: $("checkTotal").value,
      spendTargetSlot: !$("targetSlotRow").hidden && $("targetSlot").checked,
    }, { confirm: question => askGame(OBR, { ...question, current: () => !resultSent && !done }) });
    if (result.status === "cast") {
      done = true;
      sendResult(result.context?.outcome === COUNTERSPELL_OUTCOMES.COUNTERED ? "countered" : "failed");
      setStatus(result.message, "ok");
      window.setTimeout(() => void OBR.popover.close(COUNTERSPELL_POPOVER_ID).catch(() => {}), 2500);
    } else {
      setStatus(result.message, result.status === "invalid" ? "error" : "");
    }
  } catch (error) {
    setStatus(String(error?.message || error || "Lancio non riuscito."), "error");
  } finally {
    busy = false;
    render();
  }
}

$("spellLevel").replaceChildren(
  new Option("Livello", ""),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => new Option(level === 0 ? "Trucchetto" : `${level}°`, String(level))),
);
$("spell").addEventListener("input", () => {
  const spell = selectedSpell();
  if (spell) $("spellLevel").value = String(spell.level);
  render();
});
$("spellLevel").addEventListener("change", render);
$("slot").addEventListener("change", render);
$("target").addEventListener("change", () => { renderSpellList(); render(); });
$("checkTotal").addEventListener("input", () => { checkResult = ""; render(); });
for (const button of document.querySelectorAll(".outcomes button")) {
  button.addEventListener("click", () => {
    checkResult = button.dataset.result === checkResult ? "" : button.dataset.result;
    $("checkTotal").value = "";
    render();
  });
}
$("targetSlot").addEventListener("change", render);
$("cast").addEventListener("click", () => void cast());
$("close").addEventListener("click", () => {
  sendResult("closed");
  void OBR.popover.close(COUNTERSPELL_POPOVER_ID).catch(() => {});
});

OBR.onReady(async () => {
  if (requestId) expectedTurn = reactionTurn((await OBR.scene.getMetadata())?.[ID + "/state"]);
  scene = await loadCounterspellScene(casterId);
  if (!scene.caster) {
    setStatus("Il lanciatore non è sulla scena.", "error");
    return;
  }
  $("subtitle").textContent = scene.caster.name || "";
  $("subtitle").hidden = !scene.caster.name;
  $("target").replaceChildren(
    new Option("— Scegli la creatura —", ""),
    ...scene.candidates.map((entry) => new Option(
      `${entry.item.name || "Creatura"}${entry.distance === null ? "" : ` · ${entry.distance} ${scene.unit}`}${entry.inRange ? "" : " · fuori gittata"}`,
      entry.item.id,
    )),
  );
  // The creature selected on the map, when there is one, is the likely caster being countered; from a reaction prompt,
  // the creature that is casting.
  const selection = requestedTargetId ? [requestedTargetId] : await OBR.player.getSelection().catch(() => []);
  const picked = (selection || []).find((id) => scene.candidates.some((entry) => entry.item.id === id));
  if (picked) $("target").value = picked;
  slotOptions = counterspellSlotOptions(scene.caster);
  $("slot").replaceChildren(...slotOptions.map((option) => {
    const element = new Option(`${option.label}${option.value.startsWith("free-") ? " · senza slot" : ""}`, option.value);
    element.disabled = !option.available;
    return element;
  }));
  const preferred = slotOptions.find((option) => option.available
    && (requestedSlotSource ? option.source === requestedSlotSource : !requestedSlotLevel || option.level === requestedSlotLevel))
    || slotOptions.find((option) => option.available) || slotOptions[0];
  if (preferred) $("slot").value = preferred.value;
  renderSpellList();
  // From a reaction prompt: the spell being cast and its level, as the GM would type them.
  const requestedSpell = requestedSpellId ? catalog.find((option) => option.id === requestedSpellId) : null;
  if (requestedSpell) {
    $("spell").value = requestedSpell.label;
    $("spellLevel").value = String(requestedSpell.level);
  }
  if (requestedSpellLevel !== "" && [...$("spellLevel").options].some((option) => option.value === requestedSpellLevel)) {
    $("spellLevel").value = requestedSpellLevel;
  }
  render();
  if (targetFeatureId) {
    for (const id of ["target","spell","spellLevel"]) $(id).disabled = true;
    $("slot").focus();
  } else $("spell").focus();
});
