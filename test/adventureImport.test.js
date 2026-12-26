import test from "node:test";
import assert from "node:assert/strict";
import { parseAdventure, roomCode, fold, sourceFragment } from "../src/adventure/import.js";

test("originale · rimandi Obsidian, liste, uso degli asterischi, nessuna direttiva attiva",()=>{
  const raw=["# A1. Visita", "* **Arco** e _freccia_ di foo_bar_c. 2*3*4.",
    "[[#Faro]] e [[Quaderno#Cripta|sotto]].","<script>riga", "altro</script>","## Faro","**Resta**"].join("\r\n");
  const [a,b]=parseAdventure(raw,"md");
  assert.equal(a.blocks[0].text,"• Arco e freccia di foo_bar_c. 2*3*4.\nFaro e sotto.");
  assert.deepEqual(a.blocks[0].links.map(l=>[l.title,l.label,l.volume,l.local]),[["Faro","Faro","",true],["Cripta","sotto","Quaderno",false]]);
  assert.equal(b.line,6);
  const original=sourceFragment(raw,a,b);
  assert.match(original,/\*\*Arco\*\*/);
  assert.match(original,/<script>riga/);
  assert.doesNotMatch(original,/## Faro/);
  assert.equal(sourceFragment(raw,b),"## Faro\n**Resta**");
  assert.equal(parseAdventure("# Torre\nUna visita.\n\n"+"<script>".repeat(10000)+"segreto","md")[0].blocks.length,1);
});

test("le normali tabelle per numero di PG propongono solo numeri certi",()=>{
  const [a]=parseAdventure("| Modello |3 PG| 4 PG |\n|--|--|--|\n| **Ape** | 2 | 4 |\n| Api | 1d6 | 3-5 |","md");
  assert.equal(a.blocks[0].kind,"combat");
  assert.deepEqual(a.blocks[0].groups,[{name:"Ape",counts:{3:2,4:4}}]);
});

test("la sezione strutturata di origine si individua anche senza ID nativo",()=>{
  const nested={name:"A1. Porta",entries:["{@dc 12}"]};
  const raw=JSON.stringify({sections:[{title:"Città",items:[nested,{name:"A1. Porta",entries:["Un'altra."]}]}]});
  const [,a,b]=parseAdventure(raw,"json");
  assert.deepEqual(JSON.parse(sourceFragment(raw,a)),nested);
  assert.notDeepEqual(JSON.parse(sourceFragment(raw,b)),nested);
});

test("un riquadro continua solo tra righe dirette dello stesso contenitore, senza cambiare gli indici",()=>{
  const section={title:"B7. Marea",entries:[
    {type:"insetReadaloud",entries:["Vento","Acqua","Luna"]},
    {type:"read",entries:["Onda","<br>","Schiuma",{type:"secret",entries:["Il segnale"]},"Luce","Faro"]},
    {type:"inset",entries:["Prima","Poi"]},{type:"inset",entries:["Ancora"]},
    {type:"quote",entries:["Una voce","Un canto"],by:"Nocchiere"},
    "Alba","Tramonto",
  ]};
  const raw=JSON.stringify({sections:[section]});
  const positions=[];
  const [row]=parseAdventure(raw,"json",{positions});
  assert.deepEqual(row.blocks.filter(b=>b.continued).map(b=>b.text),["Acqua","Luna","Faro","Poi","Un canto"]);
  assert.deepEqual(row.blocks.map(b=>b.text),["Vento","Acqua","Luna","Onda","Schiuma","Il segnale","Luce","Faro",
    "Prima","Poi","Ancora","Una voce","Un canto","— Nocchiere","Alba","Tramonto"]);
  assert.deepEqual(positions,[[0,1,2,3,4,5,6,7,8,9,10,11,12,14,15]]);
  assert.deepEqual(JSON.parse(sourceFragment(raw,row)),section);
});

test("fonte strutturata, ordine, riquadri, riferimenti e origini", () => {
  const chapters = [{ type:"section", name:"La torre", id:"chapter", page:22, entries:[
    "Introduzione",
    { type:"entries", id:"first", name:"B12a. Cortile", page:23, entries:[
      {type:"insetReadaloud", entries:["Vento."]},
      "Due {@creature Scout|HB|esploratori}. {@area B13|next|x} {@dc 13}",
      {type:"entries", name:"Tesoro", entries:["Una chiave."]},
    ]},
    { type:"entries", name:"B13. Solaio", id:"next", entries:["Fine."] },
  ]}];
  const rows = parseAdventure(JSON.stringify({adventureData:[{data:chapters}]}), "json");
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[1].trail, ["La torre"]);
  assert.equal(rows[1].page, 23);
  assert.equal(rows[1].code, "B12A");
  const [box, text, treasure] = rows[1].blocks;
  assert.equal(box.kind, "read");
  assert.equal(text.text, "Due esploratori. B13 CD 13");
  assert.deepEqual(text.creatures, [{name:"Scout", book:"HB", label:"esploratori"}]);
  assert.deepEqual(text.refs, [{label:"B13", to:"next"}]);
  assert.match(treasure.text, /Tesoro/);
  assert.equal(rows[2].native, "next");
});

