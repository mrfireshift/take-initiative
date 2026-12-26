import {fold} from "./import.js";

const canonical=s=>fold(s).replace(/[’‘]/g,"'").replace(/\s+/g," ");
const fileKey=s=>canonical(s.split(/[\\/]/).at(-1)).replace(/\.md$/,"");
export const isIllustration=link=>/\.(?:png|webp|gif|jpe?g|svg)$/i.test(link.title);
const cardKey=(digest,ref,name)=>JSON.stringify([digest,ref.tag,ref.source,canonical(name)]);

export function sheetTarget(index,section,block) {
  if(!block.statRef || section.old || !section.book.enabled)return null;
  const hits=index.sheets.get(cardKey(section.digest,block.statRef,block.text));
  return hits?.length===1?hits[0]:null;
}

// Multiple documents can use the same heading or room numbers. An ambiguous
// reference stays a search. Suspended and historical texts cannot be targets.
export function references(current) {
  const titles=new Map(), codes=new Map(),files=new Map(),anchors=new Map(),sheets=new Map(),paragraphs=new Map();
  function add(map,key,row) {
    if (!key) return;
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(row);
  }
  for(const row of current) {
    if (!row.book.enabled || row.old) continue;
    add(codes,row.code,row);
    add(titles,row.label,row);
    add(anchors,canonical(row.title),row);
    if(row.cardFor)add(sheets,cardKey(row.cardFor.digest,row.cardFor,row.title),row);
    for (const [index,b] of row.blocks.entries()) {
      if(!b.text.includes("^"))continue;
      for (const match of b.text.matchAll(/(?:^|\s)(\^[\w-]{1,120})[ \t]*$/gm))add(paragraphs,match[1],{row,index});
    }
    if(row.index===0){
      const version=row.book.editions.find(v=>v.digest===row.digest);
      const filename=version.filename.replace(/\.[^.]+$/,"");
      for(const key of new Set([canonical(filename),canonical(row.book.name)]))add(files,key,row);
    }
  }
  return {titles,codes,files,anchors,sheets,paragraphs};
}

export function noteDestination(index,section,ref) {
  if(isIllustration(ref))return null;
  const scope=ref.volume ? index.files.get(fileKey(ref.volume))??[] : [];
  const inside=r=>{
    if (ref.local) return r.book.id===section.book.id;
    if (!ref.volume) return true;
    return scope.some(first=>first.book.id===r.book.id);
  };
  if(ref.title.startsWith("^")){
    const blocks=index.paragraphs.get(ref.title)?.filter(b=>inside(b.row));
    return blocks?.length===1?blocks[0]:null;
  }
  // An unqualified [[file]] identifies a document even if the same name is
  // also used as a section heading. Two matching files remain ambiguous.
  if(!ref.volume && !ref.local){
    const files=index.files.get(fileKey(ref.title));
    if(files)return files.length===1 && files[0].id!==section.id?{row:files[0]}:null;
  }
  const eligible=index.anchors.get(canonical(ref.title))?.filter(inside);
  return eligible?.length===1 && eligible[0].id!==section.id?{row:eligible[0]}:null;
}

export function noteTarget(index,section,ref) {
  return noteDestination(index,section,ref)?.row??null;
}
