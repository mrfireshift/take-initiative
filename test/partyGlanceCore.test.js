// «Il gruppo» (docs/STUDIO_INFO_RAPIDE_PG.md): the party's key values at a glance for the GM, and Insight and
// Investigation, passive, on the sheet (lots Q0 and Q3).
import test, { mock } from "node:test";
import assert from "node:assert/strict";

mock.module("@owlbear-rodeo/sdk", { exports: { default: { onReady() {} }, buildLabel() {}, buildImage() {}, buildText() {}, buildPath() {}, buildShape() {}, Command: class {} } });
const { sanitizeInitiativeCard, hasInitiativeCardValues, PASSIVE_SKILL_FIELDS } = await import("../src/initiativeCards.js");
const {
  partyGlanceNotices,
  partyGlancePassiveTitle,
  partyGlanceRows,
  partyGlanceStateParts,
  partyGlanceThreshold,
  signedNumber,
  sortPartyGlanceRows,
  speedText,
} = await import("../src/partyGlanceCore.js");
const { parseCharacterSheetImport } = await import("../src/characterSheetImportCore.js");

const META_KEY = "com.thebigpicture.initiative/meta";
const token = (id, name, meta = {}, extra = {}) => ({ id, name, layer: "CHARACTER", metadata: { [META_KEY]: meta }, ...extra });
const profileOf = (item) => sanitizeInitiativeCard(item?.metadata?.[META_KEY]?.initiativeCard);
const modifiers = { str: 0, dex: 3, con: 1, int: 1, wis: 2, cha: -1 };

test("Q3: Intuizione e Indagare passive restano opzionali, come le difese: una scheda senza non cambia forma", () => {
  assert.deepEqual(PASSIVE_SKILL_FIELDS, ["passiveInsight", "passiveInvestigation"]);
  const legacy = sanitizeInitiativeCard({ armorClass: 15, passivePerception: 13 });
  assert.equal(Object.hasOwn(legacy, "passiveInsight"), false);
  assert.equal(Object.hasOwn(legacy, "passiveInvestigation"), false);
  const card = sanitizeInitiativeCard({ passiveInsight: "14", passiveInvestigation: 120 });
  assert.equal(card.passiveInsight, 14);
  assert.equal(card.passiveInvestigation, 99, "bounded like the passive Perception");
  assert.equal(sanitizeInitiativeCard({ passiveInsight: "" }).passiveInsight, null, "an emptied field clears the value");
  assert.equal(hasInitiativeCardValues(sanitizeInitiativeCard({ passiveInsight: 12 })), true);
  assert.equal(hasInitiativeCardValues(sanitizeInitiativeCard({ passiveInsight: "" })), false);
});

test("Q3: l'import legge passiveInsight e passiveInvestigation come la percezione passiva", () => {
  const { stats } = parseCharacterSheetImport(JSON.stringify({ name: "Aria", passivePerception: 17, passiveInsight: 13,
    passiveInvestigation: "12" })).sections;
  assert.equal(stats.passivePerception, 17);
  assert.equal(stats.passiveInsight, 13);
  assert.equal(stats.passiveInvestigation, 12);
});

