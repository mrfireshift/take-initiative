import OBR from "@owlbear-rodeo/sdk";
import { PUSH_CHANNEL } from "./spellPushCore.js";
import { initializePopoverDrag } from "./popoverDrag.js";

const channel=new URLSearchParams(location.search).get("channel");
const get=id=>document.getElementById(id);
let current=null;
function send(data) {
  return OBR.broadcast.sendMessage(channel,data,{destination:"LOCAL"});
}
function render(state) {
  current=state;
  document.querySelector("main").hidden=!state;
  if (!state) return;
  get("spell").textContent=state.spell;
  get("wind").toggleAttribute("hidden",!state.wind);
  get("wave").toggleAttribute("hidden",state.wind);
  get("name").textContent=state.name;
  get("name").title=state.name;
  for (const id of ["repeat","manual","override"]) get(id).hidden=!!state.decision;
  get("accept").hidden=!state.decision;
  get("accept").textContent=state.decision?.accept || "";
  get("stop").lastChild.textContent=state.decision ? "Passa" : state.optional ? "Termina" : "Ostacolo";
  get("stop").title=state.decision ? "Rinuncia o tiro salvezza superato" : state.optional ? "Termina qui il movimento facoltativo" : "Ferma il movimento per un ostacolo";
  get("distance").textContent=state.remaining;
  get("progress").style.transform="scaleX("+state.fraction+")";
  get("next").hidden=state.count<2;
  get("ordinal").textContent=state.ordinal || state.count+" in coda";
  get("next").title="Cambia bersaglio · "+state.count+" in coda";
  get("next").disabled=state.busy;
  get("override").setAttribute("aria-pressed",String(state.free));
  get("status").textContent=state.status;
  get("status").title=state.status;
  const repeat=state.choices.find(c=>c.icon===state.last && !c.disabled);
  for(const button of document.querySelectorAll("footer button, #override")) button.disabled=state.busy;
  get("accept").disabled=state.busy || state.moved;
  get("direction").textContent=repeat?.glyph || "";
  get("repeat").disabled=!repeat || state.busy;
  const nav=document.querySelector("nav");
  nav.hidden=state.ring || !!state.decision;
  nav.replaceChildren();
  if (!state.ring) for (const choice of state.choices) {
    const button=document.createElement("button");
    button.textContent=choice.glyph;
    button.title=choice.title;
    button.setAttribute("aria-label",choice.title);
    button.disabled=choice.disabled || state.busy;
    if (choice.suggested) button.className="suggested";
    button.onclick=()=>act(choice.icon);
    nav.append(button);
  }
}
function act(action) {
  if (current) void send({type:"action",token:current.token,action});
}
OBR.onReady(async()=>{
  if (!channel?.startsWith(PUSH_CHANNEL+"/") || await OBR.player.getRole()!=="GM") return;
  const root=document.querySelector("main");
  root.dataset.popoverId=PUSH_CHANNEL;
  initializePopoverDrag(root);
  for (const id of ["next","override","stop","manual","accept"]) get(id).onclick=()=>act(id);
  get("close").onclick=()=>act(current?.decision ? "stop" : "manual");
  get("repeat").onclick=()=>act(current?.last);
  const stop=OBR.broadcast.onMessage(channel,event=>{
    if(event?.data?.type==="state") render(event.data.state);
  });
  window.addEventListener("pagehide",()=>{
    stop();
    if(current) void send({type:"closed",token:current.token}).catch(()=>{});
  },{once:true});
  await send({type:"ready"});
});
