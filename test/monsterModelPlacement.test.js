// DG-5 of the VTT's docs/STUDIO_DATI_DI_GIOCO.md (DG-D8, DG5-D1…D3 (a)): «Posa» and «Assegna» of Dati → Mostri.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monsterModelAssignTargets, monsterModelFromCard, monsterModelPlacementSpot } from "../src/monsterModelCore.js";
import * as obrPlatform from "../src/platform/obr/index.js";
import * as vttPlatform from "../src/platform/vtt/index.js";

const META = "com.thebigpicture.initiative/meta";
const creature = (id, attitude = "enemy", extra = {}) => ({ id, name: id, layer: "CHARACTER", metadata: { [META]: { attitude } }, ...extra });

test("DG-5: «Assegna» raggiunge le creature selezionate, mai un PG, un oggetto attaccato o un altro livello", () => {
  const items = [creature("a"), creature("b", "pc"), creature("c", "neutral"), creature("d", "enemy", { attachedTo: "a" }),
    creature("e", "enemy", { layer: "PROP" }), creature("f")];
  assert.deepEqual(monsterModelAssignTargets(items, ["a", "b", "c", "d", "e"]).map((item) => item.id), ["a", "c"]);
  assert.deepEqual(monsterModelAssignTargets(items, []), []);
});

test("DG5-D3 (a): «Posa» usa la casella al centro della vista, poi la libera più vicina, anello per anello", () => {
  const center = { x: 225, y: 225 };
  assert.deepEqual(monsterModelPlacementSpot(center, 150, []), center);
  assert.deepEqual(monsterModelPlacementSpot(center, 150, [{ x: 230, y: 220 }]), { x: 75, y: 75 });
  const ring = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: 225 + dx * 150, y: 225 + dy * 150 })));
  assert.deepEqual(monsterModelPlacementSpot(center, 150, ring), { x: -75, y: -75 });
});

test("DG5-D2 (a): l'immagine di un mostro senza ritratto, nelle due piattaforme", () => {
  assert.equal(typeof obrPlatform.monsterTokenImage, "function");
  assert.equal(typeof vttPlatform.monsterTokenImage, "function");
  const owlbear = obrPlatform.monsterTokenImage("Goblin capo");
  assert.match(owlbear.url, /\/tokens\/monster\.svg$/);
  assert.ok(readFileSync(new URL("../public/tokens/monster.svg", import.meta.url), "utf8").includes("<svg"));
  const vtt = vttPlatform.monsterTokenImage("Goblin capo");
  assert.match(vtt.url, /^data:image\/svg\+xml/);
  assert.match(decodeURIComponent(vtt.url), />GC<\/text>/);
  assert.match(decodeURIComponent(vttPlatform.monsterTokenImage("<x>").url), />&#60;X<\/text>|>&#60;X&#62;<\/text>/);
  assert.deepEqual([owlbear.width, vtt.width], [256, 256]);
});

test("DG5-D4 (a): «Mostro…» nel menu del token, per il GM e mai su un PG; la riga dei Dati non posa né assegna", () => {
  const menu = readFileSync(new URL("../src/contextMenu.js", import.meta.url), "utf8");
  const entry = menu.slice(menu.indexOf("`${ID}/monster-model-assign`"), menu.indexOf("`${ID}/shared-hp`"));
  assert.match(entry, /label: "Mostro…", filter: \{ roles: \["GM"\]/);
  assert.match(entry, /key: \["metadata", META_KEY, "attitude"\], operator: "!=", value: "pc"/);
  assert.match(entry, /embed: \{ url: "\/ctx-monster\.html"/);
  assert.match(readFileSync(new URL("../vite.config.js", import.meta.url), "utf8"), /ctxMonster: path\.resolve\(process\.cwd\(\), "ctx-monster\.html"\)/);
  const page = readFileSync(new URL("../src/ctx-monster.js", import.meta.url), "utf8");
  assert.match(page, /monsterModelSearch\(models, search\.value\)/);
  assert.match(page, /assignMonsterModel\(model\)/);
  assert.match(page, /OBR\.notification\.show\(outcome\.text/);
  assert.match(readFileSync(new URL("../ctx-monster.html", import.meta.url), "utf8"), /placeholder="Cerca un mostro"/);
  const panel = readFileSync(new URL("../src/monsterModelPanel.js", import.meta.url), "utf8");
  assert.doesNotMatch(panel, /Posa|Assegna/);
});

test("DG-5: il piazzamento scrive la scheda come il Salva e dà PF, dimensione e leggendario come l'iniziativa (DG5-D1 (a))", () => {
  const source = readFileSync(new URL("../src/monsterModelPlacement.js", import.meta.url), "utf8");
  assert.match(source, /saveInitiativeCard\(target\.id, target\.name, structuredClone\(model\.card\), \{ preserveExhaustion: true \}\)/);
  assert.match(source, /applyHydratedMonsterExtras\(\{ hydratedIds: done \}\)/);
  assert.match(source, /portraitAddress\(model\.portrait\)/);
  assert.match(source, /\.metadata\(\{ \[META_KEY\]: \{ attitude: "enemy" \} \}\)/);
  assert.match(source, /Seleziona un token nemico\./);
});
