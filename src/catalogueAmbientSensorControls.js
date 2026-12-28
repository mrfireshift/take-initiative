import { hasCapability, privateMap } from "#platform";
import { ID } from "./constants.js";
import { assignedViewer, outsideActors, outsideState } from "./catalogueAmbientFacts.js";
import { SENSOR_CONTROL, sensorSight, scryActive, visibleSubject } from "./catalogueAmbientSensorFacts.js";

const el = (parent,tag,text) => {
  const node=document.createElement(tag);
  if (text) node.textContent=text;
  parent.append(node);
  return node;
};

function check(parent, label) {
  const row=el(parent,"label");
  row.style.display="block";
  const box=el(row,"input");
  box.type="checkbox";
  row.append(" "+label);
  return box;
}

async function prepare(panel, instance, casterId, current, api, map) {
  const [metadata, items, role] = await Promise.all([
    api.scene.getMetadata(), api.scene.items.getItems(), api.player.getRole(),
  ]);
  if (role !== "GM" || !current() || !outsideState(metadata) || !outsideActors(items) ||
      !scryActive({metadata,items},{instance,casterId})) {
    panel.remove();
    return;
  }
  el(panel,"small","Solo VFX. Scegli chi può vedere il sensore. La nuova conferma sostituisce la precedente.");
  const subject=el(panel,"select");
  subject.setAttribute("aria-label","Esito di Scrutare");
  el(subject,"option","Scegli un esito…").value="";
  el(subject,"option","Luogo già visto · scegli il punto sulla mappa").value="site";
  const people=items.filter(visibleSubject);
  for (const actor of people)
    el(subject,"option","Stesso piano, TS fallito · "+(actor.name||"Creatura")).value="id:"+actor.id;

  const choices=[];
  for (const t of people) {
    const sight=sensorSight(t);
    if (!sight) continue;
    const owner=t.metadata[ID+"/meta"].assignedPlayer;
    const note=sight===Infinity ? "Vedere Invisibilità" : "vista pura "+sight+" m";
    const box=check(panel,[t.name,owner.name,note].filter(Boolean).join(" · "));
    box.dataset.scryObserver=t.id;
    choices.push({box,id:t.id,player:assignedViewer(t)});
  }
  if (!choices.length) el(panel,"small","Nessun osservatore assegnato con vista pura o Vedere Invisibilità attivo.");
  const proof=check(panel,"Ho verificato l’esito e che i personaggi scelti vedano il sensore invisibile.");
  proof.dataset.scryConfirmed="";
  const actions=el(panel,"div");
  actions.className="rest-actions";
  const revoke=el(actions,"button","Revoca");
  const show=el(actions,"button","Conferma sensore");
  revoke.type=show.type="button";
  revoke.dataset.spellCue="scry-revoke";
  show.dataset.spellCue="scry-confirm";
  const status=el(panel,"small");
  status.setAttribute("role","status");
  const refresh=()=>{
    show.disabled=!subject.value || !proof.checked || !choices.some(({box})=>box.checked);
  };
  panel.onchange=e=>{ if (e.target!==proof) proof.checked=false; refresh(); };
  refresh();
  async function submit(action) {
    if (!current() || revoke.disabled || (action==="approve" && show.disabled)) return;
    show.disabled=revoke.disabled=true;
    try {
      const request={ action,instance,casterId };
      if (action==="approve") {
        request.seesInvisible=proof.checked;
        request.eyes=choices.filter(t=>t.box.checked).map(({id,player})=>({id,player}));
        if (subject.value==="site") {
          status.textContent="Indica il punto esatto del sensore sulla mappa.";
          const picked=await map.pick();
          if (!picked) { status.textContent="Posa annullata."; return; }
          request.outcome="known-site";
          request.site={scene:picked.scene,floor:picked.floor,x:picked.x,y:picked.y};
        } else if (subject.value.startsWith("id:")) {
          request.outcome="failed";
          request.samePlane=true;
          request.subject=subject.value.slice(3);
        } else return;
      }
      if (await api.player.getRole()!=="GM" || !current() || !panel.isConnected) return;
      // The background of this GM window owns the decision. There is no
      // public transport or scene record for a subject, site or list of eyes.
      await api.broadcast.sendMessage(SENSOR_CONTROL,request,{ destination:"LOCAL" });
      status.textContent=action==="approve" ? "Conferma inviata." : "Revoca inviata.";
    } catch {
      status.textContent="Verifica l’effetto e riprova.";
    } finally {
      proof.checked=false;
      revoke.disabled=false;
      refresh();
    }
  }
  show.onclick=()=>submit("approve");
  revoke.onclick=()=>submit("revoke");
}

export function appendSensor(list,token,current,api,spell) {
  if (!spell?.instanceId || spell.spellId!=="scrying" || spell.active===false || !current() ||
      !spell.appliedAt || spell.appliedAt.actorId || spell.appliedAt.turnKey) return;
  if (!hasCapability("addressedMessages")) return;
  const map=privateMap();
  if (!map) return;
  const panel=el(list,"details");
  el(panel,"summary","Scrutare · sensore privato");
  void prepare(panel,spell.instanceId,token.id,current,api,map).catch(()=>panel.remove());
}
