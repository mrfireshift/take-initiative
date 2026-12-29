import { phase, spell } from "./cataloguePhases.js";

export const purity = "phb2014-aura-di-purezza";
export const vitality = "phb2014-aura-di-vitalita";
const buff = (id, name, level, phases, extra) => spell(id, name, level, phases, { rev:"Buff", ...extra });
const aura = { concentration:true, selfOnly:true };

// Preview positions illustrate real movement. A field follows its caster,
// bark follows its holder, and no movement is inferred from the movie.
export const revBuffScores = [
  buff(purity,"Aura di Purezza",4,[
    phase("rev-rill-R","c",0,"field",{ fade:15 }),
  ], { ...aura,variant:"R" }),
  buff(vitality,"Aura di Vitalità",3,[
    phase("rev-vitalfield-H","c",0,"field",{ fade:13,opacity:.71 }),
    phase("rev-pollen-H","t",0,"heal",{ cue:"heal",scale:1.28,opacity:.61 }),
    phase("rev-recover-H","t",2,"heal",{ cue:"heal",scale:1.58 }),
  ],aura),
  buff("feather-fall","Caduta morbida",1,[
    phase("rev-pinion-R","t",3,"fall",{ fade:12,fadeOut:16 }),
    phase("rev-settle-R","t",0,"ground",{ cue:"ground" }),
  ],{ count:5,confirmSpell:true }),
  buff("barkskin","Pelle coriacea",2,[
    phase("rev-bark-C","t",0,"bark",{ phase:"loop",hold:true,fadeOut:10 }),
  ],{ concentration:true,confirmSpell:true }),
  buff("foresight","Previsione",9,[
    phase("rev-future-A","t",0,"danger",{ cue:"danger" }),
  ]),
  buff("resistance","Resistenza",0,[
    phase("rev-guard-R","t",0,"guard",{ fade:12,fadeOut:8,scale:1.09 }),
    phase("rev-brace-R","t",0,"spend",{ cue:"spend",scale:1.09 }),
  ],{ concentration:true,confirmSpell:true,variant:"R" }),
];

export function revBuffSample(id,target) {
  if (id === "foresight") return { cue:"danger" };
  if (id === purity || id === vitality) return { active:true };
  return { applied:[target] };
}

const ms = frame => frame*1000/30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function revBuffLayers({ score,effects,mode,source,casterId,targets=[],dpi,gridScale,facts={} }) {
  if (mode === "end" || !casterId || !(dpi>0)) return [];
  const { cue,restoring } = facts;
  const mult = Number(gridScale?.multiplier);
  const cell = mult > 0 ? dpi*(/^m/i.test(gridScale.unit) ? 1.5 : 5)/mult : dpi;
  const layers = [];
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if (restoring && !persistent || (cue || "") !== (p.cue || "")) continue;
    const common = {
      kind:"circle",effectId:p.id,effect:effects[p.id],delay:ms(restoring ? 0 : p.at),scale:1,persistent,
      ...(!persistent ? { oneShot:true } : {}),
      ...(p.opacity != null ? { opacity:p.opacity } : {}),
      ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut) } : {}),
      ...(p.hold ? { hold:true,...(restoring ? { restored:true } : {}) } : {}),
    };
    if (p.rule === "field") {
      // One 30 ft field regardless of caster size or changing membership.
      if (point(source) && (facts.active || facts.applied?.includes(casterId)))
        layers.push({ ...common,center:source,anchor:"caster",attachedTo:"caster",layer:"DRAWING",radius:cell/2 });
      continue;
    }
    for (const [index,t] of targets.entries()) {
      if (!t.id || !point(t.center) || persistent && !facts.applied?.includes(t.id)) continue;
      if (p.rule === "heal" && !facts.healed?.includes(t.id)) continue;
      const diameter = t.diameter>0 ? t.diameter : dpi;
      layers.push({
        ...common,anchor:"target",attachedTo:"target",targetId:t.id,center:t.center,layer:"ATTACHMENT",
        radius:diameter*(p.scale || 1)/2,
        ...(p.rule === "fall" ? { offsetMs:ms(((index+1)*26)%p.frames) } : {}),
      });
    }
  }
  return layers;
}
