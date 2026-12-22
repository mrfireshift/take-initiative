// The link belongs to the token, never to the archived monster. UA does not
// enter companionOf(), which shares initiative, Dodge and orders with the PHB.
export const UA_BEAST="ranger-revised-conclave-della-bestia";
export const ANIMAL=UA_BEAST+"-compagno-animale";
export const COORDINATED=UA_BEAST+"-attacco-coordinato";
export const BEAST_DEFENSE=UA_BEAST+"-difesa-della-bestia";
export const STORM_UA=UA_BEAST+"-tempesta-di-artigli-e-zanne";
export const SUPERIOR_UA=UA_BEAST+"-difesa-superiore-della-bestia";
export const beastHas=(meta,id)=>animalStats(meta)?.features?.includes(id)===true;
export const BOND_UA=UA_BEAST+"-legame-del-compagno";
export const milestones=[4,8,12,16,19];
export const abilities=["str","dex","con","int","wis","cha"];
export const abilityNames=["For","Des","Cos","Int","Sag","Car"];
export const skills={Acrobazia:"dex","Addestrare Animali":"wis",Arcano:"int",Atletica:"str",Furtività:"dex",
  Indagare:"int",Inganno:"cha",Intimidire:"cha",Intuizione:"wis",Intrattenere:"cha",Medicina:"wis",Natura:"int",
  Percezione:"wis",Persuasione:"cha","Rapidità di Mano":"dex",Religione:"int",Sopravvivenza:"wis",Storia:"int"};
export function animalLink(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills)?pills.find(p=>p?.active!==false && p.effectId===ANIMAL):null;
}
export const animalStats=meta=>animalLink(meta)?.mechanics?.uaBeast;
export const animalMulti=(meta,action)=>!!animalStats(meta) && /^(?:multiattack|multiattacco)\b/i.test(action?.label?.trim() || "");
