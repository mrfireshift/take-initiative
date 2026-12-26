import test from "node:test";
import assert from "node:assert/strict";
import {statName,statLead,tableLines} from "../src/adventure/readerStats.js";

test("la variante si distingue da chiusa e una riga di statistiche non diventa il nome",()=>{
  const text="Glass sentinel\n\nArmor Class 18\n\nHit Points 42";
  const block={text,kind:"stats"};
  assert.equal(statName(block,"Sentinella di vetro\n\nClasse Armatura 18"),"Sentinella di vetro");
  assert.equal(statName(block,"Classe Armatura 18\nPunti Ferita 42"),"");
  assert.equal(statName({...block,statRef:{}},text),"");
  assert.equal(statName({kind:"stats",text:"A long note."},"Una nota."),"");
  assert.equal(statLead("Bonus Actions").heading,true);
  assert.equal(statLead("Azioni leggendarie").heading,true);
  assert.equal(statLead("Light Ray. The guard attacks.").label,"Light Ray.");
  assert.equal(statLead("Classe Armatura · 18").label,"Classe Armatura");
  assert.equal(statLead("Velocità 40 piedi").label,"Velocità");
  assert.deepEqual(statLead("Without a special label"),{});
});

test("l’intestazione e i modificatori rimangono nella stessa tabella anche con spazi verticali",()=>{
  const text="Guard\n\n| STR | INT |\n\n    \n| 12 (+1) | 9 (-1) |\n\nActions\nStrike.";
  assert.deepEqual(tableLines(text,true),["Guard","","| STR | INT |","| 12 (+1) | 9 (-1) |","Actions","Strike."]);
  assert.deepEqual(tableLines(text,false),text.split("\n"));
  assert.equal(tableLines(text,true).filter(s=>s.trim()).join("\n"),text.split("\n").filter(s=>s.trim()).join("\n"));
});
