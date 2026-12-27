// Avvisi di reazione, lot R5 (docs/STUDIO_AVVISI_REAZIONE.md §6.16): the GM's popover after a movement. The same prompt
// as the consoles (reactionPromptView.js, "after": the movement happened), so the characters' rows reach the players'
// screens too (lot R6). Usa on Opportunity Attack opens the attack console off turn for the reacting creature, the
// mover selected (the flow of lot R3c: Registra spends the reaction); Halo of Spores uses its feature. It closes with
// Ignora, after Usa, or when the turn changes (J5).
import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { reactionTurnKey } from "./opportunityAttackCore.js";
import { createReactionPrompt, reactionPromptCandidates } from "./reactionPromptView.js";
import { scoutEvent, scoutTurnMatches } from "./rogueScout.js";
import { loadReactionSceneGrid } from "./reactionSceneContext.js";
import { createReactionPromptOption } from "./reactionPromptOption.js";

const POPOVER_ID = `${ID}/reaction-move`;
const STATE_KEY = `${ID}/state`;
const box = document.getElementById("reaction-move");
const status = document.getElementById("reaction-move-status");
const params = new URLSearchParams(location.search);
let events = [];
try { events = JSON.parse(params.get("events") || "[]"); } catch { events = []; }
const turnKey = String(params.get("turn") || "");
let closing = false;
const haloResults=new Map();
const option = createReactionPromptOption();
const expectedScoutTurn={turn:turnKey,entryId:params.get("entry"),moverId:events?.[0]?.moverId};

// Keep the prompt's buttons and listeners. Ignore belongs to the event, not to the last creature.
const portraitUrl = (item) => tokenPortraitUrl(item);
function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function drawCards(prompt, itemsById) {
  const list = prompt.current();
  const head = box.querySelector(".reaction-prompt-head");
  const why = head.querySelector(".reaction-prompt-why");
  why.title = why.textContent;
  const group = node("div", "", "reaction-list");
  if (list.length > 1) head.querySelector(".reaction-prompt-tag").textContent = `Reazioni · ${list.length}`;
  const ignore = box.querySelector("[data-reaction-prompt-ignore]");
  const rows = [...box.children].filter((child) => child.classList.contains("reaction-prompt-row"));
  rows.forEach((row, index) => {
    const candidate = list[index] || {};
    const card = node("section", "", "reaction-card");
    card.setAttribute("role", "group");
    card.title = candidate.rule || "";
    const portrait = node("div", "", "reaction-card-portrait");
    const fallback = node("div", String(candidate.reactorName || "?").replace(/^\(\d+\)\s*/u, "").slice(0, 1).toUpperCase(), "reaction-card-fallback");
    portrait.append(fallback);
    const url = portraitUrl(itemsById.get(candidate.reactorId));
    if (url) {
      const image = node("img");
      image.alt = "";
      image.src = url;
      image.addEventListener("load", () => fallback.remove());
      image.addEventListener("error", () => image.remove());
      portrait.append(image);
    }
    const copy = node("div", "", "reaction-card-copy");
    // Only what the GM needs at a glance: who moved, who reacts with what. The purple says "reaction"; an Opportunity
    // Attack's "melee attack, unless it disengaged" stays in the card's tooltip (its rule), unless its line says more
    // (War Caster's spell, lot F6-4 of docs/STUDIO_TALENTI.md).
    copy.append(node("div", candidate.reactorName, "reaction-card-title"),
      node("div", candidate.label, "reaction-card-label"));
    const effect = row.querySelector(".reaction-prompt-effect")?.textContent || "";
    if (effect && (candidate.reactionId !== "opportunity-attack" || effect !== candidate.short ||
      candidate.short!==reactionTriggerEntry(candidate.reactionId)?.short)) {
      copy.append(node("div", effect, "reaction-card-subtitle"));
    }
    const answer = row.querySelector(".reaction-prompt-answer");
    if (answer) copy.append(answer);
    const actions = node("div", "", "reaction-card-actions");
    if (candidate.halo) {
      const {min,max,dice}=candidate.halo;
      const use=row.querySelector("[data-reaction-prompt-use]");
      const select=node("select","","reaction-prompt-select");
      select.setAttribute("aria-label","TS Costituzione o danni necrotici");
      select.title="TS superato o totale dei danni ("+dice+")";
      select.append(new Option("TS…",""),new Option("Superato","passed"));
      for (let n=min;n<=max;n++) select.append(new Option(n+" danni",String(n)));
      select.value=haloResults.get(candidate.key) || "";
      select.disabled=use.disabled;
      use.disabled=select.disabled || !select.value;
      select.addEventListener("change",()=>{
        haloResults.set(candidate.key,select.value);
        use.disabled=!select.value;
      });
      actions.append(select);
    }
    for (const button of [...row.querySelectorAll("button")].reverse()) {
      button.setAttribute("aria-label", `${button.textContent} · ${candidate.reactorName} · ${candidate.label}`);
      actions.append(button);
    }
    card.append(portrait, copy, actions);
    group.append(card);
  });
  if (ignore) {
    if (list.length > 1) ignore.textContent = "Ignora tutte";
    head.append(ignore);
  }
  box.replaceChildren(head, group);
}

