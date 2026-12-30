import { spiritForms } from "./spellPresenceCore.js";

// Tasha (2014 rules). The profile is independent of the animation catalogue.
// Base HP, armour and damage scale with the spell slot, never character level.
const profiles = {
  "tasha-evocare-bestia": {
    name:"Spirito bestiale", type:"bestia", level:2, hp:30, growth:5, size:"small",
    mods:[4,0,3,-3,2,-3], hit:["Sbranare","1d8",4,"piercing"],
  },
  "tasha-evoca-folletto": {
    name:"Spirito fatato", type:"folletto", level:3, hp:30, growth:10, ac:12, speed:12, size:"small",
    mods:[1,3,2,2,0,3], hit:["Spada corta","1d6",3,"piercing"], conditions:["affascinato"],
  },
  "tasha-evoca-bestia-dombra": {
    name:"Spirito d’ombra", type:"mostruosità", level:3, hp:35, growth:15, speed:12, darkvision:36,
    mods:[1,3,2,-3,0,3], hit:["Mano gelida","1d12",3,"cold"], resist:["necrotic"], conditions:["spaventato"],
  },
  "tasha-evoca-non-morto": {
    name:"Spirito non morto", type:"non morto", level:3, hp:30, growth:10, mods:[1,3,2,-3,0,-1],
    immune:["necrotic","poison"], conditions:["indebolimento","spaventato","paralizzato","avvelenato"],
  },
  "tasha-evoca-aberrazione": {
    name:"Spirito aberrante", type:"aberrazione", level:4, hp:40, growth:10, mods:[3,0,2,3,0,-2], immune:["psychic"],
  },
  "tasha-evoca-costrutto": {
    name:"Spirito costrutto", type:"costrutto", level:4, hp:40, growth:15, ac:13,
    mods:[4,0,4,2,0,-3], hit:["Schianto","1d8",4,"bludgeoning"], resist:["poison"],
    conditions:["affascinato","indebolimento","spaventato","incapacitato","paralizzato","pietrificato","avvelenato"],
  },
  "tasha-evoca-elementale": {
    name:"Spirito elementale", type:"elementale", level:4, hp:50, growth:10, speed:12,
    mods:[4,2,3,-3,0,3], hit:["Schianto","1d10",4,"bludgeoning"], immune:["poison"],
    conditions:["indebolimento","spaventato","paralizzato","pietrificato","avvelenato","privo di sensi"],
  },
  "tasha-evoca-celestiale": {
    name:"Spirito celestiale", type:"celestiale", level:5, hp:40, growth:10, size:"large",
    mods:[3,2,3,0,2,3], resist:["radiant"], conditions:["affascinato","spaventato"],
  },
  "tasha-evoca-immondo": {
    name:"Spirito immondo", type:"immondo", level:6, hp:60, growth:15, ac:12, speed:12, size:"large",
    mods:[1,3,2,0,0,3], resist:["fire"], immune:["poison"], conditions:["avvelenato"],
  },
};

const variants = {
  land:{ speeds:{climb:9}, note:"Tattiche del branco se un alleato attivo è adiacente al bersaglio." },
  water:{ speeds:{swim:9}, note:"Respira anche sott’acqua. Tattiche del branco con un alleato attivo accanto al bersaglio." },
  air:{ hp:20, speeds:{fly:18}, note:"Sorvolo. Allontanarsi in volo non provoca attacchi di opportunità." },
  mirth:{ note:"Passo fatato con possibilità di affascinare una creatura." },
  fuming:{ note:"Passo fatato con vantaggio al prossimo attacco." },
  trick:{ note:"Passo fatato con oscurità magica." },
  fury:{ note:"Urlo terrificante. Vantaggio contro chi è spaventato." },
  fear:{ note:"Urlo terrificante. Può nascondersi come azione bonus in penombra o al buio." },
  despair:{ note:"Urlo terrificante. Rallenta le creature vicine, eccetto l’evocatore." },
  ghost:{ speeds:{fly:12}, hover:true, hit:["Tocco mortale","1d8",3,"necrotic"], note:"Movimento incorporeo. Tocco con TS Saggezza contro paura." },
  bone:{ hp:20, hit:["Dardo sepolcrale","2d4",3,"necrotic",150] },
  putrid:{ hit:["Artiglio putrescente","1d6",3,"slashing"], note:"Aura venefica. L’artiglio può paralizzare un bersaglio avvelenato." },
  slaad:{ hit:["Artigli","1d10",3,"slashing"], note:"Rigenera 5 PF a inizio turno se vivo. Gli artigli impediscono le cure per un turno." },
  hover:{ speeds:{fly:9}, hover:true, hit:["Raggio oculare","1d8",3,"psychic",150] },
  star:{ hit:["Colpo psichico","1d8",3,"psychic"], note:"Sussurri a inizio turno entro 1,5 m, TS Saggezza per evitare 2d6 psichici." },
  metal:{ note:"Corpo arroventato. Danni da fuoco a contatto o in mischia." },
  clay:{ note:"Quando subisce danni può colpire una creatura vicina a caso per reazione." },
  stone:{ note:"Letargia di pietra. Può rallentare una creatura vicina a inizio turno." },
  wind:{ speeds:{fly:12}, hover:true, resist:["lightning","thunder"], note:"Forma amorfa." },
  crag:{ speeds:{burrow:12}, resist:["piercing","slashing"] },
  flame:{ immune:["poison","fire"], hit:["Schianto","1d10",4,"fire"], note:"Forma amorfa." },
  sea:{ speeds:{swim:12}, resist:["acid"], note:"Forma amorfa." },
  bow:{ speeds:{fly:12}, hit:["Arco radioso","2d6",2,"radiant",150,600], note:"Tocco curativo una volta al giorno, 2d8 + livello dello slot." },
  mace:{ speeds:{fly:12}, ac:13, hit:["Mazza radiosa","1d10",3,"radiant"], note:"Può assegnare PF temporanei quando colpisce. Tocco curativo una volta al giorno, 2d8 + livello dello slot." },
  demon:{ hp:50, speeds:{climb:12}, hit:["Morso","1d12",3,"necrotic"], note:"Esplode alla scomparsa. Resistenza alla magia." },
  devil:{ hp:40, speeds:{fly:18}, hit:["Scaglia fiamma","2d6",3,"fire",150], note:"Vista del diavolo e resistenza alla magia." },
  yugo:{ hit:["Artigli","1d8",3,"slashing"], note:"Può teletrasportarsi dopo l’attacco. Resistenza alla magia." },
};

