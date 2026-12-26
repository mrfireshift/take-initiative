import test from "node:test";
import assert from "node:assert/strict";
import { protect,preferences } from "../src/adventure/translationCore.js";
import { translateUnit } from "../src/adventure/volumeJob.js";

const local=text=>{const mask=protect(text,[],{},preferences,true);return mask.restore(mask.input);};

test("EN → IT · CA e PF non sono parole comuni e le colonne indicano il numero di PG",async()=>{
  assert.equal(local("AC 15, 11 HP, CR 1/2, 100 XP"),"CA 15, 11 PF, GS 1/2, 100 PE");
  assert.equal(local("adds +2 to its AC"),"adds +2 to its CA");
  assert.equal(local("AC/DC, HP Lovecraft, AC power, AC12, X1"),"AC/DC, HP Lovecraft, AC power, AC12, X1");
  assert.equal(local("Armor Class 18\nHit Points 16 (3d8 + 3)"),"Classe Armatura 18\nPunti Ferita 16 (3d8 + 3)");
  const mask=protect("AC 17",[{label:"AC",value:"Difesa"}],{},preferences);
  assert.equal(mask.restore(mask.input),"Difesa 17");
  const model={translate:s=>s.replace("Otter","Lontra").replaceAll("Players","Attori")};
  assert.equal(await translateUnit("| | 3 Players | 4 players |\n| Otter | 1 | 2 |",preferences,[],model),
    "| | 3 PG | 4 PG |\n| Lontra | 1 | 2 |");
  assert.equal(await translateUnit("| 5 Players |",preferences,[{label:"Players",value:"giocatori"}],model),"| 5 giocatori |");
});

test("EN → IT · le formule legano la CD alla prova o al tiro e i prezzi alla valuta",()=>{
  assert.equal(local("with a successful DC 12 Strength check"),"superando una prova di Forza con CD 12");
  assert.equal(local("A successful DC 15 Charisma (Deception or Persuasion) check"),
    "Superare una prova di Carisma (Inganno o Persuasione) con CD 15");
  assert.equal(local("a CD 16 Wisdom (Animal Handling) check"),"una prova di Saggezza (Addestrare Animali) con CD 16");
  assert.equal(local("a DC 9 Dexterity saving throw"),"un tiro salvezza su Destrezza con CD 9");
  assert.equal(local("30 gp, 17 cp, 1 ep, 1 sp, 2 pp"),"30 mo, 17 mr, 1 me, 1 ma, 2 mp");
  assert.equal(local("DC 16 Strength (New talent) check"),"DC 16 Strength (New talent) check");
  assert.equal(local("B7, 2d8 + 4, 5 feet, DC 16"),"B7, 2d8 + 4, 5 piedi, DC 16");
  assert.equal(local("Dare, a DC 12 Constitution saving throw."),"Dare, un tiro salvezza su Costituzione con CD 12.");
});

test("rispetta termini specifici del GM e non cambia i testi per altre lingue",async()=>{
  const text="a DC 10 Intelligence (Investigation) check";
  const mask=protect(text,[{label:"Investigation",value:"Ricerca"}],{},preferences,true);
  assert.equal(mask.restore(mask.input),"a DC 10 Intelligence (Ricerca) check");
  const french=protect(text,[],{},{...preferences,to:"fr"},true);
  assert.equal(french.restore(french.input),text);
  const model={translate:s=>s.replace(/Roll/g,"Rotolo").replace("Wind","Vento")};
  assert.equal(await translateUnit("Roll | Wind\n2d6 + 4 | 2 gp",preferences,[],model),"Tiro | Vento\n2d6 + 4 | 2 mo");
  assert.equal(await translateUnit("Roll | Wind",preferences,[{label:"Roll",value:"Lancio"}],model),"Lancio | Vento");
  assert.equal(await translateUnit("Roll",preferences,[],model),"Rotolo");
});
