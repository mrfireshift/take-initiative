import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createBossActionsDocument } from "../test-support/fakeBossActionsDom.js";
import { CLASS_FEATURE_BY_ID } from "../src/classFeatureCatalog.js";
import { SHADOW_HOUND } from "../src/sorcererOptions.js";
import { FIRE_SPIRIT, SPREAD, SPIRIT_TOTEM } from "../src/druidOptions.js";
import { classFeatureChoiceOptions, classFeatureRequiresActivationChoice } from "../src/classFeatureCore.js";

// The sheet rebuilds its features and its quick actions whenever the token changes or the rules text arrives: the variant
// dropdown went back to its first entry without a word, and Attiva applied that one (Beguiling Twist: Charmed instead of
// Frightened). The choice stays, by character and feature, until the feature is used. The code of the sheet runs here.
const source = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");

const TWIST = "ranger-viandante-fatato-scambio-seducente";
const PRESENCE = "warlock-il-signore-fatato-presenza-fatata";
const SURGE = "barbaro-cammino-della-magia-selvaggia-impeto-selvaggio";

function section(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, `sezione assente: ${startMarker}`);
  return source.slice(start, end);
}

const code = [
  section("function classFeatureChoiceControl(", "// An automatic choice whose temporary hit points take a die"),
  section("async function launchQuickAction(", "async function runRequestedQuickActionOnce("),
  section("function renderQuickActionList(", "// The action that records this attack cantrip"),
  // What Attiva does on a feature's card.
  "const cardActivation = (feature, choiceControl, autoChoiceControls, isAuraToggle, activeInstance, passedControl, speciesDieInput) => (",
  section("async () => {\n              if (isAuraToggle && activeInstance) {", ",\n            isAuraToggle && alreadyActive"),
  ");",
  "({ classFeatureChoiceControl, classFeatureAutoChoiceControls, renderQuickActionList, cardActivation })",
].join("\n");

function sheet({ features = CLASS_FEATURE_BY_ID } = {}) {
  const document = createBossActionsDocument();
  const create = document.createElement;
  // As in a browser, a dropdown starts on its first entry.
  document.createElement = (tag) => {
    const node = create(tag);
    if (tag === "select") {
      const append = node.append.bind(node);
      node.append = (...options) => { append(...options); node._value ??= options[0]?.value; };
    }
    return node;
  };
  const named = Object.fromEntries(["cards", "quickActions", "quickStatus"].map((id) => {
    const node = Object.assign(document.createElement("div"), { id });
    document.body.append(node);
    return [id, node];
  }));
  const activations = [];
  const context = {
    document,
    console: { warn() {} },
    $: (id) => named[id],
    item: { id: "ranger-1", name: "Ilse" },
    profile: {},
    isGM: true,
    quickActionLaunching: false,
    passedByChoice: {},
    CLASS_FEATURE_BY_ID: features,
    SHADOW_HOUND, FIRE_SPIRIT, SPREAD, SPIRIT_TOTEM,
    classFeatureChoiceOptions,
    classFeatureRequiresActivationChoice,
    getEnabledClassFeatures: () => [...features.values()],
    classFeatureRuntimeSupport: () => ({ ready: true }),
    classFeatureTheme: () => ({ emoji: "" }),
    classFeatureSelectionTargetIds: async () => ["goblin"],
    isTwinnedSpell: () => false,
    speciesChoiceDieOption: () => null,
    promptAutoChoiceDieValues: async () => ({}),
    quickActionSummary: () => "",
    quickActionSurface: () => ({ listId: "quickActions", statusId: "quickStatus" }),
    sceneLifecycle: { capture: () => ({}), isCurrent: () => true },
    refreshClassFeatureItem: async () => {},
    activateClassFeature: async (request) => {
      if (context.refuse) throw new Error("Bersaglio non valido.");
      activations.push(request);
    },
  };
  const card = runInNewContext(code, context);
  const enabledFeatureIds = [...features.keys()];
  // Draws the card of a feature again, as renderClassFeatures does.
  const drawCard = (featureId) => {
    const feature = features.get(featureId);
    const choice = card.classFeatureChoiceControl(feature, { enabledFeatureIds });
    const auto = card.classFeatureAutoChoiceControls(feature, { enabledFeatureIds });
    named.cards.replaceChildren(...(choice ? [choice] : []), ...auto.values());
    return { choice, auto, activate: card.cardActivation(feature, choice, auto, false, null, null, null) };
  };
  const drawBar = (featureId) => {
    card.renderQuickActionList(named.quickActions, [{ id: "azione", kind: "feature", featureId, label: "Azione" }], "");
    return { choice: named.quickActions.querySelector("select"), launch: () => named.quickActions.querySelector("button").click() };
  };
  return { context, activations, drawCard, drawBar, status: named.quickStatus };
}

