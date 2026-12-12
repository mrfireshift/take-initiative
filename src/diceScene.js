// The 3D dice tray (docs/PIANO_DADI_ONLINE.md, lot D-2): three.js draws the dice and the tray of Owlbear Rodeo Dice
// (assets in public/dice, GPLv3), cannon-es rolls them. The roll is simulated in advance from the roller's throw;
// then each die is turned inside its collider by one of its symmetries so that the value the roller drew is the one
// on top (diceFaceCore.js), and the recorded roll is played back. Every client gets the same values even if its
// physics drifts a little from the roller's.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";
import {
  Body,
  ContactMaterial,
  ConvexPolyhedron,
  Material,
  Plane,
  Vec3,
  World,
} from "cannon-es";
import assets from "./diceAssets.json";
import { physicalDiceOf } from "./diceCore.js";
import { dieCentroid, faceSymmetry, multiplyQuaternions, physicalDieAsset, upFaceValue } from "./diceFaceCore.js";
import { audibleImpacts, dieWeightClass, impactPan } from "./diceSoundCore.js";
import { BOARD_FADE_MS, boardFrustum, boardUnitPx } from "./diceBoardCore.js";

export const DICE_STYLES = Object.freeze(Object.entries(assets.styles)
  .filter(([key]) => key !== "tray")
  .map(([key, style]) => ({ key, label: style.label })));
export { DEFAULT_DICE_STYLE } from "./diceStyles.js";
import { DEFAULT_DICE_STYLE } from "./diceStyles.js";

// The tray of Owlbear Rodeo Dice: walls at ±0.46 and ±0.96, a roof at 1.5; gravity doubled for the small dice.
const TRAY = Object.freeze({ halfWidth: 0.46, halfDepth: 0.96, roof: 1.5 });
const STEP = 1 / 240;
const STEPS_PER_FRAME = 4;
const MAX_SECONDS = 5;
const REST_SPEED = 0.005;

const gltfLoader = new GLTFLoader();
const textureLoader = new TextureLoader();
const meshCache = new Map();
const materialCache = new Map();

function assetUrl(base, file) {
  return `${String(base || "/").replace(/\/?$/, "/")}${file}`;
}

function loadGltf(url) {
  if (!meshCache.has(url)) meshCache.set(url, gltfLoader.loadAsync(url));
  return meshCache.get(url);
}

function loadTexture(url, colorSpace) {
  return textureLoader.loadAsync(url).then((texture) => {
    texture.flipY = false;
    texture.colorSpace = colorSpace;
    return texture;
  });
}

// The material of a style, as Owlbear Rodeo Dice sets it up (src/materials/*): albedo in sRGB, the packed
// occlusion/roughness/metalness and the normal map linear; glass uses a transmission mask instead.
function loadMaterial(base, key) {
  const cacheKey = `${base}|${key}`;
  if (materialCache.has(cacheKey)) return materialCache.get(cacheKey);
  const style = assets.styles[key] || assets.styles[DEFAULT_DICE_STYLE];
  const promise = Promise.all(Object.entries(style.maps).map(([map, file]) => (
    loadTexture(assetUrl(base, file), map === "albedo" ? SRGBColorSpace : LinearSRGBColorSpace).then((texture) => [map, texture])
  ))).then((entries) => {
    const maps = Object.fromEntries(entries);
    const params = { ...style.params };
    for (const colorKey of ["sheenColor", "attenuationColor"]) if (params[colorKey]) params[colorKey] = new Color(params[colorKey]);
    const material = style.material === "physical" ? new MeshPhysicalMaterial(params) : new MeshStandardMaterial(params);
    material.map = maps.albedo || null;
    if (maps.orm) {
      material.aoMap = maps.orm;
      material.roughnessMap = maps.orm;
      material.metalnessMap = maps.orm;
    }
    if (maps.normal) material.normalMap = maps.normal;
    if (maps.mask) material.transmissionMap = maps.mask;
    return material;
  });
  materialCache.set(cacheKey, promise);
  return promise;
}

