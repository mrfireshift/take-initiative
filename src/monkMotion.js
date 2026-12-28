// Coordinate dei master a 160 px per casella. Si anima solo il filmato VFX.
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = (a,b,f) => { const t = clamp((f-a)/(b-a)); return t*t*(3-2*t); };
const rad = Math.PI / 180;
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function monkPose(flight, age) {
  const { monk, start, end, size, targetSize, mirror, angle, frames, ms } = flight;
  const frame = frames * clamp(age/ms), sign = mirror ? -1 : 1;
  const distance = Math.hypot(end.x-start.x,end.y-start.y);
  const unit = size/160, edge = targetSize*69.47/160;
  let x = 0, y = 0, rotation = angle, lift = 0;
  if (monk === "sun" || monk === "bolt") {
    const sun = monk === "sun";
    const k = sun ? clamp((frame-6)/12) : clamp((frame-3)/11);
    x = (sun ? 126.36 : 149.48)*unit*(1-k) + (distance-(sun ? 0 : edge))*k;
    y = (sun ? -22.69 : -7.10)*unit*(1-k);
    if (sun) lift = -146*unit*k*(1-k);
    else x += (174-105*clamp(frame/14)**2)*unit;
  } else if (monk === "span") {
    // Conserva mano e polso in scala. A due caselle la corsa è interamente nel master.
    const k = smooth(flight.accent-9,flight.accent,frame);
    x = size + (distance-2*size+69.47*unit-edge)*k;
  } else if (monk === "catch") {
    x = .75*size;
    if (flight.returning) x += (distance-2*size)*smooth(12,20,frame);
  } else {
    const palm = monk === "palm", fist = monk === "reach";
    const k = smooth(3,flight.accent,frame)*smooth(flight.accent+8,flight.accent+2,frame);
    if (palm) rotation += sign*8.75987*smooth(3,17,frame)*smooth(35,22,frame);
    const rest = fist ? size : 0;
    const back = (fist ? 0 : size) + edge-69.47*unit;
    const correction = (distance-back-rest)*(1-k);
    // Il palmo ruota attorno al bersaglio. Un pugno è già centrato sul punto colpito.
    return { x:end.x-sign*((back*Math.cos(rotation*rad)) + correction*Math.cos(angle*rad)),
      y:end.y-sign*((back*Math.sin(rotation*rad)) + correction*Math.sin(angle*rad)), rotation };
  }
  const a = angle*rad;
  return {x:start.x+sign*x*Math.cos(a)-y*Math.sin(a),y:start.y+sign*x*Math.sin(a)+y*Math.cos(a)+lift,rotation};
}

export function monkLayer(p, circle, pose, { source, targets, diameter, casterId, preview, facts }) {
  if (p.monk === "wind") {
    if (Number.isFinite(facts.rotation)) circle(source,diameter/2,"caster","",{rotation:facts.rotation});
    return;
  }
  const token = targets[p.attacker ? 1 : 0], id = token?.id, size = token?.diameter || diameter;
  const start = p.attacker ? targets[0]?.center : source;
  const end = (p.monk === "sun" || p.monk === "span") && valid(preview?.destination)
    ? preview.destination : token?.center;
  if (p.monk === "guard") {
    if (valid(source)) circle(source,diameter*.375,"caster","",{shift:{x:diameter*31/160,y:-diameter*34/160}});
    return;
  }
  if (!valid(end)) return;
  if (p.monk === "stars" || p.monk === "dizzy") {
    circle(end,size/2,"target",id,{mirror:(p.monk === "dizzy") !== (end.x < start?.x)});
    return;
  }
  if (!valid(start)) return;
  if ((p.monk === "touch" && id === casterId) || (p.monk === "pain" && facts.element === "accent")) return;
  const {rotation:angle,mirror} = pose(start,end);
  if (p.monk === "ray") {
    circle(end,.345*size,"target",id,{rotation:angle,mirror,
      shift:{x:(start.x-end.x)*.125,y:(start.y-end.y)*.125}});
    return;
  }
  const frames = p.frames-1;
  const flight = { monk:p.monk, start, end, angle, mirror, frames, ms:frames*1000/30, accent:p.accent,
    size:diameter, targetSize:size, returning:facts.element === "return" };
  const {x,y,rotation} = monkPose(flight,0);
  const from = {x,y};
  circle(from,diameter/2,"",p.monk === "sun" ? "" : id,{rotation,mirror,flight:{...flight,from}});
}
