// Private sources are *data*. Never load their links, invoke an HTML parser, evaluate
// directives or use the resulting strings as markup. The original stays byte-for-byte separate.
import { fiveToolsPlainText } from "../fiveToolsMonsterCore.js";
import { noteHints } from "./readerHints.js";
import { parsePlot, plotFragments } from "./plot.js";

export const MAX_SOURCE = 8 * 1024 * 1024;
export const fold = value => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export const roomCode = title => /^([a-z]{1,4}\d{1,4}[a-z]?)\b/i.exec(title)?.[1].toUpperCase() ?? "";
export const codesIn = text => [...new Set(text.match(/\b[a-z]{1,4}\d{1,4}[a-z]?\b/gi)?.map(s => s.toUpperCase()))];

// Never dereference a document URI. Treat note links as title hints. The
// destination must be unambiguous in the local library to become a jump.
const WIKI=/\[\[([^\]\n]{1,500})\]\]/g;
function noteLink(value) {
  const [target,alias]=value.split("|");
  const hash=target.lastIndexOf("#");
  const title=target.slice(hash+1).trim();
  return {title,label:alias?.trim() || title,local:hash===0,volume:hash>0?target.slice(0,hash).trim():""};
}

function plain(value) {
  return String(value ?? "")
    .replace(/<(?:br|hr|\/p|\/tr|\/li|\/h\d)\b[^>]{0,512}>/gi, "\n")
    .replace(/<\/t[dh]>/gi, "  ").replace(/<\/?[a-z!][^>]{0,2048}>/gi, "")
    .replace(WIKI, (_,s)=>noteLink(s).label)
    .replace(/!?\[([^\]\n]{1,500})\]\([^)\n]{1,2048}\)/g, "$1")
    .replace(/^\* +/gm, "• ")
    .replace(/(?<![\p{L}\d*])(\*{1,3})(?!\s)([^*\n]{1,2000})(?<!\s)\1(?!\*)/gu,"$2")
    .replace(/(?<![\p{L}\d_])(_{1,3})(?!\s)([^_\n]{1,2000})(?<!\s)\1(?![\p{L}\d_])/gu,"$2")
    .replace(/&(amp|quot|apos|nbsp|lt|gt|#39);/g, (_, k) => ({amp:"&", quot:'"', apos:"'", nbsp:" ", lt:"<", gt:">", "#39":"'"})[k])
    .split("\n").map(line=>line.trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function classify(text) {
  if (/^(?:secret|segreto|segreti|gm only|solo (?:dm|gm)|trappola|trap)\b/i.test(text)) return "secret";
  if (/^(?:read aloud|da leggere|leggi|boxed text)\s*[:.]/i.test(text)) return "read";
  if (/^(?:encounter|combat|incontro|scontro|combattimento)\b/i.test(text)) return "combat";
  return "story";
}

const cells = row => row.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());

// Recognise one enemy row at a time, only with a real party-size header and integer cells.
// Never turn dice, ranges or reinforcements into unconditional quantities.
function groupsOf(lines) {
  let sizes = [];
  const groups = [];
  for (const line of lines) {
    if (!line.startsWith("|")) { sizes = []; continue; }
    const [name, ...values] = cells(line);
    if (values.length && values.every(v => /^\d{1,2}\s*(?:players?|pg|giocatori|personaggi)\b/i.test(v))) {
      sizes = values.map(v => parseInt(v));
      continue;
    }
    if (!sizes.length || values.length !== sizes.length || !/\p{L}/u.test(name)) continue;
    const counts = {};
    values.forEach((v, i) => { if (/^\d{1,2}$/.test(v)) counts[sizes[i]] = Number(v); });
    if (Object.keys(counts).length) groups.push({name, counts});
  }
  return groups;
}

function collector(positions) {
  const result = [];
  let current, path = [], count = 0;
  function section(title, depth, extra) {
    if (result.length >= 10000) throw Error("Troppe sezioni. Dividi la fonte in volumi.");
    const label = plain(title).slice(0, 400) || "Senza titolo";
    while (path.length && path.at(-1).depth >= depth) path.pop();
    current = {title:label, depth, trail:path.map(p => p.title), code:roomCode(label), ...extra, blocks:[]};
    path.push(current);
    result.push(current);
    positions?.push([]);
  }
  function block(raw, kind, extra = {}, supplemental = false) {
    const text = plain(raw);
    if (!text) return;
    if (++count > 55000 || text.length > 200000) throw Error("Troppo testo in un blocco o nel documento.");
    if (!current) section("Introduzione", 1, {line:1});
    if (!supplemental) positions?.at(-1).push(current.blocks.length);
    const links=String(raw).includes("[[")?[...String(raw).matchAll(WIKI)].map(m=>noteLink(m[1])).filter(l=>l.title && l.label):[];
    current.blocks.push({text, kind:kind || classify(text), ...extra,...(links.length?{links}:{})});
    return true;
  }
  return {section, block, result};
}

// Single pass, even with repeated unclosed tags. Keep physical line numbers.
function inert(source) {
  const tags=/<(\/?)(script|style|iframe)\b[^>]{0,2048}>/gi;
  const parts=[];
  let open="",start=0;
  for (const match of source.matchAll(tags)) {
    const tag=match[2].toLowerCase();
    if (!open && !match[1]) {
      parts.push(source.slice(start,match.index));
      start=match.index;
      open=tag;
    } else if (open===tag && match[1]) {
      const end=match.index+match[0].length;
      parts.push(source.slice(start,end).replace(/[^\r\n]/g,""));
      start=end;
      open="";
    }
  }
  if (!open) parts.push(source.slice(start));
  return parts.join("");
}

// Collapse whitespace *inside* the cells, never between prose paragraphs.
// Keeping one physical row per line lets the reader align ability scores
// without evaluating any HTML or reconstructing a DOM from the document.
function tableLines(raw) {
  return raw.replace(/<tr\b[^>]{0,512}>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi,(original,body)=>{
    const values=body.split(/<t[dh]\b[^>]{0,512}>/i).slice(1);
    if (!values.length) return original;
    return "| "+values.map(s=>s.replace(/<\/t[dh]>/gi,"").replace(/\s+/g," ").trim()).join(" | ")+" |\n";
  });
}

function markdown(source, out, legacy) {
  const lines = inert(source).split(/\r\n?|\n/);
  let i = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.indexOf("---", 1);
    if (end > 0 && end < 100) i = end + 1;
  }
  const heading = /^(#{1,6})\s+(.+)/;
  const room = /^([a-z]{1,4}\d{1,4}[a-z]?)[.:)\-]\s+[^\n]{1,100}$/i;
  const special = /^<div\b|^<span[^>]{0,80}\bcitation\b|^>|^#{1,6}\s/i;
  const callouts = {__proto__:null,combat:"combat", encounter:"combat", danger:"secret", secret:"secret", gm:"secret",
    readaloud:"read", read:"read", quote:"read", profile:"profile", lore:"lore", statblock:"stats"};
  while (i < lines.length) {
    const line = i + 1;
    const first = lines[i++].trim();
    if (!first || /^[-_*]{3,}$/.test(first)) continue;
    const match = heading.exec(first);
    if (match || room.test(first)) {
      out.section(match?.[2] ?? first, match?.[1].length ?? 2, {line});
      continue;
    }
    const part = [first];
    let kind;
    if (first.startsWith(">")) {
      while (i < lines.length && lines[i].trim().startsWith(">")) part.push(lines[i++].trim());
      const quoted = part.map(s => s.replace(/^>\s?/, "").replace(/^#{1,6}\s+/, ""));
      if (!legacy) for (let n=1;n<quoted.length;n++) {
        quoted[n]=quoted[n].replace(/^(?:>\s*)+\[![\w-]+\][+-]?\s*/,"• ").replace(/^(?:>\s*)+/,"");
      }
      const mark = /^\[!([\w-]+)\][+-]?\s*/i.exec(quoted[0]);
      kind = mark ? callouts[mark[1].toLowerCase()] ?? "aside" : "quote";
      if (mark) quoted[0] = quoted[0].slice(mark[0].length);
      const groups = kind === "combat" || kind==="quote" ? groupsOf(quoted.map(plain)) : [];
      if (groups.length) kind="combat";
      const note=mark && noteHints(quoted,kind,plain);
      out.block(quoted.join("\n"), kind, {line, ...(groups.length ? {groups} : {}),...(note?{note}:{})});
      continue;
    }
    if (/^<div\b/i.test(first)) {
      kind = /\bdescription\b/i.test(first) ? "read" : /\bstatblock\b/i.test(first) ? "stats" : "aside";
      let depth = 0;
      do {
        const last = part.at(-1);
        depth += (last.match(/<div\b/gi)?.length ?? 0) - (last.match(/<\/div>/gi)?.length ?? 0);
        if (depth <= 0 || i >= lines.length || heading.test(lines[i])) break;
        // A missing closing tag must not absorb a GM callout or the
        // paragraph between two read-aloud boxes into the speaker view.
        if (!legacy && kind==="read" && depth===1 &&
          (/^\s*(?:>|<div\b[^>]{0,160}\b(?:description|statblock|sidebar)\b|<span\b[^>]{0,80}\bcitation\b)/i.test(lines[i]) ||
           !last && lines[i].trim() && !/^\s*<(?:\/div\b|p\b|br\b)/i.test(lines[i]))) break;
        part.push(lines[i++].trim());
      } while (true);
      if (kind==="read" && depth>0 && (legacy || !/<\/p>\s*$/i.test(part.join("\n").trim()))) kind="aside";
    } else {
      if (/^<span[^>]{0,80}\bcitation\b/i.test(first) && /<\/span>\s*$/i.test(first)) kind = "reference";
      while (!kind && i < lines.length && lines[i].trim() && !special.test(lines[i].trim()) && !room.test(lines[i].trim())) {
        part.push(lines[i++].trim());
      }
    }
    const groups=!kind && part.some(s=>s.startsWith("|"))?groupsOf(part.map(plain)):[];
    const raw=part.join("\n");
    const value=legacy?raw:tableLines(raw).replace(/&#(?:95|x5f);/gi,"_");
    const figure=!legacy && /^!\[\[[^\]\n]+\.(?:jpe?g|webp|png|gif|svg)(?:\|[^\]]*)?\]\]/i.test(raw);
    out.block(value, groups.length?"combat":figure?"figure":kind, {line,...(groups.length?{groups}:{})});
  }
}

function rich(raw) {
  const refs = [], creatures = [], spells = [];
  let value = String(raw);
  for (let i = 0; i < 6 && value.includes("{@"); i++) {
    value = value.replace(/\{@(\w+)(?: ([^{}]+))?\}/g, (token, tag, fields) => {
      if (!fields && tag!=="h" && tag!=="recharge") return token;
      const [name, book, display, cardLabel] = (fields ?? "").split("|");
      // Book links and cards store a chapter or deck source in the third
      // field. Only a card's fourth field can override its printed name.
      if (tag === "area" || tag === "adventure" || tag === "book") {
        if (book && tag === "area") refs.push({label:name, to:book});
        return name;
      }
      if (tag === "card") return cardLabel || name;
      if (tag === "creature") creatures.push({name, book:book || "", label:display || name});
      if (tag === "dc") return "CD " + name;
      if (tag === "dice" || tag === "damage") return book || name;
      const label=fiveToolsPlainText(token);
      if(tag==="spell" && name.trim() && name.length<=140 && (!book || book.length<=60) && label.length<=160)
        spells.push({name,book:book || "",label});
      return tag==="h" ? label+" " : label;
    });
  }
  return {value, refs, creatures, spells};
}

function structured(source, out, legacy) {
  let json;
  try { json = JSON.parse(source); } catch { throw Error("JSON non valido. Scegli un file di avventura."); }
  const data = json?.adventureData?.[0]?.data ?? json?.data ?? json?.sections;
  if (!Array.isArray(data) || json?.adventureData?.length > 1) throw Error("Attesa una singola avventura con data, adventureData o sections.");
  const parts = value => Array.isArray(value) ? value : value == null ? [] : [value];
  const inline = (value, depth = 0) => {
    if (depth > 20 || value == null) return "";
    if (typeof value !== "object") return String(value);
    if (Array.isArray(value)) return value.map(v => inline(v, depth+1)).join(" ");
    return inline(value.entry ?? value.roll?.exact ?? value.entries ?? value.name, depth+1);
  };
  function visit(node, depth, room = false, style, page, pointer, supplemental=false, continued=false) {
    if (depth > 24) throw Error("Documento troppo annidato.");
    if (typeof node === "string" || typeof node === "number") {
      const {value, refs, creatures, spells} = rich(node);
      return out.block(value, style, {refs, creatures, page,...(spells.length?{spells}:{}),
        ...(continued?{continued:true}:{})}, supplemental);
    }
    if (!node || typeof node !== "object") return;
    const {type, id} = node;
    const title = rich(node.name ?? node.title ?? "").value;
    const number = Number.isSafeInteger(node.page) ? node.page : page;
    const native = typeof id === "string" ? id.slice(0, 100) : "";
    const isRoom = !!roomCode(title);
    if (type === "image" || type === "gallery") {
      if (title) out.block(title, "figure", {page:number}, supplemental);
      if (!legacy && type==="gallery") for (const image of parts(node.images)) {
        const label=rich(image?.title ?? image?.name ?? "").value;
        if (label) out.block(label,"figure",{page:Number.isSafeInteger(image.page)?image.page:number},true);
      }
      return;
    }
    if (type === "table") {
      const rows = [node.colLabels, ...parts(node.rows)].filter(Array.isArray);
      visit([node.caption, ...rows.map(r => r.map(v => inline(v)).join(" | "))].filter(Boolean).join("\n"), depth+1, room, "table", number, pointer, supplemental);
      return;
    }
    const separate = !supplemental && title && (depth === 1 || type === "section" || isRoom || (!room && (type === "entries" || node.title && !type)));
    // A companion collection can explicitly identify its source document.
    // Plain headings, similarly named monsters or another edition never bind.
    const ref=!legacy && ["creature","item","background"].includes(node.tag) &&
      typeof node.source==="string" && /^[\w-]{1,60}$/.test(node.source) ?
      {tag:node.tag,source:node.source}:null;
    if (separate) {
      const digest=json.sourceDocument;
      const target=ref && depth===1 && typeof digest==="string" && /^[a-f0-9]{64}$/.test(digest);
      out.section(title,depth,{native,page:number,pointer,...(target?{cardFor:{digest,...ref}}:{})});
    }
    else if (title && !legacy && type==="statblock") {
      const creatures=node.tag==="creature" ? [{name:title,book:String(node.source??""),label:title}] : [];
      out.block(title,"stats",{native,page:number,creatures,...(ref?{statRef:ref}:{})},supplemental);
    } else if (title) out.block(title, "heading", {native, page:number}, supplemental);
    const kind = ({__proto__:null,insetReadaloud:"read", inset:"aside", quote:"quote", list:"list", secret:"secret",
      read:"read", combat:"combat", statblock:"stats"})[type] || style;
    // Keep each line addressable. Only consecutive printed strings in the same
    // explicit box share a label. A blank, nested object or new box breaks it.
    const box=["insetReadaloud","read","inset","quote"].includes(type);
    let previous=false;
    for (const [i,child] of parts(node.entries ?? node.items ?? node.entry ?? node.text ?? node.blocks).entries()) {
      const line=box && typeof child==="string";
      const printed=visit(child,depth+1,room || isRoom,kind,number,[...pointer,i],supplemental,line && previous);
      previous=line && printed;
    }
    // Wrappers group inline material and have no independent outline or
    // pointer. Preserve the order, including intervening GM instructions.
    if (!legacy && type==="wrapper") for (const child of parts(node.wrappeds)) {
      visit(child,depth+1,room,kind,number,pointer,true);
    }
    if (!legacy && type==="quote" && node.by) {
      visit("— "+inline(node.by),depth+1,room,"reference",number,pointer,true);
    }
  }
  for (const [i,entry] of data.entries()) visit(entry, 1,false,undefined,undefined,[i]);
}

export function sourceFragment(text,section,next) {
  if(section.plot)return JSON.stringify(plotFragments(JSON.parse(text.replace(/^\uFEFF/,"")))(section),null,2);
  if (!section.pointer) {
    const start=(section.line??1)-1;
    const lines=text.split(/\r\n?|\n/);
    return lines.slice(start,next?.line?next.line-1:undefined).join("\n");
  }
  const json=JSON.parse(text.replace(/^\uFEFF/,""));
  return JSON.stringify(jsonSection(json,section),null,2);
}

function jsonSection(json,section) {
  let node=json.adventureData?.[0]?.data ?? json.data ?? json.sections;
  for (const [level,index] of section.pointer.entries()) {
    if (level) node=node.entries ?? node.items ?? node.entry ?? node.text ?? node.blocks;
    node=Array.isArray(node)?node[index]:node;
  }
  return node;
}

// Read each document once per edition comparison. Inert tags, unparsed
// properties and reference destinations matter even if a reader hides them.
export function fragments(text,format) {
  if (format==="pdf") return ()=>null;
  const body=text.replace(/^\uFEFF/,"");
  if(format==="canvas"){
    const raw=plotFragments(JSON.parse(body));
    return row=>JSON.stringify(raw(row));
  }
  if (format==="json") {
    const root=JSON.parse(body);
    return row=>row.pointer ? JSON.stringify(jsonSection(root,row)) : null;
  }
  const lines=body.split(/\r\n?|\n/);
  return (row,next)=>{
    if (!row.line) return null;
    let end=next?.line?next.line-1:lines.length;
    while (end>=row.line && lines[end-1]==="") end--;
    return lines.slice(row.line-1,end).join("\n");
  };
}

export function parseAdventure(text, format, {positions,legacy=false}={}) {
  if (!["json", "md", "txt", "markdown", "canvas"].includes(format) || typeof text !== "string" || text.includes("\0")) {
    throw Error("Scegli un file Markdown, testo UTF-8, JSON di avventura o Canvas di testo.");
  }
  if (new TextEncoder().encode(text).length > MAX_SOURCE) throw Error("Limite di 8 MiB per documento.");
  const out = collector(positions);
  const body = text.replace(/^\uFEFF/, "");
  if (format === "json") structured(body, out, legacy);
  else if (format === "canvas") parsePlot(body,out,inert,plain);
  else markdown(body, out, legacy);
  if (!out.result.length) throw Error("Non ho trovato testo leggibile.");
  return out.result;
}
