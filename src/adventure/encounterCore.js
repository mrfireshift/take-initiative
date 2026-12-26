import { fold } from "./import.js";
import { accepts } from "./editions.js";

const normalized=name=>fold(name).replace(/[’‘]/g,"'").replace(/\s+/g," ");
const aliases=m=>[m.name,...(m.names??[])].map(normalized);
const plural=word=>/[^aeiou]y$/.test(word)?word.slice(0,-1)+"ies":/(?:ch|sh|s|x|z)$/.test(word)?word+"es":word+"s";

export function matchesFor(member,models) {
  const name=normalized(member.name);
  return models.filter(m=>aliases(m).some(alias=>alias && (alias===name || plural(alias)===name)));
}

// Explicit shelf selection. Do not copy the query (it might be private prose)
// onto a token, infer a count or combine a reserve and an initial dispatch.
export function chooseModel(rows,model) {
  if (rows.some(m=>m.key===model.key)) return "known";
  const missing=rows.filter(r=>!r.key && (!r.book || fold(r.book)===fold(model.book)) && matchesFor(r,[model]).length);
  if (missing.length>1) return "ambiguous";
  const choice={key:model.key,stamp:model.stamp};
  if (missing.length) {
    Object.assign(missing[0],choice);
    return "resolved";
  }
  if (rows.length>=64) return "full";
  rows.push({...choice,name:model.name,book:model.book??"",count:1,reserve:false});
  return "added";
}

export function propose(member,models) {
  let matches=matchesFor(member,models);
  if (member.book) matches=matches.filter(m=>fold(m.book)===fold(member.book));
  // A Dati model is the GM's prepared version of the same reference.
  // Distinct references still require a choice.
  matches=matches.filter(m=>!m.manual || !matches.some(alt=>!alt.manual && alt.ref===m.ref));
  const only=matches.length===1 ? matches[0] : null;
  return {key:only?.key??"", stamp:only?.stamp??"", name:member.name, book:member.book??"",
    count:member.count, reserve:false};
}

const numbers=new Map();
for (const words of [
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
  "zero un due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti",
]) words.split(" ").forEach((word,n)=>numbers.set(word,n));
for(const article of ["una","uno","a","an"]) numbers.set(article,1);

function precedingCount(before) {
  const prefix=fold(before.slice(-100));
  const match=/(?:^|[\s,;(])([a-z]+(?:-[a-z]+)?|\d{1,2})$/i.exec(prefix);
  if(!match) return null;
  const prior=prefix.slice(0,match.index+1).trimEnd();
  if (/(?:\b(?:or|to|o|a|between|da|dc|cd)|[\-–—+×/])$/i.test(prior) ||
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:and|e)$/i.test(prior)) return null;
  const value=match[1];
  const [tens,units]=value.split("-");
  const count=units ? ({twenty:20,thirty:30,forty:40,fifty:50}[tens] + numbers.get(units)) :
    numbers.get(value) ?? Number(value);
  return Number.isInteger(count) && count>0 && count<=64?count:null;
}

// One proposal per paragraph or table, including an explicit pointer back to it.
// Counts are hints. No merging, summing or implicit deployment.
export function offerGroups(section,party) {
  const result=[];
  for(const [index,block] of section.blocks.entries()) {
    if (block.groups?.length) {
      const members=block.groups.filter(g=>g.counts[party]>0 && g.counts[party]<=64)
        .map(g=>({name:g.name,count:g.counts[party]}));
      if (members.length) result.push({index,members,table:true});
      continue;
    }
    const members=[];
    for (const ref of block.creatures ?? []) {
      if (!ref.name || members.some(m=>m.name===ref.name && m.book===ref.book)) continue;
      const at=fold(block.text).indexOf(fold(ref.label));
      members.push({...ref,count:at<0?null:precedingCount(block.text.slice(0,at))});
      if(members.length>=64) break;
    }
    if (members.length) result.push({index,members,table:false});
  }
  return result;
}

