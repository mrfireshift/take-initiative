import {fold} from "./import.js";

// Multiple documents can use the same heading or room numbers. An ambiguous
// reference stays a search. Suspended and historical texts cannot be targets.
export function references(current) {
  const titles=new Map(), codes=new Map();
  function add(map,key,row) {
    if (!key) return;
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(row);
  }
  for(const row of current) {
    if (!row.book.enabled || row.old) continue;
    add(codes,row.code,row);
    add(titles,row.label,row);
  }
  return {titles,codes};
}

export function noteTarget(index,section,ref) {
  const matches=index.titles.get(fold(ref.title))??[];
  const eligible=matches.filter(r=>{
    if (ref.local) return r.book.id===section.book.id;
    if (!ref.volume) return true;
    const filename=r.book.editions.find(v=>v.digest===r.digest)?.filename??"";
    const title=fold(ref.volume.split("/").at(-1)).replace(/\.md$/,"");
    return fold(r.book.name)===title || fold(filename.replace(/\.[^.]+$/,""))===title;
  });
  return eligible.length===1 && eligible[0].id!==section.id?eligible[0]:null;
}
