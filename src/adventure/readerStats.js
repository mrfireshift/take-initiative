// Pure presentation hints. The underlying paragraph and its source offsets
// remain a single unit for corrections, language switching and references.
const field=/^(?:armou?r class|classe (?:di )?armatura|hit points|punti ferita|speed|velocità|saving throws|tiri salvezza|skills|abilità|senses|sensi|languages|linguaggi|challenge|grado di sfida|condition immunities|damage (?:resistances|immunities|vulnerabilities)|immunità (?:ai danni|alle condizioni)|resistenze ai danni|vulnerabilità ai danni|proficiency bonus|bonus di competenza)(?=\s|[:.·]|$)/iu;
const headings=/^(?:(?:bonus |legendary |lair |mythic )?actions?|reactions?|traits?|azioni(?: bonus| leggendarie| di tana| mitiche)?|reazioni|tratti|capacità|azioni aggiuntive)[.:]?$/iu;

export function statName(block,value) {
  if(block.kind!=="stats" || block.statRef || !/\n(?:armou?r class|classe (?:di )?armatura)\b/i.test(block.text))return "";
  const first=value.split("\n",1)[0].trim();
  return first.length<=90 && !field.test(first) && !first.includes("|")?first:"";
}

export function statLead(line) {
  if(headings.test(line))return {heading:true};
  const label=field.exec(line)?.[0];
  if(label)return {label};
  const ability=line.match(/^(\p{Lu}[^.!?:\n]{0,62}[.:])\s+(?=[\p{Lu}\d])/u);
  return ability?{label:ability[1]}:{};
}

// Some Markdown exporters put an empty line between the ability header
// and its single values row. A new table on that blank line loses all
// column associations and treats six modifiers as six more headings.
export function tableLines(text,stats) {
  const lines=text.split("\n");
  if(!stats)return lines;
  const result=[];
  let row=false;
  for(const line of lines){
    if(row && !line.trim())continue;
    row=line.startsWith("|");
    result.push(line);
  }
  return result;
}
