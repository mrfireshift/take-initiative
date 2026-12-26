import test from "node:test";
import assert from "node:assert/strict";
import { parseAdventure } from "../src/adventure/import.js";
import { noteLines, playerTable, localizedMembers, tableWarning } from "../src/adventure/readerHints.js";
import { layoutHash } from "../src/adventure/languageVolumes.js";

const divider="> <hr>";
const inspect=body=>parseAdventure("# A1. Al porto\n"+body.join("\n"),"md")[0].blocks[0];
const intro=["> [!info]+ **L’orologio**","> When it stops, read:",">",divider,">","> A muffled bell.",">","> It rings twice.",">"];
const ending=[divider,">","> Secret. The bell is a trap."];
test("riquadro misto · conserva il riferimento, separa il brano e tiene le istruzioni fuori",()=>{
  const b=inspect([...intro,...ending]);
  assert.equal(b.kind,"aside");
  assert.equal(b.text,"L’orologio\nWhen it stops, read:\n\nA muffled bell.\n\nIt rings twice.\n\nSecret. The bell is a trap.");
  const text=b.text.replace("A muffled bell.","Un suono ovattato.").replace("It rings twice.","Due rintocchi.");
  const expected=noteLines(b,text);
  assert.deepEqual(expected?.map(n=>n.kind),["title","prose","excerpt","prose"]);
  assert.equal(expected[2].text,"Un suono ovattato.\n\nDue rintocchi.");
  assert.equal(expected[3].text,"Secret. The bell is a trap.");
  assert.equal(noteLines(b,text.replace("Due rintocchi.\n\n","")),undefined);
  assert.equal(noteLines(b,text.replace("Un suono ovattato.","Un suono.\nSordo.")),undefined);
  assert.equal(layoutHash([{title:"X",blocks:[b]}]),layoutHash([{title:"X",blocks:[{text:b.text}]}]));
});
test("né una linea, né una frase generica, né un segreto bastano a creare un brano",()=>{
  const isQuote=lines=>{
    const b=inspect(lines);
    return !!noteLines(b,b.text)?.some(l=>l.kind==="excerpt");
  };
  assert.equal(isQuote(intro),false);
  assert.equal(isQuote([...intro.slice(0,1),"> A thought:",...intro.slice(2),...ending]),false);
  assert.equal(isQuote(["> [!gm] **Memo**",...intro.slice(1),...ending]),false);
  assert.equal(isQuote([...intro,"> > [!secret] Keep quiet.",...ending]),false);
  assert.equal(isQuote([...intro,"> Secret: no.",...ending]),false);
  assert.equal(isQuote([...intro,"> | T | Y |",...ending]),false);
  assert.equal(isQuote(["> [!info] **Osserva**","> Se guardano, leggi:","> <hr/>","> Un fuoco.","> <hr />"]),true);
  assert.equal(isQuote(["> [!note]","> Read aloud:",divider,"> One bell.",divider,"> GM only."]),true);
});
const fight=["> [!combat] **Camp**","> | | 4 Players | 5 Players |","> |---|---|---|",
  "> | Otter | 1 | 2 |","> | Fox | 0 | 1 |",">","> | Size | Reward |","> | 4 | 4d6 |"];
test("gruppi · nomi tradotti solo come etichette, quantità e bersagli derivati dall’originale",()=>{
  const b=inspect(fight);
  const it=b.text.replace("Otter","Lontra").replace("Fox","Volpe").replaceAll("Players","PG");
  const hint=playerTable(b,it);
  assert.deepEqual(hint?.sizes,[4,5]);
  assert.equal(hint?.header,1);
  assert.equal(hint?.end,5);
  assert.deepEqual([...hint.names],[["Otter","Lontra"],["Fox","Volpe"]]);
  assert.deepEqual(localizedMembers(b,it),hint.names);
  assert.equal(b.groups[0].name,"Otter");
  assert.equal(b.groups[1].counts[4],0);
  assert.equal(playerTable(b,it.replace("1 | 2","2 | 1")),undefined);
  assert.equal(playerTable(b,it.replace("5 PG","6 PG")),undefined);
  assert.equal(playerTable(b,it.replace("5 PG","5 | PG")),undefined);
  assert.equal(playerTable(b,it.replace(" | 2 |"," | ? |")),undefined);
  assert.equal(playerTable(b,it.replace("4 PG","4d6")),undefined);
  assert.equal(playerTable(inspect([...fight,...fight.slice(1)]),it),undefined);
  assert.equal(playerTable(inspect(fight.map(s=>s.replace("4 Players","5 Players")))),undefined);
  assert.equal(playerTable(inspect(fight.map(s=>s.replace("4 Players","21 Players")))),undefined);
  const other=inspect(["> [!combat] **A fork**","> | Wind | Effect |","> | A | B |"]);
  assert.equal(playerTable(other),undefined);
  assert.equal(localizedMembers(other,other.text).size,0);
});

test("una colonna per 0 PG resta leggibile, una riga incompleta o alterata richiede verifica",()=>{
  const full=inspect(fight);
  const partial=inspect(fight.map(s=>s.replace("0 | 1 |","0 1 |")));
  const other=inspect(fight.map(s=>s.replace("4 Players","0 Players")));
  assert.equal(tableWarning(full,full.text),"");
  assert.match(tableWarning(full,full.text.replace("4 Players","5 Players")),/traduzione/);
  assert.match(tableWarning(partial,partial.text),/omettere/);
  assert.match(tableWarning(other,other.text),/0 PG/);
  assert.deepEqual(playerTable(other).sizes,[0,5]);
});
