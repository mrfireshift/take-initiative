import { divinationBlocked } from "./rangerHunterSense.js";
import { ID } from "./constants.js";
import { CREATURE_TYPES, creatureTypeOf } from "./transformationFormsCore.js";
import { SPELL_STATIC_ZONE_META_KEY, translatedZoneArea } from "./spellStaticZoneCore.js";

export const DIVINE_SENSE="paladino-percezione-del-divino";

export const graveReportText=lines=>(lines.length?"Caselle dal Chierico · "+lines.join(" / "):"Nessun non morto registrato")+
  ". Verifica copertura totale, protezioni e tipi mancanti.";

export function withPaladinHealth(feature) {
  if (feature.id!=="paladino-salute-divina") return feature;
  return {...feature,passiveMechanics:{...feature.passiveMechanics,diseaseImmunity:true}};
}

export function withDivineSense(feature) {
  if (feature.id!==DIVINE_SENSE) return feature;
  const detail="Fino alla fine del tuo prossimo turno percepisci celestiali, immondi e non morti entro 18 m senza copertura totale, oltre a luoghi e oggetti consacrati o profanati.";
  return {...feature,description:detail,automationLevel:"assistita",trackingMode:"active",
    duration:{timing:"next-turn-end",rounds:null},
    effectPlan:{kind:"condition",conditionName:feature.name,detail},
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null}};
}

export function paladinTargetType(item) {
  const meta=item?.metadata?.[ID+"/meta"];
  return creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type).type;
}

// Only the GM sees candidates. Never expose token names, IDs or stat blocks.
export function divinePresence(items,source,distance,dpi,elevation,grave=false) {
  const within=target=>{
    const meters=distance(source,target);
    return Number.isFinite(meters) && meters>=0 && meters<=18;
  };
  const cells=n=>(Math.round(Math.abs(n)*10/dpi)/10).toLocaleString("it");
  const lines=[];
  let hallow=false;
  for (const item of items) {
    const zone=item.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    if (!grave && !hallow && zone?.spellId==="hallow" && zone.role==="root" && zone.instanceId) {
      hallow=translatedZoneArea(item)?.cells?.some(c=>within({
        id:item.id,position:{x:c.x+c.width/2,y:c.y+c.height/2},metadata:item.metadata
      }));
    }
    if (item.layer!=="CHARACTER" || item.attachedTo || !item.position) continue;
    const type=paladinTargetType(item);
    if (!["celestial","fiend","undead"].includes(type) || !within(item)) continue;
    if (grave && (type!=="undead" || divinationBlocked(item.metadata?.[ID+"/meta"]))) continue;
    const dx=item.position.x-source.position.x,dy=item.position.y-source.position.y,dz=elevation(item)-elevation(source);
    const xy=[dx && cells(dx)+(dx>0?" a destra":" a sinistra"),dy && cells(dy)+(dy>0?" in basso":" in alto")].filter(Boolean);
    lines.push(CREATURE_TYPES[type]+" · "+(xy.join(", ") || "stessa posizione")+(dz>0?" · sopra":dz<0?" · sotto":""));
  }
  if (hallow) lines.push("Area di Santificare in portata");
  return lines;
}