const short=text=>typeof text==="string" && text.length<=500;
export function validatePlan(plan) {
  return !!plan && Number.isInteger(plan.party) && plan.party>=1 && plan.party<=20 &&
    short(plan.source) && short(plan.base) && short(plan.digest) && Number.isInteger(plan.index) && plan.index>=-1 &&
    Array.isArray(plan.rows) && plan.rows.length<=64 && plan.rows.every(r=>r && short(r.key) && short(r.stamp) &&
      short(r.name) && short(r.book) && typeof r.reserve==="boolean" &&
      (r.size==null || ["tiny","small","medium","large","huge","gargantuan"].includes(r.size)) &&
      (r.count===null || Number.isInteger(r.count) && r.count>0 && r.count<=64));
}

export const planApplies=(plan,base,section)=>plan.source===section.id &&
  accepts(base,plan.base) && accepts(section,plan.digest);

export function modelWarning(row,model) {
  if (!model) return "Scegli un modello per "+row.name+".";
  if (model.stamp!==row.stamp) return model.name+" è cambiato in libreria. Verifica la scheda.";
  return "";
}

export function planStatus(plan,base,section,models,reserve=null) {
  const messages=[];
  if (!validatePlan(plan)) return ["Controlla quantità e dimensione del gruppo."];
  if (!planApplies(plan,base,section))
    messages.push("La fonte o l’edizione è cambiata. Verifica la bozza prima della posa.");
  const members=plan.rows.filter(r=>reserve==null || r.reserve===reserve);
  for (const row of members) {
    const warning=modelWarning(row,models.find(m=>m.key===row.key));
    if (warning) messages.push(warning);
    if (!row.count) messages.push("Indica il numero di "+row.name+".");
  }
  if ([true,false].some(part=>members.filter(r=>r.reserve===part).reduce((n,r)=>n+(r.count||0),0)>64))
    messages.push("Posa al massimo 64 pedine per gruppo.");
  return [...new Set(messages)];
}

// The canonical actor builder accepts *only* model snapshots. No original text,
// source, GM annotations or roster identifiers go to a scene or to the tracker.
export const publicModels = models=>models.map(({key,card})=>({
  version:1,key,card:{...structuredClone(card),notes:""},text:null,
}));

// A ring of cells around a snapped centre. Compute collisions on the edge of a
// footprint (the centre of even footprints lies on a corner). Big pieces first.
export function placement(center,dpi,sizes,occupied=[],space) {
  if (!Number.isFinite(dpi) || dpi<=0 || !Number.isFinite(center?.x) || !Number.isFinite(center?.y) ||
    !sizes.length || sizes.length>64 || sizes.some(n=>!Number.isInteger(n) || n<1 || n>8)) throw Error("Griglia o taglie non valide.");
  const objects=occupied.filter(p=>Number.isFinite(p.x) && Number.isFinite(p.y));
  const spots=[];
  for (const {cells,i} of sizes.map((cells,i)=>({cells,i})).sort((a,b)=>b.cells-a.cells)) {
    const offset=cells%2===0 ? .5 : 0;
    for (let r=0;r<=40 && !spots[i];r++) {
      const ring=[];
      for(let dx=-r;dx<=r;dx++) {
        const step=Math.abs(dx)===r ? 1 : r*2;
        for(let dy=-r;dy<=r;dy+=step) {
          ring.push({x:center.x+(dx+offset)*dpi,y:center.y+(dy+offset)*dpi});
        }
      }
      const distance=p=>Math.hypot(p.x-center.x,p.y-center.y);
      for (const p of ring.sort((a,b)=>distance(a)-distance(b))) {
        if (objects.some(o=>Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))+.001<(cells+(o.cells||1))*dpi/2)) continue;
        if (space && !space.fits(p.x,p.y,cells)) continue;
        spots[i]=p;
        objects.push({...p,cells});
        break;
      }
    }
    if (!spots[i]) throw Error("Spazio insufficiente per questo gruppo. Prova un altro punto o scagliona gli arrivi.");
  }
  return spots;
}
