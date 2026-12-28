// Reaction prompts, lot R1 (docs/STUDIO_AVVISI_REAZIONE.md): the prompt above Registra in the attack console and in the
// Boss console. It says who can react, with what and why; Usa opens the flow that already exists (the console's own
// handler: Shield cast with its slot and reaction, the spell panel for Absorb Elements and Hellish Rebuke); Ignora
// closes it; "Non chiedere più" mutes that reaction of that creature in this browser. It writes nothing itself.
// - "before" (decision D2, soft stop): shown when the GM picks an outcome that allows it; Registra counts as Ignora.
// - "after": shown once Registra is applied (Hellish Rebuke); it closes when the GM picks the next outcome.
// The same event on the same draft does not come back once answered (section 5.1, point 7).
import { paladinSpellDC } from "./paladinTurning.js";
import { theftDC } from "./spellTheft.js";
import { ID } from "./constants.js";
import { tideChoices, redirectChoices, reactionCandidates, reactionEventSignature, withReactionPromptMuted } from "./reactionCandidatesCore.js";
import { createReactionPromptOption } from "./reactionPromptOption.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { DESTRUCTIVE_WRATH } from "./clericOptions.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classSpellDC, abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { featFeaturesForProfile } from "./featCatalog.js";
import { reactionNoticeId } from "./reactionNoticeCore.js";
import { activeTransformation, transformedCardView } from "./transformationFormsCore.js";
import { guardsFeature } from "./featureScores.js";

const META_KEY = `${ID}/meta`;
// The catalog's lots this build wires (reactionTriggerCatalog.js): the others stay in the catalog, unprompted.
export const REACTION_PROMPT_LOTS = Object.freeze(["R1", "R2", "R2b", "R3a", "R3c", "R3b", "R4", "R5", "F6"]);
export const REACTION_PROMPT_CONSOLE_HINT = "Registra senza usarla vale come Ignora.";
// War Caster's record (featCatalog.js, lot F6-4).
const WAR_CASTER_FEATURE_ID = "talento-incantatore-da-guerra";
const DISMISSED_LIMIT = 64;

// The candidates of one phase, with the lots wired. Pure.
// skip: the keys of candidates already taken (lot R3b: a damage reaction already on the draft is not offered again).
export function reactionPromptCandidates({ event = null, items = [], state = null, options = undefined, distance = null, skip = [], monsterReactions = null, violentDamage = 0 } = {}, phase = "before") {
  if (!event) return [];
  const skipped = new Set(Array.isArray(skip) ? skip : []);
  const events = Array.isArray(event) ? event : [event];
  const seen = new Set();
  const list = [];
  for (const entry of events) {
    for (const candidate of reactionCandidates(entry, { items, state, options, distance, monsterReactions }).candidates) {
      if (candidate.timing !== phase || !REACTION_PROMPT_LOTS.includes(candidate.lot) || seen.has(candidate.key) || skipped.has(candidate.key)) continue;
      if (candidate.reactionId==="storms-fury") {
        const card=items.find(i=>i.id===candidate.reactorId)?.metadata?.[META_KEY]?.initiativeCard;
        const level=card?.characterBuild?.find(c=>c.classId==="stregone")?.level;
        const dc=classSpellDC(card,"cha");
        candidate.short=level+" danni da fulmine · TS Forza"+(dc?" CD "+dc:"");
      }
      if (candidate.reactionId==="wrath-of-the-storm") {
        const meta=items.find(i=>i.id===candidate.reactorId)?.metadata?.[META_KEY];
        const card=meta?.initiativeCard;
        const channel=getEnabledClassFeatures(card).find(f=>f.id===DESTRUCTIVE_WRATH);
        candidate.maximize=!!channel && classFeatureResourceStatus(channel,card,meta.classFeatureState).ready;
        const dc=classSpellDC(card,"wis");
        candidate.short="TS Destrezza"+(dc?" CD "+dc:"")+" · metà se superato";
      }
      if (candidate.reactionId==="rebuke-the-violent") {
        if (!Number.isSafeInteger(violentDamage) || violentDamage<1) continue;
        const card=items.find(i=>i.id===candidate.reactorId)?.metadata?.[META_KEY]?.initiativeCard;
        const dc=paladinSpellDC(card);
        candidate.violentDamage=violentDamage;
        candidate.short="TS Saggezza"+(dc?" CD "+dc:"")+" · "+violentDamage+" radiosi, metà se superato";
      }
      if (candidate.reactionId==="skirmisher" && entry.movement?.[candidate.reactorId])
        candidate.short=entry.movement[candidate.reactorId]+" senza AdO";
      const cloud=candidate.reactionId==="cloud-rune";
      const tide=candidate.reactionId==="stand-against-the-tide";
      if (candidate.reactionId === "redirect-attack" || candidate.reactionId==="misdirection" || cloud || tide) {
        if (tide) candidate.reachFeet=entry.reachFeet || 5;
        candidate.redirectTargets = (tide?tideChoices(items,candidate.reactorId,entry.attackerId,distance,candidate.reachFeet)
          :redirectChoices(items,candidate.reactorId,entry.attackerId,distance,cloud?candidate.protectedId:""))
          .map(target=>({id:target.id,name:target.name || target.id}));
        if (!candidate.redirectTargets.length) continue;
        candidate.attackerId = entry.attackerId;
      }
      seen.add(candidate.key);
      list.push(candidate);
    }
  }
  return list;
}

