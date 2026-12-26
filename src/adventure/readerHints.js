// Optional typography for an imported note. Never manufacture a new section,
// a reading in the agenda or a shareable item. Coordinates refer to non-empty
// lines of the existing block and are discarded if the translation reflows it.
const rule=/^<hr\s*\/?>$/i;
const cue=/\b(?:read(?: aloud)?|leggi(?: ad alta voce)?)\s*:\s*$/i;
const privateLead=/^(?:[>|#•]|[-*] |secret\b|segreti?\b|segreto\b|gm\b|dm\b|solo (?:dm|gm)\b|\[!)/iu;
const lines=s=>s.split("\n").filter(l=>l.trim());
const eligible=new Set(["aside","lore","profile"]);
export function noteHints(quoted,kind,plain) {
  if(!eligible.has(kind) || quoted.length<2 || quoted.length>800)return;
  const title=/^(?:\*\*[^*\n]{1,120}\*\*|__[^_\n]{1,120}__)$/.test(quoted[0].trim());
  const hasRule=quoted.some(s=>rule.test(s.trim()));
  if(!title && !hasRule)return;
  const body=plain(quoted.join("\n"));
  if(body.includes("|"))return;
  const source=lines(body);
  const ranges=[];
  if(hasRule){
    const cuts=[],flat=[];
    for(const line of quoted){
      if(rule.test(line.trim()))cuts.push(flat.length);
      else flat.push(...lines(plain(line)));
    }
    if(flat.length===source.length && flat.every((s,i)=>s===source[i])){
      for(let i=0;i<cuts.length-1;i++){
        const start=cuts[i],end=cuts[i+1];
        if(!start || end<=start || end-start>12 || !cue.test(source[start-1]))continue;
        if(!source.slice(start,end).some(s=>privateLead.test(s) || cue.test(s)))ranges.push({start,end});
      }
    }
  }
  return title || ranges.length?{title,ranges}:undefined;
}

export function noteLines(block,text) {
  if(!block.note || !eligible.has(block.kind))return;
  const source=block.text.split("\n"),values=text.split("\n");
  if(source.length!==values.length || values.some((s,i)=>!!s.trim()!==!!source[i].trim()))return;
  const indices=[];
  values.forEach((s,i)=>{if(s.trim())indices.push(i);});
  const result=[];
  const span=(kind,start,end)=>{
    if(start<end)result.push({kind,text:values.slice(indices[start],indices[end-1]+1).join("\n")});
  };
  let at=block.note.title?1:0;
  if(at)span("title",0,at);
  for(const {start,end} of block.note.ranges){
    if(start<at || end>indices.length || indices.slice(start,end).some(n=>privateLead.test(values[n].trim())))continue;
    span("prose",at,start);
    span("excerpt",start,end);
    at=end;
  }
  if(!result.length)return;
  span("prose",at,indices.length);
  return result;
}

// A table is actionable only if its columns agree with the source groups.
// The translated labels never participate in library lookup or token creation.
const split=s=>s.trim().replace(/^\||\|$/g,"").split("|").map(c=>c.trim());
const size=/^(\d{1,2})\s*(?:players?|pg|giocatori|personaggi)$/i;
const divider=cells=>cells.every(c=>/^:?-+:?$/.test(c));
export function playerTable(block,text=block.text) {
  if(!block.groups?.length || block.groups.length>64)return;
  const original=block.text.split("\n"),translated=text.split("\n");
  if(original.length!==translated.length)return;
  let header=-1,sizes;
  for(let i=0;i<original.length;i++){
    if(!original[i].startsWith("|"))continue;
    const source=split(original[i]).slice(1);
    if(!source.length || !source.every(c=>size.test(c)))continue;
    if(header>=0 || !translated[i].startsWith("|"))return;
    if(i>0 && original[i-1].startsWith("|"))return;
    header=i;sizes=source.map(c=>Number(size.exec(c)[1]));
    const cells=split(translated[i]);
    if(new Set(sizes).size!==sizes.length || cells.length!==sizes.length+1 ||
      sizes.some((n,k)=>n>20 || Number(size.exec(cells[k+1])?.[1])!==n))return;
  }
  if(!sizes)return;
  const names=new Map();
  let end=header+1;
  for(;end<original.length && original[end].startsWith("|");end++){
    if(!translated[end].startsWith("|"))return;
    const row=split(original[end]),dest=split(translated[end]);
    if(row.length!==dest.length || row.length!==sizes.length+1)return;
    if(end===header+1 && divider(row) && divider(dest))continue;
    const group=block.groups[names.size];
    if(!group || !dest[0] || dest[0].length>160 || names.has(row[0]) || group.name!==row[0])return;
    if(sizes.some((n,i)=>row[i+1]!==dest[i+1] || !/^\d{1,2}$/.test(row[i+1]) ||
      Number(row[i+1])!==group.counts[n] || group.counts[n]>64))return;
    names.set(row[0],dest[0]);
  }
  if(names.size!==block.groups.length || translated[end]?.startsWith("|"))return;
  return {header,end,sizes,names};
}

export function localizedMembers(block,text) {
  return playerTable(block,text)?.names??new Map();
}

export function tableWarning(block,text) {
  if(!block?.groups?.length)return "";
  const original=playerTable(block);
  if(!original)return "Tabella non uniforme. La proposta può omettere righe o quantità. Verifica l’originale.";
  if(!playerTable(block,text))return "Verifica le colonne della traduzione. Per la bozza valgono le quantità dell’originale.";
  if(original.sizes.includes(0))return "La colonna per 0 PG è solo un riferimento. Puoi comporre il gruppo a mano.";
  return "";
}
