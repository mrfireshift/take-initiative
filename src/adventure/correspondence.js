// Compare the source headings, never machine-translated text or the GM's
// description. The code used by a second work can denote an unrelated place.
import { fold } from "./import.js";
import { workKey } from "./shelves.js";

const heading=/^(?:(?:chapter|appendix|capitolo|appendice)\s+)?(?:[a-z]{0,4}\d{1,4}[a-z]?\d*|[a-z]|[ivxlcdm]+)(?:[.:)]\s+|\s+[·–—-]\s+)/;
const article=/^(?:the |il |la |gli |lo |le |l['’])/;
const generic=/^(?:introduction|introduzione|overview|sommario|summary|treasure|tesoro|secrets?|segreti?|map|mappa|notes?|appunti|conclusione|conclusion|aftermath|sviluppi|development|developments|incontro|encounter|epilogo|epilogue|appendix|appendice|credits|crediti|lore|combat|combattimento|tactics|tattiche|history|storia|background|personaggi|monsters|mostri)$/;
const title=name=>fold(name).replace(heading,"").replace(article,"").replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
const counts=new WeakMap();

function catalogue(current) {
  if(counts.has(current))return counts.get(current);
  const titles=new Map(),rows=new Map();
  for(const row of current){
    if(!row.book.enabled)continue;
    const value=title(row.title);
    const parents=row.trail.map(title).filter(t=>t.length>=5 && !generic.test(t));
    const key=value.length>3 && !generic.test(value)?value:"";
    titles.set(key,(titles.get(key)??0)+1);
    rows.set(row,{key,parents,work:workKey(row.book)});
  }
  const index={titles,rows};
  counts.set(current,index);
  return index;
}

export function correspondences(ws,base) {
  const {titles,rows}=catalogue(ws.current);
  const own=ws.state.cards[base.id]??{};
  const start=rows.get(ws.rows.get(base.id));
  if(!start)return [];
  const results=[];
  for(const [row,entry] of rows){
    if(row.id===base.id)continue;
    const linked=!!(own.links?.includes(row.id) || ws.state.cards[row.id]?.links?.includes(base.id));
    if(!linked && (entry.work===start.work || own.skipped?.includes(row.id)))continue;
    const twin=!!base.code && base.code===row.code;
    const direct=row.direct.has(base.code) || base.direct?.has(row.code);
    const mention=row.mentions.has(base.code) || base.mentions?.has(row.code);
    const same=!!start.key && start.key===entry.key;
    if(!(linked || same || direct || mention || twin))continue;
    const context=(same || twin) && start.parents.some(t=>entry.parents.includes(t));
    const label=same && (context || titles.get(start.key)<=4);
    if(!(linked || label || direct || mention || twin))continue;
    const rank=linked?100:direct?60+(same?10:0)+(context?2:0):
      label?(context?50:twin?45:mention?44:30):context?35:twin?20:10;
    const reason=linked?"Collegamento GM":direct?(same?"Riferimento diretto e titolo":"Riferimento diretto"):
      label?(context?"Titolo e contesto":twin?"Titolo e codice":mention?"Titolo e citazione":"Titolo uguale · verifica il contesto"):context?"Codice e contesto":
      twin?"Stesso codice · verifica il contesto":"Citazione nel testo";
    results.push({row,linked,reason,rank,confident:rank>=35});
  }
  return results.sort((a,b)=>b.rank-a.rank);
}

export function suggested(matches) {
  const [first,other]=matches;
  return first?.confident && (first.linked || first.rank!==other?.rank)?first:null;
}