// What a row says after the reaction's name: its effect and, for a bonus to the AC, the rolls it turns into a miss (the
// console does not know the roll: the GM changes the outcome, decision of section 3.2). Pure.
// The card as the rules read it: a creature in a form has the form's AC and physical abilities (lotto W3b of
// docs/PIANO_TRASFORMAZIONI.md, transformedCardView).
const cardOf = (items, id) => {
  const meta = (Array.isArray(items) ? items : []).find((entry) => entry?.id === id)?.metadata?.[META_KEY];
  return transformedCardView(meta?.initiativeCard || {}, activeTransformation(meta));
};
// The creature a reaction's clips answer: the attacker it strikes back at, or the one it protects; both, the one protected
// first, for the clips that stand between the two (Runic Shield).
export const reactionVisualTargetIds = (candidate, attackerId = "") => (guardsFeature(candidate?.featureId)
  ? [candidate.protectedId || candidate.reactorId, attackerId].filter(Boolean)
  : candidate?.targetIds?.length ? [...candidate.targetIds] : [candidate?.protectedId || candidate?.reactorId].filter(Boolean));

import { gloryAC } from "./gloriousDefense.js";
import { wizardArmorClass } from "./wizardWarMagic.js";
const defenseAC=(candidate,items)=>gloryAC(items.find(i=>i.id===candidate.reactorId),items.find(i=>i.id===candidate.protectedId),
  candidate.attackerId,candidate.ignoreCover);

