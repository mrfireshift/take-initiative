import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ID } from "../src/constants.js";
import {
  concentrationDamageByItemId,
  concentrationSaveWarningsForItems,
} from "../src/concentrationSaveReminderCore.js";

const META_KEY = `${ID}/meta`;
const CONCENTRATION_KEY = `${ID}/concentration`;

function caster(concentration = null) {
  return {
    id: "caster-1",
    name: "Lavera",
    image: { url: "https://example.test/lavera.png" },
    metadata: {
      [META_KEY]: {
        attitude: "pc",
        ...(concentration ? { [CONCENTRATION_KEY]: concentration } : {}),
      },
    },
  };
}

import { damageConcentrationWarnings } from "../src/concentrationSaveReminderCore.js";
const focusedId="mago-scuola-di-evocazione-evocazione-focalizzata";
function focusCase(concentration,level=10,patch={}) {
  const item=caster(concentration);
  item.metadata[META_KEY].initiativeCard={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-evocazione",level}],...patch};
  return damageConcentrationWarnings({items:[item],changes:[{itemId:item.id,damage:31}],eventId:"hit"});
}

test("MG5h · Evocazione Focalizzata protegge dal danno dal livello 10, anche in multiclasse",async()=>{
  const web={ragnatela:{spellId:"web",name:"Ragnatela",instanceId:"web-id"}};
  assert.equal((await focusCase(web,9)).length,1);
  assert.equal((await focusCase(web)).length,0);
  assert.equal((await focusCase(web,10,{classFeaturesConfigured:true,enabledClassFeatureIds:[]})).length,1);
  assert.equal((await focusCase(web,10,{classFeaturesConfigured:true,enabledClassFeatureIds:[focusedId]})).length,0);
  assert.equal((await focusCase(web,10,{characterBuild:[{classId:"mago",level:10,subclassId:"mago-scuola-di-invocazione"}]})).length,1);
  const multi={characterBuild:[{classId:"mago",level:10,subclassId:"mago-scuola-di-evocazione"},{classId:"druido",level:5}]};
  assert.equal((await focusCase({animali:{spellId:"conjure-animals",name:"Evoca Animali",instanceId:"druid"}},10,multi)).length,0);
});

test("MG5h · concentrazioni simultanee e dati precedenti, interruzione solo dei riferimenti non protetti",async()=>{
  const entries={web:{name:"Ragnatela",instanceId:"legacy"},other:{spellId:"bless",name:"Benedizione",instanceId:"bless-id"},
    custom:{spellId:"unknown",name:"Ragnatela",instanceId:"private"}};
  const [notice]=await focusCase(entries);
  assert.equal(notice.dc,15);
  assert.deepEqual(notice.notice.resolution.outcomes.failed.actions.map(a=>a.reference),["bless-id","private"]);
  assert.equal(entries.web.instanceId,"legacy");
  const {buildConcentrationSaveWarning,isConcentrating}=await import("../src/concentrationSaveReminderCore.js");
  assert.ok(isConcentrating(caster({web:entries.web})));
  assert.ok(buildConcentrationSaveWarning({casterId:"caster-1",concentration:{web:entries.web},cause:"Ambiente",dc:12}));
});

test("normalizza un singolo evento di danno per bersaglio", () => {
  const damageById = concentrationDamageByItemId([
    { itemId: "caster-1", damage: 12 },
    { itemId: "caster-1", damage: 8 },
    { itemId: "", damage: 30 },
    { itemId: "caster-2", damage: 0 },
  ]);

  assert.deepEqual([...damageById], [["caster-1", 12]]);
});

test("costruisce un warning risolvibile dalla concentrazione live", () => {
  const warnings = concentrationSaveWarningsForItems({
    items: [caster({ ragnatela: { instanceId: "spell-1", name: "Ragnatela" } })],
    changes: [{ itemId: "caster-1", damage: 30 }],
    eventId: "damage-1",
  });

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].dc, 15);
  assert.equal(warnings[0].notice.activationId, "concentration-save:damage-1:caster-1");
  assert.deepEqual(
    warnings[0].notice.resolution.outcomes.failed.actions,
    [{
      kind: "concentration",
      action: "break",
      targetId: "caster-1",
      casterId: "caster-1",
      reference: "spell-1",
    }],
  );
});