function firstMesh(gltf) {
  let found = null;
  gltf.scene.traverse((object) => { if (!found && object.isMesh) found = object; });
  return found;
}

const shapeCache = new Map();

// The die's collider as a cannon-es convex polyhedron centred on the die's centre (the body's origin).
function dieShape(key) {
  if (shapeCache.has(key)) return shapeCache.get(key);
  const entry = assets.dice[key];
  const centre = dieCentroid(entry);
  const points = entry.collider.map(([x, y, z]) => new Vector3(x - centre[0], y - centre[1], z - centre[2]));
  const hull = new ConvexHull().setFromPoints(points);
  const index = (point) => points.findIndex((candidate) => candidate.distanceToSquared(point) < 1e-12);
  const faces = hull.faces.map((face) => {
    const loop = [];
    let edge = face.edge;
    do {
      loop.push(index(edge.head().point));
      edge = edge.next;
    } while (edge !== face.edge);
    return loop;
  });
  const shape = new ConvexPolyhedron({ vertices: points.map((p) => new Vec3(p.x, p.y, p.z)), faces });
  shapeCache.set(key, shape);
  return shape;
}

// Plays the physics of a throw in advance: the pose of every die at 60 frames a second until all of them rest, and
// every time a die starts touching another die, the floor or a wall (lot D-5: the impact sounds). `box` (TD-10 of the
// VTT): the walls, { cx, cz, halfX, halfZ, roof }; the tray's by default.
const TRAY_BOX = Object.freeze({ cx: 0, cz: 0, halfX: TRAY.halfWidth, halfZ: TRAY.halfDepth, roof: TRAY.roof });
function simulate(dice, throws, box = TRAY_BOX) {
  const world = new World({ gravity: new Vec3(0, -9.81 * 2, 0), allowSleep: false });
  world.solver.iterations = 12;
  const diceMaterial = new Material("dice");
  const floorMaterial = new Material("floor");
  const wallMaterial = new Material("wall");
  // Rapier averages the two materials' values: the Dice's leather floor, wooden walls and dice give these.
  world.addContactMaterial(new ContactMaterial(diceMaterial, floorMaterial, { friction: 5.05, restitution: 0.25 }));
  world.addContactMaterial(new ContactMaterial(diceMaterial, wallMaterial, { friction: 0.55, restitution: 0.45 }));
  world.addContactMaterial(new ContactMaterial(diceMaterial, diceMaterial, { friction: 0.1, restitution: 0 }));
  const surfaces = new Map();
  const wall = (position, axis, angle, material, surface = "wood") => {
    const body = new Body({ mass: 0, material, shape: new Plane() });
    surfaces.set(body, surface);
    body.position.set(...position);
    body.quaternion.setFromAxisAngle(new Vec3(...axis), angle);
    world.addBody(body);
  };
  wall([0, 0, 0], [1, 0, 0], -Math.PI / 2, floorMaterial, "leather");
  wall([0, box.roof ?? TRAY.roof, 0], [1, 0, 0], Math.PI / 2, wallMaterial, null);
  wall([box.cx + box.halfX, 0, 0], [0, 1, 0], -Math.PI / 2, wallMaterial);
  wall([box.cx - box.halfX, 0, 0], [0, 1, 0], Math.PI / 2, wallMaterial);
  wall([0, 0, box.cz + box.halfZ], [0, 1, 0], Math.PI, wallMaterial);
  wall([0, 0, box.cz - box.halfZ], [0, 1, 0], 0, wallMaterial);

  const bodies = dice.map((die, index) => {
    const shape = dieShape(die.key);
    const density = Number(assets.styles[die.style]?.density) || 1;
    const body = new Body({ mass: shape.volume() * density * 1000, material: diceMaterial, shape });
    const t = throws[index];
    body.position.set(t.position.x, t.position.y, t.position.z);
    body.quaternion.set(t.rotation.x, t.rotation.y, t.rotation.z, t.rotation.w);
    body.quaternion.normalize();
    body.velocity.set(t.velocity.x, t.velocity.y, t.velocity.z);
    body.angularVelocity.set(t.angularVelocity.x, t.angularVelocity.y, t.angularVelocity.z);
    world.addBody(body);
    return body;
  });

  const indexOf = new Map(bodies.map((body, index) => [body, index]));
  const impacts = [];
  const impact = (body, other) => {
    const die = indexOf.get(body);
    if (die === undefined) return;
    const surface = indexOf.has(other) ? "dice" : surfaces.get(other);
    if (!surface) return;
    impacts.push({ die, surface, frame: frames.length, time: frames.length / 60, speed: body.velocity.length(), x: body.position.x });
  };
  world.addEventListener("beginContact", ({ bodyA, bodyB }) => {
    impact(bodyA, bodyB);
    impact(bodyB, bodyA);
  });

  const frames = [];
  const record = () => frames.push(bodies.map((body) => ({
    position: [body.position.x, body.position.y, body.position.z],
    quaternion: { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w },
  })));
  record();
  const maxFrames = Math.ceil(MAX_SECONDS / (STEP * STEPS_PER_FRAME));
  let restingFrames = 0;
  for (let frame = 0; frame < maxFrames && restingFrames < 15; frame += 1) {
    for (let step = 0; step < STEPS_PER_FRAME; step += 1) world.step(STEP);
    record();
    const resting = bodies.every((body) => body.velocity.length() + body.angularVelocity.length() < REST_SPEED * 20);
    restingFrames = resting ? restingFrames + 1 : 0;
  }
  return { frames, impacts };
}

