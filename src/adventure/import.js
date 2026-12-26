// Private sources are *data*. Never load their links, invoke an HTML parser, evaluate
// directives or use the resulting strings as markup. The original stays byte-for-byte separate.
export const MAX_SOURCE = 8 * 1024 * 1024;
export const fold = value => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export const roomCode = title => /^([a-z]{1,4}\d{1,4}[a-z]?)\b/i.exec(title)?.[1].toUpperCase() ?? "";
export const codesIn = text => [...new Set(text.match(/\b[a-z]{1,4}\d{1,4}[a-z]?\b/gi)?.map(s => s.toUpperCase()))];

function plain(value) {
  return String(value ?? "")
    .replace(/<(?:br|hr|\/p|\/tr|\/li|\/h\d)\b[^>]{0,512}>/gi, "\n")
    .replace(/<\/t[dh]>/gi, "  ").replace(/<\/?[a-z!][^>]{0,2048}>/gi, "")
    .replace(/\[\[([^\]\n]{1,500})\]\]/g, (_, s) => s.split("|").at(-1))
    .replace(/!?\[([^\]\n]{1,500})\]\([^)\n]{1,2048}\)/g, "$1")
    .replace(/\*{1,3}([^*\n]{1,1000})\*{1,3}/g, "$1")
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

function collector() {
  const result = [];
  let current, path = [], count = 0;
  function section(title, depth, extra) {
    if (result.length >= 10000) throw Error("Troppe sezioni. Dividi la fonte in volumi.");
    const label = plain(title).slice(0, 400) || "Senza titolo";
    while (path.length && path.at(-1).depth >= depth) path.pop();
    current = {title:label, depth, trail:path.map(p => p.title), code:roomCode(label), ...extra, blocks:[]};
    path.push(current);
    result.push(current);
  }
  function block(raw, kind, extra = {}) {
    const text = plain(raw);
    if (!text) return;
    if (++count > 55000 || text.length > 200000) throw Error("Troppo testo in un blocco o nel documento.");
    if (!current) section("Introduzione", 1, {line:1});
    current.blocks.push({text, kind:kind || classify(text), ...extra});
  }
  return {section, block, result};
}

function markdown(source, out) {
  // Preserve the line numbers of excluded content. Inline tags become inert text too.
  const lines = source.replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    s => s.replace(/[^\n]/g, "")).split(/\r\n?|\n|\r/);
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
      const mark = /^\[!([\w-]+)\][+-]?\s*/i.exec(quoted[0]);
      kind = mark ? callouts[mark[1].toLowerCase()] ?? "aside" : "quote";
      if (mark) quoted[0] = quoted[0].slice(mark[0].length);
      const groups = kind === "combat" ? groupsOf(quoted.map(plain)) : [];
      out.block(quoted.join("\n"), kind, {line, ...(groups.length ? {groups} : {})});
      continue;
    }
    if (/^<div\b/i.test(first)) {
      kind = /\bdescription\b/i.test(first) ? "read" : /\bstatblock\b/i.test(first) ? "stats" : "aside";
      let depth = 0;
      do {
        const last = part.at(-1);
        depth += (last.match(/<div\b/gi)?.length ?? 0) - (last.match(/<\/div>/gi)?.length ?? 0);
        if (depth <= 0 || i >= lines.length || heading.test(lines[i])) break;
        part.push(lines[i++].trim());
      } while (true);
    } else {
      if (/^<span[^>]{0,80}\bcitation\b/i.test(first) && /<\/span>\s*$/i.test(first)) kind = "reference";
      while (!kind && i < lines.length && lines[i].trim() && !special.test(lines[i].trim()) && !room.test(lines[i].trim())) {
        part.push(lines[i++].trim());
      }
    }
    out.block(part.join("\n"), kind, {line});
  }
}

function rich(raw) {
  const refs = [], creatures = [];
  let value = String(raw);
  for (let i = 0; i < 6 && value.includes("{@"); i++) {
    value = value.replace(/\{@(\w+) ([^{}]+)\}/g, (_, tag, fields) => {
      const [name, book, display] = fields.split("|");
      if (tag === "area" || tag === "adventure") {
        if (book && tag === "area") refs.push({label:name, to:book});
        return name;
      }
      if (tag === "creature") creatures.push({name, book:book || "", label:display || name});
      if (tag === "dc") return "CD " + name;
      if (tag === "dice" || tag === "damage" || tag === "chance") return book || name;
      return display || name;
    });
  }
  return {value, refs, creatures};
}

function structured(source, out) {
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
  function visit(node, depth, room = false, style, page) {
    if (depth > 24) throw Error("Documento troppo annidato.");
    if (typeof node === "string" || typeof node === "number") {
      const {value, refs, creatures} = rich(node);
      out.block(value, style, {refs, creatures, page});
      return;
    }
    if (!node || typeof node !== "object") return;
    const {type, id} = node;
    const title = rich(node.name ?? node.title ?? "").value;
    const number = Number.isSafeInteger(node.page) ? node.page : page;
    const native = typeof id === "string" ? id.slice(0, 100) : "";
    const isRoom = !!roomCode(title);
    if (type === "image" || type === "gallery") {
      if (title) out.block(title, "figure", {page:number});
      return;
    }
    if (type === "table") {
      const rows = [node.colLabels, ...parts(node.rows)].filter(Array.isArray);
      visit([node.caption, ...rows.map(r => r.map(v => inline(v)).join(" | "))].filter(Boolean).join("\n"), depth+1, room, "table", number);
      return;
    }
    const separate = title && (depth === 1 || type === "section" || isRoom || (!room && (type === "entries" || node.title && !type)));
    if (separate) out.section(title, depth, {native, page:number});
    else if (title) out.block(title, "heading", {native, page:number});
    const kind = ({__proto__:null,insetReadaloud:"read", inset:"aside", quote:"quote", list:"list", secret:"secret",
      read:"read", combat:"combat", statblock:"stats"})[type] || style;
    for (const child of parts(node.entries ?? node.items ?? node.entry ?? node.text ?? node.blocks)) {
      visit(child, depth + 1, room || isRoom, kind, number);
    }
  }
  for (const entry of data) visit(entry, 1);
}

export function parseAdventure(text, format) {
  if (!["json", "md", "txt", "markdown"].includes(format) || typeof text !== "string" || text.includes("\0")) {
    throw Error("Scegli un file Markdown, testo UTF-8 o JSON di avventura.");
  }
  if (new TextEncoder().encode(text).length > MAX_SOURCE) throw Error("Limite di 8 MiB per documento.");
  const out = collector();
  const body = text.replace(/^\uFEFF/, "");
  if (format === "json") structured(body, out);
  else markdown(body, out);
  if (!out.result.length) throw Error("Non ho trovato testo leggibile.");
  return out.result;
}