test("riquadri e riferimenti usano le parole stampate, senza indici e codici editoriali", () => {
  const original = {name:"D8. Loggia",entries:[
    {type:"insetReadaloud", entries:[
      "Resta {@quickref Ambiente|LIB|6|1|una foschia}. {@quickref Vento||9}.",
      "Carta {@card Alba|Mazzo rosso|HB} e {@card La Spada|Mazzo rosso|HB|Lama}.",
    ]},
    "Consulta {@book Le Maree|LIB|8|Porti} e {@adventure Nebbia|ISL|3}. {@area B1|nord|x}",
    "{@b Nel {@i porto}} ci sono {@creature Fox|LIB|volpi}.",
  ]};
  const raw=JSON.stringify({data:[original]});
  const [a]=parseAdventure(raw,"json");
  assert.deepEqual(a.blocks.map(b=>b.text),[
    "Resta una foschia. Vento.","Carta Alba e Lama.",
    "Consulta Le Maree e Nebbia. B1","Nel porto ci sono volpi.",
  ]);
  assert.deepEqual(a.blocks.map(b=>b.kind),["read","read","story","story"]);
  assert.deepEqual(a.blocks[2].refs,[{label:"B1",to:"nord"}]);
  assert.deepEqual(a.blocks[3].creatures,[{name:"Fox",book:"LIB",label:"volpi"}]);
  assert.deepEqual(JSON.parse(sourceFragment(raw,a)),original);
});

test("il lettore preserva probabilità, bonus e dadi nella forma leggibile delle schede", () => {
  const raw=JSON.stringify({data:[{name:"Porto",entries:[
    "{@chance 40} oppure {@chance 30|tre su dieci|Tiro}, {@dice 1d8|un dado} e {@damage 2d6}.",
    "{@atk mw} {@hit 3}, {@hit -2}. {@h}{@dc 11}. {@recharge 5}",
  ]}]});
  const [a]=parseAdventure(raw,"json");
  assert.equal(a.blocks[0].text,"40 percent oppure tre su dieci, un dado e 2d6.");
  assert.equal(a.blocks[1].text,"Melee Weapon Attack: +3, -2. Hit: CD 11. (Recharge 5–6)");
});

test("Markdown misto, HTML inerte, scena esplicita, varianti per numero giocatori", () => {
  const rows = parseAdventure([
    "# X1. Visita", "## Nel cortile", '<span class="citation"><em>Scene in Area B12a.</em></span>',
    '<div class="description">', "<p>Una <em>porta</em> &amp; pioggia.</p>", "</div>",
    "Ritorno a B13.", "> [!combat]- **Patto**", "> | |3 Players|4 Players|", "> |-|-|-|", "> |Guard|1|2|",
    "", "### Scala", "> [!secret] Chiave", "> Nascosta", "", "<script>throw 1</script><img src=x onerror=alert(1)>",
  ].join("\r\n"), "md");
  assert.equal(rows.length, 3);
  assert.equal(rows[1].line, 2);
  assert.equal(rows[1].blocks[0].kind, "reference");
  assert.equal(rows[1].blocks[1].kind, "read");
  assert.equal(rows[1].blocks[1].text, "Una porta & pioggia.");
  assert.equal(rows[1].blocks[3].kind, "combat");
  assert.deepEqual(rows[1].blocks[3].groups, [{ name:"Guard", counts:{"3":1,"4":2} }]);
  assert.equal(rows[2].blocks[0].kind, "secret");
  assert.doesNotMatch(JSON.stringify(rows), /throw 1|onerror/);
});

test("titoli omonimi, accentazione, testo libero e limiti", () => {
  assert.equal(fold("CITTÀ"), "citta");
  assert.equal(roomCode("A3b — Camera"), "A3B");
  assert.equal(roomCode("Nel corridoio A3b"), "");
  assert.equal(parseAdventure("Uno\n\nDue", "txt")[0].blocks.length, 2);
  assert.equal(parseAdventure("# A\n# A", "md").length, 2);
  assert.throws(() => parseAdventure('{"__proto__":{}}', "json"));
  assert.throws(() => parseAdventure(" ", "md"));
  assert.throws(() => parseAdventure("<script>bad()</script>", "md"));
  assert.throws(() => parseAdventure("[".repeat(80) + "0" + "]".repeat(80), "json"));
});
