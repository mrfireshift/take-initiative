import {FAITHFUL_SUMMONS} from "./druidOptions.js";

const sign=(level,range,label,icon,note,details={})=>({level,range,label,icon,note,sign:true,optional:true,gm:true,...details});

// PHB 2014. The player chooses a bracket, the GM picks its members.
export const packSpells={
  "arcane-eye":sign(4,9,"Occhio arcano","eye","Invisibile. Scurovisione 9 m. Azione per muoverlo di 9 m, senza cambiare piano di esistenza.",{secret:true}),
  "mage-hand":sign(0,9,"Mano magica","hand","Scompare oltre 9 m o al nuovo lancio. Azione per muoverla fino a 9 m. Portata 5 kg."),
  "floating-disk":sign(1,9,"Disco fluttuante","disk","Segue oltre 6 m. Termina oltre 30 m o se sovraccarico. Non supera dislivelli di 3 m.",{solid:true}),
  "dancing-lights":sign(0,36,"Luci danzanti","light","Luce fioca per 3 m. Spostamento di 18 m con azione bonus. Mantieni le luci entro 6 m da almeno un’altra.",{lights:true}),
  "major-image":sign(3,36,"Immagine maggiore","illusion","Cubo fino a 6 m. Dal 6° livello dura fino a dissoluzione senza concentrazione.",{sizes:4}),
  "silent-image":sign(1,18,"Immagine silenziosa","illusion","Illusione visiva entro un cubo di 4,5 m. Azione per spostarla entro gittata.",{sizes:3}),
  "project-image":sign(7,750000,"Immagine proiettata","double","Luogo già visto, fino a 750 km. Il primo danno termina la magia.",{double:true,hp:1}),
  "mislead":sign(5,1.5,"Doppio illusorio","double","Il doppio appare sul posto. L’invisibilità termina se attacchi o lanci un incantesimo.",{double:true,fixed:true}),
  "unseen-servant":sign(1,18,"Servitore inosservato","servant","Invisibile. Movimento di 4,5 m con azione bonus. Termina a 0 PF o se il compito lo porta oltre 18 m.",
    {secret:true,hp:1,solid:true}),
  "find-familiar":{level:1,range:3,bond:"familiar",record:true,type:"beast"},
  "find-steed":{level:2,range:9,bond:"steed",record:true,type:"beast"},
  "xanathar-trova-cavalcatura-superiore":{level:4,range:9,bond:"steed",record:true,type:"beast"},
  "phantom-steed":{level:3,range:9,type:"beast"},
  "simulacrum":{level:7,range:1.5,type:"construct",follows:true},
  "giant-insect":{level:4,range:9,type:"beast",partial:true,optional:true,gm:true,follows:true,insect:true},
  "planar-ally":{level:6,range:18,record:true,optional:true,gm:true},
  "xanathar-creare-omuncolo":{level:6,range:1.5,bond:"homunculus",record:true,type:"construct"},
  [FAITHFUL_SUMMONS]:{level:9,range:6,type:"beast",group:true,fey:true,gm:true},
  "animate-dead":{level:3,range:3,type:"undead",partial:true,renew:true,gm:true},
  "create-undead":{level:6,range:3,type:"undead",partial:true,renew:true,gm:true},
  "xanathar-danza-macabra":{level:5,range:18,type:"undead",partial:true},
  "xanathar-servitore-minuscolo":{level:3,range:1.5,type:"construct",partial:true},
  "conjure-animals":{level:3,range:18,type:"beast",group:true,steps:[5,7,9],fey:true},
  "conjure-woodland-beings":{level:4,range:18,type:"fey",group:true,steps:[6,8]},
  "conjure-minor-elementals":{level:4,range:27,type:"elemental",group:true,steps:[6,8]},
  "conjure-celestial":{level:7,range:27,type:"celestial"},
  "conjure-elemental":{level:5,range:27,type:"elemental",escape:"hour",gm:true},
  "conjure-fey":{level:6,range:27,type:"fey",escape:"hour",gm:true,fey:true},
  "xanathar-evoca-demoni-minori":{level:3,range:18,type:"fiend",group:true,steps:[6,8],gm:true,hostile:true},
  "xanathar-evoca-demone-maggiore":{level:4,range:18,type:"fiend",gm:true,escape:"demon"},
  "xanathar-richiamo-infernale":{level:5,range:27,type:"fiend",gm:true,escape:"devil",hostile:true},
};

