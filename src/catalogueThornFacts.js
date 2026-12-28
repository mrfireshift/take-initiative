import { whip,brood } from "./catalogueThorn.js";
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const equal=(a,b)=>finite(a)&&finite(b)&&Math.hypot(a.x-b.x,a.y-b.y)<.01;
const position=(items,id)=>items?.find?.(c=>c.id===id)?.position;
const approved=(spell,outcome)=>spell===whip?["hit","critical","miss","immune"].includes(outcome)
  :spell===brood&&["failed","passed","immune"].includes(outcome);

export function thornOptions(spellId,moving) {
  if(spellId===whip)return [
    ["hit","Colpito","hit"],["miss","Mancato","miss"],
    ...(moving?[["pull1","Colpito e tirato di 1 casella","hit",1],
      ["pull2","Colpito e tirato di 2 caselle","hit",2]]:[]),
  ];
  if(spellId===brood)return [
    ["failed",moving?"TS fallito senza passo":"TS fallito","failed"],["passed","TS superato","passed"],
    ...(moving?["nord","sud","est","ovest"].map((direction,i)=>
      ["step"+(i+1),"TS fallito · passo a "+direction,"failed",["north","south","east","west"][i]]):[]),
  ];
  return [];
}

export function thornEligible(spellId,casterId,ids) {
  return [whip,brood].includes(spellId) && !!casterId && Array.isArray(ids)
    && ids.length>0&&ids.length<=2 && ids.every(id=>id&&id!==casterId)&&new Set(ids).size===ids.length;
}

export function thornOrigin(items,id) {
  const pos=position(items,id);
  if(finite(pos))return {x:pos.x,y:pos.y};
}

// Una registrazione manuale è valida solo per quella sequenza di soggetti.
// Non ricavare uno spostamento da un colpo, dal solo TS o da un tiro D4.
// Se il tavolo ha già mosso una delle due pedine, resta il video del colpo.
export function recordedThorn({spellId,casterId,ids,choice,native,attack,items,after}) {
  if(![whip,brood].includes(spellId))return;
  const outcomes=[],steps=[];
  const selected=thornEligible(spellId,casterId,ids);
  const agrees=selected && choice?.spellId===spellId && choice.casterId===casterId
    && Array.isArray(choice.ids) && choice.ids.length===ids.length && ids.every((id,i)=>choice.ids[i]===id);
  for(const [i,id] of (selected?ids:[]).entries()){
    const pick=agrees && choice.picks?.[i];
    const option=pick && thornOptions(spellId,true).find(([key])=>key===pick);
    const automatic=native?.[id] || (spellId===whip && !i ? attack : null);
    const result=automatic || option?.[2];
    if(!approved(spellId,result))continue;
    outcomes.push([id,result]);
    if(!option?.[3] || !(result===option[2] || (option[2]==="hit" && result==="critical")))continue;
    if(![id,casterId].every(key=>equal(choice.origins?.[key],position(items,key))
      && equal(position(items,key),position(after,key))))continue;
    steps.push([id,option[3]]);
  }
  return {outcomes:Object.fromEntries(outcomes),...(steps.length?{thornSteps:Object.fromEntries(steps)}:{})};
}