async function choose(select, value) {
  select.value = value;
  await select.emit("change");
}
const settled = () => new Promise((resolve) => { setImmediate(resolve); });

test("the variant chosen on a card outlives a redraw, for that character and that feature only", async () => {
  const { context, drawCard } = sheet();
  assert.equal(drawCard(TWIST).choice.value, "affascinato", "the starting value");
  await choose(drawCard(TWIST).choice, "spaventato");
  assert.equal(drawCard(TWIST).choice.value, "spaventato");
  assert.equal(drawCard(PRESENCE).choice.value, "affascinato", "another feature with the same variants");
  context.item = { id: "ranger-2", name: "Dars" };
  assert.equal(drawCard(TWIST).choice.value, "affascinato", "another character");
  context.item = { id: "ranger-1", name: "Ilse" };
  assert.equal(drawCard(TWIST).choice.value, "spaventato");
});

test("Attiva applies the variant kept, then the dropdown starts again; a refused activation keeps it", async () => {
  const { context, activations, drawCard } = sheet();
  await choose(drawCard(TWIST).choice, "spaventato");
  context.refuse = true;
  await assert.rejects(drawCard(TWIST).activate(), /Bersaglio non valido/);
  context.refuse = false;
  const redrawn = drawCard(TWIST);
  assert.equal(redrawn.choice.value, "spaventato", "not used yet");
  await redrawn.activate();
  assert.deepEqual(activations.map((request) => request.choiceId), ["spaventato"]);
  assert.equal(drawCard(TWIST).choice.value, "affascinato");
});

test("the quick actions keep the variant too, and agree with the card before and after the use", async () => {
  const { context, activations, drawCard, drawBar, status } = sheet();
  const card = drawCard(TWIST);
  await choose(drawBar(TWIST).choice, "spaventato");
  assert.equal(card.choice.value, "spaventato", "the card shows the same choice without a redraw");
  context.refuse = true;
  await drawBar(TWIST).launch();
  await settled();
  assert.match(status.textContent, /non riuscita/);
  context.refuse = false;
  const bar = drawBar(TWIST);
  assert.equal(bar.choice.value, "spaventato");
  await bar.launch();
  await settled();
  assert.deepEqual(activations.map((request) => request.choiceId), ["spaventato"]);
  assert.equal(bar.choice.value, "affascinato", "the bar is not redrawn after a launch");
  assert.equal(card.choice.value, "affascinato");
});

test("a variant chosen for a feature that starts with another one is kept until that use", async () => {
  // Today the manual's only automatic choice is rolled (Wild Surge, with Rage): a chosen one, on a catalog of two.
  const form = { id: "forma", name: "Forma", choiceOptions: [{ id: "morso", label: "Morso" }, { id: "coda", label: "Coda" }] };
  const rage = { id: "ira", name: "Ira", autoActivateFeatureIds: ["forma"] };
  const { activations, drawCard } = sheet({ features: new Map([[rage.id, rage], [form.id, form]]) });
  await choose(drawCard("ira").auto.get("forma"), "coda");
  const redrawn = drawCard("ira");
  assert.equal(redrawn.auto.get("forma").value, "coda");
  await redrawn.activate();
  assert.equal(activations[0].autoChoiceIds.forma, "coda");
  assert.equal(drawCard("ira").auto.get("forma").value, "morso");
});

test("a rolled outcome is never kept: each redraw waits for the roll", async () => {
  const { drawCard } = sheet();
  const rolled = drawCard("barbaro-ira").auto.get(SURGE);
  assert.equal(rolled.dataset.rolled, "1");
  assert.equal(rolled.value, "");
  await choose(rolled, "3");
  assert.equal(drawCard("barbaro-ira").auto.get(SURGE).value, "");
});
