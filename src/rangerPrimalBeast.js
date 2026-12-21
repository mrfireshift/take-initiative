import { abilityModifier,proficiencyBonusForLevel,totalCharacterLevel } from "./abilityModifiersCore.js";
import { PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { TRAINING } from "./rangerCompanion.js";

export const primalForms=Object.freeze({
  land:{name:"Bestia della Terra",speed:12,speeds:{climb:12},strike:"Dilaniare",dice:"1d8+2",
    trait:"Carica · dopo 6 m in linea retta verso il bersaglio, +1d6 taglienti e TS Forza per non cadere prono."},
  sea:{name:"Bestia del Mare",speed:1.5,speeds:{swim:18},strike:"Colpo Vincolante",dice:"1d6+2",
    trait:"Anfibia. Il colpo afferra il bersaglio. Finché dura la presa non può attaccarne un altro con questo colpo."},
  sky:{name:"Bestia del Cielo",speed:3,speeds:{fly:18},strike:"Artigli",dice:"1d4+3",
    trait:"Sorvolo · uscire in volo dalla portata di un nemico non provoca attacchi di opportunità."},
});

export function primalBeast(profile,form,enabled) {
  const shape=Object.hasOwn(primalForms,form) && primalForms[form];
  const build=profile.characterBuild || [];
  const level=build.find(row=>row.classId==="ranger" && row.subclassId==="ranger-signore-delle-bestie")?.level;
  if (!shape || !(level>=3) || !enabled.has(PRIMAL_BEAST)) throw new Error("Verifica forma e Compagno Primordiale in scheda.");
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(build));
  const wis=abilityModifier(profile.abilityModifiers,"wis");
  // A multiclass card can show e.g. the Wizard's DC. Use the Ranger's Wisdom then.
  const explicit=build.length===1;
  const spell=(field,base)=>explicit && Number.isInteger(profile[field]) ? profile[field]
    : wis===null ? null : base+wis+bonus+(profile.otherBonuses?.[field] || 0);
  const attackBonus=spell("spellAttackBonus",0),dc=spell("spellSaveDC",8);
  if (dc===null || attackBonus===null) throw new Error("Indica la Saggezza del Ranger o i suoi valori da incantatore.");
  const sky=form==="sky",hpMax=(sky?4:5)*(level+1);
  const abilityModifiers={str:sky?-2:2,dex:sky?3:2,con:sky?1:2,int:-1,wis:2,cha:0};
  const savingThrows=Object.fromEntries(Object.entries(abilityModifiers).map(([k,v])=>[k,v+bonus]));
  const magical=level>=7 && enabled.has(TRAINING);
  const types=form==="sea"?["piercing","bludgeoning"]:["slashing"];
  const hitDice=level+"d"+(sky?6:8);
  const quickActions=types.map((type,index)=>({
    id:"primal-"+form+"-"+type,kind:"attack",range:"melee",reachFeet:5,attackBonus,
    label:shape.strike+(form==="sea"?(index?" · contundenti":" · perforanti"):""),
    components:[{type,formula:shape.dice}],note:shape.trait+(sky?"":" CD "+dc+"."),
    ...(magical?{magical:true}:{}),
  }));
  const card={abilityModifiers,savingThrows,armorClass:13+bonus,speed:shape.speed,passivePerception:12,
    monster:{source:"manual",speeds:{...shape.speeds},tokenSize:sky?"small":"medium",hitPoints:{value:hpMax}},
    senses:{darkvision:18},quickActions,notes:[shape.name+" · "+hitDice+" Dadi Vita.",shape.trait,
      "Comprende le lingue del Ranger. Legame Primordiale +"+bonus+" alle prove e ai TS (già incluso nei TS)."].join(" ")};
  return {form,level,bonus,magical,attackBonus,dc,hpMax,card};
}

export function primalLink(pill,stats,key) {
  const {form,level,bonus,magical,dc,attackBonus}=stats;
  if (!pill || pill.effectId!==PRIMAL_BEAST || !key) throw new Error("Legame primordiale non valido.");
  // AC, speeds, attack and saves belong to the creature's own sheet. Damage uses the companion pipeline.
  pill.mechanics={companion:{form,level,bonus,magical,dc,attackBonus,key}};
  pill.effectDetail=primalForms[form].name+" · +"+bonus+" alle prove. Agisce nel turno del Ranger, senza ordini usa Schivare.";
}
