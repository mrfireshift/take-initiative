// Avvisi di reazione, lot R5 (docs/STUDIO_AVVISI_REAZIONE.md §6.16, decisions J1-J5): the GM's client watches the
// movement segments history.js already makes (teleports, Undo and the plugin's own moves are left out there), gathers
// those of one movement and, once the token stops, asks the reaction engine who can react: Opportunity Attack when it
// leaves a reach, Halo of Spores when it comes within 3 m. Only the creature whose turn it is or its companion (J1), only with the
// "Movimento" switch on (off by default, D3). It writes nothing: it opens the GM's popover (reaction-move.html).
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { HALO } from "./druidHalo.js";
import { cubeTriggers } from "./druidCube.js";
import { isScout, scoutEvent } from "./rogueScout.js";
import { HALO_RANGE_METERS, activeTurnCreatureId, movementOnTurn, movementReactionEvents, reactionTurnKey } from "./opportunityAttackCore.js";
import { loadReactionSceneGrid } from "./reactionSceneContext.js";
import { createReactionPromptOption } from "./reactionPromptOption.js";
import { reactionPromptCandidates } from "./reactionPromptView.js";

export const REACTION_MOVE_POPOVER_ID = `${ID}/reaction-move`;
const STATE_KEY = `${ID}/state`;
const SETTLE_MS = 700;
// As the turn notice and its reminders (turnNoticeHost.js): a 500 px card, 4 px of frame, top centre at 9% of the height.
const POPOVER_WIDTH = 508;
const TOP_RATIO = 0.09;

const pending = new Map();
let optionStore = null;
let optionsReady = null;
let options = null;

function readOptions() {
  if (!optionsReady) {
    optionStore = createReactionPromptOption();
    optionsReady = Promise.resolve(optionStore.subscribe((value) => { options = value; })).catch(() => null);
  }
  return optionsReady.then(() => options);
}

// The popover's height for its cards (one per reaction, as the reminders' cards) and the status line.
export function reactionMovePopoverHeight(rowCount) {
  return Math.max(1, Math.min(6, Math.floor(Number(rowCount) || 1))) * 58 + 56;
}

async function settle(itemId) {
  const entry = pending.get(itemId);
  pending.delete(itemId);
  if (!entry || entry.points.length < 2) return;
  const opts = await readOptions();
  if (!opts?.enabled || !opts?.triggers?.move) return;
  const [items, metadata] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.getMetadata()]);
  const state = metadata?.[STATE_KEY] || null;
  const mover = items.find((item) => item.id === itemId);
  void offerCubes(items,state,mover,entry.points).catch(error=>console.warn("[druido] cubo",error));
  if (!movementOnTurn(mover,state)) return;
  const order = new Set((Array.isArray(state?.order) ? state.order : []).map((id) => String(id || "").replace(/::p\d+$/u, "")));
  const others = items.filter((item) => item.id !== itemId && order.has(item.id));
  const distance = await loadReactionSceneGrid(OBR, { squares: true });
  const events = movementReactionEvents({ mover, path: entry.points, others, distance });
  if (!events.length) return;
  const candidates = reactionPromptCandidates({ event: events, items, state, options: opts }, "after");
  if (!candidates.length) return;
  await openMovementPrompt(events,state,candidates,entry.startedAt);
}

// DR7g2. Only the last real start still current when the boundary tick settles.
export function haloStartEvent(start,items,state,distance) {
  if (start?.phase!=="start" || start.turnKey!==currentInitiativeTurnKey(state) ||
      state?.order?.[state.current]!==start.actorId) return null;
  const mover=items.find(item=>item.id===start.actorId);
  if (!mover) return null;
  const reactorIds=[];
  for (const item of items) {
    if (item===mover || !state.order.includes(item.id)) continue;
    const card=item.metadata?.[ID+"/meta"]?.initiativeCard;
    if (!card || !getEnabledClassFeatures(card).some(f=>f.id===HALO)) continue;
    const meters=distance(item,mover);
    if (Number.isFinite(meters) && meters<=HALO_RANGE_METERS) reactorIds.push(item.id);
  }
  return reactorIds.length?{trigger:"move-enter",startTurn:true,moverId:mover.id,reactorIds}:null;
}

export async function showHaloStart(start,ids,current) {
  const opts=await readOptions();
  if (!opts?.enabled || !opts.triggers?.move || !current()) return;
  const [items,distance,metadata]=await Promise.all([
    OBR.scene.items.getItems(ids),loadReactionSceneGrid(OBR,{squares:true}),OBR.scene.getMetadata(),
  ]);
  const state=metadata?.[STATE_KEY];
  if (current() && start.turnKey===currentInitiativeTurnKey(state))
    void offerCubes(items,state,items.find(i=>i.id===start.actorId),null,current).catch(error=>console.warn("[druido] cubo",error));
  const event=haloStartEvent(start,items,state,distance);
  if (!event || !current()) return;
  const candidates=reactionPromptCandidates({event,items,state,options:opts},"after");
  if (candidates.length) await openMovementPrompt([event],state,candidates,Date.now(),current);
}