export function spiritProfile(spellId, form, level, attackBonus, saveDC) {
  const base = profiles[spellId];
  const choice = spiritForms(spellId).find(f=>f.id===form);
  if (!base || !choice || !Number.isInteger(level) || level<base.level || level>9) return null;
  const p = {...base,...variants[form]};
  const hpMax = p.hp + p.growth*(level-p.level);
  const size = p.size || "medium";
  const [str,dex,con,int,wis,cha] = p.mods;
  const abilityModifiers = {str,dex,con,int,wis,cha};
  const [label,dice,bonus,type,normal,long] = p.hit;
  const components = [{type,formula:dice+"+"+(bonus+level)}];
  if (p.type==="folletto") components.push({type:"force",formula:"1d6"});
  const attacks = Math.floor(level/2);
  return {
    label: p.name+" · "+choice.name, creatureType:p.type, hpMax, cells:size==="large"?2:1, attacks,
    asset:"/spell-token-spirit-"+(p.type==="bestia"?form:spellId.slice("tasha-evoca-".length))+".svg",
    card:{
      armorClass:(p.ac??11)+level, speed:p.speed??9, abilityModifiers, savingThrows:{...abilityModifiers},
      passivePerception:10+wis, senses:{darkvision:p.darkvision??18}, spellSaveDC:saveDC, spellAttackBonus:attackBonus,
      damageDefenses:{immunities:p.immune||[],resistances:p.resist||[]},
      monster:{source:"manual",tokenSize:size,hitPoints:{value:hpMax},speeds:p.speeds||{},hover:!!p.hover,
        ...(attacks>1?{multiattack:`${attacks} attacchi con ${label}.`}:{}),
        conditionImmunities:p.conditions||[]},
      quickActions:[{id:"spirit-"+form,kind:"attack",label,range:normal?"ranged":"melee",
        ...(normal?{rangeFeet:{normal,...(long?{long}:{})}}:{}),attackBonus,components}],
      notes:[`Slot ${level}° · ${attacks} ${attacks===1?"attacco":"attacchi"}. Agisce dopo l’evocatore. Senza ordini usa Schivare.`,p.note].filter(Boolean).join(" "),
    },
  };
}

export function spiritPlacement(id) {
  const [spellId,kind,form,...extra] = id.split(":");
  if (kind!=="spirit" || extra.length || !spiritForms(spellId).length) return null;
  const profile = spiritProfile(spellId,form,profiles[spellId].level);
  if (!profile) return null;
  return {id,spellId,form,kind:"board-token",trigger:{type:"cast"},
    geometry:{shape:"square",size:{value:1.5*profile.cells,unit:"m",measure:"side"}},
    placement:{origin:"point",direction:"none",anchor:"world",range:{value:27,unit:"m",measure:"range"}},
    targeting:{filter:"all",includeCaster:false,confirmTargets:false,selectionMode:"area"},
    boardToken:{label:profile.label,spaceCells:profile.cells,spirit:profile.asset}};
}
