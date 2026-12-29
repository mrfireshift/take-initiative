import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSpellUnifiedCatalogAudit,
  buildSpellUnifiedCatalogEntries,
  buildSpellUnifiedCatalogExclusions,
  buildSpellUnifiedCatalogSourceStats,
  SPELL_UNIFIED_CATALOG_SOURCES,
} from "../src/spellUnifiedPanelCatalogCore.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import {
  getAreaSaveSpellOptions,
  getRecordOnlySpellOptions,
  getSpellCatalog,
  getTrackableSpellOptions,
} from "../src/spells-srd.js";

test("il catalogo unificato coincide con l'unione deduplicata delle due fonti legacy e delle spell registrate", () => {
  const spellsPanelIds = new Set(getTrackableSpellOptions().map((entry) => entry.id));
  const areaConsoleIds = new Set(getAreaSaveSpellOptions().map((entry) => entry.id));
  const recordIds = new Set(getRecordOnlySpellOptions().map((entry) => entry.id));
  const expectedIds = new Set([...spellsPanelIds, ...areaConsoleIds, ...recordIds]);
  const entries = buildSpellUnifiedCatalogEntries();
  const actualIds = entries.map((entry) => entry.key);

  assert.equal(new Set(actualIds).size, actualIds.length);
  assert.deepEqual(new Set(actualIds), expectedIds);
  assert.deepEqual(buildSpellUnifiedCatalogSourceStats(), {
    spellsPanel: spellsPanelIds.size,
    areaConsole: areaConsoleIds.size,
    castRecord: recordIds.size,
    intersection: [...spellsPanelIds].filter((id) => areaConsoleIds.has(id)).length,
    union: expectedIds.size,
  });
  // The spells the plugin only records are neither tracked nor placed: a source of their own, never duplicated.
  // 75 since lotto L2; 71 since CAP-HP-BRANCH; 67 since CAP-CLEANSE; 66 with Magic Missile; 65 with Goodberry; 64 with
  // Negative Energy Flood; 58 with the six spells of CAP-STABILIZE; 57 with Plant Growth; 60 with Control Flames, Shape
  // Water and Mold Earth (lotto P2 of the polish).
  // 59: Remove Curse now ends the curses (polish, P4). 58: Bones of the Earth raises its pillars (CAP-STRUCTURE, lotto S3).
  // 56: Life Transference (CAP-RELATION) and Mass Heal (CAP-ALLOCATION) resolve in the area command. 55: Harm (CAP-MAXHP).
  // 54: Greater Restoration (CAP-MAXHP, lotto X3). 53: Heroes' Feast (lotto X4).
  assert.equal(recordIds.size, 52); // Vicious Mockery now resolves its save.
  assert.equal([...recordIds].some((id) => spellsPanelIds.has(id) || areaConsoleIds.has(id)), false);
  assert.equal(entries.length, getSpellCatalog().length);
  assert.equal(entries.length, 477);
  assert.equal(
    entries.filter((entry) => entry.sources.length > 1).length,
    [...spellsPanelIds].filter((id) => areaConsoleIds.has(id)).length,
  );
});

test("i record recuperati dalla Console area mantengono lane e contratto", () => {
  const entries = buildSpellUnifiedCatalogEntries();
  const recovered = entries.filter((entry) => (
    entry.sources.length === 1
      && entry.sources[0] === SPELL_UNIFIED_CATALOG_SOURCES.AREA_CONSOLE
  ));
  // 43 with the discrete heals and the saves with damage of lotto L2; 41 since Ice Storm and Earth Tremor are
  // tracked too (lotto L3); 45 with the four instantaneous spells of CAP-HP-BRANCH, 49 with the four of CAP-CLEANSE,
  // 50 with Magic Missile, 51 with Negative Energy Flood, 57 with the six spells of CAP-STABILIZE.
  // 58 with Remove Curse (polish, P4). 60 with Life Transference and Mass Heal (CAP-RELATION, CAP-ALLOCATION). 61 with Harm, 62 with Greater Restoration, 63 with Heroes' Feast.
  assert.equal(recovered.length, 64);
  for (const id of ["vicious-mockery", "fireball", "chain-lightning", "mass-cure-wounds", "misty-step", "cure-wounds", "blight", "magic-missile"]) {
    const entry = entries.find((candidate) => candidate.key === id);
    assert.ok(entry, id);
    assert.equal(entry.contractAvailable, true, id);
    assert.equal(entry.lane, "area-transaction", id);
  }
});