export function reactionPromptEffectText(candidate, items = []) {
  const short = String(candidate?.short || "");
  // Absorb Elements: the type of this damage («fuoco», the spell's own choice id, is also its Italian label).
  if (candidate?.reactionId === "absorb-elements" && candidate.variant) return `Resistenza ai danni da ${candidate.variant}, anche ora`;
  if (candidate?.reactionId === "counterspell") return "Contrasta: automatico fino al livello dello slot, oltre prova CD 10 + livello";
  const effect = reactionTriggerEntry(candidate?.reactionId)?.effect || {};
  // On another creature (Glorious Defense, Warding Maneuver, Sentinel at Death's Door): whose AC it is.
  const onAlly = candidate?.protectedId && candidate.protectedId !== candidate.reactorId ? ` su ${candidate.protectedName}` : "";
  if (effect.kind === "ac-bonus") {
    const glory=candidate.reactionId==="glorious-defense"?defenseAC(candidate,items):null;
    const defended=candidate.protectedId || candidate.reactorId;
    const base=Number(cardOf(items,defended).armorClass);
    const ac=glory ? glory.ac : base>0 ? wizardArmorClass(items.find(i=>i.id===defended)?.metadata?.[ID+"/meta"],Math.floor(base)) : null;
    // Defensive Duelist (lot F6-1 of docs/STUDIO_TALENTI.md): the reactor's proficiency bonus, from its level.
    const fixed = glory?glory.bonus:Number.isInteger(effect.amount) ? effect.amount : Number.isInteger(candidate?.amount) ? candidate.amount
      : effect.proficiency ? proficiencyBonusForLevel(totalCharacterLevel(cardOf(items, candidate.reactorId).characterBuild))
        : effect.ability ? abilityModifier(cardOf(items, candidate.reactorId).abilityModifiers, effect.ability) : null;
    if (candidate.reactionId==="beast-tail") return "Attaccante visibile entro 3 m · d8 alla CA. Con il totale del tiro per colpire verifica anche l’esito.";
    if (Number.isInteger(fixed) && fixed > 0) {
      if (!Number.isInteger(ac) || ac <= 0) return `${short}${onAlly}: se il tiro non arriva alla CA + ${fixed}, segna Mancato`;
      return `${short}${onAlly} · CA ${ac} → ${ac + fixed}: un tiro da ${ac} a ${ac + fixed - 1} diventa Mancato`;
    }
    return `${short}${onAlly}: tira il dado, se il tiro non arriva alla CA${Number.isInteger(ac) && ac > 0 ? ` ${ac}` : ""} più il dado segna Mancato`;
  }
  if (candidate.reactionId==="cosmic-omen" || candidate.reactionId==="bend-luck") {
    const attacker=items.find(i=>i.id===candidate.targetIds?.[0])?.name;
    return short+" · tiro "+(attacker?"di "+attacker:"per colpire")+" contro "+candidate.protectedName;
  }
  if (candidate.reactionId==="hawk-spirit") return short+" contro "+candidate.protectedName;
  if (effect.kind === "downgrade-critical") return `${short}${onAlly}: Usa segna Colpito al posto di Critico`;
  if (effect.kind === "reroll") return `${short}${onAlly}: segna l'esito del nuovo tiro`;
  if (candidate?.reactionId === "armor-of-hexes") return "Tira un d6: con 4 o più l'attacco manca, segna Mancato";
  if (candidate?.reactionId === "magic-users-nemesis") {
    const dc = Math.floor(Number(cardOf(items, candidate.reactorId).spellSaveDC));
    return `TS Saggezza${Number.isInteger(dc) && dc > 0 ? ` CD ${dc}` : ""}: se lo fallisce, l'incantesimo fallisce e lo slot è perso`;
  }
  if (candidate?.reactionId === "spell-thief") {
    const dc = theftDC(cardOf(items, candidate.reactorId));
    return `TS di caratteristica da incantatore${Number.isInteger(dc) && dc > 0 ? ` CD ${dc}` : ""}: se lo fallisce, non ha effetto sul ladro, che lo ruba se il livello lo consente`;
  }
  if (effect.kind === "reduce-roll") return short;
  // War Caster (lot F6-4 of docs/STUDIO_TALENTI.md): instead of an opportunity attack, a spell of one action on that
  // creature only.
  if (reactionTriggerEntry(candidate?.reactionId)?.opportunityAttack
    && featFeaturesForProfile(cardOf(items, candidate.reactorId)).some((feature) => feature.id === WAR_CASTER_FEATURE_ID)) {
    return `${short}, o un incantesimo da 1 azione solo su di lei (Incantatore da Guerra)`;
  }
  // An attack with the reaction for another (Sentinel, lot F6-2 of docs/STUDIO_TALENTI.md): against the attacker, never
  // "on" the creature attacked.
  if (effect.kind === "attack" && onAlly) {
    const attacker = (Array.isArray(items) ? items : []).find((entry) => entry?.id === candidate.targetIds?.[0]);
    return String(attacker?.name || "").trim() ? `${short} contro ${String(attacker.name).trim()}` : short;
  }
  return `${short}${onAlly}`;
}

const signatureOf = (context, phase) => (context?.event
  ? `${phase}|${String(context.draftKey || "")}|${(Array.isArray(context.event) ? context.event : [context.event]).map(reactionEventSignature).join("+")}`
  : "");

const NOOP = Object.freeze({ update() {}, showAfter() {}, dismiss() {}, destroy() {}, current: () => [] });

/**
 * box: the container above Registra (absent in a page without it: nothing happens). onUse(candidate, phase): the
 * console's own flow, awaited. option: the local options (reactionPromptOption.js). notices (lot R6): what sends the
 * prompt to the players' screens and hears their answers (reactionNoticeBroadcast.js); false: none, null: the default.
 */