export function packOptions(id,slot,choices={}) {
  const rule=packSpells[id];
  if (!rule || !Number.isInteger(slot) || slot<rule.level || slot>9) return [];
  const fixed=(count,names,label)=>({count,names,label:label+" · fino a "+count,type:rule.type});
  if(rule.sign){
    if(rule.lights)return [{count:1,label:"Forma luminosa unita",cap:0},
      ...[2,3,4,1].map(count=>({count,label:count===1?"Una luce":count+" luci",cap:0}))];
    return Array.from({length:rule.sizes || 1},(_,i)=>({count:1,label:rule.sizes?(i+1)*1.5+" m":rule.label,cap:0}));
  }
  if(rule.bond==="steed")return [{count:1,label:"Una cavalcatura",names:id==="find-steed"?
    ["Warhorse","Pony","Camel","Elk","Mastiff"]:["Griffon","Pegasus","Peryton","Dire Wolf","Rhinoceros","Saber-Toothed Tiger"]}];
  if(id==="phantom-steed")return [fixed(1,["Riding Horse"],"Destriero fantomatico")];
  if(id==="simulacrum")return [{count:1,label:"Creatura da duplicare",type:"construct",cap:0}];
  if(rule.insect)return [fixed(10,["Giant Centipede"],"Centopiedi"),fixed(3,["Giant Spider"],"Ragni"),
    fixed(5,["Giant Wasp"],"Vespe"),fixed(1,["Giant Scorpion"],"Scorpione")];
  if(id==="planar-ally")return ["celestial","elemental","fiend"].map((type,i)=>({type,count:1,cap:Infinity,
    label:["Celestiale","Elementale","Immondo"][i]}));
  if(rule.bond==="homunculus")return [fixed(1,["Homunculus"],"Omuncolo")];
  if(rule.bond==="familiar")return [{count:1,label:"Un famiglio",names:["Bat","Cat","Crab","Frog","Hawk","Lizard",
    "Octopus","Owl","Poisonous Snake","Quipper","Rat","Raven","Sea Horse","Spider","Weasel",
    ...(choices.chain?["Imp","Pseudodragon","Quasit","Sprite"]:[])]}];
  if(id===FAITHFUL_SUMMONS)return [{count:4,type:"beast",cap:2}];
  if(id==="animate-dead")return [fixed((choices.renew?4:choices.thrall?2:1)+2*(slot-3),["Skeleton","Zombie"],"Scheletri e zombi")];
  if(id==="create-undead")return [
    fixed(slot-3,["Ghoul"],"Ghoul"),
    ...(slot>=8?[fixed(slot-6,["Ghast"],"Ghast"),fixed(slot-6,["Wight"],"Wight")]:[]),
    ...(slot===9?[fixed(2,["Mummy"],"Mummie")]:[])];
  if(id==="xanathar-danza-macabra")return [fixed(5+2*(slot-5),["Skeleton","Zombie"],"Scheletri e zombi")];
  if(id==="xanathar-servitore-minuscolo")return [fixed(1+2*(slot-3),["Tiny Servant"],"Oggetti Minuscoli")];
  if (id==="conjure-celestial") return [{count:1,cap:slot===9?5:4,type:rule.type}];
  if (id==="conjure-elemental") return [{count:1,cap:slot,type:"elemental"}];
  if (id==="conjure-fey") return [{count:1,cap:slot,type:"fey"},{count:1,cap:slot,type:"beast"}]
    .map(o=>({...o,label:(o.type==="beast"?"Forma di bestia":"Folletto")+" · GS ≤ "+slot}));
  if (rule.escape==="demon" || rule.escape==="devil") return [{count:1,cap:slot+1+
    (rule.escape==="devil" && choices.talisman===true?1:0),type:"fiend",tag:rule.escape}];
  const multiple=1+rule.steps.filter(s=>slot>=s).length;
  if (id==="xanathar-evoca-demoni-minori") {
    const roll=choices.roll;
    if (!Number.isInteger(roll) || roll<1 || roll>6) return [];
    const n=2**Math.ceil(roll/2);
    return [{count:n*multiple,cap:2/n,type:"fiend",tag:"demon"}];
  }
  return [1,2,4,8].map(n=>({count:n*multiple,cap:2/n,type:rule.type}));
}
export function fitsPack(row,option) {
  return !!row && !!option && (!option.type || row.type===option.type) && (option.names?option.names.includes(row.name):row.cr<=option.cap) &&
    (!option.tag || row.tags?.includes(option.tag));
}
export function packPlacement(id) {
  if (!id.endsWith(":pack")) return null;
  const recall=id==="find-familiar:recall:pack";
  const spellId=recall?"find-familiar":id.slice(0,-5),rule=packSpells[spellId];
  if (!rule) return null;
  return {id,spellId,kind:"board-token",trigger:{type:"cast"},
    geometry:{shape:"square",size:{value:1.5,unit:"m",measure:"side"}},
    placement:{origin:"point",direction:"none",anchor:"world",range:{value:recall?9:rule.range,unit:"m",measure:"range"}},
    targeting:{filter:"all",includeCaster:false,confirmTargets:false,selectionMode:"area"},
    boardToken:{label:"Creatura",spaceCells:1,pack:true}};
}
export function packFallback(type) {
  return "/spell-token-spirit-"+({beast:"land",fey:"folletto",celestial:"celestiale",fiend:"immondo",
    undead:"non-morto",construct:"costrutto",elemental:"elementale"}[type] || "land")+".svg";
}
export function packCast(session,draft) {
  const members=draft.members.map(({id,ref})=>({id,ref}));
  const positions=draft.positions.map(({position,rangeOverride,reviewKey})=>({position,rangeOverride,reviewKey}));
  return {...session,castContext:{...session.castContext,
    pack:{members,option:draft.option,choices:draft.choices},
    packPlacement:{floor:draft.floor,positions,initiative:draft.initiative,control:draft.control}}};
}