// The saving throw belongs to the cube, independently of any reaction to the same movement.
async function offerCubes(items,state,target,path,current=()=>true) {
  const triggers=cubeTriggers(items,state,target,path);
  if (!triggers.length) return;
  const [{askGame},{resolveCube}]=await Promise.all([import("./gameQuestion.js"),import("./druidHaloRuntime.js")]);
  for (const {sourceId,targetId,expectedTurn,expectedCube,halo} of triggers) {
    if (!current()) return;
    const targetIds=[targetId];
    const value=await askGame(OBR,{actorId:sourceId,targetIds,current,title:"Diffusione di Spore",
      subject:target.name+(path?" entra nel cubo":" inizia il turno nel cubo"),action:"Conferma",
      field:{label:"TS Cos"+(halo.dc?" CD "+halo.dc:"")+" · "+halo.dice+" necrotici",options:[
        {label:"Esito del TS…",value:""},{label:"TS superato",value:"passed"},...Array.from({length:halo.max-halo.min+1},(_,i)=>
          ({label:(i+halo.min)+" danni",value:String(i+halo.min)}))]}});
    if (value==null || value==="passed" || !current()) continue;
    try {
      await resolveCube({sourceId,targetIds,roll:Number(value),expectedCube,expectedTurn,expectedDice:halo.dice});
    } catch (error) {
      await OBR.notification.show(error.message,"WARNING");
    }
  }
}

// L8b. A separate GM control, never a stop in the navigation queue.
let scoutButton=null;
let scoutRevision=0;
export async function showScoutOption(items,state,nextButton,current) {
  const revision=++scoutRevision;
  if (!items.some(isScout) || !activeTurnCreatureId(state)) {
    scoutButton?.remove();
    return;
  }
  const opts=await readOptions();
  const event=opts?.enabled && opts.triggers?.move
    ?scoutEvent(items,state,await loadReactionSceneGrid(OBR,{squares:true})):null;
  if (revision!==scoutRevision || !current()) return;
  const candidates=reactionPromptCandidates({event,items,state,options:opts},"after");
  if (!candidates.length) {
    scoutButton?.remove();
    return;
  }
  if (!scoutButton) {
    scoutButton=document.createElement("button");
    scoutButton.type="button";
    scoutButton.textContent="↝";
    scoutButton.dataset.scoutReaction="1";
    Object.assign(scoutButton.style,{flex:"0 0 28px",padding:"0",borderRadius:"8px",cursor:"pointer",
      background:"#523474",border:"1px solid #bc9de4",color:"white",fontSize:"18px"});
  }
  scoutButton.title="A fine turno · Schermagliatore · "+candidates.map(c=>c.reactorName).join(", ");
  scoutButton.setAttribute("aria-label",scoutButton.title);
  scoutButton.onclick=()=>{
    if (current()) void openMovementPrompt([event],state,candidates,Date.now()).catch(console.warn);
  };
  if (scoutButton.nextSibling!==nextButton) nextButton.before(scoutButton);
}

async function openMovementPrompt(events,state,candidates,startedAt,current=()=>true) {
  const [width, height] = await Promise.all([
    Promise.resolve(OBR.viewport.getWidth()).catch(() => 1200),
    Promise.resolve(OBR.viewport.getHeight()).catch(() => 800),
  ]);
  if (!current()) return;
  const query = new URLSearchParams({ events: JSON.stringify(events), turn: reactionTurnKey(state), at: String(startedAt) });
  if (events[0]?.trigger==="turn-end-near") query.set("entry",state.order[state.current]);
  await OBR.popover.open({
    id: REACTION_MOVE_POPOVER_ID,
    url: `/reaction-move.html?${query}`,
    width: Math.min(POPOVER_WIDTH, Math.max(320, (Number(width) || 1200) - 32)),
    height: reactionMovePopoverHeight(candidates.length),
    anchorReference: "POSITION",
    anchorPosition: { left: (Number(width) || 1200) / 2, top: Math.max(8, Math.round((Number(height) || 800) * TOP_RATIO) - 4) },
    anchorOrigin: { horizontal: "CENTER", vertical: "TOP" },
    transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
    hidePaper: true,
    disableClickAway: true,
    marginThreshold: 8,
  });
}

// The handler of subscribeMovementSegments (history.js), next to the Speed Tracker's: the segments of one movement
// gathered until the token stops (with the Movimento tool, one per square: J2).
export function handleReactionMoveSegments(changes) {
  for (const change of Array.isArray(changes) ? changes : []) {
    const id = String(change?.id || "");
    if (!id) continue;
    if (change.undo === true || change.relocation === true) {
      const entry = pending.get(id);
      if (entry) clearTimeout(entry.timer);
      pending.delete(id);
      continue;
    }
    let entry = pending.get(id);
    if (!entry) {
      entry = { points: [change.beforePosition], timer: null, startedAt: Date.now() };
      pending.set(id, entry);
    }
    entry.points.push(change.afterPosition);
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      void settle(id).catch((error) => console.warn("[reaction-move] settle:", error?.message || error));
    }, SETTLE_MS);
  }
}
