import { getSpellDefinition } from "./spells-srd.js";
import { spellcastingProgression, spellbookCasters, spellSlotMaximums } from "./spellSlotCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

// Local IDs through spell level 4, including optional wizard spells. See Completamento-Guerriero G5a.
export const wizardOptions=Object.freeze([
  // Trucchetti
  "acid-splash","chill-touch","dancing-lights","fire-bolt","light",
  "mage-hand","mending","message","minor-illusion","phb2014-amicizia",
  "phb2014-interdizione-alle-lame","poison-spray","prestidigitation","ray-of-frost","shocking-grasp",
  "tasha-lama-roboante","tasha-lama-verdefiamma","tasha-lenza-elettrizzante","tasha-scheggia-della-mente","tasha-turbine-di-spade",
  "true-strike","xanathar-controllare-fiamme","xanathar-creare-falo","xanathar-folata","xanathar-infestazione",
  "xanathar-modellare-acqua","xanathar-modellare-terra","xanathar-morsa-del-gelo","xanathar-rintocco-dei-morti","xanathar-rombo-di-tuono",
  // Livello 1
  "alarm","burning-hands","charm-person","color-spray","comprehend-languages",
  "detect-magic","disguise-self","expeditious-retreat","false-life","feather-fall",
  "find-familiar","floating-disk","fog-cloud","grease","hideous-laughter",
  "identify","illusory-script","jump","longstrider","mage-armor",
  "magic-missile","phb2014-dardo-stregato","phb2014-globo-cromatico","phb2014-raggio-di-infermita","protection-from-evil-and-good",
  "shield","silent-image","sleep","tasha-miscela-caustica-di-tasha","thunderwave",
  "unseen-servant","xanathar-assorbire-elementi","xanathar-catapulta","xanathar-coltello-di-ghiaccio","xanathar-incuti-paura",
  "xanathar-scossa-tellurica","xanathar-trabocchetto",
  // Livello 2
  "acid-arrow","alter-self","arcane-lock","arcanists-magic-aura","augury",
  "blindness-deafness","blur","continual-flame","darkness","darkvision",
  "detect-thoughts","enhance-ability","enlarge-reduce","flaming-sphere","gentle-repose",
  "gust-of-wind","hold-person","invisibility","knock","legacy-tashas-mind-whip",
  "levitate","locate-object","magic-mouth","magic-weapon","mirror-image",
  "misty-step","phb2014-allucinazione-di-forza","phb2014-corona-di-follia","phb2014-nube-di-pugnali","ray-of-enfeeblement",
  "rope-trick","scorching-ray","see-invisibility","shatter","spider-climb",
  "suggestion","web","xanathar-aculeo-mentale","xanathar-diavoletto-di-polvere","xanathar-lama-dombra",
  "xanathar-pirotecnica","xanathar-sciame-di-palle-di-neve-di-snilloc","xanathar-scritta-celeste","xanathar-soffio-del-drago","xanathar-stretta-della-terra-di-maximilian",
  "xanathar-vampa-di-aganazzar","xanathar-vento-di-interdizione","xanathar-vincolo-della-terra",
  // Livello 3
  "animate-dead","bestow-curse","blink","clairvoyance","counterspell",
  "dispel-magic","fear","fireball","fly","gaseous-form",
  "glyph-of-warding","haste","hypnotic-pattern","lightning-bolt","magic-circle",
  "major-image","nondetection","phantom-steed","phb2014-morte-apparente","protection-from-energy",
  "remove-curse","sending","sleet-storm","slow","speak-with-dead",
  "stinking-cloud","tasha-evoca-bestia-dombra","tasha-evoca-folletto","tasha-evoca-non-morto","tasha-fortezza-della-mente",
  "tasha-sudario-spirituale","tiny-hut","tongues","vampiric-touch","water-breathing",
  "xanathar-eruzione-terrestre","xanathar-evoca-demoni-minori","xanathar-frecce-infuocate","xanathar-minuscole-meteore-di-melf","xanathar-muro-dacqua",
  "xanathar-muro-di-sabbia","xanathar-nemici-in-abbondanza","xanathar-onda-di-marea","xanathar-passo-del-tuono","xanathar-servitore-minuscolo",
  "xanathar-sonnellino","xanathar-trasferimento-di-vita",
  // Livello 4
  "arcane-eye","banishment","black-tentacles","blight","confusion",
  "conjure-minor-elementals","control-water","dimension-door","divination","fabricate",
  "faithful-hound","fire-shield","greater-invisibility","hallucinatory-terrain","ice-storm",
  "locate-creature","phantasmal-killer","polymorph","private-sanctum","resilient-sphere",
  "secret-chest","stone-shape","stoneskin","tasha-evoca-aberrazione","tasha-evoca-costrutto",
  "tasha-evoca-elementale","wall-of-fire","xanathar-anatema-elementale","xanathar-charme-sui-mostri","xanathar-evoca-demone-maggiore",
  "xanathar-fulgore-nauseante","xanathar-sfera-acquea","xanathar-sfera-al-vetriolo","xanathar-sfera-della-tempesta",
]);
const wizard=new Set(wizardOptions);
const optional=new Set(["augury","divination","speak-with-dead","enhance-ability"]);
const known=[3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
const schools={
  guerriero:["abjuration","evocation","Abiurazione","Invocazione"],
  ladro:["enchantment","illusion","Ammaliamento","Illusione"],
};

export function thirdCasterStatus(profile) {
  const build=profile.characterBuild || [];
  const thirds=build.filter(entry=>spellcastingProgression(entry)==="third");
  if (!thirds.length) return [];
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  const book=profile.spellbook || {};
  const casters=spellbookCasters(build);
  return thirds.filter(entry=>enabled.has(entry.subclassId+"-incantesimi")).map(entry=>{
    const {classId,level}=entry, rogue=classId==="ladro";
    const ids=[...new Set(book.spellIds || [])].filter(id=>!book.manualIds?.includes(id) &&
      (!casters.includes(book.classBySpell?.[id]) || book.classBySpell[id]===classId));
    const selected=ids.map(getSpellDefinition).filter(Boolean);
    const name=rogue?"Mistificatore Arcano":"Cavaliere Mistico";
    const allowed=schools[classId];
    const cantrips=(rogue?3:2)+(level>=10?1:0), spells=known[level-3];
    const maximum=Object.keys(spellSlotMaximums([entry]).slots).length;
    const open=[3,8,14,20].filter(n=>level>=n).length;
    const cantripCount=selected.filter(s=>!s.level).length;
    const spellCount=selected.length-cantripCount;
    const other=selected.filter(s=>s.level && !allowed.includes(s.school || s.italianReference?.school)).length;
    const warnings=[];
    if (casters.length>1 && ids.some(id=>!casters.includes(book.classBySpell?.[id])))
      warnings.push("Libro condiviso. Verifica quali scelte appartengono alla sottoclasse.");
    if (rogue && !ids.includes("mage-hand")) warnings.push("Includi Mano Magica.");
    if (other>open) warnings.push("Troppe scelte di scuola libera.");
    if (spellCount>spells || cantripCount>cantrips) warnings.push("Superato il limite di incantesimi o trucchetti.");
    const flag=(predicate,label)=>{
      const names=selected.filter(predicate).map(s=>s.displayName || s.name);
      if (names.length) warnings.push(label+" · "+names.join(", ")+".");
    };
    flag(s=>s.level>maximum,"Oltre il livello consentito");
    flag(s=>s.level<=4 && !wizard.has(s.id),"Fuori lista del Mago");
    flag(s=>optional.has(s.id),"Verifica le opzioni del Mago di Tasha con il DM");
    return {name,cantripCount,cantrips,spellCount,spells,other,open,maximum,warnings,
      summary:name+" · trucchetti "+cantripCount+"/"+cantrips+" · incantesimi "+spellCount+"/"+spells+
        " fino al "+maximum+"° · fuori da "+allowed.slice(2).join(" e ")+" "+other+"/"+open+
        ". Escluse le aggiunte manuali. "+warnings.join(" ")};
  });
}
