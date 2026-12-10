// Lot L1a of the VTT's docs/PIANO_FASE_5.md: the room's space. On Owlbear Take Initiative prunes its room keys under
// 16 kB; with a host that keeps the room without a ceiling (capability "roomStorageUnlimited") nothing is pruned. The
// same tests in the two versions (npm test and npm run test:vtt): the limits are given explicitly here, the platform's
// answer is in roomMetadataSpacePlatform.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import {
  UNLIMITED_ROOM_METADATA_BYTES,
  roomMetadataLimits,
  roomStorageUnlimited,
} from "../src/roomMetadataSpace.js";
import {
  ROOM_METADATA_DOMAIN_MAX_BYTES,
  ROOM_METADATA_HARD_LIMIT_BYTES,
  ROOM_METADATA_SAFE_LIMIT_BYTES,
  jsonBytes,
} from "../src/roomMetadataBudget.js";
import {
  METADATA_OWNERSHIP,
  reconcileOwnedRoomMetadataBudget,
  writeRoomMetadataKey,
} from "../src/metadataKeyScoped.js";
import { retainHPMapWithinByteBudget } from "../src/hpMemoryRetention.js";
import { ownedRoomMetadataBudgetEntries } from "../src/roomMetadataBudgetEntries.js";
import { planCampaignImport } from "../src/campaignImportCore.js";

const HP_MEMORY_KEY = `${ID}/hpMemory`;
const FACTIONS = `${ID}/factionRegistry`;
const quiet = { warn: () => {} };

function roomApi(initial = {}) {
  const metadata = { ...initial };
  const writes = [];
  return {
    metadata,
    writes,
    reads: 0,
    async getMetadata() {
      this.reads += 1;
      return structuredClone(metadata);
    },
    async setMetadata(update) {
      writes.push(structuredClone(update));
      Object.assign(metadata, structuredClone(update));
    },
  };
}

// Forty characters remembered across scenes: far more than the 2,700 bytes of the room's hit-point memory.
function bigHpMemory(count = 40) {
  return Object.fromEntries(Array.from({ length: count }, (_, index) => [
    `actor-${String(index).padStart(3, "0")}-${"x".repeat(24)}`,
    { hp: 10 + index, hpMax: 40 + index, t: 1_000 + index, name: `Personaggio numero ${index}` },
  ]));
}

test("L1a: the limits are Owlbear's without the capability, endless with it", () => {
  const owlbear = roomMetadataLimits(false);
  assert.equal(owlbear.unlimited, false);
  assert.equal(owlbear.safeLimitBytes, ROOM_METADATA_SAFE_LIMIT_BYTES);
  assert.equal(owlbear.hardLimitBytes, ROOM_METADATA_HARD_LIMIT_BYTES);
  assert.equal(owlbear.domainMaxBytes(2_700), 2_700);
  assert.equal(owlbear.domainMaxBytes(undefined), undefined);

  const vtt = roomMetadataLimits(true);
  assert.equal(vtt.unlimited, true);
  assert.equal(vtt.safeLimitBytes, UNLIMITED_ROOM_METADATA_BYTES);
  assert.equal(vtt.hardLimitBytes, UNLIMITED_ROOM_METADATA_BYTES);
  assert.equal(vtt.domainMaxBytes(2_700), UNLIMITED_ROOM_METADATA_BYTES);
  assert.equal(vtt.domainMaxBytes(undefined), UNLIMITED_ROOM_METADATA_BYTES);
});

test("L1a: the capability is asked by its name, and only exactly true counts", () => {
  const asked = [];
  assert.equal(roomStorageUnlimited((name) => { asked.push(name); return true; }), true);
  assert.deepEqual(asked, ["roomStorageUnlimited"]);
  assert.equal(roomStorageUnlimited(() => "yes"), false);
  assert.equal(roomStorageUnlimited(() => false), false);
});

test("L1a: on Owlbear a hit-point memory larger than its space is pruned, as before", async () => {
  const memory = bigHpMemory();
  assert.ok(jsonBytes(memory) > ROOM_METADATA_DOMAIN_MAX_BYTES["room-memory"]);
  const api = roomApi();
  await writeRoomMetadataKey(api, METADATA_OWNERSHIP.ROOM_MEMORY, memory, {
    roomBudget: { retain: retainHPMapWithinByteBudget },
    logger: quiet,
    roomLimits: roomMetadataLimits(false),
  });
  const written = api.metadata[HP_MEMORY_KEY];
  assert.ok(Object.keys(written).length < Object.keys(memory).length);
  assert.ok(jsonBytes(written) <= ROOM_METADATA_DOMAIN_MAX_BYTES["room-memory"]);
});

test("L1a: without a ceiling the whole hit-point memory is written, with nothing reported", async () => {
  const memory = bigHpMemory(400);
  assert.ok(jsonBytes(memory) > ROOM_METADATA_HARD_LIMIT_BYTES);
  const api = roomApi({ "com.other.extension/keep": { big: "y".repeat(20_000) } });
  const warnings = [];
  await writeRoomMetadataKey(api, METADATA_OWNERSHIP.ROOM_MEMORY, memory, {
    roomBudget: { retain: retainHPMapWithinByteBudget },
    logger: { warn: (...args) => warnings.push(args) },
    roomLimits: roomMetadataLimits(true),
  });
  assert.deepEqual(api.metadata[HP_MEMORY_KEY], memory);
  assert.deepEqual(api.writes, [{ [HP_MEMORY_KEY]: memory }]);
  assert.deepEqual(warnings, []);
});

test("L1a: the start-up compaction prunes on Owlbear and does nothing without a ceiling", async () => {
  const memory = bigHpMemory();
  const owlbear = roomApi({ [HP_MEMORY_KEY]: memory });
  const pruned = await reconcileOwnedRoomMetadataBudget(owlbear, ownedRoomMetadataBudgetEntries(), {
    logger: quiet,
    roomLimits: roomMetadataLimits(false),
  });
  assert.equal(pruned.pruned, true);
  assert.ok(Object.keys(owlbear.metadata[HP_MEMORY_KEY]).length < Object.keys(memory).length);

  const vtt = roomApi({ [HP_MEMORY_KEY]: memory });
  const plan = await reconcileOwnedRoomMetadataBudget(vtt, ownedRoomMetadataBudgetEntries(), {
    logger: quiet,
    roomLimits: roomMetadataLimits(true),
  });
  assert.deepEqual(plan, { updates: {}, previousValues: {}, pruned: false, unlimited: true });
  assert.equal(vtt.reads, 0);
  assert.deepEqual(vtt.writes, []);
  assert.deepEqual(vtt.metadata[HP_MEMORY_KEY], memory);
});

test("L1a: the campaign import takes a registry whole into a room without a ceiling", () => {
  const big = Object.fromEntries(Array.from({ length: 80 }, (_, index) => [
    `https://images.owlbear.rodeo/x/items/${index}.png`,
    { attitude: "pc", name: "Un nome abbastanza lungo", updatedAt: index + 1 },
  ]));
  const content = { roomId: "room", room: { [FACTIONS]: big }, local: {}, actorArchive: {}, databases: {} };
  const owlbear = planCampaignImport(content, { roomId: "room", roomMetadata: {} });
  assert.ok(Object.keys(owlbear.room.writes[FACTIONS]).length < 80);

  const vtt = planCampaignImport(content, { roomId: "room", roomMetadata: {} }, { roomUnlimited: true });
  assert.equal(Object.keys(vtt.room.writes[FACTIONS]).length, 80);
  assert.equal(vtt.room.rows[0].trimmed, false);
  assert.deepEqual(vtt.warnings, []);
});