test("Q0: il gruppo sono i PG della scena, in iniziativa o no, con CA, passive, CD, velocità e TS della scheda", () => {
  const items = [
    token("brom", "Brom", { attitude: "pc", hp: 30, hpMax: 44, initiativeCard: { armorClass: 18, passivePerception: 11,
      speed: 7.5, abilityModifiers: modifiers, characterBuild: [{ classId: "guerriero", level: 5 }] } }),
    token("aria", "Aria", { attitude: "pc", hp: 20, hpMax: 27, inInitiative: true, initiativeCard: { armorClass: 16,
      passivePerception: 17, passiveInsight: 13, speed: 9, abilityModifiers: modifiers,
      characterBuild: [{ classId: "chierico", level: 5 }] } }, { image: { url: "https://example.test/aria.png" } }),
    token("goblin", "Goblin", { attitude: "enemy", hp: 7, hpMax: 7 }),
    token("wolf", "Lupo", { attitude: "ally", hp: 11, hpMax: 11 }),
  ];
  const rows = partyGlanceRows(items, { profileOf });
  assert.deepEqual(rows.map((row) => row.id), ["aria", "brom"], "PCs only, by name (D3)");
  const aria = rows[0];
  assert.equal(aria.portrait, "https://example.test/aria.png");
  assert.equal(aria.armorClass, 16);
  assert.equal(aria.passivePerception, 17);
  assert.equal(aria.passiveInsight, 13);
  assert.equal(aria.passiveInvestigation, null);
  assert.equal(aria.estimates.passiveInvestigation, 11, "10 + Int, only as a hint (D7)");
  assert.equal(aria.spellSaveDC, 13, "the DC the class tables give: 8 + 3 + Wis 2");
  assert.equal(aria.speed, 9);
  assert.deepEqual(aria.saves.filter((save) => save.proficient).map((save) => save.key), ["wis", "cha"]);
  assert.equal(aria.saves.find((save) => save.key === "wis").value, 5);
  assert.equal(rows[1].spellSaveDC, null, "a fighter casts nothing");
});

test("Q0: una scheda senza livello indica le competenze dai TS scritti", () => {
  const [row] = partyGlanceRows([token("klos", "Klos", { attitude: "pc", initiativeCard: {
    abilityModifiers: modifiers, savingThrows: { str: 0, dex: 6, con: 1, int: 1, wis: 2, cha: -1 } } })], { profileOf });
  assert.deepEqual(row.saves.filter((save) => save.proficient).map((save) => save.key), ["dex"]);
  assert.equal(row.tracked, false);
});

test("Q0: lo stato sotto i TS: PF, concentrazione, Indebolimento, 0 PF, la forma", () => {
  const [row] = partyGlanceRows([token("aria", "Aria", { attitude: "pc", hp: 0, hpMax: 27, tempHp: 0,
    "com.thebigpicture.initiative/concentration": { c1: { name: "Benedizione" } },
    initiativeCard: { exhaustion: 2 } })], { profileOf });
  assert.deepEqual(row.concentration, ["Benedizione"]);
  assert.deepEqual(partyGlanceStateParts(row), ["PF 0/27", "a 0 PF", "Conc.: Benedizione", "Indebolimento 2"]);
  assert.deepEqual(partyGlanceStateParts({ dead: true, tracked: true, hp: 0, hpMax: 10 }), ["Morto"]);
  assert.deepEqual(partyGlanceStateParts({ tracked: true, hp: 12, hpMax: 20, tempHp: 5 }), ["PF 12/20 +5"]);
});

test("Q0: in una forma, CA e TS fisici sono della forma, come nella scheda", () => {
  const form = { name: "Orso bruno", armorClass: 11, abilities: { str: 19, dex: 10, con: 16, int: 2, wis: 13, cha: 7 } };
  const [row] = partyGlanceRows([token("tara", "Tara", { attitude: "pc", hp: 34, hpMax: 34,
    conditions: { instances: [{ condition: "Forma selvatica", active: true,
      mechanics: { transformation: { kind: "wild-shape", keepsMind: true, form } } }] },
    initiativeCard: { armorClass: 15, abilityModifiers: modifiers, characterBuild: [{ classId: "druido", level: 4 }] } })], { profileOf });
  assert.equal(row.form, "Orso bruno");
  assert.equal(row.armorClass, 11);
  assert.equal(row.saves.find((save) => save.key === "str").value, 4);
  assert.equal(row.saves.find((save) => save.key === "wis").value, 4, "the mind stays the druid's: Wis 2 + 2");
  assert.ok(partyGlanceStateParts(row).includes("in forma di Orso bruno"));
});

test("Q0: ordine per nome o per percezione passiva, chi non l'ha in fondo", () => {
  const rows = [
    { name: "Brom", passivePerception: 11 }, { name: "Aria", passivePerception: 17 },
    { name: "Cedric", passivePerception: null }, { name: "Dana", passivePerception: 17 },
  ];
  assert.deepEqual(sortPartyGlanceRows(rows).map((row) => row.name), ["Aria", "Brom", "Cedric", "Dana"]);
  assert.deepEqual(sortPartyGlanceRows(rows, "passivePerception").map((row) => row.name), ["Aria", "Dana", "Brom", "Cedric"]);
});

