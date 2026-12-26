// Compare headings in their printed form and with the editorial prefix
// removed. Never change the actual source, IDs or full-text matches.
const chapter=/^(?:chapter|appendix|part|act|arc|volume|capitolo|appendice|parte|atto|arco)\s+(?:[a-z]|\d+|[ivxlcdm]+)(?:\s*[.:)·–—-]\s+|\s+)/;
const code=/^(?:[a-z]{0,4}\d{1,4}[a-z]?\d*|[a-z])(?:[.:)]\s+|\s+[·–—-]\s+)/;
const article=/^(?:the |il |la |gli |lo |le |l')/;

export const punctuation=s=>s.replace(/[’‘ʼ]/g,"'");

export function titleRank(raw,term) {
  if(!raw)return 0;
  const title=punctuation(raw);
  if(!title.includes(term))return 0;
  const root=chapter.test(title);
  const name=title.replace(root?chapter:code,"").replace(article,"");
  const needle=term.replace(article,"");
  if(needle && name===needle){
    if(root)return 8;
    if(code.test(title))return 7;
    return title===term?7:6;
  }
  if(title===term)return 7;
  if(root && needle.length>=3 && name.endsWith(" "+needle))return 5;
  if(title.startsWith(term) || needle && name.startsWith(needle))return 4;
  return 3;
}

// Keep one place per scrolling surface. A translated paragraph can be
// much taller than its original. Storing only scrollTop loses the line.
function surfaces(panel) {
  const columns=[...panel.querySelectorAll(".compare-column .content")];
  return columns.length && getComputedStyle(columns[0]).overflowY==="auto"?columns:[panel];
}

// Center short references. For a long passage leave the heading visible
// below any sticky controls, even in a narrow, single-column comparison.
export function revealPassage(panel,target) {
  const pane=surfaces(panel).find(node=>node.contains(target))??panel;
  const controls=[panel.querySelector(".tabs"),target.closest(".compare-column")?.querySelector(".compare-heading")];
  const inset=controls.reduce((h,node)=>node && getComputedStyle(node).position==="sticky"?h+node.offsetHeight:h,8);
  const room=pane.clientHeight-inset;
  const gap=Math.max(0,(room-target.offsetHeight)/2);
  pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top-inset-gap;
  if(pane!==panel && panel.scrollHeight>panel.clientHeight)pane.scrollIntoView({block:"nearest"});
  target.classList.add("target");
}

function blocks(pane) {
  return [...pane.querySelectorAll("[data-block]")];
}

function lineAt(pane) {
  const box=pane.getBoundingClientRect();
  return box.top+Math.min(110,box.height*.35);
}

export function readingPlace(panel) {
  const opened=[...panel.querySelectorAll("details.stats")].map(node=>node.open);
  const sections=[...panel.querySelectorAll("article.content")].map(node=>node.dataset.section);
  const anchors=surfaces(panel).map(pane=>{
    if(!pane.scrollTop)return;
    const line=lineAt(pane);
    for(const [i,node] of blocks(pane).entries()){
      const {top,height,bottom}=node.getBoundingClientRect();
      if(bottom<line || !height)continue;
      if(top>line+35)return;
      return {i,fraction:(line-top)/height};
    }
  });
  return {opened,sections,anchors};
}

export function restorePlace(panel,place) {
  if(!place)return;
  const pages=panel.querySelectorAll("article.content");
  if(pages.length!==place.sections.length || place.sections.some((id,i)=>pages[i].dataset.section!==id))return;
  panel.querySelectorAll("details.stats").forEach((node,i)=>{
    if(i<place.opened.length)node.open=place.opened[i];
  });
  const targets=surfaces(panel);
  if(targets.length!==place.anchors.length)return;
  targets.forEach((pane,i)=>{
    const anchor=place.anchors[i];
    if(!anchor)return;
    const node=blocks(pane)[anchor.i];
    if(!node)return;
    const {top,height}=node.getBoundingClientRect();
    pane.scrollTop+=top+height*anchor.fraction-lineAt(pane);
  });
}
