import { ID } from "./constants.js";
import { currentZonePreview } from "./darknessReachCore.js";
import { nature } from "./revNature.js";
import { natureKey } from "./revNatureFacts.js";

const field=ID+"/spellStaticZone",meta=t=>t?.metadata?.[ID+"/meta"];
const list=a=>Array.isArray(a)?a:[];
const {spike,wrath}=nature;
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function roots(caster) {
  const d=meta(caster);
  return new Map([...list(d?.[ID+"/spells"]),...Object.values(d?.[ID+"/concentration"] || {})]
    .filter(s=>s?.active!==false && [spike,wrath].includes(s.spellId) && s.instanceId && (!s.casterId || s.casterId===caster.id))
    .map(s=>[s.instanceId,s.spellId]));
}
const matching=(item,id,spellId,casterId)=>{
  const z=item?.metadata?.[field];
  return z?.instanceId===id && z.spellId===spellId && z.casterId===casterId && (z.role || "root")==="root";
};
const marker=(root,id)=>root.metadata[natureKey]?.instanceId===id ? root.metadata[natureKey] : {instanceId:id};
function inCube(preview,at) {
  const {start:a,end:b}=preview;
  return valid(a) && valid(b) && at.x>=Math.min(a.x,b.x) && at.x<=Math.max(a.x,b.x)
    && at.y>=Math.min(a.y,b.y) && at.y<=Math.max(a.y,b.y);
}
const squareDistance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));

// Tree and stone positions, knowledge of a camouflaged field and each
// complete 5 ft of travel are decided by the GM. No speculative impacts
// when a token teleports, hovers, changes owners or is dragged then undone.
export async function confirmNature({api,send,current,casterId,instanceId:id,spellId,action}){
  if(!current() || await api.player.getRole()!=="GM")return;
  const selected=await api.player.getSelection();
  const items=await api.scene.items.getItems();
  const root=items.find(t=>matching(t,id,spellId,casterId));
  const owner=items.find(t=>t.id===casterId);
  const target=selected?.length===1 && items.find(t=>t.id===selected[0]);
  const preview=root && currentZonePreview(root);
  if(!current() || !root || !preview || roots(owner).get(id)!==spellId)throw Error("La zona non è più attiva.");
  const mark=marker(root,id);
  const clear=action==="reset";
  if(!clear && (!target || target.attachedTo || !valid(target.position) || target.id===root.id))
    throw Error("Seleziona un solo elemento sulla mappa.");
  const terrain=action==="tree" || action==="stone";
  if(!clear && !terrain && target.layer!=="CHARACTER")throw Error("Seleziona una creatura.");
  if(spellId===spike) {
    if(!["know","forget","step","reset"].includes(action))return;
    if(["know","forget"].includes(action) && !meta(target)?.assignedPlayer?.id)
      throw Error("Seleziona il personaggio assegnato al giocatore.");
  }else if(spellId===wrath){
    if(!["tree","stone","rock","branch","reset"].includes(action))return;
    if(terrain && !inCube(preview,target.position))throw Error("Seleziona un punto del terreno nel cubo.");
  }else return;
  if(clear || terrain || action==="know" || action==="forget"){
    await api.scene.items.updateItems([root.id],([draft])=>{
      if(!current() || !matching(draft,id,spellId,casterId))return;
      if(clear){delete draft.metadata[natureKey];return;}
      const old=marker(draft,id);
      if(terrain){
        draft.metadata[natureKey]={...old,[action]:{x:target.position.x,y:target.position.y}};
      }else{
        const known=new Set(list(old.known));
        if(action==="know")known.add(target.id);else known.delete(target.id);
        draft.metadata[natureKey]={...old,known:[...known]};
      }
    });
    return "Indicazione registrata per questa zona.";
  }
  const scale=await api.scene.grid.getScale(), grid=scale?.parsed || scale;
  const dpi=preview.dpi || await api.scene.grid.getDpi();
  const cell=grid?.multiplier>0 ? dpi*(/^m/i.test(grid.unit)?1.5:5)/grid.multiplier : dpi;
  const origin=action==="rock"?mark.stone:mark.tree;
  if(action==="step"){
    if(!valid(preview.start) || Number(meta(target)?.elevation)>0 ||
        Math.hypot(target.position.x-preview.start.x,target.position.y-preview.start.y)>5*cell)
      throw Error("Verifica il passo a terra nella zona delle spine.");
  }else{
    if(!valid(origin))throw Error(action==="rock"?"Indica prima la pietra.":"Indica prima l’albero.");
    if(squareDistance(origin,target.position)>(action==="rock"?6:2)*cell+1)
      throw Error("Bersaglio fuori portata.");
  }
  if(!current())return;
  const eventId=crypto.randomUUID();
  const result=await send({spellId,casterId,zoneId:root.id,targetIds:[target.id],preview,eventId,
    persistent:false,lifecycleId:eventId,facts:{cue:action,origin}});
  if(!result?.sent)throw Error("Animazione non disponibile.");
  return "Conferma visiva registrata. Danni gestiti al tavolo.";
}

const commands={
  [spike]:[["know","Mostra spine al giocatore"],["forget","Nascondi spine al giocatore"],["step","Passo di 1,5 m · 2d4"],["reset","Azzera scoperte"]],
  [wrath]:[["tree","Indica albero"],["branch","Sferzata dal tronco"],["stone","Indica pietra"],["rock","Scaglia pietra"],["reset","Rimuovi riferimenti"]],
};
export function appendNatureControls(list,token,current,{api,send}) {
  for(const [instanceId,spellId] of roots(token)){
    const row=document.createElement("div"),hint=document.createElement("small");
    row.className="rest-actions";
    hint.textContent=spellId===spike?"Crescita di spine · seleziona la creatura. Conferma ogni tratto compiuto. Solo VFX."
      :"Collera della Natura · indica l’origine selezionando un elemento del terreno. Poi seleziona la creatura per confermare il colpo. Solo VFX.";
    for(const [action,label] of commands[spellId]){
      const button=document.createElement("button");
      button.type="button"; button.dataset.nature=action;button.textContent=label;
      button.onclick=async()=>{
        button.disabled=true;
        try{
          const result=await confirmNature({api,send,current,casterId:token.id,instanceId,spellId,action});
          if(current() && result)hint.textContent=result;
        }catch(e){hint.textContent=e.message;}finally{button.disabled=false;}
      };
      row.append(button);
    }
    row.append(hint);list.appendChild(row);
  }
}
