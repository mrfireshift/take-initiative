// An optional work orders documents. It never replaces a book ID, merges
// editions or makes a link between two chapters on the GM's behalf.
export const workKey=book=>book.shelf?"work:"+book.shelf.work:book.id;
export const includesBook=(book,key)=>!key || book.id===key || workKey(book)===key;

export function works(books) {
  const groups=new Map();
  for(const book of books){
    const key=workKey(book);
    if(!groups.has(key))groups.set(key,{key,name:book.shelf?.work??book.name,books:[]});
    groups.get(key).books.push(book);
  }
  for(const group of groups.values())group.books.sort((a,b)=>(a.shelf?.order??0)-(b.shelf?.order??0));
  return [...groups.values()];
}

export const inPrintOrder=books=>works(books).flatMap(group=>group.books);

// Suspended volumes keep their place when more chapters arrive.
export function nextVolumePosition(books,work) {
  let position=1;
  for(const book of books)if(book.shelf?.work===work)position=Math.max(position,book.shelf.order+1);
  return position;
}

export function nextInWork(ws,row,step) {
  if(row.old || !row.book.enabled || ![-1,1].includes(step))return;
  const edition=row.book.editions.find(e=>e.digest===row.digest);
  const local=edition.ids[row.index+step];
  if(local)return ws.rows.get(local);
  if(!row.book.shelf)return;
  const siblings=inPrintOrder(ws.state.books.filter(b=>b.enabled && workKey(b)===workKey(row.book)));
  const index=siblings.findIndex(b=>b.id===row.book.id);
  const book=index===-1?undefined:siblings[index+step];
  if(!book)return;
  const target=book.editions.find(e=>e.digest===book.head);
  return ws.rows.get(target.ids.at(step===1?0:-1));
}

export function outline(ws,key="") {
  const chapters=[];
  const selected=ws.state.books.filter(book=>book.enabled && includesBook(book,key));
  for(const group of works(selected)){
    for(const book of group.books) {
      const edition=book.editions.find(e=>e.digest===book.head);
      const first=ws.rows.get(edition.ids[0]);
      // Long works often contain one file per chapter with many top-level
      // headings. Keep chapter jumps short. Filtering a single volume reveals
      // its own outline; a manual in a single file keeps its native chapters.
      const roots=edition.ids.map(id=>ws.rows.get(id)).filter(r=>r.trail.length===0);
      if(book.shelf && book.shelf.unit==="volume" && key!==book.id){
        chapters.push({row:first,book,group,volume:true});
      }else for(const row of roots)chapters.push({row,group,book,volume:false});
    }
  }
  return chapters;
}
