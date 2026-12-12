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
import { BOARD_FADE_MS, BOARD_HAND_HEIGHT, BOARD_PERSPECTIVE, BOARD_REST_HEIGHT, BOARD_TURN_MS, BOARD_MAX_SECONDS, BOARD_UNIT_SCREEN_PX, boardDiceScale, boardFrustum, boardHandPlaces, boardHandPull, boardUnitPx } from "./diceBoardCore.js";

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
// TD-25: the frames of the moving styles when no die moves (about 30 a second: they change slowly).
const STYLE_FRAME_MS = 33;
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

// TD-25 of the VTT (TD-D22 (c)): the styles that move ("animation" in src/diceAssets.json). "flow": the glow runs over
// the die, from dark to bright (lava); "pulse": the glow breathes, from dim to full (phosphor); "shimmer": a band of
// rainbow light sweeps over the die (pearl, crystal). Flow and shimmer are computed in the shader on the die's own
// points, so that they cross the faces without seams. The bright parts stay below white: the tone mapping would flatten
// a change there. One clock for all of them, set by the board (animateDiceMaterials) only while such a die is on it and
// motion is allowed.
const animatedMaterials = [];
const flowTime = { value: 0 };
const SHADER_VERTEX = ["#include <common>", "#include <common>\nvarying vec3 vDiePoint;", "#include <begin_vertex>", "#include <begin_vertex>\nvDiePoint = position;"];
const SHADER_COMMON = "#include <common>\nvarying vec3 vDiePoint;\nuniform float uDiceTime;\n" +
  "float diceFlow(vec3 p, float t) {\n" +
  "  float a = sin(p.x * 3.4 + t * 2.2 + sin(p.y * 2.6 - t * 1.4) * 1.8);\n" +
  "  float b = sin(p.z * 3.0 - t * 1.8 + sin(p.x * 2.1 + t * 1.1) * 1.6);\n" +
  "  return clamp(0.5 + 0.3 * (a + b), 0.0, 1.0);\n}\n" +
  "vec3 diceRainbow(vec3 p, float t) {\n" +
  "  float s = dot(p, normalize(vec3(0.8, 0.45, 0.35)));\n" +
  "  float band = pow(0.5 + 0.5 * sin(s * 2.4 - t * 2.0), 6.0);\n" +
  "  vec3 hue = 0.5 + 0.5 * cos(6.2831 * (s * 0.4 + t * 0.12 + vec3(0.0, 0.33, 0.67)));\n" +
  "  return hue * band;\n}";
const SHADER_EMISSIVE = {
  flow: "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.08 + 1.25 * pow(diceFlow(vDiePoint, uDiceTime), 1.6);",
  shimmer: "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diceRainbow(vDiePoint, uDiceTime) * DICE_SHIMMER;",
};

function animateMaterial(material, kind, strength = 0.45) {
  if (SHADER_EMISSIVE[kind]) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uDiceTime = flowTime;
      shader.vertexShader = shader.vertexShader.replace(SHADER_VERTEX[0], SHADER_VERTEX[1]).replace(SHADER_VERTEX[2], SHADER_VERTEX[3]);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", SHADER_COMMON)
        .replace("#include <emissivemap_fragment>", SHADER_EMISSIVE[kind].replace("DICE_SHIMMER", strength.toFixed(3)));
    };
    material.customProgramCacheKey = () => `dice-${kind}-${strength}`;
  }
  animatedMaterials.push({ material, kind, glow: material.emissiveIntensity });
}

// The moving styles at time `seconds`.
export function animateDiceMaterials(seconds) {
  flowTime.value = seconds;
  for (const { material, kind, glow } of animatedMaterials) {
    if (kind === "pulse") material.emissiveIntensity = glow * (0.12 + 0.88 * (0.5 + 0.5 * Math.sin(seconds * 2.6)) ** 1.5);
  }
}

// The material of a style, as Owlbear Rodeo Dice sets it up (src/materials/*), and TD-24's (generated by
// scripts/make-dice-styles.py): albedo and glow in sRGB, the
// packed occlusion/roughness/metalness, the engraving of the numbers (normal), the relief (bump), the transmission mask,
// the opacity (alpha) and the iridescence's thickness linear.
function loadMaterial(base, key) {
  const cacheKey = `${base}|${key}`;
  if (materialCache.has(cacheKey)) return materialCache.get(cacheKey);
  const style = assets.styles[key] || assets.styles[DEFAULT_DICE_STYLE];
  const promise = Promise.all(Object.entries(style.maps).map(([map, file]) => (
    loadTexture(assetUrl(base, file), map === "albedo" || map === "emissive" ? SRGBColorSpace : LinearSRGBColorSpace).then((texture) => [map, texture])
  ))).then((entries) => {
    const maps = Object.fromEntries(entries);
    const params = { ...style.params };
    for (const colorKey of ["color", "sheenColor", "attenuationColor", "emissive"]) if (params[colorKey]) params[colorKey] = new Color(params[colorKey]);
    const material = style.material === "physical" ? new MeshPhysicalMaterial(params) : new MeshStandardMaterial(params);
    material.map = maps.albedo || null;
    if (maps.orm) {
      material.aoMap = maps.orm;
      material.roughnessMap = maps.orm;
      material.metalnessMap = maps.orm;
    }
    if (maps.normal) material.normalMap = maps.normal;
    if (maps.mask) material.transmissionMap = maps.mask;
    // TD-24: see-through dice (crystal, ice) show the map under the board's transparent canvas: transmission would see
    // only the board's own empty scene.
    if (maps.alpha) material.alphaMap = maps.alpha;
    if (maps.emissive) material.emissiveMap = maps.emissive;
    if (maps.bump) material.bumpMap = maps.bump;
    if (maps.thickness) material.iridescenceThicknessMap = maps.thickness;
    if (style.animation) animateMaterial(material, style.animation, style.animationStrength);
    return material;
  });
  materialCache.set(cacheKey, promise);
  return promise;
}

