import OBR from "@owlbear-rodeo/sdk";
import { PUSH_CHANNEL } from "./spellPushCore.js";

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
  get("name").textContent=[state.name,state.ordinal].filter(Boolean).join(" · ");
  get("name").title=state.name;
  document.querySelector("output").textContent="Restano "+state.remaining;
  get("next").hidden=state.count<2;
  get("next").textContent="Cambia ("+state.count+")";
  get("override").setAttribute("aria-pressed",String(state.free));
  get("status").textContent=state.status;
  const repeat=state.choices.find(c=>c.icon===state.last && !c.disabled);
  for(const button of document.querySelectorAll("footer button, #override")) button.disabled=state.busy;
  get("repeat").textContent="Ripeti "+(repeat?.glyph || "");
  get("repeat").disabled=!repeat || state.busy;
  const nav=document.querySelector("nav");
  nav.hidden=state.ring;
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
  for (const id of ["next","override","stop","manual"]) get(id).onclick=()=>act(id);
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
