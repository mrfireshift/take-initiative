const guardian="barbaro-cammino-del-guardiano-ancestrale";
export const PROTECTORS=guardian+"-protettori-ancestrali";
export const CONSULT=guardian+"-consultare-gli-spiriti";
export const spiritSpells=["augury","clairvoyance"];

export function consultation(feature,spellId) {
  if (feature?.id!==CONSULT || !spiritSpells.includes(spellId)) return null;
  return {...feature,innateSpell:{spellId,slotLevel:spellId==="augury"?2:3,self:true,ability:"wis",
    note:"Senza componenti materiali. Un uso condiviso per riposo breve o lungo."}};
}
