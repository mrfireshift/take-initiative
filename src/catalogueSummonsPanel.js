import { createButton, createField, createSelect } from "./spellUnifiedPanelDom.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { publicToken } from "./visualAudience.js";
import { spiritForms } from "./spellPresenceCore.js";
import { createSpiritDraft } from "./spellSpiritControls.js";
import { createPackPanel } from "./summonPackPanel.js";
import { packSpells } from "./summonPackCore.js";
import { ID } from "./constants.js";
import { appendHowl } from "./revSpiritHowl.js";
import { confirmedSummonAction, summonActor, summonDistance, summonHp, summonLinks } from "./catalogueSummonsEvents.js";

const name = token => token.name || token.text?.plainText || token.id;
const selectable = token => summonActor(token) && !(summonHp(token) <= 0 && Number.isFinite(summonHp(token)));
const same = (a, b) => a.instanceId === b.instanceId && a.spellId === b.spellId
  && a.summon.id === b.summon.id && a.summon.form === b.summon.form;

async function send(event) {
  const { emitMatchedSpellVisual } = await import("./embersMatchedVisualRenderer.js");
  return emitMatchedSpellVisual(event);
}

// The spell still targets self. Fetching the GM's options must not let an
// early Apply silently skip the choice between creation, linking and manual play.
export function createSummonControls(options) {
  const spirits=createSingleControls(options), packs=createPackPanel(options);
  let active=spirits;
  return {
    render(state) {
      const next=packSpells[state.contract?.spell?.id]?packs:spirits;
      if(next!==active){active.reset();active=next;}
      return active.render(state);
    },
    reset:()=>active.reset(),release:()=>active.release(),checkFloor:()=>active.checkFloor(),
    problem:session=>active.problem(session),withSummon:session=>active.withSummon(session),
  };
}
function createSingleControls({ obr, documentRef, root, captureSceneOperation, isCurrent,
  emit = send, distance = summonDistance, refresh = () => {} }) {
  let scope = "", action = {}, sequence = 0, loading = false;
  const draft = createSpiritDraft({obr,documentRef,refresh,captureSceneOperation,isCurrent});

  async function render(state) {
    const n = ++sequence;
    const spellId = state.contract?.spell?.id;
    const forms = spiritForms(spellId);
    const casterId = state.session?.casterId;
    const key = forms.length && casterId ? [currentSceneEpoch(), casterId, spellId].join(":") : "";
    if (scope !== key) { scope = key; draft.reset(); action = {}; }
    if (state.committing) return;
    loading = !!key;
    if (!key) return;
    const grid = root.querySelector?.(".unified-context-grid");
    if (!grid) return;
    const op = captureSceneOperation("summon-choice");
    const fresh = () => n === sequence && isCurrent(op) && !state.committing;
    const role = await obr.player.getRole();
    if (!fresh()) return;
    if (role !== "GM") {
      draft.reset();
      loading = false;
      return;
    }
    const items = await obr.scene.items.getItems(summonActor);
    if (!fresh()) return;
    const caster = items.find(t => t.id === casterId);
    if (!caster) return;
    const bound = new Set(items.flatMap(summonLinks).map(link => link.summon.id));
    const list = items.filter(t => t.id !== casterId && selectable(t) && !bound.has(t.id)
      && !t.metadata?.[ID+"/meta"]?.spellSpirit);
    const select = (id, label, options, value, hint = "") => {
      const control = createSelect(documentRef, { id, options, value });
      grid.append(createField(documentRef, { id, label, control, hint }));
      return control;
    };
    const tokens = (values, placeholder) => [{ value: "", label: placeholder },
      ...values.map(t => ({ value: t.id, label: name(t) }))];
    draft.draw({grid,caster,spellId,forms,list,state,fresh,name});
    loading = false;

    const link = summonLinks(caster).find(l => l.spellId === spellId);
    const spirit = items.find(t => t.id === link?.summon.id);
    if (!selectable(spirit)) return;
    if (link.summon.form === "fury") {
      appendHowl({ obr,documentRef,grid,spirit,link,fresh,emit,captureSceneOperation,isCurrent });
      return;
    }
    const step = spellId === "tasha-evoca-folletto";
    const heal = spellId === "tasha-evoca-celestiale";
    if (!step && !heal && link.summon.form !== "metal") return;
    if (link.instanceId !== action.id) action = { id: link.instanceId, target: "" };
    const target = !step && select("summon-visual-target", heal ? "Creatura da curare" : "Creatura a contatto",
      tokens(items.filter(t => t.id !== spirit.id), "Scegli creatura"), action.target);
    if (target) target.addEventListener("change", () => {
      if (!fresh()) return;
      action.target = target.value;
      action.measure = null;
      sync();
    });
    const button = createButton(documentRef, { className: "unified-secondary-button", label: "" });
    button.id = "summon-visual-action";
    const cancel = createButton(documentRef, { className: "unified-secondary-button", label: "Annulla verifica" });
    const sync = () => {
      const started = !!action.measure;
      cancel.hidden = !started;
      cancel.disabled = !!action.busy;
      if (target) target.disabled = !!action.busy;
      button.disabled = !!action.busy || (!step && !target.value);
      button.textContent = name(spirit) + " · " + (step
        ? started ? "Conferma Passo fatato dopo lo spostamento" : "Segna partenza del Passo fatato"
        : heal ? started ? "Conferma Tocco curativo dopo la cura" : "Registra PF prima del Tocco curativo"
          : "Conferma contatto con Corpo arroventato");
    };
    sync();
    cancel.addEventListener("click", () => { action.measure = null; sync(); });
    button.addEventListener("click", async () => {
      if (button.disabled || !fresh()) return;
      const attempt = action;
      attempt.busy = true;
      sync();
      const request = captureSceneOperation("summon-action");
      const ids = [...new Set([casterId, spirit.id, attempt.target].filter(Boolean))];
      let error = "";
      try {
        const latest = await obr.scene.items.getItems(ids);
        const item = id => latest.find(t => t.id === id);
        if (!fresh() || !isCurrent(request) || await obr.player.getRole() !== "GM") return;
        const actor = item(spirit.id);
        const recipient = item(attempt.target);
        if (!selectable(actor) || !summonLinks(item(casterId)).some(l => same(l, link))
          || (!step && !summonActor(recipient))) return;
        const meters = step ? null : await distance(obr, actor, recipient);
        if (!fresh()) return;
        if (step && !attempt.measure) {
          attempt.measure = { origin: { ...actor.position }, secret: !publicToken(actor) };
          return;
        }
        if (!step && !(Number.isFinite(meters) && meters <= 1.5)) throw Error("Verifica il contatto fra le pedine");
        if (heal && !attempt.measure) {
          if (!Number.isFinite(summonHp(recipient))) throw Error("PF della creatura non disponibili");
          attempt.measure = { beforeHp: summonHp(recipient) };
          return;
        }
        if (attempt.measure?.secret && publicToken(actor)) throw Error("Partenza nascosta, annulla la verifica");
        const event = confirmedSummonAction(link, actor, recipient, { ...attempt.measure, key: request.operationId, meters });
        if (!event) throw Error(step ? "Nessuno spostamento" : heal ? "Nessun PF recuperato" : "Contatto non verificato");
        attempt.measure = null;
        if (fresh()) await emit({ ...event, sceneEpoch: currentSceneEpoch() });
      } catch (e) {
        error = e.message;
      } finally {
        attempt.busy = false;
        if (fresh()) {
          sync();
          if (error) button.textContent = error + " · Riprova";
        }
      }
    });
    grid.append(button, cancel);
  }
  return { render, ...draft, problem: session => loading
    ? "Attendi le opzioni di evocazione. Se non compaiono, controlla l’evocatore." : draft.problem(session) };
}
