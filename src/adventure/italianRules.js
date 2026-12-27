// Narrow bilingual patterns. Only bind an ability to a number when the
// source uses the complete rules expression. Unknown skills go to the
// normal translator. A GM glossary term always wins.
import { fold } from "./import.js";

const abilities={strength:"Forza",dexterity:"Destrezza",constitution:"Costituzione",intelligence:"Intelligenza",wisdom:"Saggezza",charisma:"Carisma"};
const skills=new Map([
  ["acrobatics","Acrobazia"],["animal handling","Addestrare Animali"],["arcana","Arcano"],["athletics","Atletica"],
  ["deception","Inganno"],["history","Storia"],["insight","Intuizione"],["intimidation","Intimidire"],
  ["investigation","Indagare"],["medicine","Medicina"],["nature","Natura"],["perception","Percezione"],
  ["performance","Intrattenere"],["persuasion","Persuasione"],["religion","Religione"],["sleight of hand","Rapidità di Mano"],
  ["stealth","Furtività"],["survival","Sopravvivenza"],
]);
const headings=new Map([["roll","Tiro"],["result","Risultato"],["encounter","Incontro"],
  ["damage","Danni"],["effect","Effetto"],["range","Gittata"],["notes","Note"],["cost","Costo"]]);

export function diceColumn(label,terms) {
  const key=fold(label);
  const size=/^(\d{1,2})\s+(players?)$/.exec(key);
  if(size && !terms.some(t=>t.label && [key,size[2]].includes(fold(t.label))))return size[1]+" PG";
  if(!headings.has(key) || terms.some(t=>t.label && fold(t.label)===key))return;
  return headings.get(key);
}

const check=/\b(?:(with a successful|a successful|a|an) )?(?:DC|CD)\s?(\d{1,2}) (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)(?: \(([A-Za-z ,’']{3,88})\))? (saving throw|check)\b/gi;
const coins=/(?<![\w+−-])(\d+(?:[.,]\d+)*) (cp|sp|ep|gp|pp)\b/gi;
const currency={cp:"mr",sp:"ma",ep:"me",gp:"mo",pp:"mp"};

const abbreviations={AC:"CA",HP:"PF",XP:"PE",CR:"GS"};
const ruleStats=/\b(?:AC|HP|XP|CR)\b/g;
const lead=/\b(?:its|his|her|their|your|my|the|base|current|maximum|temporary|bonus|remaining|creature['’]s|target['’]s)\s+$/i;

// A single marker keeps the two outcomes together. Leave comparisons
// without a roll and ambiguous nouns (chest, trunk, bolt) to the model.
const half=/\bon a (failed save|failed saving throw|failure),? (or|and) half (as much(?: damage)?|damage) on a (?:success|successful (?:one|save|saving throw))\b/gi;
const containers=new Map([
  ["iron chest","forziere di ferro"],["wooden chest","forziere di legno"],["treasure chest","forziere del tesoro"],
  ["locked chest","forziere chiuso a chiave"],["wooden trunk","baule di legno"],
]);
function volumePhrases(text,append) {
  for(const m of text.matchAll(half)){
    const save=m[1].toLowerCase()!=="failure";
    const link=m[2].toLowerCase()==="or"?" o ":" e ";
    const amount=m[3].toLowerCase()==="as much"?"la metà":"la metà dei danni";
    append(m,(save?"se fallisce il tiro salvezza,":"in caso di fallimento")+link+amount+
      (save?" se lo supera":" in caso di successo"));
  }
  for(const m of text.matchAll(/\bOn a failure(?=,)/g))append(m,"In caso di fallimento");
  for(const m of text.matchAll(/\bHit (Die|Dice)\b/g))append(m,m[1]==="Die"?"Dado Vita":"Dadi Vita");
  for(const m of text.matchAll(/\bcrossbow bolts?\b/gi))append(m,/s$/i.test(m[0])?"quadrelli per balestra":"quadrello per balestra");
  for(const m of text.matchAll(/\bthe chest contains(?= \d+ (?:cp|sp|ep|gp|pp)\b)/gi))append(m,"il forziere contiene");
  for(const m of text.matchAll(/\b(?:(an?|the) )?((?:iron|wooden|treasure|locked) chest|wooden trunk)\b/gi)){
    const article=!m[1]?"":m[1].toLowerCase()==="the"?"il ":"un ";
    append(m,article+containers.get(m[2].toLowerCase()));
  }
}

export function rulePhrases(text,custom,wholeVolume=false) {
  const matches=[];
  function append(m,value) {
    const start=m.index,end=start+m[0].length;
    if(custom.some(c=>start<c.end && end>c.start))return;
    if(m[0][0]===m[0][0].toUpperCase() && (!start || /[.!?]\s+$/.test(text.slice(Math.max(0,start-3),start))))
      value=value[0].toUpperCase()+value.slice(1);
    matches.push({start,end,value});
  }
  // The marker list is part of the cache key for single-passage readings.
  // Limit new rules to volumes, which use the original layout as their key.
  if(wholeVolume)volumePhrases(text,append);
  for(const match of text.matchAll(check)){
    const [,article,dc,attribute,label,kind]=match;
    const save=kind.toLowerCase()==="saving throw";
    if(save && label)continue;
    const skill=label?.toLowerCase().split(/( or | and |, )/);
    const words=wholeVolume && /^thieves['’] tools$/i.test(label??"")?["arnesi da scasso"]:
      skill?.map((t,i)=>i%2?t===" or "?" o ":t===" and "?" e ":", ":skills.get(t));
    if(words?.some(w=>!w))continue;
    let value=(save?"tiro salvezza su ":"prova di ")+abilities[attribute.toLowerCase()]+
      (words?" ("+words.join("")+")":"")+" con CD "+dc;
    if(article){
      value=(save?"un ":"una ")+value;
      if(article.toLowerCase()==="with a successful")value="superando "+value;
      else if(article.toLowerCase()==="a successful")value="superare "+value;
    }
    append(match,value);
  }
  for(const match of text.matchAll(coins))append(match,match[1]+" "+currency[match[2].toLowerCase()]);
  // Keep a standalone abbreviation only in a game expression. A code
  // such as AC12 or a string such as AC/DC must be left alone.
  for(const match of text.matchAll(ruleStats)){
    const before=text.slice(Math.max(0,match.index-24),match.index);
    const after=text.slice(match.index+2,match.index+28);
    if(/^\s*(?::\s*)?[+−-]?\d/.test(after) || /\d\s+$/.test(before) || lead.test(before))
      append(match,abbreviations[match[0]]);
  }
  for(const match of text.matchAll(/\b(Armou?r Class|Hit Points)(?=\s*:?\s*\d)/g))
    append(match,match[0].startsWith("H")?"Punti Ferita":"Classe Armatura");
  return matches;
}
