// PHB 2014. The player chooses a bracket, the GM picks its members.
export const packSpells={
  "conjure-animals":{level:3,range:18,type:"beast",group:true,steps:[5,7,9],fey:true},
  "conjure-woodland-beings":{level:4,range:18,type:"fey",group:true,steps:[6,8]},
  "conjure-minor-elementals":{level:4,range:27,type:"elemental",group:true,steps:[6,8]},
  "conjure-celestial":{level:7,range:27,type:"celestial"},
};

export function packOptions(id,slot,choices={}) {
  const rule=packSpells[id];
  if (!rule || !Number.isInteger(slot) || slot<rule.level || slot>9) return [];
  if (id==="conjure-celestial") return [{count:1,cap:slot===9?5:4,type:rule.type}];
  const multiple=1+rule.steps.filter(s=>slot>=s).length;
  return [1,2,4,8].map(n=>({count:n*multiple,cap:2/n,type:rule.type}));
}
export function fitsPack(row,option) {
  return !!row && !!option && row.type===option.type && row.cr<=option.cap;
}
export function packPlacement(id) {
  if (!id.endsWith(":pack")) return null;
  const spellId=id.slice(0,-5),rule=packSpells[spellId];
  if (!rule) return null;
  return {id,spellId,kind:"board-token",trigger:{type:"cast"},
    geometry:{shape:"square",size:{value:1.5,unit:"m",measure:"side"}},
    placement:{origin:"point",direction:"none",anchor:"world",range:{value:rule.range,unit:"m",measure:"range"}},
    targeting:{filter:"all",includeCaster:false,confirmTargets:false,selectionMode:"area"},
    boardToken:{label:"Creatura",spaceCells:1,pack:true}};
}
export function packFallback(type) {
  return "/spell-token-spirit-"+({beast:"land",fey:"folletto",celestial:"celestiale",fiend:"immondo",
    undead:"non-morto",construct:"costrutto",elemental:"elementale"}[type] || "land")+".svg";
}
export function packCast(session,draft) {
  const members=draft.members.map(({id,ref})=>({id,ref}));
  return {...session,castContext:{...session.castContext,
    pack:{members,option:draft.option,choices:draft.choices},
    packPlacement:{floor:draft.floor,positions:draft.positions,initiative:draft.initiative,control:draft.control}}};
}
