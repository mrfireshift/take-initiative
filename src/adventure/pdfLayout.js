// Textual PDFs only. Each line is a compact [left,top,right,bottom,text] in
// thousandths of the rotated page. No annotations, actions or URLs are read.
import {roomCode,fold} from "./import.js";
import {sourceHash} from "../sourceHash.js";

export const PDF_LIMIT=16*1024*1024;
export const MAX_PAGES=360;
export const layouts=["auto","single","double"];
const clamp=x=>Math.round(Math.max(0,Math.min(x,1000)));
const normalize=text=>text.replace(/\u00ad/g,"").replace(/[\ufb00-\ufb06]/g,c=>c.normalize("NFKC"))
  .replace(/\s+/g," ").trim();

export function linesOf(items,viewport,multiply) {
  const scaleX=1000/viewport.width,scaleY=1000/viewport.height;
  const tokens=[];
  for(const item of items) {
    if (!item.str?.trim() || !item.transform) continue;
    const [a,b,c,d,x,y]=multiply(viewport.transform,item.transform);
    if (![a,b,c,d,x,y,item.width].every(Number.isFinite)) continue;
    const h=Math.max(1,Math.hypot(c,d));
    const w=Math.max(1,Math.abs(item.width));
    if (x>viewport.width || x+w<0 || y<0 || y-h>viewport.height) continue;
    tokens.push({x:x*scaleX,y:y*scaleY,end:(x+w)*scaleX,h:h*scaleY,text:item.str});
  }
  tokens.sort((a,b)=>a.y-b.y || a.x-b.x);
  const rows=[];
  for (const t of tokens) {
    const row=rows.at(-1),first=row?.[0];
    if (first && t.y-first.y<.34*Math.min(first.h,t.h)) row.push(t);
    else rows.push([t]);
  }
  const lines=[];
  for (const row of rows) {
    let line;
    for (const t of row.sort((a,b)=>a.x-b.x)) {
      const gap=t.x-(line?.[2]??0);
      if (!line || gap>Math.max(14,t.h*1.35) || line[2]<498 && t.x>=502 && gap>=10) {
        line=[t.x,t.y-t.h,t.end,t.y,t.text];
        lines.push(line);
      } else {
        line[1]=Math.min(line[1],t.y-t.h);
        line[2]=Math.max(line[2],t.end);
        line[3]=Math.max(line[3],t.y);
        line[4]+=(gap>t.h*.14?" ":"")+t.text;
      }
    }
  }
  return lines.map(([x,y,r,b,text])=>[clamp(x),clamp(y),clamp(r),clamp(b),normalize(text)]).filter(l=>l[4]);
}

const side=([x,,r])=>r<=510 && x<482?-1:x>=490?1:0;
const height=line=>Math.max(1,line[3]-line[1]);
const byRow=(a,b)=>a[3]-b[3] || a[0]-b[0];
export function columnOrder(lines,layout="auto") {
  const sorted=[...lines].sort(byRow);
  const left=sorted.filter(l=>side(l)<0),right=sorted.filter(l=>side(l)>0);
  const split=layout==="double" || layout==="auto" && Math.min(left.length,right.length)>=3 &&
    left.length+right.length>=sorted.length*.75 && right.filter(l=>l[0]<650).length>=3 &&
    left.at(-1)[3]>=right[0][3] && right.at(-1)[3]>=left[0][3];
  if (!split) return {sorted,split:false};
  const ordered=[],rightColumn=[];
  for (const line of sorted) {
    const col=side(line);
    if (!col) {ordered.push(...rightColumn);rightColumn.length=0;}
    (col>0?rightColumn:ordered).push(line);
  }
  return {sorted:ordered.concat(rightColumn),split:true};
}

function validPage(page) {
  return Array.isArray(page) && page.length<=6000 && page.every(line=>Array.isArray(line) &&
    line.length===5 && line.slice(0,4).every(n=>Number.isInteger(n) && n>=0 && n<=1000) &&
    typeof line[4]==="string" && line[4].length<=12000);
}
export function pdfRows(pages,layout="auto") {
  if (!layouts.includes(layout) || !Array.isArray(pages) || !pages.length || pages.length>MAX_PAGES ||
      !pages.every(validPage)) throw Error("Indice PDF non valido.");
  const result=[];
  let total=0,blocks=0;
  for (const [i,pageLines] of pages.entries()) {
    const page=i+1;
    const {sorted,split}=columnOrder(pageLines,layout);
    const sizes=sorted.map(height).sort((a,b)=>a-b);
    const normal=sizes[Math.floor(sizes.length/2)]||12;
    const top=sorted[0];
    const pageLabel="Pagina "+page;
    const title=top && height(top)>normal*1.25 && !roomCode(top[4])?pageLabel+" · "+top[4].slice(0,90):pageLabel;
    let section={title,code:"",page,trail:[],depth:1,native:"pdf:"+sourceHash(JSON.stringify(pageLines)),blocks:[],split};
    result.push(section);
    let last,part;
    for (const line of sorted) {
      const text=line[4],size=height(line);
      total+=text.length;
      const code=roomCode(text);
      if (code && text.length<=120 && /^[a-z]{1,4}\d{1,4}[a-z]?[.:)–—-]\s*\S/i.test(text)) {
        section={title:text,depth:2,page,code,trail:[title],native:"room:"+fold(text),blocks:[],bounds:line.slice(0,4),split};
        result.push(section);
        last=part=null;
        continue;
      }
      const kind=/^(?:read aloud|da leggere|leggi|boxed text)\s*[:.]/i.test(text)?"read":
        /^(?:secret|segreto|trappola|solo gm|gm only|trap)\b/i.test(text)?"secret":
        /^(?:encounter|combat|incontro|scontro)\b/i.test(text)?"combat":
        size>normal*1.2 && text.length<120?"heading":"story";
      const joins=part && last && kind==="story" && part.kind!=="heading" && part.text.length<2200 &&
        (!split || side(last)===side(line)) && line[3]>last[3] && line[3]-last[3]<=Math.max(size,height(last))*1.56 &&
        line[0]-last[0]<Math.max(10,size*.9) && !/^[•▪●–]/u.test(text);
      if (joins) {
        const soft=/[\p{Ll}]-$/u.test(part.text) && /^\p{Ll}/u.test(text);
        part.text=(soft?part.text.slice(0,-1):part.text+" ")+text;
        part.bounds[0]=Math.min(part.bounds[0],line[0]);
        part.bounds[2]=Math.max(part.bounds[2],line[2]);
        part.bounds[3]=line[3];
      } else {
        part={text,kind,page,bounds:line.slice(0,4)};
        section.blocks.push(part);
        blocks++;
      }
      last=line;
    }
  }
  if (!total) throw Error("Questo PDF non contiene testo estraibile. Usa una versione testuale.");
  if (blocks>55000 || total>4000000 || result.length>10000) throw Error("Troppo testo. Importa un capitolo alla volta.");
  return result;
}