// A die drawn as the physics moves it: `body` takes the body's pose, `pivot` the symmetry that shows the value drawn.
async function makeDieObject(base, key, style) {
  const entry = assets.dice[key];
  const [gltf, material] = await Promise.all([loadGltf(assetUrl(base, entry.mesh)), loadMaterial(base, style)]);
  const mesh = firstMesh(gltf).clone();
  mesh.material = material;
  mesh.castShadow = true;
  mesh.rotation.set(...entry.meshRotation);
  // The asset's frame: scaled like the collider, then moved so the die's centre is the body's origin.
  const assetFrame = new Group();
  assetFrame.scale.setScalar(entry.scale);
  assetFrame.add(mesh);
  const centre = dieCentroid(entry);
  const container = new Group();
  container.position.set(-centre[0], -centre[1], -centre[2]);
  container.add(assetFrame);
  const pivot = new Group();
  pivot.add(container);
  const body = new Group();
  body.add(pivot);
  return { body, pivot };
}

// The dice of a record, the values of `final` shown by the symmetries that take each die from where the physics left
// its top number (TD-1 of the VTT: the values may arrive after the throw was simulated). Returns the values shown.
function showValues(objects, dice, last) {
  return dice.map((die, index) => {
    const entry = assets.dice[die.key];
    const landed = upFaceValue(entry, last[index].quaternion);
    const symmetry = faceSymmetry(entry, die.value, landed) || { x: 0, y: 0, z: 0, w: 1 };
    objects[index].pivot.quaternion.set(symmetry.x, symmetry.y, symmetry.z, symmetry.w);
    return upFaceValue(entry, multiplyQuaternions(last[index].quaternion, symmetry));
  });
}