// TD-24: the pictures of the dice bar are drawn with these materials (scripts/render-dice-previews.mjs).
export { loadGltf as loadDiceMesh, loadMaterial as loadDiceMaterial };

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
// TD-19 of the VTT (TD-D19 (b)): `others` are the dice of the other rolls on the board, in this throw's units around
// its origin: { key, style, position: [x, y, z], quaternion, path }. Without a path a die lies at rest and the throw may
// knock it over: it rolls for real, and its frames come back in `pushed` (one list a die, as `frames`). With a path (its
// own throw still rolling: its poses, one a frame from now) it is an obstacle that keeps its course.
function simulate(dice, throws, box = TRAY_BOX, maxSeconds = MAX_SECONDS, others = []) {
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
  const lying = [];
  const moving = [];
  for (const other of others) {
    const shape = dieShape(other.key);
    const density = Number(assets.styles[other.style]?.density) || 1;
    const path = Array.isArray(other.path) && other.path.length ? other.path : null;
    const body = path
      ? new Body({ mass: 0, type: Body.KINEMATIC, material: diceMaterial, shape })
      : new Body({ mass: shape.volume() * density * 1000, material: diceMaterial, shape });
    body.position.set(...other.position);
    body.quaternion.set(other.quaternion.x, other.quaternion.y, other.quaternion.z, other.quaternion.w);
    body.quaternion.normalize();
    world.addBody(body);
    (path ? moving : lying).push(path ? { body, path } : body);
  }
  const othersSet = new Set([...lying, ...moving.map((entry) => entry.body)]);
  // An obstacle on its course: at its pose of the frame, with the speed to the next one.
  const follow = (frame) => {
    for (const { body, path } of moving) {
      const now = path[Math.min(frame, path.length - 1)];
      const next = path[Math.min(frame + 1, path.length - 1)];
      body.position.set(...now.position);
      body.velocity.set(...[0, 1, 2].map((axis) => (next.position[axis] - now.position[axis]) * 60));
      body.quaternion.set(now.quaternion.x, now.quaternion.y, now.quaternion.z, now.quaternion.w);
    }
  };

  const indexOf = new Map(bodies.map((body, index) => [body, index]));
  const impacts = [];
  const impact = (body, other) => {
    const die = indexOf.get(body);
    if (die === undefined) return;
    const surface = indexOf.has(other) || othersSet.has(other) ? "dice" : surfaces.get(other);
    if (!surface) return;
    impacts.push({ die, surface, frame: frames.length, time: frames.length / 60, speed: body.velocity.length(), x: body.position.x });
  };
  world.addEventListener("beginContact", ({ bodyA, bodyB }) => {
    impact(bodyA, bodyB);
    impact(bodyB, bodyA);
  });

  const frames = [];
  const pushed = lying.map(() => []);
  const poseOf = (body) => ({
    position: [body.position.x, body.position.y, body.position.z],
    quaternion: { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w },
  });
  const record = () => {
    frames.push(bodies.map(poseOf));
    lying.forEach((body, index) => pushed[index].push(poseOf(body)));
  };
  record();
  const maxFrames = Math.ceil(maxSeconds / (STEP * STEPS_PER_FRAME));
  let restingFrames = 0;
  for (let frame = 0; frame < maxFrames && restingFrames < 15; frame += 1) {
    follow(frame);
    for (let step = 0; step < STEPS_PER_FRAME; step += 1) world.step(STEP);
    record();
    const resting = [...bodies, ...lying].every((body) => body.velocity.length() + body.angularVelocity.length() < REST_SPEED * 20);
    restingFrames = resting ? restingFrames + 1 : 0;
  }
  return { frames, impacts, pushed };
}

