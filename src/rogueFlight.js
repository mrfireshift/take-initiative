// The films contain the wrist and blade rotations. Move their pivots, never stretch the films.
// Positions in the approved Ladro 012/013 choreography are in units of .45 token diameters.
const { sin, cos, PI, exp } = Math;
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const hits = { melee: 40, ranged: 50, second: 61, leap: 52 };
export const bladeContact = kind => hits[kind] ?? hits.melee;

// Where the fingertips are on the five-square film (time, horizontal position, velocity).
// Correct their travel only by the difference in span between the two creatures.
const hand = [[0,3.8,.05],[5,3.83,-.13],[15,-.65,-.61],[23,-4.05,-.201],[29,-4.505,.004],
  [33,-4.419,.04],[38,-4.071,.14],[42,-2.36,.63],[48,1.66,.55],[54,4.007,.192],
  [58,4.41,.024],[61,4.45,.037],[71,5.50,.13]];
function reach(frame) {
  const i = Math.max(1, hand.findIndex(([f]) => f >= frame));
  const [a,p,v] = hand[i-1], [b,q,u] = hand[i], k = clamp((frame-a)/(b-a));
  const x = p+(q-p)*smooth(k)+(b-a)*k*(1-k)*((1-k)*v-k*u);
  return clamp((x+4.505)/(4.41+4.505));
}

function pivot(kind, frame, gap, span) {
  const close = kind === "melee", leap = kind === "leap", second = kind === "second";
  const side = close || second ? 1 : -1;
  const hit = bladeContact(kind), launch = hit - (close ? 9 : leap ? 18 : 17);
  const u = Math.min(frame, launch), w = 2*PI*u/31 + (second ? 1.05 : close ? .04 : .36);
  const draw = smooth((u-launch+8)/8), forming = 1-smooth(u/12);
  const x = .13+.21*sin(.79*w)-(close ? .62 : .57)*draw-.28*forming;
  const y = side*(1.34+.212*sin(w-.49)+.13*draw-.71*forming);
  if (frame < launch) return [x,y];
  const aim = close ? -.54 : leap ? 1.04 : -side*.36;
  const length = 1.27*cos(close ? .09 : .175);
  const tx = span + gap.x, ty = gap.y;
  if (frame > hit) {
    const d = frame-hit;
    const depth = (leap ? .135 : .30)*(1-exp(-1.63*d))-(leap ? .042 : .12)*smooth((d-1)/5);
    const yaw = aim + (leap ? .14 : .065)*sin(1.38*d)*exp(-.31*d);
    return [tx+cos(aim)*depth-cos(yaw)*length, ty+sin(aim)*depth-sin(yaw)*length];
  }
  const z = (frame-launch)/(hit-launch), v = z*z*(2-z);
  const arc = (leap ? -.94 : close ? .114 : side*.51)*sin(PI*v);
  return [x+(tx-cos(aim)*length-x)*v, y+(ty-sin(aim)*length-y)*v+arc];
}

const wound = { x: -.55, y: .235 };
const tip = kind => kind === "melee" ? wound : kind === "leap" ? { x: 0, y: 0 }
  : { x: -.59, y: kind === "second" ? .13 : -.13 };
function orient({ rotation, mirror }, x, y) {
  const a = rotation*PI/180, dx = mirror ? -x : x;
  return { x: dx*cos(a)-y*sin(a), y: dx*sin(a)+y*cos(a) };
}

export function roguePose(flight, age) {
  const { kind, base, span, unit, gap, rotation } = flight;
  const frame = clamp(age/flight.ms)*flight.frames;
  const [x,y] = kind === "hand" ? [2.5+(span-5)*reach(frame),0] : pivot(kind,frame,gap,span);
  const d = orient(flight, unit*x, unit*y);
  return { x: base.x+d.x, y: base.y+d.y, rotation };
}

export function movingClip(p, pose, start, end, size, targetSize, targetId) {
  const kind = p.moving;
  const unit = kind === "hand" ? size : .45*size;
  const span = Math.hypot(end.x-start.x,end.y-start.y)/unit;
  const frames = p.frames-1;
  const gap = { x: tip(kind).x*targetSize/size, y: tip(kind).y*targetSize/size };
  const flight = { ...pose, kind, base: start, gap, unit, span, frames, ms: frames*1000/30 };
  const { x, y } = roguePose(flight,0);
  return { ...pose, kind: "circle", center: { x, y }, anchor: "area", attachedTo: "", targetId,
    radius: size/2, flight: { ...flight, from: { x, y } } };
}

export function contactPose(p, pose, kind, size) {
  const ref = p.contact === "sneak" ? wound : { x: 0, y: 0 };
  const shift = orient(pose, (tip(kind).x-ref.x)*.45*size, (tip(kind).y-ref.y)*.45*size);
  return { ...pose, shift, delay: (bladeContact(kind)-p.accent)*1000/30 };
}
