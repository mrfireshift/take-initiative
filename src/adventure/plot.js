// Read the textual subset of JSON Canvas 1.0 as independent sections.
// IDs are opaque, including on reimport. Never recurse, load a node's
// attachments or turn an editor's styling into instructions for the DOM.
const valid=ok=>{if(!ok)throw Error("Schema non valido. Verifica le schede e le estremità dei collegamenti.");};
const id=x=>typeof x==="string" && x.trim() && x.length<=200 && !/[\u0000-\u001f]/.test(x);
const end=x=>x===undefined || x==="none" || x==="arrow";
const native=x=>"canvas:"+x;

export function parsePlot(body,out,inert,plain){
  let data;
  try {data=JSON.parse(body);} catch {throw Error("File Canvas non leggibile.");}
  valid(data && Array.isArray(data.nodes) && data.nodes.length && data.nodes.length<=10000);
  const {nodes,edges=[]}=data;
  valid(Array.isArray(edges) && edges.length<=30000);
  const byId=new Map(),seen=new Set();
  for(const node of nodes){
    valid(node && id(node.id) && !byId.has(node.id));
    if(node.type!=="text")throw Error("Scegli uno schema Canvas composto solo da schede di testo. File, gruppi e siti esterni non sono supportati.");
    valid([node.x,node.y,node.width,node.height].every(Number.isSafeInteger) && node.width>0 && node.height>0);
    valid(typeof node.text==="string" && !node.text.includes("\0"));
    byId.set(node.id,{node,arcs:[],labels:[]});
  }
  for(const edge of edges){
    valid(edge && id(edge.id) && !seen.has(edge.id) && end(edge.fromEnd) && end(edge.toEnd));
    seen.add(edge.id);
    const from=byId.get(edge.fromNode),to=byId.get(edge.toNode);
    valid(from && to && (edge.label===undefined || typeof edge.label==="string" && !edge.label.includes("\0")));
    const text=inert(edge.label??"").trim();
    const label=plain(text)?from.labels.push(text)-1:null;
    const a=edge.fromEnd==="arrow",b=edge.toEnd!=="none";
    const relation=(target,direction)=>({target:native(target.node.id),direction,owner:native(from.node.id),label});
    if(from===to)from.arcs.push(relation(from,"loop"));
    else {
      from.arcs.push(relation(to,a===b?"both":a?"in":"out"));
      to.arcs.push(relation(from,a===b?"both":a?"out":"in"));
    }
    valid(from.arcs.length<=500 && to.arcs.length<=500);
  }
  for(const {node,arcs,labels} of byId.values()){
    const raw=inert(node.text).replace(/\r\n?/g,"\n").trim();
    const first=raw.split("\n",1)[0];
    const title=plain(first.replace(/^#{1,6}\s+/,""));
    valid(plain(raw));
    // Keep a long paragraph or a wiki-link intact, as a regular body block.
    const short=title && title.length<=200 && !first.includes("[[");
    const fallback=plain(raw).slice(0,84);
    out.section(short?title:fallback+(plain(raw).length>84?"…":""),1,
      {native:native(node.id),plot:{arcs}});
    for(const text of labels)out.block(text,"heading",{edgeLabel:true});
    const body=short?raw.slice(first.length).trim():raw;
    if(body)out.block(body);
  }
}

// Include both endpoints' edges in the edition check. A new direction,
// condition or destination warrants checking even if the caption is unchanged.
export function plotFragments(data){
  const sections=new Map(data.nodes.map(node=>[native(node.id),{node,edges:[]}]));
  for(const edge of data.edges??[]){
    sections.get(native(edge.fromNode)).edges.push(edge);
    if(edge.fromNode!==edge.toNode)sections.get(native(edge.toNode)).edges.push(edge);
  }
  return section=>sections.get(section.native);
}

const active=s=>s?.plot && s.book.enabled && !s.old && s.digest===s.book.head;

export function adjacentScenes(ws,section){
  if(!active(section))return [];
  const find=name=>ws.targets.get(section.book.id+"/"+name);
  return section.plot.arcs.flatMap(arc=>{
    const target=find(arc.target),owner=find(arc.owner);
    return active(target) && active(owner)?[{...arc,target,owner}]:[];
  });
}

export function plotStarts(ws,section){
  if(!active(section))return [];
  return ws.current.filter(s=>s.book.id===section.book.id && active(s) &&
    s.plot.arcs.some(x=>x.direction==="out") && !s.plot.arcs.some(x=>x.direction==="in"));
}