test("non costruisce warning se la concentrazione live è già terminata", () => {
  const warnings = concentrationSaveWarningsForItems({
    items: [caster(null)],
    changes: [{ itemId: "caster-1", damage: 20 }],
    eventId: "damage-after-break",
  });
  assert.deepEqual(warnings, []);
});

test("tutti gli ingressi di danno usano il dispatcher condiviso", () => {
  const runtime = fs.readFileSync(new URL("../src/concentrationSaveReminder.js", import.meta.url), "utf8");
  const quickHP = fs.readFileSync(new URL("../src/quick-hp-modal.js", import.meta.url), "utf8");
  const initiative = fs.readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  const reminder = fs.readFileSync(new URL("../src/reminderResolution.js", import.meta.url), "utf8");

  assert.match(runtime, /await getItems\(\[\.\.\.damageById\.keys\(\)\]\)/);
  // Lot L16: to all, except the warnings of a creature the GM keeps hidden (this client only).
  assert.match(runtime, /hiddenConcentratorIds\(scopedWarnings, options\.items\)[\s\S]*"ALL"\],[\s\S]*"LOCAL"\],[\s\S]*type: "show-concentration-warning"[\s\S]*\}, \{ destination \}\);/);
  assert.match(quickHP, /async function showConcentrationWarnings\([\s\S]*?causeHistoryEntryId[\s\S]*?broadcastConcentrationSaveWarnings\(damage/);
  assert.match(initiative, /showConcentrationDamageWarning[\s\S]*broadcastConcentrationSaveWarnings\(/);
  assert.match(reminder, /plan\.hpChange\.after < plan\.hpChange\.before[\s\S]*broadcastConcentrationSaveWarnings\(/);
});


test("il reminder di concentrazione conserva e propaga la causalità History", () => {
  const runtime = fs.readFileSync(new URL("../src/concentrationSaveReminder.js", import.meta.url), "utf8");
  const quickHP = fs.readFileSync(new URL("../src/quick-hp-modal.js", import.meta.url), "utf8");
  const initiative = fs.readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  const reminder = fs.readFileSync(new URL("../src/reminderResolution.js", import.meta.url), "utf8");
  const history = fs.readFileSync(new URL("../src/history.js", import.meta.url), "utf8");

  assert.match(runtime, /causeHistoryEntryId/);
  assert.match(runtime, /sceneEpoch/);
  assert.match(quickHP, /concentrationCauseHistoryEntryId = recordedEntry\?\.id/);
  assert.match(quickHP, /causeHistoryEntryId: concentrationCauseHistoryEntryId/);
  assert.match(quickHP, /recordedEntry = coordinatedMutation\.historyEntry/);
  assert.match(initiative, /onRecorded: \(historyEntry\)[\s\S]*lastHPHistoryEntryId/);
  assert.match(initiative, /onHistoryStatus: \(\{ entry: historyEntry \}\) => \{[\s\S]*concentrationCauseHistoryEntryId/);
  assert.match(initiative, /causeHistoryEntryId: concentrationCauseHistoryEntryId/);
  assert.match(initiative, /dismiss-concentration-warnings-by-history/);
  assert.match(reminder, /causeHistoryEntryId/);
  assert.match(reminder, /mutation\?\.historyEntry\?\.id/);
  assert.match(history, /dismissConcentrationWarningsCausedByEntries/);
  assert.match(history, /effectsMutation\?\.sceneEpoch/);
  assert.match(history, /sceneEpoch: replaySceneEpoch/);
  assert.match(history, /causeHistoryEntryId[\s\S]*undoEntryIds\.has\(causeHistoryEntryId\)/);
});