function close(delay = 0) {
  if (closing) return;
  closing = true;
  setTimeout(() => { void OBR.popover.close(POPOVER_ID).catch(() => {}); }, delay);
}
function say(message, state = "ok") {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
  status.hidden = !message;
}

async function onUse(candidate) {
  if (candidate.halo) {
    try {
      const {resolveHalo}=await import("./druidHaloRuntime.js");
      if (closing) return;
      const label=await resolveHalo({sourceId:candidate.reactorId,targetId:candidate.targetIds[0],turn:turnKey,
        options:option.read(),roll:haloResults.get(candidate.key),expectedDice:candidate.halo.dice});
      say(label);
      close(2500);
    } catch (error) {
      say(error.message,"error");
      close(4000);
    }
    return;
  }
  if (candidate.reactionId==="skirmisher") {
    try {
      const [{executePcNoOpportunity},items,metadata,distance]=await Promise.all([
        import("./pcAttackExecution.js"),OBR.scene.items.getItems(),OBR.scene.getMetadata(),loadReactionSceneGrid(OBR,{squares:true}),
      ]);
      const state=metadata?.[STATE_KEY];
      const event=scoutEvent(items,state,distance);
      const live=reactionPromptCandidates({event,items,state,options:option.read()},"after");
      if (closing || !scoutTurnMatches(state,expectedScoutTurn) || !live.some(c=>c.key===candidate.key))
        throw new Error("Schermagliatore non è più disponibile.");
      await executePcNoOpportunity({sourceId:candidate.reactorId,via:candidate.featureId,expectedScoutTurn});
      say(candidate.reactorName+" · Reazione segnata, muovi prima di cambiare turno.");
      close(2500);
    } catch (error) {
      say(error.message,"error");
      close(4000);
    }
    return;
  }
  if (candidate.flow === "off-turn-attack") {
    const moverId = (candidate.targetIds || [])[0];
    if (moverId) await Promise.resolve(OBR.player.select([moverId], true)).catch(() => {});
    const { openPcAttackConsoleForActor } = await import("./pcAttackLauncher.js");
    await openPcAttackConsoleForActor(candidate.reactorId);
    say(`${candidate.reactorName} · Attacco fuori turno`);
    close(1200);
    return;
  }
  const { useReactionFeature } = await import("./reactionFeatureRuntime.js");
  const result = await useReactionFeature({ sourceId: candidate.reactorId, featureId: candidate.featureId,
    monster: candidate.source === "monster", label: candidate.label });
  if (!result.ok) { say(result.message, "error"); close(4000); return; }
  say(`${candidate.reactorName} · Reazione segnata`);
  close(2500);
}

OBR.onReady(async () => {
  if (!box || !Array.isArray(events) || !events.length) { close(); return; }
  const [items, metadata] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.getMetadata()]);
  const state = metadata?.[STATE_KEY] || null;
  if (turnKey && reactionTurnKey(state) !== turnKey) { close(); return; }
  // The options read before the prompt: the switches decide what it shows at once (Movimento is off by default).
  await option.subscribe(() => {});
  if (events[0]?.trigger==="turn-end-near") {
    if (!scoutTurnMatches(state,expectedScoutTurn)) { close(); return; }
    const event=scoutEvent(items,state,await loadReactionSceneGrid(OBR,{squares:true}));
    if (!event) { close(); return; }
    events=[event];
  }
  const itemsById = new Map(items.map((item) => [item.id, item]));
  let prompt = null;
  prompt = createReactionPrompt(box, { documentRef: document, onUse, option, buttonClass: "reaction-prompt-button", ignoreHint: "",
    onRender: (shown) => {
      if (shown && prompt) drawCards(prompt, itemsById);
      if (!shown && !closing && !status?.textContent) close();
    } });
  prompt.showAfter({ event: events, items, state, draftKey: `move|${params.get("at") || ""}` });
  // The first draw ran inside createReactionPrompt, before "prompt" was set.
  if (prompt.current().length && box.querySelector(".reaction-prompt-row")) drawCards(prompt, itemsById);
  if (!prompt.current().length) { close(); return; }
  // J5: a new turn closes it.
  OBR.scene.onMetadataChange((next) => {
    if (reactionTurnKey(next?.[STATE_KEY]) !== turnKey ||
      (events[0]?.trigger==="turn-end-near" && !scoutTurnMatches(next?.[STATE_KEY],expectedScoutTurn))) {
      prompt.destroy(); close();
    }
  });
  window.addEventListener("pagehide", () => prompt.destroy(), { once: true });
});
