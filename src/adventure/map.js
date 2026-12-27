import OBR from "@owlbear-rodeo/sdk";
import { privateMap, raiseWindow, windowState } from "#platform";
import { groupPoint } from "./groupView.js";
import { ADVENTURE_ID } from "./open.js";
import { el, row, button, tool, dialog, dismiss, hint, status } from "./ui.js";

async function center() {
  const [maps,width,height]=await Promise.all([
    OBR.scene.items.getItems(i=>i.layer==="MAP"),OBR.viewport.getWidth(),OBR.viewport.getHeight(),
  ]);
  const scene=maps.map(i=>i.id).sort()[0];
  if (!scene) throw Error("Per riconoscere la scena serve una mappa.");
  const at=await OBR.viewport.inverseTransformPoint({x:width/2,y:height/2});
  return {scene,floor:"",x:at.x,y:at.y};
}

export function bindMap(app) {
  const service=privateMap();
  const {ws}=app;
  let stop=()=>{}, picking=false, visible=true;
  const cancel=()=>{if (picking) service?.cancel();};
  const toggle=()=>{
    visible=!visible;
    refresh();
    status(visible?"Indicatori visibili":"Indicatori nascosti · Ctrl+Alt+clic apre ancora la stanza");
  };
  const switchPins=tool("pin","Indicatori sulla mappa",toggle,"toggle-pins");
  if (service) {
    switchPins.hidden=true;
    const bar=document.getElementById("bar");
    bar.insertBefore(switchPins,bar.lastElementChild);
  }
  window.addEventListener("pagehide",()=>{cancel();stop();},{once:true});
  window.addEventListener("keydown",event=>{if (event.key==="Escape") cancel();});
  function refresh() {
    stop();
    if (!service) return;
    const pins=[];
    for (const [id,card] of Object.entries(ws.state.cards)) {
      const section=ws.rows.get(id);
      if (!section?.book.enabled || section.old) continue;
      for (const point of card.locations ?? []) if (!point.review) pins.push({
        scene:point.scene, floor:point.floor, x:point.x,y:point.y,
        id, label:visible?(section.code || app.translations.title(section).slice(0,24)):"", active:app.current?.id===id,
      });
    }
    switchPins.hidden=!pins.length;
    switchPins.setAttribute("aria-pressed",String(visible));
    switchPins.title=(visible?"Nascondi":"Mostra")+" indicatori · Ctrl+Alt+clic apre la stanza";
    stop=service.pins(pins,id=>{
      if (document.getElementById("modal").open) return;
      if (!id) { status("Nessuna sezione in questa stanza.");return; }
      raiseWindow(ADVENTURE_ID);
      app.navigate(ws.rows.get(id));
    },window);
  }
  async function point(instruction="Fai clic sulla mappa") {
    if (!service) return center();
    if (!service.current()) throw Error("Apri la vista in pianta della scena.");
    const where=service.current();
    picking=true;
    const bar=el("div","pick",el("span","grow",instruction+" · "+where.level),
      button("Annulla",cancel,"","close","Annulla · Esc"));
    document.querySelector("main").append(bar);
    try {
      const at=await service.pick();
      return at && {...at,name:where.name,level:where.level};
    } finally {bar.remove();picking=false;}
  }
  async function mark(section,replace=-1,series=false) {
    dismiss();
    const at=await point("Indica "+(section.code||app.translations.title(section).slice(0,48))+(series?" · Esc per terminare":""));
    if (!at) {status("Collegamento annullato");return;}
    await app.edit(section.id,c=>{
      const list=c.locations ??= [];
      if (replace>=0) list[replace]=at;
      else list.push(at);
    });
    if (series) {
      const next=ws.current.find(r=>r.book.id===section.book.id && r.index>section.index && r.trail[0]===section.trail[0] &&
        r.code && !ws.state.cards[r.id]?.locations?.length);
      if(next) {app.navigate(next);return mark(next,-1,true);}
    }
    status("Punto collegato · "+(section.code||app.translations.title(section)));
  }
  async function go(at) {
    if (at.review) throw Error("Verifica prima il punto sulla mappa di questa campagna.");
    dismiss();
    if (service) {
      if (!service.focus(at,ADVENTURE_ID)) throw Error("Apri la scena collegata e verifica il piano. La scena condivisa non è cambiata.");
    } else {
      const current=await center();
      if (at.scene!==current.scene) throw Error("Apri la mappa d’origine.");
      const size=await OBR.scene.grid.getDpi()*5;
      await OBR.viewport.animateToBounds({min:{x:at.x-size,y:at.y-size},max:{x:at.x+size,y:at.y+size}});
    }
  }
  app.changed=refresh;
  app.pick=point;
  // Optional 1.60 host controls. Older hosts and Owlbear keep the SDK route.
  if (typeof service?.preview==="function" && typeof service?.space==="function") {
    app.space=(at,dpi)=>service.space(at,dpi);
    app.preview=(at,marks)=>service.preview(at,marks,window);
  }
  app.where=()=>service?service.current():center();
  app.revealGroup=async(at,items,trackerId,floor=at.floor)=>{
    if (!service) return false;
    if (trackerId && !windowState(trackerId)?.width) await new Promise(resolve=>requestAnimationFrame(resolve));
    const point=await groupPoint(items,await OBR.scene.grid.getDpi(),p=>OBR.viewport.transformPoint(p),
      at,service.current(),trackerId?windowState(trackerId):undefined);
    const current=service.current();
    if (!point || current?.scene!==at.scene || current.floor!==at.floor) return false;
    return service.focus({...point,floor:trackerId?at.floor:floor},ADVENTURE_ID);
  };
  app.map=section=>{
    const saved=ws.state.cards[section.id]?.locations ?? [];
    if (!saved.length && service) return mark(section);
    const points=saved.filter(p=>!p.review);
    const here=service?.current();
    if (points.length===1 && (!service || points[0].scene===here?.scene)) return go(points[0]);
    const sameFloor=points.filter(p=>p.scene===here?.scene && p.floor===here?.floor);
    if (sameFloor.length===1) return go(sameFloor[0]);
    app.locations(section);
  };
  app.locations=section=>{
    const points=ws.state.cards[section.id]?.locations ?? [];
    const list=points.map((at,i)=>{
      const label=[at.name,at.level,"Punto "+(i+1)].filter(Boolean).join(" · ");
      const verify=async()=>{
        const here=await app.where();
        if (at.scene!==here?.scene || at.floor!==here?.floor) throw Error("Apri la scena e il piano di origine o sposta il punto.");
        await app.edit(section.id,c=>{delete c.locations[i].review;});
        app.locations(section);
      };
      return row(at.review?el("span","grow alert",label+" · Da verificare"):button(label,()=>go(at),"grow","pin"),
        at.review && button("Conferma qui",verify),button("Sposta",()=>mark(section,i)),
        tool("close","Scollega punto "+(i+1),async()=>{
          await app.edit(section.id,c=>c.locations.splice(i,1));
          app.locations(section);
        }));
    });
    dialog("Punti · "+app.translations.title(section),...list,
      row(button(service?(points.length?"Collega altro punto":"Collega punto"):"Collega centro vista",()=>mark(section),"primary","add"),
        service && section.code && button("Continua in serie",()=>mark(section,-1,true)),
        service && button(visible?"Nascondi indicatori":"Mostra indicatori",()=>{dismiss();toggle();})),
      hint(service?"Ctrl+Alt+clic in una stanza apre il testo più vicino fra quelli collegati. In serie, Esc termina dopo l’ultimo punto salvato.":
        "Porta la stanza al centro della mappa prima di collegarla. I punti si richiamano da qui."));
  };
}
