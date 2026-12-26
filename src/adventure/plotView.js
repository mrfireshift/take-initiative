import {adjacentScenes,plotStarts} from "./plot.js";
import {el,button,row,dialog,dismiss,hint} from "./ui.js";

const groups=[
  ["out","Da qui","next"],["both","Collegamenti","swap"],
  ["loop","Ritorno a questo punto","back"],["in","Come si arriva qui","prev"]
];

// The editor's drawing order is not story order. Present the actual edges,
// keeping each label attached to its own destination, even for homonyms.
export function plotNavigation(app,section) {
  const {ws,translations:t}=app;
  const paths=adjacentScenes(ws,section);
  const starts=plotStarts(ws,section);
  const go=r=>{dismiss();app.navigate(r);};
  function showStarts(){
    dialog("Punti di partenza",el("small","origin",t.bookName(section.book)),
      ...starts.map(r=>button(t.title(r),()=>go(r),r.id===section.id?"jump active":"jump","next")));
  }
  const total=section.book.editions.find(v=>v.digest===section.digest).ids.length;
  const result=el("nav","plot-links",row(el("small","origin grow","Schema · "+(section.index+1)+" / "+total),
    !!starts.length && button("Inizi · "+starts.length,showStarts,"plot-starts","list")));
  result.setAttribute("aria-label","Percorsi dello schema");
  if(!paths.length)result.append(hint("Questo punto non ha collegamenti."));
  for(const [kind,name,icon] of groups){
    const choices=paths.filter(p=>p.direction===kind);
    if(!choices.length)continue;
    const set=el("section","plot-"+kind,el("h3","subheading",name));
    for(const {target,owner,label} of choices){
      if(label!==null){
        if(owner.id===section.id){
          const caption=t.titleNode(owner,label);
          caption.dataset.block=label;
          set.append(caption);
        }else set.append(el("small","",t.text(owner,label)));
      }
      const link=button(el("span","",t.title(target)),()=>app.navigate(target),"plot-jump",icon);
      link.append(el("small","",String(target.index+1)));
      if(kind==="loop")link.disabled=true;
      set.append(link);
    }
    result.append(set);
  }
  return result;
}
