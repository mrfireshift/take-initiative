// The token menu on a player's client: the GM's tools stay the GM's, the height of a token is the players' too.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/contextMenu.js", import.meta.url), "utf8");
// One registration per OBR.contextMenu.create block: its labels and whether it is the GM's alone.
const menus = source.split("OBR.contextMenu.create(").slice(1).map((block) => ({
  labels: [...block.matchAll(/label: "([^"]+)"/gu)].map((match) => match[1]),
  gmOnly: /roles: \["GM"\]/u.test(block.split("OBR.contextMenu.create(")[0].split(/\n\s*(?:onClick|async onClick|embed)\b/u)[0]),
}));
const menuFor = (label) => menus.find((menu) => menu.labels.includes(label));

test("on a player's client the initiative and boss entries never show", () => {
  for (const label of ["Console Boss", "Segna come…", "Rimuovi dall’iniziativa", "Aggiungi all’iniziativa…",
    "Abilita Azioni Leggendarie", "Disabilita Azioni Leggendarie", "Abilita Boss Epico", "Disabilita Boss Epico",
    "Abilita Boss Paragon", "Disabilita Boss Paragon", "Condizioni…", "PF condivisi", "Statblock"]) {
    assert.ok(menuFor(label), `${label} is registered`);
    assert.equal(menuFor(label).gmOnly, true, `${label} is for the GM only`);
  }
});

test("a player sets the height of a player character only; the GM that of any creature", () => {
  const block = source.split("OBR.contextMenu.create(").find((entry) => entry.includes("/token-elevation`"));
  const icons = block.split(/\n\s*embed\b/u)[0].split("icon: ICON_ELEVATION").slice(1);
  assert.equal(icons.length, 2);
  assert.match(icons[0], /roles: \["GM"\],\s*every: \[isCharacter\(\)\]/u);
  assert.match(icons[1], /roles: \["PLAYER"\]/u);
  assert.match(icons[1], /key: \["metadata", META_KEY, "attitude"\], value: "pc"/u);
});

// F4-11 of the VTT: in the Online profile the entry shows on the player's own characters only, those the VTT's server
// lets them write. The owner's two filters come first, joined by «||», so the rest joins them with «&&» (Owlbear's
// coordinators join left to right).
test("F4-11: nel profilo Online «Imposta quota…» compare solo sui personaggi del giocatore", () => {
  const block = source.split("OBR.contextMenu.create(").find((entry) => entry.includes("/token-elevation`"));
  assert.match(block, /\.\.\.\(ownerId \? \[\s*\{ key: \["metadata", META_KEY, "assignedPlayer", "id"\], value: ownerId, coordinator: "\|\|" \},\s*\{ key: "createdUserId", value: ownerId \},\s*\] : \[\]\),\s*isCharacter\(\),/u);
  assert.match(source, /runtimeOptionsService\.subscribe\(selectOnlineRoomProfile, \(online\) => \{\s*const ownerId = online === true \? playerId : "";/u);
  assert.match(source, /if \(await OBR\.player\.getRole\(\)\.catch\(\(\) => "GM"\) === "GM"\) return;/u);
});

// Lot U2 of the system UX audit: the token's Console Boss follows the card's launcher, an Epic boss or a creature bound
// to a boss profile.
test("U2: la Console Boss del token compare per il boss epico e per chi ha un profilo collegato", () => {
  const block = source.split("OBR.contextMenu.create(").find((entry) => entry.includes("/boss-actions`"));
  assert.match(block, /some: \[\s*\{ key: \["metadata", META_KEY, "epic"\], operator: "!=", value: undefined \},\s*\{ key: \["metadata", META_KEY, "initiativeCard", "bossActionBinding"\], operator: "!=", value: undefined \},/u);
});

// SB-2 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md): «Statblock» on a monster's token with its stat block, never a
// PC's; the click checks the sheet's rule again.
test("SB-2: «Statblock» compare sul mostro con lo statblock, mai su un PG", () => {
  const block = source.split("OBR.contextMenu.create(").find((entry) => entry.includes("/statblock-popout`"));
  assert.match(block, /key: \["metadata", META_KEY, "initiativeCard", "monster", "ref"\], operator: "!=", value: undefined/u);
  assert.match(block, /key: \["metadata", META_KEY, "attitude"\], operator: "!=", value: "pc"/u);
  assert.match(block, /if \(pcAttackHasStatblock\(item\)\) await openStatblockPopout\(item\.id\)/u);
});