// The tray drawn in `canvas`. roll(record, { style }) throws the record's dice and resolves with the values shown.
// `values` (TD-1 of the VTT): a promise of the record with the real values, when `record` holds only the shapes and
// the throws (diceRollPlaceholder): the throw is simulated meanwhile, and the dice turn to the values once they
// arrive. If it fails, the tray empties and roll fails with its reason.
export async function createDiceTray({ canvas, base = import.meta.env?.BASE_URL || "/", reducedMotion = null } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 0.5, 0.1, 20);
  camera.position.set(0, 4.3, 0);
  camera.rotation.set(-Math.PI / 2, 0, 0);

  const light = new DirectionalLight(0xffffff, 1.2);
  light.position.set(0.6, 3, 0.4);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 5 });
  light.shadow.radius = 4;
  scene.add(light);

  const pmrem = new PMREMGenerator(renderer);
  const environment = new HDRLoader().loadAsync(assetUrl(base, assets.environment)).then((texture) => {
    scene.environment = pmrem.fromEquirectangular(texture).texture;
    texture.dispose();
  });

  const tray = Promise.all([loadGltf(assetUrl(base, assets.tray.mesh)), loadMaterial(base, assets.tray.material)])
    .then(([gltf, material]) => {
      const mesh = firstMesh(gltf).clone();
      mesh.material = material;
      mesh.receiveShadow = true;
      mesh.position.set(0, assets.tray.offsetY, 0);
      const group = new Group();
      group.scale.setScalar(assets.tray.scale);
      group.add(mesh);
      scene.add(group);
    });

  const diceGroup = new Group();
  scene.add(diceGroup);
  let frameRequest = 0;
  let rollRevision = 0;
  // Ends the playback in course: a cancelled animation frame alone left the roll waiting for ever.
  let stopPlayback = null;

  const render = () => renderer.render(scene, camera);
  // The camera looks straight down from just high enough to frame the whole tray, whatever the canvas proportions.
  const resize = (width, height) => {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.y = Math.max((TRAY.halfDepth + 0.09) / tan, (TRAY.halfWidth + 0.09) / (tan * camera.aspect));
    camera.updateProjectionMatrix();
    render();
  };
  const prefersReducedMotion = () => (reducedMotion ?? globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) === true;

  const dieObject = (key, style) => makeDieObject(base, key, style);

  // onImpact({ weight, surface, volume, pan }) is called as each audible impact plays (diceSound.js plays it).
  async function roll(record, { style = DEFAULT_DICE_STYLE, onImpact = null, onPrepare = null, values = null } = {}) {
    const revision = ++rollRevision;
    cancelAnimationFrame(frameRequest);
    stopPlayback?.();
    const physical = physicalDiceOf(record);
    const dice = physical.map((die) => ({ ...physicalDieAsset(die), style }));
    const throws = Array.isArray(record.throws) && record.throws.length === dice.length ? record.throws : null;
    if (!throws) throw new Error("Lancio senza parametri per ogni dado.");
    const [objects] = await Promise.all([
      Promise.all(dice.map((die) => dieObject(die.key, style))),
      environment,
      tray,
    ]);
    if (revision !== rollRevision) return null;

    const { frames, impacts } = simulate(dice, throws);
    const last = frames.at(-1);
    if (values) {
      let final;
      try { final = await values; } catch (error) {
        // The previous roll's dice go too: this one did not happen.
        if (revision === rollRevision) { diceGroup.clear(); render(); }
        throw error;
      }
      if (revision !== rollRevision) return null;
      const real = physicalDiceOf(final).map((die) => ({ ...physicalDieAsset(die), style }));
      if (real.length !== dice.length || real.some((die, index) => die.key !== dice[index].key)) throw new Error("Valori diversi dai dadi lanciati.");
      real.forEach((die, index) => { dice[index] = die; });
    }
    diceGroup.clear();
    for (const object of objects) diceGroup.add(object.body);
    // Each die shows the value drawn: the symmetry that takes it where the physics left the top number.
    const shown = showValues(objects, dice, last);

    const pose = (frame) => {
      frame.forEach((state, index) => {
        objects[index].body.position.set(...state.position);
        objects[index].body.quaternion.set(state.quaternion.x, state.quaternion.y, state.quaternion.z, state.quaternion.w);
      });
      render();
    };
    if (prefersReducedMotion()) {
      pose(last);
      return shown;
    }
    const sounds = typeof onImpact === "function"
      ? audibleImpacts(impacts).map((entry) => ({
        frame: entry.frame,
        weight: dieWeightClass(dice[entry.die].key, style),
        surface: entry.surface,
        volume: entry.volume,
        pan: impactPan(entry.x, TRAY.halfWidth),
      }))
      : [];
    if (sounds.length && typeof onPrepare === "function") {
      await Promise.race([
        Promise.resolve(onPrepare(sounds)).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      if (revision !== rollRevision) return null;
    }
    let nextSound = 0;
    await new Promise((resolve) => {
      let watchdog = null;
      const finish = () => {
        clearTimeout(watchdog);
        if (stopPlayback === finish) stopPlayback = null;
        resolve();
      };
      stopPlayback = finish;
      // Frames that stop coming (a hidden or throttled page) never hold the roll: past the throw's length the dice
      // go straight to where they stop.
      watchdog = setTimeout(() => {
        cancelAnimationFrame(frameRequest);
        if (revision === rollRevision) pose(last);
        finish();
      }, (frames.length / 60) * 1000 + 1500);
      // The clock starts at the first frame: an animation frame's time can come before a performance.now() taken
      // just earlier, and a negative index stopped the roll.
      let start = null;
      const tick = (now) => {
        if (revision !== rollRevision) return finish();
        start ??= now;
        const index = Math.max(0, Math.min(frames.length - 1, Math.floor(((now - start) / 1000) * 60)));
        pose(frames[index]);
        while (nextSound < sounds.length && sounds[nextSound].frame <= index) {
          try { onImpact(sounds[nextSound]); } catch {}
          nextSound += 1;
        }
        if (index >= frames.length - 1) return finish();
        frameRequest = requestAnimationFrame(tick);
      };
      frameRequest = requestAnimationFrame(tick);
    });
    // Cleared or thrown again meanwhile: these dice are gone.
    return revision === rollRevision ? shown : null;
  }

  // An empty tray: the dice of the last throw go away.
  function clear() {
    rollRevision += 1;
    cancelAnimationFrame(frameRequest);
    stopPlayback?.();
    diceGroup.clear();
    render();
  }

  function dispose() {
    rollRevision += 1;
    cancelAnimationFrame(frameRequest);
    stopPlayback?.();
    pmrem.dispose();
    renderer.dispose();
  }

  await Promise.all([environment, tray]);
  render();
  return { roll, clear, resize, render, dispose };
}

// TD-10 of the VTT (docs/STUDIO_TIRADADI.md, TD-D13 (a)): the dice board, the same dice rolling on the map. The canvas
// covers the map (the host's transparent window); an orthographic camera looks straight down, aligned with the map's
// view (setView), so a die lies on the map where it rolls and is as big as a real die beside a miniature. Nothing but
// the dice and their shadows is drawn. Each roll has its own group, walls and physics; several may roll at once.
// - hold(id, record, style, point): the dice of `record` held in the hand over the map point `point`, shaken;
//   move(id, point) follows the pointer; drop(id) lets them go without a throw.
// - throw(id, record, { place, style, values }): thrown from `place` ({ x, y, dpi, box } of diceBoardCore.js), as the
//   tray's roll (values: the promise of the real values). Resolves with the values shown, null if removed meanwhile.
// - restingPoint(id): the map point where the dice stopped; fade(id): they shrink away and are removed.
export async function createDiceBoard({ canvas, base = import.meta.env?.BASE_URL || "/", reducedMotion = null } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // TD-11: on a phone (a finger for a pointer) the canvas over the whole screen is drawn lighter: one pixel per CSS
  // pixel and smaller shadows.
  const light_ = globalThis.matchMedia?.("(pointer: coarse)")?.matches === true;
  renderer.setPixelRatio(light_ ? 1 : Math.min(2, globalThis.devicePixelRatio || 1));

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  camera.position.set(0, 40, 0);
  camera.rotation.set(-Math.PI / 2, 0, 0);
  const light = new DirectionalLight(0xffffff, 1.2);
  light.castShadow = true;
  light.shadow.mapSize.set(light_ ? 512 : 1024, light_ ? 512 : 1024);
  light.shadow.radius = 4;
  scene.add(light);
  scene.add(light.target);
  const pmrem = new PMREMGenerator(renderer);
  const environment = new HDRLoader().loadAsync(assetUrl(base, assets.environment)).then((texture) => {
    scene.environment = pmrem.fromEquirectangular(texture).texture;
    texture.dispose();
  });
  const prefersReducedMotion = () => (reducedMotion ?? globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) === true;
  // TD-11: the time between the frames while the dice move, to measure the laptop with the GM's and the table's windows.
  const frameTimes = [];
  let lastFrame = 0;

  let view = { x: 0, y: 0, scale: 1, dpi: 150, width: 1, height: 1 };
  let unit = boardUnitPx(view.dpi);
  const rolls = new Map();
  let frameRequest = 0;
  let timer = 0;
  let disposed = false;

  const render = () => { if (!disposed) renderer.render(scene, camera); };
  function setView(next) {
    view = { ...view, ...next };
    unit = boardUnitPx(view.dpi);
    Object.assign(camera, boardFrustum(view));
    camera.updateProjectionMatrix();
    // The groups are placed in the world of this view's squares.
    for (const roll of rolls.values()) placeGroup(roll);
    render();
  }
  function resize(width, height) {
    renderer.setSize(width, height, false);
    render();
  }

  // A roll's group at its map point; its dice keep their own size when this scene has other squares than the thrower's.
  function placeGroup(roll) {
    roll.group.position.set(roll.point.x / unit, 0, roll.point.y / unit);
    roll.group.scale.setScalar(roll.dpi ? boardUnitPx(roll.dpi) / unit : 1);
  }

  function newRoll(id, point, dpi) {
    removeRoll(id);
    const group = new Group();
    scene.add(group);
    const roll = { id, group, point: { x: point.x, y: point.y }, dpi, objects: [], hand: false, playing: null, fading: null };
    rolls.set(id, roll);
    placeGroup(roll);
    return roll;
  }

  function removeRoll(id) {
    const roll = rolls.get(id);
    if (!roll) return;
    roll.playing?.finish?.();
    scene.remove(roll.group);
    roll.floor?.geometry.dispose();
    roll.floor?.material.dispose();
    rolls.delete(id);
  }

  // The light and its shadows over the latest roll.
  function lightOver(roll, reach) {
    const at = roll.group.position;
    light.position.set(at.x + 0.6, 6, at.z + 0.4);
    light.target.position.set(at.x, 0, at.z);
    Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 12 });
    light.shadow.camera.updateProjectionMatrix();
  }

  // One clock for every roll: the hands shake, the throws play their frames, the fading dice shrink.
  const animating = () => [...rolls.values()].some((roll) => roll.hand || roll.playing || roll.fading);
  function tick(now) {
    frameRequest = 0;
    timer = 0;
    if (disposed) return;
    if (lastFrame) { frameTimes.push(now - lastFrame); if (frameTimes.length > 2000) frameTimes.shift(); }
    lastFrame = now;
    for (const roll of [...rolls.values()]) {
      if (roll.hand) {
        for (const [index, object] of roll.objects.entries()) {
          const spin = roll.spins[index];
          object.body.quaternion.multiply(spin);
          object.body.position.y = 0.55 + Math.sin(now / 90 + index) * 0.04;
        }
      }
      if (roll.playing) roll.playing.step(now);
      if (roll.fading) {
        const left = 1 - Math.min(1, (now - (roll.fading.start ??= now)) / BOARD_FADE_MS);
        for (const object of roll.objects) object.body.scale.setScalar(Math.max(0.001, left));
        if (left <= 0) { const done = roll.fading.done; removeRoll(roll.id); done(); }
      }
    }
    render();
    if (animating()) schedule();
    else lastFrame = 0;
  }
  // A hidden page draws no animation frames: a timer keeps the clock going.
  function schedule() {
    if (frameRequest || timer) return;
    if (globalThis.document?.hidden) timer = setTimeout(() => tick(performance.now()), 16);
    else frameRequest = requestAnimationFrame(tick);
  }

  async function hold(id, record, style = DEFAULT_DICE_STYLE, point) {
    const physical = physicalDiceOf(record);
    const roll = newRoll(id, point, view.dpi);
    roll.hand = true;
    const objects = await Promise.all(physical.map((die) => makeDieObject(base, physicalDieAsset(die).key, style)));
    if (rolls.get(id) !== roll || !roll.hand) return;
    roll.objects = objects;
    roll.spins = objects.map(() => new Quaternion().setFromAxisAngle(new Vector3(Math.random(), Math.random(), Math.random()).normalize(), 0.12 + Math.random() * 0.1));
    const ring = 0.12 + objects.length * 0.015;
    objects.forEach((object, index) => {
      const angle = (index / Math.max(1, objects.length)) * Math.PI * 2;
      object.body.position.set(objects.length > 1 ? Math.cos(angle) * ring : 0, 0.55, objects.length > 1 ? Math.sin(angle) * ring : 0);
      roll.group.add(object.body);
    });
    lightOver(roll, 1.5);
    schedule();
  }

  function move(id, point) {
    const roll = rolls.get(id);
    if (!roll?.hand) return;
    roll.point = { x: point.x, y: point.y };
    placeGroup(roll);
    lightOver(roll, 1.5);
    schedule();
  }

  function drop(id) {
    removeRoll(id);
    render();
  }

  async function throwDice(id, record, { place, style = DEFAULT_DICE_STYLE, values = null, onImpact = null, onPrepare = null } = {}) {
    const physical = physicalDiceOf(record);
    const dice = physical.map((die) => ({ ...physicalDieAsset(die), style }));
    const throws = Array.isArray(record.throws) && record.throws.length === dice.length ? record.throws : null;
    if (!throws) throw new Error("Lancio senza parametri per ogni dado.");
    const roll = newRoll(id, { x: place.x, y: place.y }, place.dpi);
    const box = { ...place.box, roof: 4 };
    const [objects] = await Promise.all([Promise.all(dice.map((die) => makeDieObject(base, die.key, style))), environment]);
    if (rolls.get(id) !== roll) return null;
    roll.objects = objects;
    // The shadows fall on an invisible floor over the box.
    roll.floor = new Mesh(new PlaneGeometry(box.halfX * 2 + 1, box.halfZ * 2 + 1), new ShadowMaterial({ opacity: 0.38 }));
    roll.floor.rotation.x = -Math.PI / 2;
    roll.floor.position.set(box.cx, 0, box.cz);
    roll.floor.receiveShadow = true;
    roll.group.add(roll.floor);
    lightOver(roll, Math.max(box.halfX, box.halfZ) + 0.6);

    const { frames, impacts } = simulate(dice, throws, box);
    const last = frames.at(-1);
    const pose = (frame) => frame.forEach((state, index) => {
      objects[index].body.position.set(...state.position);
      objects[index].body.quaternion.set(state.quaternion.x, state.quaternion.y, state.quaternion.z, state.quaternion.w);
    });
    for (const object of objects) roll.group.add(object.body);
    pose(frames[0]);
    // TD-11: the dice's shaders compiled and their pictures sent to the GPU now, while the values are on their way,
    // not on the first frame of the throw (a stall of about 0,3 s, the first throw of a window).
    const warm = renderer.compileAsync(scene, camera).then(render).catch(() => {});
    if (values) {
      let final;
      try { final = await values; } catch (error) { removeRoll(id); render(); throw error; }
      if (rolls.get(id) !== roll) return null;
      const real = physicalDiceOf(final).map((die) => ({ ...physicalDieAsset(die), style }));
      if (real.length !== dice.length || real.some((die, index) => die.key !== dice[index].key)) throw new Error("Valori diversi dai dadi lanciati.");
      real.forEach((die, index) => { dice[index] = die; });
    }
    const shown = showValues(objects, dice, last);
    roll.rest = last;
    await warm;
    if (rolls.get(id) !== roll) return null;
    if (prefersReducedMotion()) {
      pose(last);
      render();
      return shown;
    }
    const sounds = typeof onImpact === "function"
      ? audibleImpacts(impacts).map((entry) => ({
        frame: entry.frame, weight: dieWeightClass(dice[entry.die].key, style), surface: entry.surface, volume: entry.volume, pan: 0,
      }))
      : [];
    if (sounds.length && typeof onPrepare === "function") {
      await Promise.race([Promise.resolve(onPrepare(sounds)).catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1500))]);
      if (rolls.get(id) !== roll) return null;
    }
    await new Promise((resolve) => {
      let start = null;
      let nextSound = 0;
      const watchdog = setTimeout(() => finish(), (frames.length / 60) * 1000 + 1500);
      const finish = () => {
        clearTimeout(watchdog);
        if (roll.playing === playing) roll.playing = null;
        pose(last);
        resolve();
      };
      const playing = {
        finish,
        step(now) {
          start ??= now;
          const index = Math.max(0, Math.min(frames.length - 1, Math.floor(((now - start) / 1000) * 60)));
          pose(frames[index]);
          while (nextSound < sounds.length && sounds[nextSound].frame <= index) {
            try { onImpact(sounds[nextSound]); } catch {}
            nextSound += 1;
          }
          if (index >= frames.length - 1) finish();
        },
      };
      roll.playing = playing;
      schedule();
    });
    render();
    return rolls.get(id) === roll ? shown : null;
  }

  // Where the dice of a roll stopped, on the map: the middle across, the highest die up the screen (the label goes
  // above them all, TD-11); null for a roll that is not there.
  function restingPoint(id) {
    const roll = rolls.get(id);
    if (!roll?.rest?.length) return null;
    const scale = roll.group.scale.x;
    const across = roll.rest.reduce((sum, state) => sum + state.position[0], 0) / roll.rest.length;
    const top = Math.min(...roll.rest.map((state) => state.position[2]));
    return { x: roll.point.x + across * scale * unit, y: roll.point.y + top * scale * unit };
  }

  function fade(id) {
    const roll = rolls.get(id);
    if (!roll) return Promise.resolve();
    if (prefersReducedMotion()) { removeRoll(id); render(); return Promise.resolve(); }
    return new Promise((done) => {
      roll.playing?.finish?.();
      roll.hand = false;
      roll.fading = { start: null, done };
      schedule();
    });
  }

  const count = () => rolls.size;
  // The frames drawn since the last call: how many, the mean and the worst time between two, in ms.
  function frameStats() {
    const times = frameTimes.splice(0);
    if (!times.length) return { frames: 0, meanMs: 0, worstMs: 0 };
    const sorted = [...times].sort((a, b) => a - b);
    return {
      frames: times.length,
      meanMs: Math.round((times.reduce((sum, time) => sum + time, 0) / times.length) * 10) / 10,
      p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
      worstMs: Math.round(sorted.at(-1) * 10) / 10,
    };
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(frameRequest);
    clearTimeout(timer);
    for (const id of [...rolls.keys()]) removeRoll(id);
    pmrem.dispose();
    renderer.dispose();
  }

  await environment;
  render();
  return { setView, resize, hold, move, drop, throw: throwDice, restingPoint, fade, count, frameStats, render, dispose };
}
