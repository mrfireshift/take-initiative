// Sfera congelante, ice-family/003 C. La sfera resta sulla mano fra
// i due comandi. Il lampo e l'onda appartengono solo alla risoluzione.
export const frostId = "freezing-sphere";
const ms = frames => frames * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export const frostPhases = (phase, grown) => [
  phase("fly", "pearl", 1, 1, 160, 16, { fade:3, fadeOut:4, flight:12, aim:"spot" }),
  phase("spot", "pressure", 32, 32, 32, 60, { at:12, accent:10, hit:true }),
  // reserve-C, T6, ingresso 8, passaggio 44–59. L'originale in viaggio
  // ha solo 16 fotogrammi. Serve tutto il ciclo per la mano.
  phase("held", "frost-held", 1, 1, 160, 48, { phase:"loop", at:2, fade:7, fadeOut:6, cue:"held" }),
  phase("pass", "frost-held", 1, 1, 160, 48, { cue:"pass", flight:15 }),
  // L'inserto lake-C comincia all'impatto. La lastra occupa sei caselle
  // per lato, con un margine trasparente di una casella su ciascun lato.
  ...grown("ice", "frost-lake", 8, 8, 76, 25, 60, 12, 9, { fade:4, layer:"DRAWING", cue:"lake" }),
];

const hand = (actor, owner, cell) => {
  const size = actor.diameter || cell;
  return { x:actor.center.x + (actor.id === owner ? .48 : -.48) * size,
    y:actor.center.y - .12 * size };
};

export function frostLayers({ score, effects, mode, source, diameter, casterId, targets = [], dpi,
  gridScale, preview, placement, facts = {} }) {
  if (mode === "end" || !casterId || !(dpi > 0)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  const [pearl,pressure,held,pass,growth,lake] = score.phases;
  const actor = id => id === casterId && point(source) ? { id,center:source,diameter }
    : targets.find(t => t.id === id && point(t.center));
  const layers = [];
  function place(p,center,fields = {}) {
    const persistent = p.phase === "loop";
    layers.push({ effectId:p.id, effect:effects[p.id], kind:"circle", anchor:"area", attachedTo:"",
      center, radius:cell/2, scale:1, delay:ms(p.at || 0), layer:p.layer || "ATTACHMENT", persistent,
      ...(!persistent ? { oneShot:true } : {}),
      ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut), ...(!persistent ? {duration:ms(p.frames)} : {}) } : {}),
      ...(p.follows ? { offsetMs:ms(p.frames) } : {}), ...fields });
  }
  if (facts.cue === "held") {
    const owner = actor(facts.holder);
    if (!owner || !facts.of) return [];
    const grip = hand(owner,casterId,cell);
    place(held,owner.center,{ anchor:"target", attachedTo:"target", targetId:owner.id,
      frost:{ owner:casterId, of:facts.of, holder:owner.id },
      shift:{ x:grip.x-owner.center.x,y:grip.y-owner.center.y },
      ...(facts.restoring ? { delay:0 } : facts.received
        ? { delay:ms(pass.flight), effect:{ ...effects[held.id],fadeInMs:0 } } : {}) });
    return layers;
  }
  if (facts.cue === "pass") {
    const a=actor(facts.from), b=actor(facts.holder);
    if (!a || !b || a.id === b.id || !facts.of || facts.restoring) return [];
    const from=hand(a,casterId,cell), to=hand(b,casterId,cell);
    place(pass,from,{ anchor:"projectile",targetId:b.id,duration:ms(pass.flight),
      flight:{ from,to,ms:ms(pass.flight),frost:true } });
    return layers;
  }
  if (facts.cue || !point(preview?.start) || !point(placement)) return [];
  if (!facts.restoring) {
    // Alla risoluzione del globo, l'ancora è la mano confermata nell'operazione
    // che lo consuma. Se la pedina è sparita non spostare l'origine sul mago.
    const owner=actor(facts.holder || casterId);
    if (facts.holder && !owner) return [];
    const from=facts.holder ? hand(owner,casterId,cell) : source;
    if (point(from) && Math.hypot(placement.x-from.x,placement.y-from.y) >= 1)
      place(pearl,from,{ anchor:"projectile",rotation:Math.atan2(placement.y-from.y,placement.x-from.x)*180/Math.PI,
        flight:{ from,to:placement,ms:ms(pearl.flight),lift:0,drag:0 } });
    const struck=targets.filter(t => t.id && (!facts.recipients || facts.recipients.includes(t.id))
      && !["immune","miss"].includes(facts.outcomes?.[t.id])).map(t=>t.id);
    place(pressure,placement,struck.length ? { struck,tint:"#a8dcff" } : {});
    if (facts.lake) place(growth,placement);
  }
  if (facts.lake) place(lake,placement,{ fixedPoint:true, deposit:true, ...(facts.restoring ? {delay:0} : {}) });
  return layers;
}
