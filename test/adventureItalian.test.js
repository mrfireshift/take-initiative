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

test("EN → IT · nei volumi un tiro riuscito dimezza i danni una volta sola",async()=>{
  const model={translate:s=>s.replaceAll("half as much damage","metà della metà dei danni")};
  const text="22 (4d10) on a failed save, or half as much damage on a successful one.";
  assert.equal(await translateUnit(text,preferences,[],model),
    "22 (4d10) se fallisce il tiro salvezza, o la metà dei danni se lo supera.");
  assert.equal(local("B3 | 2d8 on a failure and half as much damage on a success"),
    "B3 | 2d8 in caso di fallimento e la metà dei danni in caso di successo");
  assert.equal(local("on a failed saving throw or half damage on a success"),
    "se fallisce il tiro salvezza, o la metà dei danni se lo supera");
  assert.equal(local("on a failure or half as much on a success"),
    "in caso di fallimento o la metà in caso di successo");
  assert.equal(local("half as much as last winter, half damage reduction, on a successful hunt"),
    "half as much as last winter, half damage reduction, on a successful hunt");
  assert.equal(local("On a failure, roll again."),"In caso di fallimento, roll again.");
  const plain=protect(text,[],{},preferences);
  assert.equal(plain.restore(plain.input),text,"l’impronta delle traduzioni singole resta compatibile");
});

test("EN → IT · arnesi e oggetti solo in contesto, precedenza al glossario del GM",async()=>{
  assert.equal(local("a DC 18 Dexterity (Thieves’ Tools) check"),"una prova di Destrezza (arnesi da scasso) con CD 18");
  assert.equal(local("DC 14 Dexterity (thieves' tools) check"),"Prova di Destrezza (arnesi da scasso) con CD 14");
  assert.equal(local("DC 14 Dexterity (Navigator’s Tools) check"),"DC 14 Dexterity (Navigator’s Tools) check");
  assert.equal(local("4 crossbow bolts, 3 Hit Dice, 1 Hit Die"),"4 quadrelli per balestra, 3 Dadi Vita, 1 Dado Vita");
  assert.equal(local("The chest contains 16 sp. An iron chest."),"Il forziere contiene 16 ma. Un forziere di ferro.");
  assert.equal(local("a wooden chest, a treasure chest, a locked chest, a wooden trunk"),
    "un forziere di legno, un forziere del tesoro, un forziere chiuso a chiave, un baule di legno");
  assert.equal(local("his chest, her chest, iron chestplate, bat, trunk, bolts, hit a die, the chest contains two lungs"),
    "his chest, her chest, iron chestplate, bat, trunk, bolts, hit a die, the chest contains two lungs");
  const model={translate:s=>s};
  assert.equal(await translateUnit("a wooden chest",preferences,[{label:"wooden chest",value:"cofano"}],model),"a cofano");
  assert.equal(await translateUnit("a DC 14 Dexterity (Thieves’ Tools) check",preferences,
    [{label:"Thieves’ Tools",value:"Grimaldelli"}],model),"a DC 14 Dexterity (Grimaldelli) check");
  assert.equal(await translateUnit("a wooden chest",{...preferences,to:"fr"},[],model),"a wooden chest");
});
