// Compare printed values, never notes, adaptations or translated wording.
// Repeated stat blocks and descriptions can differ even within one work.
import { button, dialog, dismiss, el, row, select, subdialog } from "./ui.js";
import { statName } from "./readerStats.js";

const catalogue=new WeakMap();
const eligible=b=>["stats","aside","combat","table","profile"].includes(b?.kind) &&
  b.text.length>=80 && b.text.length<=32000 && /\d/.test(b.text);
const active=row=>!row.old && row.book.enabled;
const values=/(?<![\p{L}\d_])(?:[+\-−][ \t\u00a0]*)?(?:\d*d\d+|\d+)(?:(?=(?:st|nd|rd|th|[ªº])(?![\p{L}\d_]))|(?![\p{L}\d_]))/gu;
const normalize=s=>s.replace("−","-").replace(/\s/g,"");
const numbers=text=>Array.from(text.matchAll(values),m=>({value:normalize(m[0]),at:m.index,end:m.index+m[0].length}));
const sequence=list=>list.map(x=>x.value).join(" ");

// Only compare passages with the same words, in the same order, allowing
// for the singular/plural of the unit next to a different quantity.
function signature(b) {
  const shape=b.text.replace(/\0/g," ").replace(values,"\0").toLowerCase()
    .replace(/\0(?:st|nd|rd|th)\b/g,"\0")
    .replace(/\0\s+(charge|point|round|slot|minute|hour|day)s\b/g,"\0 $1")
    .replace(/\0\s+cariche\b/g,"\0 carica")
    .match(/[\p{L}\d_]+|\0/gu);
  if(!shape || shape.filter(s=>s==="\0").length>220 || shape.filter(s=>s!=="\0").length<7 || !shape.includes("\0"))return;
  const first=b.text.indexOf("\n");
  const title=first>0 && first<=100 && b.kind==="stats"?b.text.slice(0,first).trim().toLowerCase():"";
  return title+"\n"+shape.join(" ");
}

function build(current) {
  const groups=new Map();
  for(const entry of current){
    if(!active(entry))continue;
    for(const [index,b] of entry.blocks.entries()){
      if(!eligible(b))continue;
      const key=signature(b);
      if(!key)continue;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push({row:entry,index});
    }
  }
  const lookup=new WeakMap();
  for(const matches of groups.values()){
    if(matches.length<2 || !matches.some(h=>h.row.book.id!==matches[0].row.book.id))continue;
    for(const hit of matches){
      const b=hit.row.blocks[hit.index];
      hit.sequence=sequence(numbers(b.text));
      lookup.set(b,{hit,matches});
    }
  }
  return lookup;
}

export function variants(current,entry,index) {
  const b=entry.blocks[index];
  if(!active(entry) || !eligible(b))return [];
  if(!catalogue.has(current))catalogue.set(current,build(current));
  const result=catalogue.get(current).get(b);
  if(!result)return [];
  return result.matches.filter(h=>h.row.book.id!==entry.book.id && active(h.row) &&
    h.sequence!==result.hit.sequence);
}

// An edited translation may legitimately have a different set of numbers.
// When the positions cannot be aligned, show both originals as a pair.
export function passagesWithValues(first,second,translated) {
  const pair=[first,second].map(h=>{
    const text=h.row.blocks[h.index].text;
    const tokens=numbers(text);
    const local=translated?.(h)??text;
    return {text,tokens,local,shown:local===text?tokens:numbers(local)};
  });
  const comparable=pair.every(p=>sequence(p.tokens)===sequence(p.shown));
  const translatedBoth=comparable && pair.every(p=>p.text!==p.local);
  const changes=[];
  for(const [i,t] of pair[0].tokens.entries()){
    if(t.value===pair[1].tokens[i]?.value)continue;
    changes.push(pair.map(p=>{
      const text=translatedBoth?p.local:p.text;
      const {at,end,value}=translatedBoth?p.shown[i]:p.tokens[i];
      const lineStart=text.lastIndexOf("\n",at-1)+1;
      const nl=text.indexOf("\n",end);
      const lineEnd=nl<0?text.length:nl;
      let left=Math.max(lineStart,at-78),right=Math.min(lineEnd,end+68);
      if(left>lineStart){
        const space=text.lastIndexOf(" ",left);
        if(space>=lineStart && left-space<=18)left=space+1;
      }
      if(right<lineEnd){
        const space=text.indexOf(" ",right);
        if(space>=0 && space<=lineEnd && space-right<=18)right=space;
      }
      return {value,before:(left>lineStart?"…":"")+text.slice(left,at),
        after:text.slice(end,right)+(right<lineEnd?"…":"")};
    }));
  }
  return {changes,translatedBoth};
}

export function variationButton(app,entry,index,origin,back) {
  const hits=variants(app.ws.current,entry,index);
  if(!hits.length)return null;
  const first={row:entry,index};
  const source=h=>origin(app,h.row)+" › "+app.translations.title(h.row);
  const local=h=>app.translations.text(h.row,h.index);
  let which=0,original=false;
  function show(){
    const choices=hits.length>1?select("Altro passaggio da confrontare",hits.map((h,n)=>
      [String(n),(n+1)+" · "+source(h)]),"0",id=>{which=Number(id);render();}):null;
    const toggle=button("Originali",()=>{original=!original;render();});
    const body=el("div","variant-values");
    const heads=el("div","variant-pair");
    const count=el("small","grow");
    function render(){
      const other=hits[which];
      const result=passagesWithValues(first,other,local);
      toggle.hidden=!result.translatedBoth;
      toggle.textContent=original?"Traduzioni":"Originali";
      const {changes}=original && result.translatedBoth?passagesWithValues(first,other):result;
      count.textContent=(changes.length===1?"1 valore diverso":changes.length+" valori diversi")+
        (original || !result.translatedBoth?" · Originali":" · Traduzioni");
      heads.replaceChildren(...[first,other].map((h,i)=>{
        const jump=button(i?"Apri l’altro brano":"Apri questo brano",()=>{
          dismiss();
          app.passage(h);
        },"","book",source(h));
        return el("div","variant-head",el("small","",source(h)),jump);
      }));
      body.replaceChildren(...changes.map(parts=>el("div","variant-pair",...parts.map(p=>
        el("div","variant-context",p.before,el("mark","",p.value),p.after)))));
      body.scrollTop=0;
    }
    const open=back?(...args)=>subdialog(back,...args):dialog;
    const name=statName(entry.blocks[index],local(first));
    const modal=open(name?"Valori diversi · "+name:"Differenze fra volumi",row(count,toggle),choices,heads,body);
    modal.className="value-variants";
    render();
  }
  return button("Valori diversi"+(hits.length>1?" · "+hits.length:""),show,"variant-alert","compare",
    "Confronta i valori con altri passaggi simili");
}
