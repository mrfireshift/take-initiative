// TD-24 of the VTT's docs/STUDIO_TIRADADI.md: draws the picture of each die in each style for the dice bar, with the
// board's own materials and light (src/diceScene.js). The page is opened by scripts/render-dice-previews.mjs, which
// calls window.renderPreviews(), takes each style's pictures from window.previews (one message each: all of them at once
// are too big) and saves them in public/dice/previews/<style>/<die>.png.
import {
  ACESFilmicToneMapping, DirectionalLight, Group, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SRGBColorSpace,
  Vector3, WebGLRenderer,
} from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import assets from "../../src/diceAssets.json";
import { dieCentroid, locatorDirections } from "../../src/diceFaceCore.js";
import { loadDiceMaterial, loadDiceMesh } from "../../src/diceScene.js";

const DICE = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"];
// The number facing the camera: the highest (the d100's tens die, 90; the d4 shows its numbers at the corners).
const SHOWN = { d4: 4, d6: 6, d8: 8, d10: 0, d12: 12, d20: 20, d100: 90 };
// A turn about the line of sight, so that the number stands upright (found by looking at the pictures).
const ROLL = { d4: 0, d6: 4.712, d8: 4.712, d10: 3.1416, d12: 4.712, d20: 4.712, d100: 1.5708 };

const canvas = document.getElementById("canvas");
const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(300, 300, false);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);
const scene = new Scene();
const camera = new PerspectiveCamera(26, 1, 0.1, 50);
const eye = new Vector3(0, 0.9, 3).normalize();
camera.position.copy(eye).multiplyScalar(5);
camera.lookAt(0, 0, 0);
const light = new DirectionalLight(0xffffff, 1.2);
light.position.set(1.5, 4, 2.5);
scene.add(light);
const environment = new HDRLoader().loadAsync(`/${assets.environment}`).then((texture) => {
  scene.environment = new PMREMGenerator(renderer).fromEquirectangular(texture).texture;
  texture.dispose();
});

function findMesh(gltf) {
  let found = null;
  gltf.scene.traverse((object) => { if (!found && object.isMesh) found = object; });
  return found;
}

async function draw(style, die) {
  const entry = assets.dice[die];
  const [gltf, material] = await Promise.all([loadDiceMesh(`/${entry.mesh}`), loadDiceMaterial("/", style)]);
  const mesh = findMesh(gltf).clone();
  mesh.material = material;
  const holder = new Group();
  // As the board builds a die (makeDieObject in src/diceScene.js).
  mesh.rotation.set(...(entry.meshRotation || [0, 0, 0]));
  const inner = new Group();
  inner.scale.setScalar(entry.scale || 1);
  inner.add(mesh);
  const centre = dieCentroid(entry);
  const centred = new Group();
  centred.position.set(-centre[0], -centre[1], -centre[2]);
  centred.add(inner);
  holder.add(centred);
  // The shown number's direction turned to the camera, then turned about the line of sight.
  const direction = new Vector3(...locatorDirections(entry).get(SHOWN[die]));
  const turn = new Quaternion().setFromUnitVectors(direction, eye);
  const roll = new Quaternion().setFromAxisAngle(eye, ROLL[die]);
  holder.quaternion.copy(roll.multiply(turn));
  // The die fills the picture as the Dice's pictures did (about four fifths of it).
  holder.updateMatrixWorld(true);
  const radius = Math.max(...entry.collider.map((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2])));
  holder.scale.setScalar((die === "d4" ? 1.05 : 0.9) / radius);
  scene.add(holder);
  renderer.render(scene, camera);
  const url = canvas.toDataURL("image/png");
  scene.remove(holder);
  return url;
}

// For tuning ROLL by eye: window.tuneRoll = { d6: 1.57 }.
// The generated styles (TD-24); the Dice's own pictures stay as they came.
const GENERATED = Object.keys(assets.styles).filter((key) => assets.styles[key].generated);
window.renderPreviews = async (styles = GENERATED) => {
  Object.assign(ROLL, window.tuneRoll || {});
  await environment;
  window.previews = {};
  for (const style of styles) {
    window.previews[style] = {};
    for (const die of DICE) window.previews[style][die] = await draw(style, die);
    console.log(style);
  }
  return styles;
};
window.previewsReady = true;
