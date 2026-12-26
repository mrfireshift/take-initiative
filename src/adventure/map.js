import OBR from "@owlbear-rodeo/sdk";
import { privateMap, raiseWindow } from "#platform";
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
  window.addEventListener("pagehide",()=>{cancel();stop();},{once:true});
  window.addEventListener("keydown",event=>{if (event.key==="Escape") cancel();});
  function refresh() {
    stop();
    if (!service || !visible) return;
    const pins=[];
    for (const [id,card] of Object.entries(ws.state.cards)) {
      const section=ws.rows.get(id);
      if (!section?.book.enabled || section.old) continue;
      for (const point of card.locations ?? []) if (!point.review) pins.push({
        scene:point.scene, floor:point.floor, x:point.x,y:point.y,
        id, label:section.code || section.title.slice(0,24), active:app.current?.id===id,
      });
    }
    stop=service.pins(pins,id=>{
      if (!id) { status("Nessuna sezione in questa stanza.");return; }
      raiseWindow(ADVENTURE_ID);
      app.navigate(ws.rows.get(id));
    },window);
  }
  async function point() {
    if (!service) return center();
    if (!service.current()) throw Error("Apri la vista in pianta della scena.");
    const where=service.current();
    picking=true;
    const bar=el("div","pick",el("span","grow","Fai clic sulla mappa · "+where.level),
      button("Annulla",cancel,"","close","Annulla · Esc"));
    document.querySelector("main").append(bar);
    try {
      const at=await service.pick();
      return at && {...at,name:where.name,level:where.level};
    } finally {bar.remove();picking=false;}
  }
  async function mark(section,replace=-1,series=false) {
    dismiss();
    const at=await point();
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
    status("Punto collegato · "+(section.code||section.title));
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
  app.where=()=>service?service.current():center();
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
    dialog("Punti · "+section.title,...list,
      row(button(service?(points.length?"Collega altro punto":"Collega punto"):"Collega centro vista",()=>mark(section),"primary","add"),
        service && section.code && button("Continua in serie",()=>mark(section,-1,true)),
        service && button(visible?"Nascondi indicatori":"Mostra indicatori",()=>{visible=!visible;refresh();dismiss();})),
      hint(service?"Ctrl+Alt+clic in una stanza apre il testo più vicino fra quelli collegati. In serie, Esc termina dopo l’ultimo punto salvato.":
        "Porta la stanza al centro della mappa prima di collegarla. I punti si richiamano da qui."));
  };
}
