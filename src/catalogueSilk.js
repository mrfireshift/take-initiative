import { phase, spell } from "./cataloguePhases.js";

export const web = "web";
export const daggers = "phb2014-nube-di-pugnali";
const field = { silk:true, pointOnly:true, concentration:true };
export const silkScores = [
  spell(web,"Ragnatela",2,[
    phase("silk-tela-A","area",0,"open"),
    phase("silk-trama-A","area",44,"loop"),
    phase("silk-lega-A","t",0,"bind"),
    phase("silk-vincolo-A","t",28,"hold"),
    phase("silk-brucia-A","area",0,"burn"),
    phase("silk-disperdi-A","area",0,"close",{phase:"end"}),
    phase("silk-sciogli-A","t",0,"free",{phase:"end"}),
  ],field),
  spell(daggers,"Nube di Pugnali",2,[
    phase("daggers-nube-A","area",0,"open"),
    phase("daggers-lame-A","area",46,"loop"),
    phase("daggers-taglio-A","t",0,"cut"),
    phase("daggers-sfuma-A","area",0,"close",{phase:"end"}),
  ],field),
];

export const cutFrame = 27;
const ms = f => f * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
export const validCell = k => Number.isInteger(k) && k >= 0 && k < 16;
export function silkMask(indices) {
  const holes = [...new Set(Array.isArray(indices) ? indices.filter(validCell) : [])].sort((a,b)=>a-b);
  if (holes.length) return { side:4, span:5, holes };
}

// The approved 5×5 web has a half-cell transparent margin. The blade
// cloud has a 2×2 canvas and covers only one cell. Neither scales with
// a creature's footprint or with the transparent extent of the zone.
export function silkLayers({score, effects, mode, casterId, targets = [], zoneId,
  placement, facts = {}, dpi, gridScale}) {
  if (mode === "end" || !casterId || !zoneId || !(dpi > 0)) return [];
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const isWeb = score.id === web;
  const { cue, restoring } = facts;
  const clip = rule => {
    const p = score.phases.find(row=>row.rule === rule);
    return { effectId:p.id, effect:effects[p.id] };
  };
  const make = (rule, options) => {
    const p = score.phases.find(row=>row.rule === rule);
    return { ...clip(rule), kind:"circle", radius:cell/2, scale:1,
      delay:ms(restoring ? 0 : p.at), persistent:p.phase === "loop", ...options };
  };
  if (!cue) {
    if (!point(placement)) return [];
    const mask = isWeb && silkMask(facts.holes);
    const area = { anchor:"area", attachedTo:"zone", layer:"DRAWING", center:placement,
      quiet:true, silkArea:true, ...(mask ? {cutCells:mask} : {}) };
    // Only a window with a live loop gets its ending. This also preserves
    // the last visible position and the cut cells after deletion of the root.
    return [
      ...(!restoring ? [make("open",area)] : []),
      make("loop",{...area,outro:{...clip("close"),quiet:true}}),
    ];
  }
  if (cue === "burn" && isWeb && !restoring && point(placement) && validCell(facts.index)) {
    const center = { x:placement.x + (facts.index % 4 - 1.5)*cell,
      y:placement.y + (Math.floor(facts.index / 4) - 1.5)*cell };
    return [make("burn",{anchor:"area",attachedTo:"",fixedPoint:true,center,
      layer:"DRAWING",quiet:true,oneShot:true})];
  }
  const target = targets[0];
  if (!facts.parent || targets.length !== 1 || !target?.id || !point(target.center)) return [];
  const subject = { anchor:"target", attachedTo:"target", targetId:target.id,
    center:target.center, layer:"ATTACHMENT" };
  if (isWeb && cue === "bind" && facts.applied?.includes(target.id)) {
    return [
      ...(!restoring ? [make("bind",{...subject,silkGrip:facts.parent,quiet:true})] : []),
      make("hold",{...subject,silkGrip:facts.parent,quiet:true,
        outro:{...clip("free"),silkGrip:false,quiet:true}}),
    ];
  }
  if (!isWeb && cue === "cut" && !restoring && facts.damaged?.includes(target.id))
    return [make("cut",{...subject,struck:[target.id],oneShot:true})];
  return [];
}
