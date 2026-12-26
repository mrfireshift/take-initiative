import { fold } from "./import.js";
import { punctuation } from "./navigation.js";
import { works, outline, workKey } from "./shelves.js";
import { button,dialog,dismiss,el,hint,row,select } from "./ui.js";

const bookName=(app,book)=>app.translations.bookName(book);
function selectGroup(menu,title) {
  const section=el("optgroup");
  section.label=title;
  menu.append(section);
  return section;
}

export function sourceMenu(app,source,change) {
  const groups=works(app.ws.state.books.filter(b=>b.enabled));
  const menu=select("Filtra per fonte",[["","Tutte le fonti"]],"",change);
  for(const g of groups){
    if(g.books[0].shelf)menu.append(new Option(g.name+" · Tutta l’opera",g.key));
  }
  for(const g of groups){
    const target=g.books[0].shelf?selectGroup(menu,g.name):menu;
    for(const book of g.books)target.append(new Option(bookName(app,book),book.id));
  }
  if(source)menu.value=source;
  return menu;
}

export function chapterMenu(app,key,go) {
  const chapters=outline(app.ws,key);
  if(chapters.length<2)return;
  const menu=select("Vai al capitolo",[["","Vai al capitolo…"]],"",id=>{if(id)go(app.ws.rows.get(id));});
  let last="",parent=menu;
  for(const {row:r,group,book,volume} of chapters){
    const part=book.shelf?.part;
    const label=book.shelf?[group.name,part].filter(Boolean).join(" · "):"";
    if(label!==last){last=label;parent=label?selectGroup(menu,label):menu;}
    const name=volume?bookName(app,book):app.translations.title(r);
    const suffix=!label && !key && app.ws.state.books.length>1?" · "+bookName(app,book):"";
    parent.append(new Option(name+suffix,r.id));
  }
  return menu;
}

// The bookcase is a shortcut, independent of the current search and agenda.
// A chapter jump uses the reader's own navigation and back stack.
export function contents(app) {
  const {ws,current}=app;
  const input=el("input");
  input.type="search";
  input.placeholder="Titolo, capitolo, parte o nota…";
  input.setAttribute("aria-label","Cerca nel sommario");
  const groups=works(ws.state.books.filter(b=>b.enabled));
  const all=outline(ws);
  const items=el("div","shelf-list");
  const tabs=el("div","shelf-tabs");
  let active=current?workKey(current.book):groups[0]?.key;
  function paint(){
    const term=punctuation(fold(input.value));
    items.replaceChildren();
    tabs.replaceChildren();
    if(groups.length>1)for(const g of groups){
      const tab=button(g.books[0].shelf?g.name:bookName(app,g.books[0]),()=>{
        input.value="";active=g.key;paint();input.focus();
      });
      tab.setAttribute("aria-pressed",String(!term && active===g.key));
      tabs.append(tab);
    }
    const notices=new Set();
    let last="",found=0;
    for(const {group,book,row:r,volume} of all){
      if(!term && group.key!==active)continue;
      const title=volume?bookName(app,book):app.translations.title(r);
      const part=book.shelf?.part;
      const note=book.shelf?.note;
      const hitTitle=!term || punctuation(fold([title,r.title,book.name,part,group.name].join(" "))).includes(term);
      if(!hitTitle && (!note || !punctuation(fold(note)).includes(term)))continue;
      const groupLabel=[term && group.name,part].filter(Boolean).join(" · ");
      if(groupLabel && groupLabel!==last)items.append(el("h3","group",groupLabel));
      last=groupLabel;
      if(note && !notices.has(note)){
        items.append(el("aside","shelf-notice",note));
        notices.add(note);
      }
      if(!hitTitle)continue;
      const hit=button("",()=>{dismiss();app.navigate(r);},"jump");
      const selected=current?.book.id===book.id && (volume || current.id===r.id || current.parents?.includes(r.id));
      hit.append(el("span","grow",title));
      hit.title=volume?book.name:r.title;
      if(selected)hit.setAttribute("aria-current","page");
      if(!volume && r.page)hit.append(el("small","","p. "+r.page));
      items.append(hit);found++;
    }
    if(!found && !notices.size)items.append(hint("Nessun capitolo corrispondente. Prova la ricerca nel testo con Ctrl+F."));
    items.scrollTop=0;
  }
  input.oninput=paint;
  input.onkeydown=e=>{
    if(e.key==="Enter"){e.preventDefault();items.querySelector("button")?.click();}
  };
  paint();
  const pop=dialog("Sommario",row(input),tabs,items);
  pop.classList.add("shelf-dialog");
  input.focus({preventScroll:true});
  items.querySelector('[aria-current="page"]')?.scrollIntoView({block:"nearest"});
}

export function arrangeVolume(app,book,back) {
  const current=book.shelf;
  const field=(title,value="",max=100)=>{
    const box=el("input");
    box.value=value;box.maxLength=max;box.setAttribute("aria-label",title);
    return box;
  };
  const existing=works(app.ws.state.books).filter(g=>g.books[0].shelf);
  const work=field("Titolo dell’opera",current?.work);
  const part=field("Parte o atto",current?.part);
  const note=field("Nota nel sommario",current?.note,400);
  const order=field("Posizione",current?.order??1);
  order.type="number";order.min="0";order.max="100000";order.step="1";
  const single=el("input");single.type="checkbox";single.checked=current?.unit==="volume";
  const names=el("datalist");
  names.id="shelf-names";
  for(const g of existing)names.append(new Option(g.name,g.name));
  work.setAttribute("list",names.id);
  const apply=async remove=>{
    const position=Number(order.value);
    if(!remove && (!work.value.trim() || order.value==="" || !Number.isInteger(position) || position<0 || position>100000))
      throw Error("Indica il titolo e una posizione intera tra 0 e 100.000.");
    await app.ws.edit(d=>{
      const target=d.books.find(b=>b.id===book.id);
      if(remove)delete target.shelf;
      else target.shelf={work:work.value.trim(),order:position,...(part.value.trim()?{part:part.value.trim()}:{}),
        ...(note.value.trim()?{note:note.value.trim()}:{}),...(single.checked?{unit:"volume"}:{})};
    });
    app.refresh();back();
  };
  dialog("Organizza volume",el("small","origin",book.name),names,
    el("label","field","Opera",work),row(el("label","field grow","Parte o atto",part),el("label","field","Posizione",order)),
    el("label","translation-own",single,"Un solo capitolo nel sommario per questo documento"),
    el("label","field","Nota nel sommario",note),
    hint("I documenti della stessa opera restano indipendenti. La posizione stabilisce l’ordine di lettura."),
    row(button("Salva ordine",()=>apply(false),"primary","check"),current && button("Separa dall’opera",()=>apply(true)),button("Annulla",back)));
}