test("ogni voce esposta ha un ID stabile, contratto e executor dichiarato", () => {
  const entries = buildSpellUnifiedCatalogEntries();
  assert.equal(entries.every((entry) => entry.key && entry.contractAvailable), true);
  assert.equal(entries.every((entry) => entry.executor), true);
  assert.equal(entries.some((entry) => entry.flags.manual), true);
  assert.equal(entries.some((entry) => entry.flags.healing), true);
  for (const entry of entries) {
    const contract = buildSpellUnifiedPanelContract({ spellId: entry.key });
    assert.ok(contract, entry.key);
  }
});

// 60 con Controllare Fiamme, Modellare Acqua e Modellare Terra (lotto P2 del polishing); 58 da quando Ossa della Terra
// alza le sue colonne (CAP-STRUCTURE, lotto S3); 56 con Trasferimento di vita e Guarigione di massa (CAP-RELATION,
// CAP-ALLOCATION); 55 con Ferire (CAP-MAXHP, lotto X2); 54 con Ristorare superiore (lotto X3); 53 con Banchetto degli
// eroi (lotto X4).
test("i 52 record non automatizzati sono esposti come registrazione del lancio, nessuno resta escluso", () => {
  const entries = buildSpellUnifiedCatalogEntries();
  const exclusions = buildSpellUnifiedCatalogExclusions({ currentEntries: entries });
  const audit = buildSpellUnifiedCatalogAudit({ currentEntries: entries });
  assert.equal(exclusions.length, getSpellCatalog().length - entries.length);
  assert.deepEqual(exclusions, []);
  const recorded = entries.filter((entry) => entry.status === "registrazione");
  assert.equal(recorded.length, 52);
  for (const id of ["counterspell", "legend-lore", "wish", "acid-splash"]) {
    const entry = entries.find((candidate) => candidate.key === id);
    assert.ok(entry, id);
    assert.deepEqual(entry.sources, [SPELL_UNIFIED_CATALOG_SOURCES.CAST_RECORD], id);
    assert.equal(entry.lane, "spell-lifecycle", id);
    assert.equal(entry.status, "registrazione", id);
  }
  const recordedRow = audit.find((row) => row.spellId === "acid-splash");
  assert.equal(recordedRow.status, "registrazione");
  assert.equal(recordedRow.presentPreviously, true);
  assert.equal(recordedRow.presentCurrent, true);
  assert.equal(recordedRow.exclusionReason, "");
});

test("la matrice audit distingue duplicati, lane, targeting e correzione", () => {
  const rows = buildSpellUnifiedCatalogAudit({
    currentEntries: buildSpellUnifiedCatalogEntries(),
  });
  const fireball = rows.find((row) => row.spellId === "fireball");
  assert.equal(fireball.status, "operativo");
  assert.equal(fireball.duplicate, false);
  assert.equal(fireball.lane, "area-transaction");
  assert.equal(fireball.targetingMode, "geometric");
  assert.equal(fireball.executor, "spellAreaResolutionExecutor");
  assert.equal(fireball.presentPreviously, true);
  assert.equal(fireball.presentCurrent, true);

  const overlap = rows.find((row) => row.spellId === "bane");
  assert.equal(overlap.duplicate, true);
  assert.deepEqual(new Set(overlap.sources), new Set([
    SPELL_UNIFIED_CATALOG_SOURCES.SPELLS_PANEL,
    SPELL_UNIFIED_CATALOG_SOURCES.AREA_CONSOLE,
  ]));
  assert.match(overlap.correction, /Deduplicare/);
});