test("Q0: «Chi se ne accorge?» accende chi arriva al numero; senza numero o senza PP non dice niente", () => {
  assert.equal(partyGlanceThreshold("15"), 15);
  assert.equal(partyGlanceThreshold(" 9 "), 9);
  assert.equal(partyGlanceThreshold(""), null);
  assert.equal(partyGlanceThreshold("0"), null);
  assert.equal(partyGlanceThreshold("1d20"), null);
  assert.equal(partyGlanceThreshold("150"), null);
  assert.equal(partyGlanceNotices({ passivePerception: 15 }, 15), true);
  assert.equal(partyGlanceNotices({ passivePerception: 14 }, 15), false);
  assert.equal(partyGlanceNotices({ passivePerception: null }, 15), null);
  assert.equal(partyGlanceNotices({ passivePerception: 14 }, null), null);
});

test("Q0: i testi delle celle", () => {
  assert.equal(signedNumber(5), "+5");
  assert.equal(signedNumber(0), "+0");
  assert.equal(signedNumber(-1), "−1");
  assert.equal(signedNumber(null), "—");
  assert.equal(speedText(7.5), "7,5 m");
  assert.equal(speedText(null), "—");
  const row = { passivePerception: null, passiveInsight: 13, estimates: { passivePerception: 12, passiveInsight: 12 } };
  assert.match(partyGlancePassiveTitle(row, "passivePerception", "Percezione passiva"), /stima ≈ 12/);
  assert.equal(partyGlancePassiveTitle(row, "passiveInsight", "Intuizione passiva"), "Intuizione passiva: 13");
});

test("Q4: il tooltip dell'icona della scheda aggiunge CA, PP e CD solo con i valori del GM", async () => {
  const { initiativeCardSheetTitle } = await import("../src/initiativeCardSheetAccessCore.js");
  assert.equal(initiativeCardSheetTitle({ attitude: "pc" }), "Apri scheda personaggio", "a player's screen: no values");
  assert.equal(initiativeCardSheetTitle({ attitude: "pc", sheetGlance: { armorClass: 16, passivePerception: 14, spellSaveDC: 15 } }),
    "Apri scheda personaggio\nCA 16 · Percezione passiva 14 · CD 15");
  assert.equal(initiativeCardSheetTitle({ attitude: "pc", sheetGlance: { armorClass: 18, passivePerception: null, spellSaveDC: null } }),
    "Apri scheda personaggio\nCA 18", "only what the sheet has");
  assert.equal(initiativeCardSheetTitle({ attitude: "pc", sheetGlance: { armorClass: null } }), "Apri scheda personaggio");
  assert.equal(initiativeCardSheetTitle({ attitude: "enemy" }), "Apri statblock");
});

