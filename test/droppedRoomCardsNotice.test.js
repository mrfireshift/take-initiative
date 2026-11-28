import test from "node:test";
import assert from "node:assert/strict";
import { droppedRoomCardsNoticeText } from "../src/initiativeCardArchiveCore.js";

// The Room's card registry is full: with the actor archive on, the card is not «only in this browser» (28/11, in play).
test("registro della stanza pieno: senza archivio, con l'archivio e con il server", () => {
  assert.equal(droppedRoomCardsNoticeText(["Dars"]),
    "Registro delle schede pieno: Dars resta solo in questo browser (non nella stanza).");
  assert.equal(droppedRoomCardsNoticeText(["Dars"], { archived: true, server: true }),
    "Registro della stanza pieno: Dars non entra nella stanza, ma è nell'archivio e sul server.");
  assert.equal(droppedRoomCardsNoticeText(["Dars", "Gunter"], { archived: true }),
    "Registro della stanza pieno: Dars, Gunter non entrano nella stanza, ma sono nell'archivio di questo browser. Esporta un file per averne una copia.");
});
