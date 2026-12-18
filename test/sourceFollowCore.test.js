// Darkness and Daylight cast on an object: whom the zone may follow, and how it follows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { AOE_AREA_META_KEY } from "../src/aoeStyle.js";
import { translatedZoneArea } from "../src/spellStaticZoneCore.js";
import { attachSource, detachSource, sourceCarriers, sourceOrigin, sourceZoneOf } from "../src/sourceFollowCore.js";

const root = (extra = {}) => ({
  id: "z", layer: "DRAWING", position: { x: 0, y: 0 }, commands: [], metadata: {
    [SPELL_STATIC_ZONE_META_KEY]: { role: "root", instanceId: "i", spellId: "darkness", casterId: "c" },
    [AOE_AREA_META_KEY]: { type: "circle", start: { x: 400, y: 400 }, end: { x: 700, y: 400 }, dpi: 100, gridOrigin: { x: 400, y: 400 }, basePosition: { x: 0, y: 0 } },
  }, ...extra,
});
const token = (id, x, y, size = 1, extra = {}) => ({ id, name: id, layer: "CHARACTER", position: { x, y }, size, ...extra });
const boundsOf = ({ position: { x, y }, size }) => ({ min: { x: x - size * 50, y: y - size * 50 }, max: { x: x + size * 50, y: y + size * 50 } });

test("the carriers: what is over the point of origin or touches it, nearest first; not scenery, hidden items or zones", () => {
  const items = [token("grande", 300, 400, 2), token("vicino", 450, 350), token("lontano", 650, 350), token("nascosto", 450, 450, 1, { visible: false }),
    token("mappa", 400, 400, 20, { layer: "PROP" }), token("spada", 400, 400, 1, { layer: "PROP" }), token("disegno", 400, 400, 1, { layer: "DRAWING" })];
  assert.deepEqual(sourceCarriers(root(), items, boundsOf).map((item) => item.id), ["spada", "vicino", "grande"]);
  assert.equal(sourceZoneOf(root()).spellId, "darkness");
  assert.equal(sourceZoneOf({ metadata: { [SPELL_STATIC_ZONE_META_KEY]: { role: "root", instanceId: "i", spellId: "fog-cloud" } } }), null);
});

for (const [name, carrier] of [["one square", token("a", 1050, 850)], ["two squares", token("b", 1100, 900, 2)]]) {
  test(`attached to a creature of ${name}: centred on it, the squares on the scene's grid, then still where it is`, () => {
    const zone = root();
    assert.equal(attachSource(zone, carrier), true);
    assert.deepEqual(sourceOrigin(zone), carrier.position);
    assert.equal(zone.attachedTo, carrier.id);
    const area = translatedZoneArea(zone);
    assert.ok(area.cells.length >= 28);
    assert.ok(area.cells.every((cell) => Math.abs(cell.x % 100) < 0.01 && Math.abs(cell.y % 100) < 0.01));
    const xs = zone.commands.filter((command) => command.length === 3).map((command) => command[1] + zone.position.x);
    assert.equal(Math.min(...xs), Math.min(...area.cells.map((cell) => cell.x)), "the drawing is the area's");
    // A second carrier, half a square off: again on the grid.
    attachSource(zone, token("c", 250, 650));
    assert.ok(translatedZoneArea(zone).cells.every((cell) => Math.abs(cell.x % 100) < 0.01));
    const position = zone.position;
    detachSource(zone);
    assert.equal(zone.attachedTo, undefined);
    assert.deepEqual(zone.position, position);
  });
}
