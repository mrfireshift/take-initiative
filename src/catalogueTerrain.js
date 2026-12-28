import { phase, spell } from "./cataloguePhases.js";

export const terrain = Object.freeze({
  jet:"gust-of-wind", devil:"xanathar-diavoletto-di-polvere", gust:"xanathar-folata",
  radiance:"xanathar-fulgore-nauseante", hand:"xanathar-stretta-della-terra-di-maximilian",
});
const { jet, devil, gust, radiance, hand } = terrain;
const score = (id, name, level, phases, extra) => spell(id,name,level,phases,{ terrain:true,...extra });
const handSpan = { distance:176 }; // earth-family/011: base x=-.5, contact x=+.5.

// Times from T in the selected cast. A second action always gets its own origin.
export const terrainScores = [
  // Earth 011 R1, "line". The air never stops during a saving throw.
  score(jet,"Folata di Vento",2,[
    phase("wind-jet-A","area",1,"jet",{ fade:9,fadeOut:10,below:true }),
    phase("wind-jet-A","area",0,"jetPush",{ phase:"impact",portraitOnly:true,portraitFrames:17 }),
  ],{ pointOnly:true,concentration:true }),
  score(devil,"Diavoletto di Polvere",2,[
    phase("wind-devil-A","area",2,"column",{ fade:9,fadeOut:10 }),
    phase("wind-cloud-A","area",0,"cloud",{ fade:15,fadeOut:12,below:true }),
    // The column never restarts. Only the VTT portrait player uses this clock.
    phase("wind-devil-A","area",0,"push",{ phase:"impact",portraitOnly:true,portraitFrames:38 }),
  ],{ pointOnly:true,concentration:true }),
  score(gust,"Folata",0,[phase("wind-puff-A","t",8,"gust")],{ attempts:true }),
  score(radiance,"Fulgore Nauseante",4,[
    phase("radiant-radium-B","area",1,"field",{ fade:13,below:true }),
    phase("radiant-trace-B","t",0,"trace",{ fade:8 }),
  ],{ pointOnly:true,concentration:true }),
  score(hand,"Stretta della Terra di Maximilian",2,[
    phase("earth-grasp-A","link",2,"grasp",{ ...handSpan,phase:"loop",hold:true }),
    phase("earth-clamp-A","link",0,"clamp",handSpan),
    phase("earth-grasp-A","link",0,"release",{ ...handSpan,phase:"end",reverse:true,offset:7 }),
  ],{ pointOnly:true,concentration:true }),
];

export function terrainSample(id, target) {
  switch (id) {
    case jet: case devil: case radiance: return { active:true };
    case gust: return { outcomes:{ [target]:"failed" } };
    case hand: return { cue:"grasp",applied:[target] };
  }
}

const ms = f => f * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x) * 180 / Math.PI;

export function jetPose(preview) {
  const {start,end} = preview || {};
  if (preview?.type !== "rectangle" || !point(start) || !point(end)
    || Math.hypot(end.x-start.x,end.y-start.y)<1) return null;
  return {start,rotation:angle(start,end)};
}

export function terrainLayers({ score, effects, mode, source, casterId, targets = [], dpi, gridScale,
  zoneId, placement, preview, choice = "", facts = {} }) {
  if (mode === "end" || !casterId || !(dpi > 0)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  const { cue = "", restoring = false } = facts;
  const layers = [];
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if (p.phase === "end" || (restoring && !persistent)) continue;
    const common = { effectId:p.id, effect:effects[p.id], delay:ms(restoring ? 0 : p.at), persistent,
      layer:p.below ? "DRAWING" : "ATTACHMENT",scale:1,
      ...(persistent ? {} : { oneShot:true }),
      ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut) } : {}) };
    const circle = (center, anchor, attachedTo, extra = {}) => {
      if (point(center)) layers.push({ ...common,kind:"circle",center,radius:cell/2,anchor,attachedTo,...extra });
    };
    if (p.rule === "jet" || p.rule === "jetPush") {
      const flow = jetPose(preview);
      if (!zoneId || !flow) continue;
      if (p.rule === "jet" && !cue)
        circle(flow.start,"area","zone",{rotation:flow.rotation,jet:true});
      if (p.rule === "jetPush" && cue === "push")
        for (const t of targets) if (t.id && facts.outcomes?.[t.id] === "failed")
          circle(flow.start,"area","",{targetId:t.id,shiftIds:[t.id],rotation:flow.rotation,
            portraitOnly:true,portraitFrames:p.portraitFrames,quiet:true});
    } else if (p.rule === "gust") {
      const t = targets[0], outcome = facts.outcomes?.[t?.id];
      if (cue || !t?.id || t.id === casterId || !point(source) || !point(t.center)
        || Math.hypot(source.x-t.center.x,source.y-t.center.y)<1
        || !["failed","passed"].includes(outcome) || (choice && !["push","creature"].includes(choice))) continue;
      // The same impulse is visible on a successful save. Only the failed
      // save produces a VTT portrait track. There is no token interaction.
      circle(t.center,"target","target",{ targetId:t.id,rotation:angle(source,t.center),quiet:true,
        ...(outcome === "failed" ? { shiftIds:[t.id] } : {}) });
    } else if (p.rule === "push" && cue === "push" && zoneId) {
      for (const t of targets) if (t.id && facts.outcomes?.[t.id] === "failed")
        circle(placement,"area","",{ targetId:t.id,shiftIds:[t.id],portraitOnly:true,
          portraitFrames:p.portraitFrames,quiet:true });
    } else if (p.rule === "column" || p.rule === "field" || p.rule === "cloud") {
      if (!zoneId || cue !== (p.rule === "cloud" ? "cloud" : "")) continue;
      circle(placement,"area","zone");
    } else if (p.rule === "trace" && cue === "trace") {
      for (const t of targets) if (t.id && facts.applied?.includes(t.id))
        circle(t.center,"target","target",{ targetId:t.id });
    } else if ((p.rule === "grasp" || p.rule === "clamp") && cue === p.rule) {
      // Only a piece with an actual linked restraint has this pose. Neither
      // the caster nor the centre of a targeting template substitutes for it.
      const t = targets.find(a => a.id !== zoneId && facts.applied?.includes(a.id));
      const root = targets.find(a => a.id === zoneId)?.center || placement;
      if (!zoneId || !t?.id || !point(t.center) || !point(root)) continue;
      const d = Math.hypot(t.center.x-root.x,t.center.y-root.y);
      if (d < 1) continue;
      const reach = (cell + (t.diameter || cell)) / 2;
      if (Math.max(Math.abs(t.center.x-root.x),Math.abs(t.center.y-root.y)) > reach + 1) continue;
      const k = Math.min(1,Math.SQRT2 * cell / d);
      const destination = { x:root.x + (t.center.x-root.x)*k, y:root.y + (t.center.y-root.y)*k };
      const release = score.phases.find(q => q.rule === "release");
      layers.push({ ...common,kind:"target",source:root,destination,targetId:t.id,attachedTo:"zone",fixedPoint:true,
        scaleY:cell/dpi, terrainHand:true, ...(persistent ? { hold:true, ...(restoring ? { restored:true } : {}),
          outro:{ effectId:release.id,effect:effects[release.id],hold:false,restored:false,
            reverse:true,offsetMs:ms(release.offset),duration:ms(release.frames-release.offset) } }
          : { struck:[t.id] }) });
    }
  }
  return layers;
}