test("29/11: un PG mai entrato nel tracker (nessuna fazione sul token) entra nel gruppo con la scheda del registro", async () => {
  const { partyGlanceBareCandidates, partyGlanceCardLooksLikeCharacter } = await import("../src/partyGlanceCore.js");
  const bare = { id: "nyx", name: "Nyx", layer: "CHARACTER", metadata: {} };
  const prop = { id: "barrel", name: "Barile", layer: "PROP", metadata: {} };
  const known = token("aria", "Aria", { attitude: "pc", hp: 20, hpMax: 27, initiativeCard: { armorClass: 16 } });
  const goblin = token("goblin", "Goblin", { attitude: "enemy" });
  assert.deepEqual(partyGlanceBareCandidates([bare, prop, known, goblin]).map((item) => item.id), ["nyx"],
    "only CHARACTER tokens without a faction");
  assert.equal(partyGlanceCardLooksLikeCharacter({ characterBuild: [{ classId: "ladro", level: 3 }] }), true);
  assert.equal(partyGlanceCardLooksLikeCharacter({ characterBuild: [{ classId: "ladro", level: 3 }], monster: { source: "manual" } }), false);
  assert.equal(partyGlanceCardLooksLikeCharacter({ armorClass: 12 }), false, "a card without classes is no proof");
  const nyxCard = { armorClass: 14, passivePerception: 15, characterBuild: [{ classId: "ladro", level: 3 }] };
  const rows = partyGlanceRows([bare, known, goblin], { profileOf, bareCharacters: new Map([["nyx", nyxCard]]) });
  assert.deepEqual(rows.map((row) => row.id), ["aria", "nyx"]);
  const nyx = rows.find((row) => row.id === "nyx");
  assert.equal(nyx.armorClass, 14);
  assert.equal(nyx.passivePerception, 15);
  assert.equal(nyx.outsideTracker, true);
  assert.deepEqual(partyGlanceStateParts(nyx), ["mai entrato nel tracker: PF non sul token"]);
  assert.equal(bare.metadata["com.thebigpicture.initiative/meta"], undefined, "the token itself is never written");
  assert.equal(rows.find((row) => row.id === "aria").outsideTracker, false);
});

test("F4: un PNG ricorrente nudo entra nel colpo d'occhio come alleato, con lo statblock della sua scheda", async () => {
  const { partyGlanceCardLooksLikeCharacter, partyGlanceBareFaction } = await import("../src/partyGlanceCore.js");
  const card = { armorClass: 14, passivePerception: 13, followsCharacter: true, monster: { source: "manual" } };
  assert.equal(partyGlanceCardLooksLikeCharacter(card), true);
  assert.equal(partyGlanceBareFaction(card), "ally");
  assert.equal(partyGlanceCardLooksLikeCharacter({ monster: { source: "manual" } }), false, "a plain monster is not");
  const ez = { id: "ez", name: "Ezmerelda", layer: "CHARACTER", metadata: {} };
  const rows = partyGlanceRows([ez], { profileOf, bareCharacters: new Map([["ez", card]]) });
  assert.deepEqual(rows.map((row) => [row.id, row.armorClass, row.passivePerception]), [["ez", 14, 13]]);
});

test("S5: i personaggi senza token si leggono dall'archivio, solo PG e PNG ricorrenti, e chi è in scena non si ripete", async () => {
  const { partyGlanceArchiveItems } = await import("../src/partyGlanceCore.js");
  const actor = (id, name, attitude, card = {}, vitals = { hp: 20, hpMax: 30 }) => ({ kind: "actor", id, name,
    sections: { card: { value: { keys: [name.toLowerCase()], entry: { profile: card } } }, vitals: { value: vitals }, state: { value: { attitude } } } });
  const records = [
    actor("actor_aria", "Aria", "pc", { armorClass: 16, passivePerception: 17 }),
    actor("actor_ez", "Ezmerelda", "ally", { armorClass: 15, followsCharacter: true }),
    actor("actor_wolf", "Lupo", "ally", { armorClass: 13 }),
    actor("actor_brom", "Brom", "pc", { armorClass: 18 }),
    { kind: "card-key", id: "goblin", name: "Goblin", sections: {} },
  ];
  const scene = [token("brom-token", "Brom", { attitude: "pc", actorProfileId: "actor_brom", hp: 44, hpMax: 44, initiativeCard: { armorClass: 18 } })];
  const virtual = partyGlanceArchiveItems(records, scene);
  assert.deepEqual(virtual.map((item) => item.id), ["archive:actor_aria", "archive:actor_ez", "archive:actor_wolf"], "Brom is on the board");
  const rows = partyGlanceRows([...scene, ...virtual], { profileOf });
  assert.deepEqual(rows.map((row) => [row.name, row.offScene]), [["Aria", true], ["Brom", false], ["Ezmerelda", true]],
    "the plain ally stays out; a recurring one is in (F4)");
  const aria = rows.find((row) => row.name === "Aria");
  assert.equal(aria.armorClass, 16);
  assert.equal(aria.passivePerception, 17);
  assert.deepEqual([aria.hp, aria.hpMax], [20, 30]);
});
