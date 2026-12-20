import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeSpellbook, hasSpellbook } from "../src/spellbookCore.js";
import { spellbookGroupsForProfile, spellbookRitualCastable, spellbookTrackerQuickActions } from "../src/spellbookCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { warlockPact } from "../src/warlockPact.js";

const inv = "warlock-suppliche-occulte", pact = "warlock-dono-del-patto";
const card = (which, data, ...options) => ({
  characterBuild: [{ classId: "warlock", level: 5 }], classFeaturesConfigured: true,
  enabledClassFeatureIds: [inv, pact, pact + "-patto-" + which, ...options.map(id => inv + "-" + id)],
  spellbook: sanitizeSpellbook({ pact: data }),
});
const entries = profile => spellbookGroupsForProfile(profile).flatMap(g => g.spells);
const book = "libro-degli-antichi-segreti";

test("W4: il Tomo conserva tre trucchetti separati, compresi quelli fuori lista", () => {
  const c = card("del-tomo", { cantrips: ["eldritch-blast","eldritch-blast","light","guidance","mage-hand"] }, "lancia-occulta");
  assert.ok(hasSpellbook(c.spellbook));
  assert.deepEqual(c.spellbook.spellIds, []);
  assert.deepEqual(entries(c).map(s => s.id).sort(), ["eldritch-blast","guidance","light"]);
  assert.doesNotMatch(classChoiceStatus(c).get(inv).warnings.join(), /Deflagrazione occulta/);
  c.enabledClassFeatureIds.splice(2, 1);
  assert.deepEqual(entries(c), []);
  assert.match(classChoiceStatus(c).get(inv).warnings.join(), /Deflagrazione occulta/);
  assert.deepEqual(sanitizeSpellbook(null), { spellIds: [], pinnedIds: [] });
});

test("W4: due rituali iniziali di primo, copie fino a metà livello arrotondata per eccesso e nessuno slot", () => {
  const c = card("del-tomo", { rituals: ["alarm","find-familiar","detect-magic"], copies: ["alarm","water-breathing","contact-other-plane","fireball"] }, book);
  assert.deepEqual(entries(c).map(s => s.id).sort(), ["alarm","find-familiar","water-breathing"]);
  assert.ok(entries(c).every(s => s.ritualOnly && spellbookRitualCastable(c, s)));
  assert.ok(spellbookTrackerQuickActions(c).every(a => a.cost === "free"));
  c.spellbook.spellIds = ["alarm","comprehend-languages"];
  assert.ok(entries(c).filter(s => c.spellbook.spellIds.includes(s.id)).every(s => !s.ritualOnly && spellbookRitualCastable(c,s)));
  c.characterBuild.push({classId:"mago",level:5});
  assert.equal(warlockPact(c).maxLevel, 3);
  c.enabledClassFeatureIds.pop();
  assert.deepEqual(entries(c).map(s => s.id).sort(), ["alarm","comprehend-languages"]);
});

test("W4: Catena concede Trova famiglio anche come rituale, senza dipendere dal Tomo", () => {
  const c = card("della-catena", { rituals:["alarm"], familiar:"  Luna " }, "voce-del-signore-delle-catene", book);
  const [s] = entries(c);
  assert.equal(entries(c).length, 1);
  assert.equal(s.id, "find-familiar");
  assert.ok(!s.ritualOnly && spellbookRitualCastable(c,s));
  assert.match(warlockPact(c).notes.join(), /Luna.*stesso piano/);
});

test("W4: due pagine separate per competenza totale e portatore legato al patto attivo", () => {
  const c = card("del-tomo", { writing:["Eva","Eva","Sol","El","Max"], protected:["Sol"], wearer:"Fay" },
    "dono-del-protettore","scrittura-lontana");
  assert.match(warlockPact(c).notes.join(), /Eva, Sol, El/);
  assert.doesNotMatch(warlockPact(c).notes.join(), /Max|Fay/);
  c.characterBuild.push({classId:"mago",level:4});
  assert.match(warlockPact(c).notes.join(), /Max/);
  c.enabledClassFeatureIds[2] = pact + "-patto-del-talismano";
  assert.match(warlockPact(c).notes.join(), /Fay/);
  assert.doesNotMatch(warlockPact(c).notes.join(), /Sol/);
});