export function createReactionPrompt(box, {
  documentRef = globalThis.document, onUse = null, option = null, buttonClass = "mini-button", ignoreHint = REACTION_PROMPT_CONSOLE_HINT,
  onRender = null, notices = null,
} = {}) {
  if (!box || !documentRef?.createElement) return NOOP;
  const store = option || createReactionPromptOption();
  let options = typeof store.read === "function" ? store.read() : undefined;
  let before = null;
  let after = null;
  let busy = false;
  let shown = { phase: "", signature: "", list: [], items: [], event: null };
  // Lot R6: the players' answers to the prompt shown ({ key: answer }), and what sends it to their screens.
  const answers = new Map();
  let answersFor = "";
  let noticeSender = notices === false ? null : notices;
  let noticeLoading = null;
  let domSignature = "";
  let unsubscribe = null;
  let destroyed = false;
  const dismissed = [];
  const isDismissed = (signature) => dismissed.includes(signature);
  const remember = (signature) => {
    if (!signature || isDismissed(signature)) return;
    dismissed.push(signature);
    if (dismissed.length > DISMISSED_LIMIT) dismissed.splice(0, dismissed.length - DISMISSED_LIMIT);
  };
  const element = (tag, text = "", className = "") => {
    const node = documentRef.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  function compute() {
    const beforeSignature = signatureOf(before, "before");
    if (beforeSignature && !isDismissed(beforeSignature)) {
      const list = reactionPromptCandidates({ ...before, options }, "before");
      if (list.length) return { phase: "before", signature: beforeSignature, list, items: before.items || [], event: before.event };
    }
    const afterSignature = signatureOf(after, "after");
    if (afterSignature && !isDismissed(afterSignature)) {
      const list = reactionPromptCandidates({ ...after, options }, "after");
      if (list.length) return { phase: "after", signature: afterSignature, list, items: after.items || [], event: after.event };
    }
    return { phase: "", signature: "", list: [], items: [], event: null };
  }

  // Lot R6: a player's Usa marks the row and gives its Usa the focus (Invio confirms); Ignora is only a sign (H5).
  function receiveAnswer(answer) {
    if (destroyed || !shown.signature || answer.promptId !== reactionNoticeId(shown.signature)) return;
    answers.set(answer.key, answer);
    render();
    if (answer.choice === "use") {
      const button = [...box.querySelectorAll?.("[data-reaction-prompt-use]") || []].find((node) => node.dataset.reactionPromptUse === answer.key);
      try { button?.focus?.(); } catch {}
    }
  }
  function sendNotice() {
    if (notices === false) return;
    if (!noticeSender && !noticeLoading && !shown.list.length) return;
    const snapshot = shown;
    const payload = { shown: snapshot, event: snapshot.event, options, effectText: (candidate) => reactionPromptEffectText(candidate, snapshot.items) };
    if (noticeSender) { void noticeSender.update(payload); return; }
    noticeLoading ||= import("./reactionNoticeBroadcast.js")
      .then(({ createReactionNoticeBroadcaster }) => {
        noticeSender = createReactionNoticeBroadcaster();
        noticeSender.onAnswer(receiveAnswer);
        return noticeSender;
      })
      .catch(() => null);
    void noticeLoading.then((sender) => {
      if (sender && !destroyed) void sender.update({ shown, event: shown.event, options, effectText: (candidate) => reactionPromptEffectText(candidate, shown.items) });
    });
  }

  async function use(candidate) {
    if (busy || typeof onUse !== "function") return;
    const answered = shown.signature;
    busy = true;
    render();
    try {
      if (candidate.flow==="feature-sheet") {
        const {openTrackedPopover}=await import("./popoverDragHost.js");
        const query=new URLSearchParams({source:candidate.reactorId,feature:candidate.featureId});
        await openTrackedPopover({id:ID+"/initiative-card-modal",url:"/initiative-card-modal.html?"+query,
          width:440,height:560,anchorReference:"POSITION",anchorPosition:{left:560,top:60},
          anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"},
          disableClickAway:true,marginThreshold:12,hidePaper:true});
      } else await onUse(candidate, shown.phase);
      remember(answered);
    }
    catch (error) { console.warn("[reaction-prompt] use:", error?.message || error); }
    finally { busy = false; render(); }
  }

  async function mute(candidate) {
    options = withReactionPromptMuted(options, candidate.actorKey, candidate.reactionId, true, candidate.reactorName);
    render();
    try { await store.mute?.(candidate.actorKey, candidate.reactionId, true, candidate.reactorName); }
    catch (error) { console.warn("[reaction-prompt] mute:", error?.message || error); }
  }

  function render() {
    if (destroyed) return;
    shown = compute();
    if (answersFor !== shown.signature) { answers.clear(); answersFor = shown.signature; }
    // The hint may follow the console's button (Registra, or Prepara for a readied spell): a function is read at each draw.
    const hint = typeof ignoreHint === "function" ? String(ignoreHint() || "") : String(ignoreHint || "");
    const signature = JSON.stringify([shown.phase, shown.signature, shown.list.map((candidate) => [candidate.key,reactionPromptEffectText(candidate,shown.items),candidate.redirectTargets,candidate.attackTotal]), busy,
      [...answers.values()].map((answer) => [answer.key, answer.choice]), hint]);
    if (signature === domSignature) return;
    domSignature = signature;
    sendNotice();
    box.replaceChildren();
    box.hidden = !shown.list.length;
    if (!shown.list.length) {
      try { onRender?.(false); } catch {}
      return;
    }
    box.dataset.phase = shown.phase;
    box.setAttribute?.("role", "group");
    box.setAttribute?.("aria-label", "Reazione possibile");
    const head = element("div", "", "reaction-prompt-head");
    const tag = element("span", "Reazione", "cost-tag reaction-prompt-tag");
    tag.dataset.cost = "reaction";
    head.append(tag, element("span", shown.list[0].why, "reaction-prompt-why"));
    const rows = shown.list.map((candidate) => {
      const row = element("div", "", "reaction-prompt-row");
      row.title = candidate.rule;
      const text = element("span", "", "reaction-prompt-text");
      text.append(element("strong", candidate.reactorName), ` · ${candidate.label}`);
      const effect = element("span", reactionPromptEffectText(candidate, shown.items), "reaction-prompt-effect");
      const fury=candidate.reactionId==="storms-fury";
      const charm=candidate.reactionId==="instinctive-charm";
      const useButton = element("button", charm?"Conferma TS":candidate.reactionId==="illusory-self"?"Interponi":fury?"Colpisci":candidate.flow==="trinket"?"Confermo morte · crea":candidate.reactionId==="shadowy-dodge" ? "Confermo senza vantaggio" : "Usa", `${buttonClass} reaction-prompt-use`);
      useButton.type = "button";
      useButton.disabled = busy;
      useButton.dataset.reactionPromptUse = candidate.key;
      useButton.title = `${candidate.reactorName}: ${candidate.label}. ${candidate.rule}`;
      let redirect = null;
      if(candidate.reactionId==="talisman-rebuke") {
        redirect=element("select","","reaction-prompt-select");
        redirect.setAttribute?.("aria-label","Spinta dal portatore");
        for(const [id,label] of [["","Scegli spinta…"],["0","Nessuna"],["1.5","1,5 m"],["3","3 m"]]) {
          const option=element("option",label);option.value=id;redirect.append(option);
        }
        useButton.disabled=true;
        redirect.addEventListener("change",()=>{useButton.disabled=busy || !redirect.value;});
      }
      if (charm) {
        redirect=element("select","","reaction-prompt-select");
        redirect.setAttribute?.("aria-label","TS Saggezza dell’attaccante");
        const choices=[["","Esito del TS…"],["passed","Superato"],
          ...candidate.redirectTargets.map(t=>["failed:"+t.id,"Fallito · "+t.name])];
        for (const [value,name] of choices) {
          const option=element("option",name);
          option.value=value;
          redirect.append(option);
        }
        useButton.disabled=true;
        redirect.addEventListener("change",()=>{useButton.disabled=busy || !redirect.value;});
      } else if (candidate.redirectTargets) {
        redirect = element("select","","reaction-prompt-select");
        const cover=candidate.reactionId==="misdirection",tide=candidate.reactionId==="stand-against-the-tide";
        redirect.setAttribute?.("aria-label",tide?"Nuovo bersaglio dell’attaccante":cover?"Creatura che offre copertura":"Bersaglio visibile della deviazione");
        for (const target of [{id:"",name:tide?"Bersaglio del nuovo tiro…":cover?"Conferma chi offre copertura…":"Bersaglio visibile…"},...candidate.redirectTargets]) {
          const option = element("option",target.name);
          option.value = target.id;
          redirect.append(option);
        }
        useButton.disabled = true;
        redirect.addEventListener("change",()=>{useButton.disabled=busy || !redirect.value;});
      }
      let tail=null,total=null;
      if (candidate.reactionId==="beast-tail") {
        tail=element("select","","reaction-prompt-select");
        tail.setAttribute?.("aria-label","Dado Coda");
        for (let i=0;i<=8;i++) {
          const option=element("option",i?"+"+i+" CA":"d8…");
          option.value=i?String(i):"";
          tail.append(option);
        }
        total=element("input","","reaction-prompt-input");
        total.type="number";total.placeholder="Totale per colpire (facoltativo)";
        total.setAttribute?.("aria-label",total.placeholder);
        useButton.disabled=true;
        tail.addEventListener("change",()=>{useButton.disabled=busy || !tail.value;});
      }
      const glory=candidate.reactionId==="glorious-defense";
      if (glory && !Number.isInteger(candidate.attackTotal) && defenseAC(candidate,shown.items).ac) {
        total=element("input","","reaction-prompt-input");
        total.type="number";total.placeholder="Totale per colpire (facoltativo)";
        total.setAttribute?.("aria-label",total.placeholder);
      }
      let stormSave=null,wrathType=null,wrathDamage=null;
      if (candidate.reactionId==="wrath-of-the-storm") {
        const choose=(label,choices)=>{
          const select=element("select","","reaction-prompt-select");
          select.setAttribute?.("aria-label",label);
          for (const [value,name] of choices) {
            const option=element("option",name);
            option.value=value;
            select.append(option);
          }
          return select;
        };
        wrathType=choose("Danni della Tempesta",[["lightning","Fulmine"],["thunder","Tuono"]]);
        wrathDamage=choose("Totale dei 2d8",[["","2d8…"],...Array.from({length:15},(_,i)=>[String(i+2),String(i+2)]),
          ...(candidate.maximize?[["max","16 · Incanalare"]]:[])]);
      }
      if (fury || candidate.stormChoice || candidate.violentDamage || wrathType) {
        stormSave=element("select","","reaction-prompt-select");
        stormSave.setAttribute?.("aria-label",fury?"TS Forza e spinta":wrathType?"TS Destrezza":candidate.violentDamage?"TS Intimorire i Violenti":"TS Tempesta Furibonda");
        const outcomes=fury ? [["","TS Forza…"],["passed","Superato"],["0","Fallito · senza spinta"],
          ...[1.5,3,4.5,6].map(m=>[String(m),"Fallito · "+String(m).replace(".",",")+" m"])] :
          [["","TS…"],["failed","Fallito"],["passed","Superato"]];
        for (const [value,name] of outcomes) {
          const option=element("option",name);
          option.value=value;
          stormSave.append(option);
        }
        useButton.disabled=true;
        const validate=()=>{useButton.disabled=busy || !stormSave.value || !!(wrathDamage && !wrathDamage.value);};
        stormSave.addEventListener("change",validate);
        wrathDamage?.addEventListener("change",validate);
      }
      useButton.addEventListener("click", () => { void use(tail ? {...candidate,tailRoll:Number(tail.value),tailTotal:total.value===""?null:Number(total.value)}
        : glory ? {...candidate,attackTotal:total?.value?Number(total.value):candidate.attackTotal ?? null}
        : wrathType ? {...candidate,wrath:{element:wrathType.value,save:stormSave.value,
          roll:Number(wrathDamage.value),maximize:wrathDamage.value==="max"}}
        : candidate.violentDamage ? {...candidate,violentSave:stormSave.value}
        : stormSave ? {...candidate,stormSave:stormSave.value}
        : candidate.reactionId==="talisman-rebuke"?{...candidate,meters:Number(redirect.value)}
        : charm ? {...candidate,charmSave:redirect.value==="passed"?"passed":"failed",redirectId:redirect.value.slice(7)}
        : redirect ? {...candidate,redirectId:redirect.value} : candidate); });
      const muteButton = element("button", "Non chiedere più", "reaction-prompt-mute");
      muteButton.type = "button";
      muteButton.disabled = busy;
      muteButton.dataset.reactionPromptMute = candidate.key;
      muteButton.title = `Non chiedere più per ${candidate.reactorName} · ${candidate.label} (Opzioni → Avvisi di reazione per ripristinarlo)`;
      muteButton.addEventListener("click", () => { void mute(candidate); });
      const body = element("div", "", "reaction-prompt-body");
      body.append(text, effect);
      if (redirect) body.append(redirect);
      if (wrathType) {
        const choices=element("div","","reaction-prompt-row");
        choices.append(wrathType,wrathDamage,stormSave);
        body.append(choices);
      } else if (stormSave) body.append(stormSave);
      if (tail) body.append(tail);
      if (total && glory) {
        const label=element("label","","damage-reaction");
        total.placeholder="Totale";
        label.append(element("span","Tiro per colpire (facoltativo)","reaction-prompt-effect"),total);
        body.append(label);
      } else if (total) body.append(total);
      // Lot R6: the player's answer from their screen (Online profile).
      const answer = answers.get(candidate.key);
      if (answer) {
        body.append(element("span", `${answer.playerName || "Il giocatore"}: ${answer.choice === "use" ? "Usa" : "ignora"}`,
          `reaction-prompt-answer${answer.choice === "use" ? " is-use" : ""}`));
        if (answer.choice === "use") useButton.className += " reaction-prompt-use-requested";
      }
      row.append(body, useButton, muteButton);
      return row;
    });
    const foot = element("div", "", "reaction-prompt-foot");
    if (shown.phase === "before" && hint) foot.append(element("span", hint, "reaction-prompt-hint"));
    const ignore = element("button", "Ignora", `${buttonClass} reaction-prompt-ignore`);
    ignore.type = "button";
    ignore.disabled = busy;
    ignore.dataset.reactionPromptIgnore = "1";
    ignore.addEventListener("click", () => { remember(shown.signature); render(); });
    foot.append(ignore);
    box.append(head, ...rows, foot);
    try { onRender?.(true); } catch {}
  }

  // A sender given by the caller (lot R6) hears the answers from the start.
  if (noticeSender) { try { noticeSender.onAnswer?.(receiveAnswer); } catch {} }
  void Promise.resolve(store.subscribe?.((next) => { options = next; render(); }))
    .then((stop) => { if (destroyed && typeof stop === "function") stop(); else unsubscribe = typeof stop === "function" ? stop : null; })
    .catch((error) => console.warn("[reaction-prompt] options:", error?.message || error));

  return {
    // The draft's event, before Registra: null when it has no outcome that allows a reaction. A new event closes the
    // notice of the attack registered before (the GM moved on).
    update(context = {}) {
      before = context?.event ? { ...context } : null;
      // A fresh draft retains the last target, so its initial "targeted" event is not a new outcome.
      if (after?.followKey) {
        const pristine=!before || (Array.isArray(before.event) && before.event.every(e=>e.trigger==="targeted"));
        if (!pristine || context.followKey!==after.followKey) after=null;
        else if(shown.phase==="after" && !isDismissed(shown.signature)) before=null;
      } else if (before) after = null;
      render();
    },
    // Once Registra is applied: the event of the attack registered, with the items read again.
    showAfter(context = {}) {
      after = context?.event ? { ...context } : null;
      if(after?.followKey) before=null;
      render();
    },
    // Registra pressed with the prompt open: it counts as Ignora.
    dismiss() {
      if (shown.phase === "before") remember(shown.signature);
      render();
    },
    current: () => shown.list.slice(),
    destroy() {
      destroyed = true;
      try { void noticeSender?.stop(); } catch {}
      try { unsubscribe?.(); } catch {}
      try { store.stop?.(); } catch {}
      box.replaceChildren();
      box.hidden = true;
    },
  };
}
