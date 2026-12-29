export const byId = id => document.getElementById(id);
export function el(tag, cls, ...children) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...children.filter(item => item != null && item !== false));
  return node;
}

const icons = {
  translate:"M2 5h12M8 3v2m3 0c-.5 5-4 9-9 11m3-8c1 3 3 5.5 6 7m1 6 5-12 5 12m-8-4h6",
  swap:"M4 8h16l-4-4M20 16H4l4 4",
  people:"M15 20v-1a6 6 0 0 0-12 0v1M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3-3a4 4 0 0 1 0 7m1 3q4 1 4 6",
  index:"M3 5h18M3 12h18M3 19h18M9 5v14",
  prev:"m15 5-7 7 7 7", next:"m9 5 7 7-7 7",
  up:"m5 15 7-7 7 7", down:"m5 9 7 7 7-7",
  bookmark:"M6 3H18V21L12 17L6 21Z",
  resize:"M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7",
  back:"M20 12H4m7-7-7 7 7 7",
  star:"M12 2.5 15 9l7 .8-5.2 4.9 1.4 7L12 18l-6.2 3.7 1.4-7L2 9.8 9 9Z",
  pin:"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  compare:"M10 4H3v16h7zm4 0h7v16h-7z",
  pen:"m4 16 12-12 4 4L8 20H4zm9-9 4 4",
  book:"M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  swords:"m3 3 4 1 12 13-2 2L4 7Zm12 18 6-6m-2 4 2 2M14 8l3-4 4-1-1 4-4 4m-6 3-5 5m4 2-6-6m2 4-2 2",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6",
  close:"m6 6 12 12M6 18 18 6",
  add:"M12 4v16M4 12h16",
  more:"M4 12h1m6.5 0h1m6.5 0h1",
  voice:"M3 9h4l5-4v14l-5-4H3zm13 0q3 3 0 6m3-9q6 6 0 12",
  music:"M9 18V6l11-3v12M9 9l11-3M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0m11-3a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0",
  list:"M4 5h16M4 12h16M4 19h16",
  check:"M4 12l5 5L20 6",
  link:"m9 15 6-6m-4-3 2-2a5 5 0 0 1 7 7l-2 2M6 11l-2 2a5 5 0 0 0 7 7l2-2",
};
export function icon(name) {
  const make = tag => document.createElementNS("http://www.w3.org/2000/svg",tag);
  const svg = make("svg"), path = make("path");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  path.setAttribute("d",icons[name]);
  svg.append(path);
  return svg;
}

export function button(text, fn, cls="", glyph="", title="") {
  const node = el("button",cls,glyph && icon(glyph),text);
  node.type = "button";
  if (title) { node.title = title; if (!text) node.setAttribute("aria-label",title); }
  node.onclick = run(fn);
  return node;
}
export const tool = (glyph, title, fn, cls="") => button("", fn,"icon "+cls,glyph,title);

export function select(label, options, value, fn) {
  const menu = el("select");
  menu.setAttribute("aria-label",label);
  for (const [id,text] of options) menu.append(new Option(text,id,false,id===value));
  menu.onchange = run(()=>fn(menu.value));
  return menu;
}

let timer;
export function status(text, error=false) {
  const target=byId("status");
  const modal=byId("modal");
  if (modal.open) {
    let message=modal.querySelector("[role=status]");
    if (!message) { message=el("div","");message.role="status";modal.append(message); }
    message.textContent=text;
    message.className=error?"error":"";
    message.scrollIntoView({block:"nearest"});
    return;
  }
  clearTimeout(timer);
  target.className=error?"error":"";
  target.textContent=text;
  if (text) timer=setTimeout(()=>{target.textContent="";},error?8500:2800);
}
export const run = fn => async (...args) => {
  try { return await fn(...args); }
  catch(e) { status(e?.message || "Operazione non riuscita.",true); }
};
export const hint = text => el("p","hint",text);
export const row = (...items) => el("div","row",...items);
// Escape and the title-bar close button take the same path. Never silently
// store, discard or copy a GM draft to another place (including localStorage).
export function guardDraft(modal,changed) {
  const fields=[...modal.querySelectorAll("input,textarea,select")];
  const initial=fields.map(f=>f.value);
  const edited=()=>fields.find((f,i)=>f.value!==initial[i]);
  let prompt;
  modal.oncancel=event=>{
    if (!(changed?changed():edited())) return;
    event.preventDefault();
    if (!prompt?.isConnected) {
      const resume=button("Continua",()=>{
        prompt.remove();
        (edited()??fields[0])?.focus();
      },"primary");
      prompt=row(el("strong","grow alert","Modifiche non salvate"),resume,button("Scarta modifiche",dismiss));
      prompt.classList.add("draft-warning");
      prompt.setAttribute("role","alert");
      modal.append(prompt);
    }
    prompt.scrollIntoView({block:"nearest"});
    prompt.querySelector("button").focus();
  };
}
export function dialog(title, ...children) {
  const modal=byId("modal");
  modal.className="";
  modal.onkeydown=null;
  modal.oncancel=null;
  modal.onclose=null;
  const heading=el("h2","grow",title);
  heading.id="modal-heading";
  modal.replaceChildren(row(heading,tool("close","Chiudi finestra",()=>{
    if (modal.dispatchEvent(new Event("cancel",{cancelable:true}))) modal.close();
  })),...children.filter(item=>item!=null && item!==false));
  if (!modal.open) modal.showModal();
  if (modal.querySelector("textarea:not([readonly])")) guardDraft(modal);
  modal.scrollTop=0;
  return modal;
}
export const dismiss = ()=>byId("modal").close();
// The browser uses one native dialog for every level. Esc and the title
// bar go back one level so that an underlying draft stays alive.
export function subdialog(back,title,...children) {
  const modal=dialog(title,...children);
  modal.oncancel=event=>{event.preventDefault();run(back)();};
  return modal;
}
export function download(filename,text) {
  const href=URL.createObjectURL(new Blob([text],{type:"application/octet-stream"}));
  const link=el("a");
  link.href=href;
  link.download=filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