// A die drawn as the physics moves it: `body` takes the body's pose, `pivot` the symmetry that shows the value drawn.
async function makeDieObject(base, key, style) {
  const entry = assets.dice[key];
  const [gltf, material] = await Promise.all([loadGltf(assetUrl(base, entry.mesh)), loadMaterial(base, style)]);
  const mesh = firstMesh(gltf).clone();
  mesh.material = material;
  mesh.castShadow = true;
  mesh.rotation.set(...entry.meshRotation);
  const animated = Boolean((assets.styles[style] || assets.styles[DEFAULT_DICE_STYLE]).animation);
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
  return { body, pivot, animated };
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
        die: entry.die,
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
// `onMoved(ids)` (TD-19): the rolls whose dice another throw moved, once they are at rest again.
// `onPlayed()` (TD-30): after each frame in which a throw played (its dice moved: where they may be caught).
export async function createDiceBoard({ canvas, base = import.meta.env?.BASE_URL || "/", reducedMotion = null, onMoved = null, onPlayed = null } = {}) {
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
  // TD-15: the dice's size on this screen (CSS pixels of a scene unit), whatever the zoom.
  let unitScreenPx = BOARD_UNIT_SCREEN_PX;
  let diceScale = boardDiceScale(view, unitScreenPx);
  const rolls = new Map();
  // TD-19: the dice turning back to their value after another throw knocked them over (their pivot, in BOARD_TURN_MS).
  const turns = [];
  let frameRequest = 0;
  let timer = 0;
  let disposed = false;

  // TD-21: a die over the map a little bigger, as seen from above (BOARD_PERSPECTIVE). TD-22: the dice of a roll keep
  // their places on the map at any zoom (its group keeps the scale of its throw), each one of the screen's size.
  function heights() {
    for (const roll of rolls.values()) {
      const size = diceScale / roll.group.scale.x;
      for (const object of roll.objects) object.pivot.scale.setScalar(size * (1 + BOARD_PERSPECTIVE * Math.max(0, object.body.position.y - BOARD_REST_HEIGHT)));
    }
  }
  // A point (x, z) of the group of `from` in the group of `to`, the same point of the map. Heights stay in the dice's
  // units: the dice of both are drawn of the screen's size.
  const across = (from, to, x, z) => ({
    x: (from.group.position.x - to.group.position.x + x * from.group.scale.x) / to.group.scale.x,
    z: (from.group.position.z - to.group.position.z + z * from.group.scale.x) / to.group.scale.x,
  });
  const render = () => { if (!disposed) { heights(); renderer.render(scene, camera); } };
  function setView(next) {
    view = { ...view, ...next };
    unit = boardUnitPx(view.dpi);
    diceScale = boardDiceScale(view, unitScreenPx);
    Object.assign(camera, boardFrustum(view));
    camera.updateProjectionMatrix();
    // The groups are placed in the world of this view's squares.
    for (const roll of rolls.values()) placeGroup(roll);
    render();
  }
  function setDiceSize(px) {
    if (!(px > 0)) return;
    unitScreenPx = px;
    setView({});
  }
  function resize(width, height) {
    renderer.setSize(width, height, false);
    render();
  }

  // A roll's group at its map point, its dice of the screen's size at this zoom (TD-15). TD-22: a thrown roll keeps the
  // scale of its throw (`anchored`), so that its dice stay where they are on the map when the view zooms; the hand
  // follows the zoom (its dice go with the pointer).
  function placeGroup(roll) {
    roll.group.position.set(roll.point.x / unit, 0, roll.point.y / unit);
    roll.group.scale.setScalar(!roll.hand && roll.anchored ? roll.anchored : diceScale);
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
    // The dice this roll's throw was moving stay where they are.
    for (const claim of roll.claims ?? []) if (claim.object.pushedBy === roll.id) claim.object.pushedBy = null;
    scene.remove(roll.group);
    roll.floor?.geometry.dispose();
    roll.floor?.material.dispose();
    rolls.delete(id);
  }

  // The light and its shadows over the latest roll (`local`: a point of its group, the hand's middle).
  function lightOver(roll, reach, local = { x: 0, z: 0 }) {
    const scale = roll.group.scale.x;
    const at = { x: roll.group.position.x + local.x * scale, z: roll.group.position.z + local.z * scale };
    light.position.set(at.x + 0.6 * scale, 6 * scale, at.z + 0.4 * scale);
    light.target.position.set(at.x, 0, at.z);
    const wide = reach * scale;
    Object.assign(light.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 0.5 * scale, far: 12 * scale });
    light.shadow.camera.updateProjectionMatrix();
  }

  // One clock for every roll: the hands move, the throws play their frames, the fading dice shrink.
  const animating = () => turns.length > 0 || [...rolls.values()].some((roll) => roll.hand || roll.playing || roll.fading);
  // TD-25: a die of a moving style on the board keeps the clock going, at STYLE_FRAME_MS when nothing else moves.
  const styleMoving = () => !prefersReducedMotion() && [...rolls.values()].some((roll) => roll.objects.some((object) => object.animated));
  let lastTick = 0;
  function tick(now) {
    frameRequest = 0;
    timer = 0;
    if (disposed) return;
    if (lastFrame) { frameTimes.push(now - lastFrame); if (frameTimes.length > 2000) frameTimes.shift(); }
    lastFrame = now;
    const dt = lastTick ? Math.min(0.05, (now - lastTick) / 1000) : 1 / 60;
    lastTick = now;
    let played = false;
    for (const roll of [...rolls.values()]) {
      if (roll.hand) stepHand(roll, dt);
      if (roll.playing) { roll.playing.step(now); played = true; }
      if (roll.fading) {
        const left = 1 - Math.min(1, (now - (roll.fading.start ??= now)) / BOARD_FADE_MS);
        for (const object of roll.objects) object.body.scale.setScalar(Math.max(0.001, left));
        if (left <= 0) { const done = roll.fading.done; removeRoll(roll.id); done(); }
      }
    }
    if (played && typeof onPlayed === "function") { try { onPlayed(); } catch {} }
    for (const turn of [...turns]) {
      const t = Math.min(1, (now - (turn.start ??= now)) / BOARD_TURN_MS);
      turn.pivot.quaternion.slerpQuaternions(turn.from, turn.to, t * t * (3 - 2 * t));
      // A little hop, so that the die turning in place does not sink into the map.
      turn.pivot.position.y = Math.sin(Math.PI * t) * 0.09;
      if (t >= 1) turns.splice(turns.indexOf(turn), 1);
    }
    if (styleMoving()) animateDiceMaterials(now / 1000);
    render();
    if (animating()) schedule();
    else if (styleMoving()) schedule(STYLE_FRAME_MS);
    else { lastFrame = 0; lastTick = 0; }
  }
  // A hidden page draws no animation frames: a timer keeps the clock going.
  function schedule(delay = 0) {
    if (frameRequest || timer) return;
    if (globalThis.document?.hidden || delay) timer = setTimeout(() => tick(performance.now()), delay || 16);
    else frameRequest = requestAnimationFrame(tick);
  }

  // TD-14 (TD-D18 (a)): the dice in the hand, simulated. Each die is pulled by a spring to its place around the pointer
  // (boardHandPull), hanging over the map: they swing, lag behind a quick gesture and knock into one another; a little
  // random twist keeps them turning, as in a shaking hand. Only on this screen: the throw starts from their state when
  // they are let go (release), and that state is what the others replay.
  // TD-20: `starts`, the dice taken from the map: each one's place in the hand's group and orientation, where it lay.
  function handWorld(dice, starts = null) {
    const world = new World({ gravity: new Vec3(0, -9.81 * 2, 0), allowSleep: false });
    world.solver.iterations = 8;
    const diceMaterial = new Material("hand-dice");
    const floorMaterial = new Material("hand-floor");
    world.addContactMaterial(new ContactMaterial(diceMaterial, floorMaterial, { friction: 0.4, restitution: 0.2 }));
    world.addContactMaterial(new ContactMaterial(diceMaterial, diceMaterial, { friction: 0.1, restitution: 0.25 }));
    const floor = new Body({ mass: 0, material: floorMaterial, shape: new Plane() });
    floor.quaternion.setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2);
    world.addBody(floor);
    const places = boardHandPlaces(dice.length);
    const turn = () => (Math.random() - 0.5) * 16;
    const bodies = dice.map((die, index) => {
      const shape = dieShape(die.key);
      const density = Number(assets.styles[die.style]?.density) || 1;
      const body = new Body({ mass: shape.volume() * density * 1000, material: diceMaterial, shape, angularDamping: 0.04 });
      const start = starts?.[index];
      if (start) {
        body.position.set(start.x, start.y, start.z);
        body.quaternion.set(start.quaternion.x, start.quaternion.y, start.quaternion.z, start.quaternion.w);
        body.angularVelocity.set(turn() / 4, turn() / 4, turn() / 4);
      } else {
        body.position.set(places[index].x, BOARD_HAND_HEIGHT, places[index].z);
        body.quaternion.setFromEuler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
        body.angularVelocity.set(turn(), turn(), turn());
      }
      world.addBody(body);
      return body;
    });
    return { world, bodies, places, target: { x: 0, z: 0 }, carry: 0 };
  }

  function stepHand(roll, dt) {
    const hand = roll.handState;
    if (!hand) return;
    hand.carry = Math.min(hand.carry + dt, 1 / 15);
    while (hand.carry >= STEP) {
      hand.bodies.forEach((body, index) => {
        const place = hand.places[index];
        const pull = boardHandPull(body.position, body.velocity, { x: hand.target.x + place.x, y: BOARD_HAND_HEIGHT, z: hand.target.z + place.z });
        body.force.x += pull.x * body.mass;
        body.force.y += pull.y * body.mass;
        body.force.z += pull.z * body.mass;
        const twist = () => (Math.random() - 0.5) * 0.3 * body.mass;
        body.torque.x += twist();
        body.torque.y += twist();
        body.torque.z += twist();
      });
      hand.world.step(STEP);
      hand.carry -= STEP;
    }
    roll.objects.forEach((object, index) => {
      const body = hand.bodies[index];
      if (!body) return;
      object.body.position.set(body.position.x, body.position.y, body.position.z);
      object.body.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    });
    lightOver(roll, 1.5, hand.target);
  }

  // The hand's middle, in its group, for a map point.
  function handLocal(roll, point) {
    const scale = roll.group.scale.x * unit;
    return { x: (point.x - roll.point.x) / scale, z: (point.y - roll.point.y) / scale };
  }

  function hold(id, record, style = DEFAULT_DICE_STYLE, point) {
    const dice = physicalDiceOf(record).map((die) => ({ ...physicalDieAsset(die), style }));
    const roll = newRoll(id, point, view.dpi);
    roll.hand = true;
    roll.style = style;
    roll.keys = dice.map((die) => die.key);
    roll.handState = handWorld(dice);
    schedule();
    // The dice's pictures follow the bodies once loaded.
    roll.loading = "pending";
    return Promise.all(dice.map((die) => makeDieObject(base, die.key, style))).then((objects) => {
      roll.loading = rolls.get(id) !== roll ? "replaced" : !roll.hand ? "not-hand" : "done";
      if (rolls.get(id) !== roll || !roll.hand) return;
      roll.objects = objects;
      for (const object of objects) roll.group.add(object.body);
      void renderer.compileAsync(scene, camera).catch(() => {});
      schedule();
    }).catch((error) => console.warn("[dice-board] mano:", error?.message || error));
  }

  function move(id, point) {
    const roll = rolls.get(id);
    if (!roll?.hand || !roll.handState) return;
    roll.handState.target = handLocal(roll, point);
    schedule();
  }

  // The dice let go at `point` (a map point): their state for the throw, around that point, and the point itself.
  // null without dice in the hand.
  function release(id, point) {
    const roll = rolls.get(id);
    const hand = roll?.hand ? roll.handState : null;
    if (!hand) return null;
    if (point) hand.target = handLocal(roll, point);
    const scale = roll.group.scale.x;
    const origin = { x: roll.point.x + hand.target.x * scale * unit, y: roll.point.y + hand.target.z * scale * unit };
    const dice = hand.bodies.map((body) => ({
      position: { x: body.position.x - hand.target.x, y: body.position.y, z: body.position.z - hand.target.z },
      velocity: { x: body.velocity.x, y: body.velocity.y, z: body.velocity.z },
      angularVelocity: { x: body.angularVelocity.x, y: body.angularVelocity.y, z: body.angularVelocity.z },
      rotation: { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w },
    }));
    return { origin, dice };
  }

  function drop(id) {
    removeRoll(id);
    render();
  }

  // A throw. It plays at once: with `values` (the thrower's, the promise of the server's record) the dice turn to the
  // real values when they arrive, while they tumble (a symmetry of each die: only the numbers move, unseen), or at
  // rest if they come after the roll. The dice of a hand with the same id carry on into the throw.
  async function throwDice(id, record, { place, style = DEFAULT_DICE_STYLE, values = null, onImpact = null, onPrepare = null } = {}) {
    const physical = physicalDiceOf(record);
    const dice = physical.map((die) => ({ ...physicalDieAsset(die), style }));
    const throws = Array.isArray(record.throws) && record.throws.length === dice.length ? record.throws : null;
    if (!throws) throw new Error("Lancio senza parametri per ogni dado.");
    const previous = rolls.get(id);
    const carried = previous?.hand && previous.style === style && previous.objects.length === dice.length ? previous.objects : null;
    const roll = newRoll(id, { x: place.x, y: place.y }, place.dpi);
    roll.anchored = diceScale;
    placeGroup(roll);
    roll.style = style;
    roll.keys = dice.map((die) => die.key);
    const box = { ...place.box, roof: 4 };
    const objects = carried || await Promise.all(dice.map((die) => makeDieObject(base, die.key, style)));
    await environment;
    if (rolls.get(id) !== roll) return null;
    roll.objects = objects;
    // TD-20: the two dice of a d100 go together when one is taken from the map.
    for (const object of objects) object.partner = null;
    physical.forEach((die, index) => {
      if (die.percentile === "tens" && objects[index + 1]) { objects[index].partner = objects[index + 1]; objects[index + 1].partner = objects[index]; }
    });
    // The shadows fall on an invisible floor over the box.
    roll.floor = new Mesh(new PlaneGeometry(box.halfX * 2 + 1, box.halfZ * 2 + 1), new ShadowMaterial({ opacity: 0.38 }));
    roll.floor.rotation.x = -Math.PI / 2;
    roll.floor.position.set(box.cx, 0, box.cz);
    roll.floor.receiveShadow = true;
    roll.group.add(roll.floor);
    lightOver(roll, Math.max(box.halfX, box.halfZ) + 0.6);

    const { others, claims } = othersFor(roll, box);
    const { frames, impacts, pushed } = simulate(dice, throws, box, BOARD_MAX_SECONDS, others);
    const last = frames.at(-1);
    roll.rest = last;
    roll.frames = frames;
    roll.frameIndex = 0;
    // For the tests: how far each die went on the map and how much it turned (radians), from its throw to rest.
    roll.motion = dice.map((_, index) => {
      let distance = 0;
      let turned = 0;
      for (let at = 1; at < frames.length; at += 1) {
        const [a, b] = [frames[at - 1][index], frames[at][index]];
        distance += Math.hypot(b.position[0] - a.position[0], b.position[2] - a.position[2]);
        const dot = Math.abs(a.quaternion.x * b.quaternion.x + a.quaternion.y * b.quaternion.y + a.quaternion.z * b.quaternion.z + a.quaternion.w * b.quaternion.w);
        turned += 2 * Math.acos(Math.min(1, dot));
      }
      return { distance: Math.round(distance * 100) / 100, turned: Math.round(turned * 10) / 10, seconds: Math.round((frames.length / 60) * 10) / 10 };
    });
    // TD-19: the dice at rest that this throw may knock over are moved by it until it is over.
    roll.claims = claims;
    for (const claim of claims) claim.object.pushedBy = roll.id;
    const posePushed = (index) => {
      for (const claim of claims) {
        if (claim.object.pushedBy !== roll.id || rolls.get(claim.owner.id) !== claim.owner) continue;
        const state = pushed[claim.slot][Math.min(index, pushed[claim.slot].length - 1)];
        const at = across(roll, claim.owner, state.position[0], state.position[2]);
        claim.object.body.position.set(at.x, state.position[1], at.z);
        claim.object.body.quaternion.set(state.quaternion.x, state.quaternion.y, state.quaternion.z, state.quaternion.w);
      }
    };
    const pose = (at) => {
      frames[at].forEach((state, index) => {
        // TD-30: a die caught while rolling has left the throw.
        if (roll.caught?.has(objects[index])) return;
        objects[index].body.position.set(...state.position);
        objects[index].body.quaternion.set(state.quaternion.x, state.quaternion.y, state.quaternion.z, state.quaternion.w);
      });
      roll.frameIndex = at;
      posePushed(at);
    };
    for (const object of objects) roll.group.add(object.body);
    pose(0);

    let shown = null;
    let failed = null;
    const apply = (final) => {
      const real = physicalDiceOf(final).map((die) => ({ ...physicalDieAsset(die), style }));
      if (real.length !== dice.length || real.some((die, index) => die.key !== dice[index].key)) throw new Error("Valori diversi dai dadi lanciati.");
      shown = showValues(objects, real, last);
      roll.real = real;
    };
    const arrived = values
      ? Promise.resolve(values).then((final) => { if (rolls.get(id) === roll) apply(final); }).catch((error) => { failed = error; })
      : Promise.resolve(apply(record));
    if (!values) await arrived;
    // Without a hand the dice's shaders compile now (a stall of about 0,3 s on the first frame otherwise, TD-11).
    if (!carried) await renderer.compileAsync(scene, camera).then(render).catch(() => {});
    if (rolls.get(id) !== roll) return null;
    const sounds = typeof onImpact === "function"
      ? audibleImpacts(impacts).map((entry) => ({
        frame: entry.frame, weight: dieWeightClass(dice[entry.die].key, style), surface: entry.surface, volume: entry.volume, pan: 0,
      }))
      : [];
    // The sounds are prepared while the dice already roll: a sound not ready yet is not played.
    if (sounds.length && typeof onPrepare === "function") void Promise.resolve(onPrepare(sounds)).catch(() => {});
    if (!prefersReducedMotion()) {
      await new Promise((resolve) => {
        let start = null;
        let nextSound = 0;
        const watchdog = setTimeout(() => finish(), (frames.length / 60) * 1000 + 1500);
        const finish = () => {
          clearTimeout(watchdog);
          if (roll.playing === playing) roll.playing = null;
          resolve();
        };
        const playing = {
          finish,
          step(now) {
            start ??= now;
            const index = Math.max(0, Math.min(frames.length - 1, Math.floor(((now - start) / 1000) * 60)));
            pose(index);
            while (nextSound < sounds.length && sounds[nextSound].frame <= index) {
              if (!roll.caught?.has(objects[sounds[nextSound].die])) { try { onImpact(sounds[nextSound]); } catch {} }
              nextSound += 1;
            }
            if (index >= frames.length - 1 || failed) finish();
          },
        };
        roll.playing = playing;
        schedule();
      });
    }
    await arrived;
    if (failed) { if (rolls.get(id) === roll) removeRoll(id); render(); throw failed; }
    if (rolls.get(id) !== roll) return null;
    pose(frames.length - 1);
    settle(roll, claims);
    // TD-30: the dice caught while rolling are not this roll's any more.
    if (roll.caught?.size) {
      const kept = objects.map((_, index) => index).filter((index) => !roll.caught.has(objects[index]));
      roll.objects = kept.map((index) => objects[index]);
      roll.keys = kept.map((index) => roll.keys[index]);
      if (roll.real) roll.real = kept.map((index) => roll.real[index]);
      roll.rest = kept.map((index) => last[index]);
    }
    roll.caught = null;
    roll.done = true;
    render();
    return shown;
  }

  // TD-19 (TD-D19 (b)): the dice of the other rolls for a throw, in its units around its origin. Those at rest inside
  // its walls lie on the map and may be knocked over; a roll still rolling keeps its course, an obstacle; the dice
  // another throw is moving are obstacles where they are. `claims` says which roll's die each lying one is.
  function othersFor(roll, box) {
    const others = [];
    const claims = [];
    for (const other of rolls.values()) {
      if (other === roll || other.hand || other.fading || !other.objects.length || !other.keys) continue;
      const here = (x, y, z) => { const at = across(other, roll, x, z); return [at.x, y, at.z]; };
      other.objects.forEach((object, index) => {
        const key = other.keys[index];
        if (!key || other.caught?.has(object)) return;
        const at = object.body.position;
        const q = object.body.quaternion;
        const position = here(at.x, at.y, at.z);
        const quaternion = { x: q.x, y: q.y, z: q.z, w: q.w };
        let path = null;
        if (object.pushedBy) path = [{ position, quaternion }];
        else if (!other.done) {
          path = other.frames
            ? other.frames.slice(other.frameIndex ?? 0).map((frame) => ({ position: here(...frame[index].position), quaternion: frame[index].quaternion }))
            : [{ position, quaternion }];
        } else if (Math.abs(position[0] - box.cx) > box.halfX - 0.05 || Math.abs(position[2] - box.cz) > box.halfZ - 0.05) return;
        if (!path) claims.push({ owner: other, object, index, slot: claims.length, from: { position, quaternion } });
        others.push({ key, style: other.style, position, quaternion, path });
      });
    }
    return { others, claims };
  }

  // The dice a throw moved, at rest: their roll keeps their new place, and each turns back to its value when another
  // face ended on top (a short turn, seen: TD-D19 (b)).
  function settle(roll, claims) {
    const moved = new Set();
    for (const claim of claims) {
      if (claim.object.pushedBy !== roll.id) continue;
      claim.object.pushedBy = null;
      const owner = claim.owner;
      if (rolls.get(owner.id) !== owner) continue;
      const index = owner.objects.indexOf(claim.object);
      if (index < 0) continue;
      const body = claim.object.body;
      const quaternion = { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w };
      // Where it lay, in its roll's group.
      const lay = across(roll, owner, claim.from.position[0], claim.from.position[2]);
      const shift = Math.hypot(body.position.x - lay.x, body.position.z - lay.z);
      const turned = 1 - Math.abs(quaternion.x * claim.from.quaternion.x + quaternion.y * claim.from.quaternion.y + quaternion.z * claim.from.quaternion.z + quaternion.w * claim.from.quaternion.w);
      if (shift < 0.002 && turned < 1e-5) continue;
      moved.add(owner.id);
      if (owner.rest?.[index]) owner.rest[index] = { position: [body.position.x, body.position.y, body.position.z], quaternion };
      const real = owner.real?.[index];
      if (!real) continue;
      const entry = assets.dice[real.key];
      const symmetry = faceSymmetry(entry, real.value, upFaceValue(entry, quaternion)) || { x: 0, y: 0, z: 0, w: 1 };
      const to = new Quaternion(symmetry.x, symmetry.y, symmetry.z, symmetry.w);
      const pivot = claim.object.pivot;
      if (pivot.quaternion.angleTo(to) < 1e-3) continue;
      if (prefersReducedMotion()) { pivot.quaternion.copy(to); continue; }
      for (const turn of turns.filter((item) => item.pivot === pivot)) turns.splice(turns.indexOf(turn), 1);
      turns.push({ pivot, from: pivot.quaternion.clone(), to, start: null });
      schedule();
    }
    if (moved.size && typeof onMoved === "function") { try { onMoved([...moved]); } catch {} }
  }

  // TD-20 (TD-D20 (a)): the dice at rest that a pointer may take from the map: each one's roll, its index there and
  // its map point. Not the dice of a roll fading, nor those another throw is moving; TD-30: those of a roll still
  // rolling once its values are on them (caught on the fly).
  function liftable() {
    const list = [];
    for (const roll of rolls.values()) {
      if (roll.hand || roll.fading || !roll.objects.length) continue;
      // TD-30: a die still rolling may be caught too, once the values are on the dice.
      if (!roll.done && !(roll.playing && roll.real)) continue;
      const scale = roll.group.scale.x * unit;
      roll.objects.forEach((object, index) => {
        if (object.pushedBy || roll.caught?.has(object)) return;
        list.push({ id: roll.id, index, x: roll.point.x + object.body.position.x * scale, y: roll.point.y + object.body.position.z * scale });
      });
    }
    return list;
  }

  // TD-20: the dice `indices` of the roll `fromId` taken in a new hand `id` at the map point `point`, from where they
  // lie: the spring lifts them, a d100 with both its dice. Their roll keeps the others (none left: it goes).
  // { sides: the dice taken, a d100 as 100; style, emptied }, or null.
  function lift(fromId, indices, id, point) {
    const from = rolls.get(fromId);
    if (!from || from.hand || from.fading || !from.keys) return null;
    // TD-30: a die caught while rolling leaves the throw, which plays on with the others.
    const rolling = !from.done;
    if (rolling && !(from.playing && from.real)) return null;
    const asked = [...new Set(indices)].filter((index) => Number.isInteger(index) && index >= 0 && index < from.objects.length);
    const withPartners = asked.flatMap((index) => [index, from.objects.indexOf(from.objects[index].partner)]).filter((index) => index >= 0);
    const picked = [...new Set(withPartners)].sort((a, b) => a - b);
    if (!picked.length || picked.some((index) => from.objects[index].pushedBy || from.caught?.has(from.objects[index]))) return null;
    const scale = from.group.scale.x * unit;
    const objects = picked.map((index) => from.objects[index]);
    const keys = picked.map((index) => from.keys[index]);
    const sides = picked
      .filter((index) => !(from.keys[index] === "d10" && from.objects[index].partner))
      .map((index) => (from.keys[index] === "d100" ? 100 : Number(from.keys[index].slice(1))));
    const lying = objects.map((object) => ({
      map: { x: from.point.x + object.body.position.x * scale, y: from.point.y + object.body.position.z * scale },
      y: object.body.position.y,
      quaternion: object.body.quaternion.clone(),
    }));
    if (rolling) {
      from.caught ??= new Set();
      for (const object of objects) from.caught.add(object);
    } else {
      for (const index of [...picked].reverse()) {
        from.objects.splice(index, 1);
        from.keys.splice(index, 1);
        from.real?.splice(index, 1);
        from.rest?.splice(index, 1);
      }
    }
    for (const object of objects) from.group.remove(object.body);
    const emptied = rolling ? from.objects.every((object) => from.caught.has(object)) : !from.objects.length;
    const style = from.style;
    if (emptied) removeRoll(fromId);
    const roll = newRoll(id, point, view.dpi);
    roll.hand = true;
    roll.style = style;
    roll.keys = keys;
    roll.loading = "done";
    const handScale = roll.group.scale.x * unit;
    roll.handState = handWorld(keys.map((key) => ({ key, style })), lying.map((entry) => ({
      x: (entry.map.x - roll.point.x) / handScale, y: entry.y, z: (entry.map.y - roll.point.y) / handScale, quaternion: entry.quaternion,
    })));
    roll.objects = objects;
    for (const object of objects) { object.pivot.position.y = 0; roll.group.add(object.body); }
    for (const turn of turns.filter((item) => objects.some((object) => object.pivot === item.pivot))) turns.splice(turns.indexOf(turn), 1);
    schedule();
    return { sides, style, emptied };
  }

  // Where the dice of a roll stopped, on the map: the middle across, the highest die up the screen (the label goes
  // above them all, TD-11); null for a roll that is not there.
  function restingPoint(id) {
    const roll = rolls.get(id);
    if (!roll?.rest?.length) return null;
    const scale = roll.group.scale.x;
    const across = roll.rest.reduce((sum, state) => sum + state.position[0], 0) / roll.rest.length;
    const top = Math.min(...roll.rest.map((state) => state.position[2]));
    const bottom = Math.max(...roll.rest.map((state) => state.position[2]));
    // TD-14: also the lowest die, for a label that has no room above the dice (the walls are the view's edges).
    return { x: roll.point.x + across * scale * unit, y: roll.point.y + top * scale * unit, bottom: roll.point.y + bottom * scale * unit };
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
  // TD-15: the rolls on the board, not the dice in a hand (those go with the pointer).
  const thrown = () => [...rolls.values()].filter((roll) => !roll.hand).map((roll) => roll.id);
  // TD-13: the dice of a style loaded and their shaders compiled before the first one is taken from the bar (else the
  // die in the hand shows only once its model has arrived).
  const preloaded = new Map();
  function preload(style = DEFAULT_DICE_STYLE) {
    if (preloaded.has(style)) return preloaded.get(style);
    const keys = [...new Set(Object.keys(assets.dice))];
    const done = Promise.all(keys.map((key) => makeDieObject(base, key, style))).then(async (objects) => {
      const shelf = new Group();
      for (const object of objects) shelf.add(object.body);
      scene.add(shelf);
      await renderer.compileAsync(scene, camera).catch(() => {});
      scene.remove(shelf);
      render();
    }).catch(() => {});
    preloaded.set(style, done);
    return done;
  }

  // For the tests: each roll's map point and its dice in the world (scene units).
  function inspect() {
    return [...rolls.values()].map((roll) => ({
      id: roll.id, hand: Boolean(roll.hand), point: roll.point, scale: roll.group.scale.x, objects: roll.objects.length,
      dice: roll.objects.map((object) => { const at = new Vector3(); object.body.getWorldPosition(at); return [at.x, at.y, at.z].map((n) => Math.round(n * 1000) / 1000); }),
      bodies: roll.handState?.bodies.map((body) => [body.position.x, body.position.y, body.position.z].map((n) => Math.round(n * 1000) / 1000)) ?? null,
      target: roll.handState?.target ?? null,
      loading: roll.loading ?? null,
      // TD-19: the value on top of each die, and the value it must show.
      faces: roll.keys ? roll.objects.map((object, index) => {
        const q = (from) => ({ x: from.x, y: from.y, z: from.z, w: from.w });
        return upFaceValue(assets.dice[roll.keys[index]], multiplyQuaternions(q(object.body.quaternion), q(object.pivot.quaternion)));
      }) : null,
      values: roll.real?.map((die) => die.value) ?? null,
      done: Boolean(roll.done),
      motion: roll.motion ?? null,
      // TD-22: the scale each die is drawn at (the screen's dice: diceScale), after the zoom.
      drawn: roll.objects.map((object) => { heights(); const size = new Vector3(); object.pivot.getWorldScale(size); return Math.round(size.x * 10000) / 10000; }),
      diceScale: Math.round(diceScale * 10000) / 10000,
    }));
  }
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
  return { setView, setDiceSize, diceScale: () => diceScale, resize, hold, move, release, drop, throw: throwDice, restingPoint, fade, count, thrown, liftable, lift, preload, inspect, frameStats, render, dispose };
}
