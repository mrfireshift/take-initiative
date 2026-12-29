// Fall-specific controls on the standard reminder. The preview and commit use the same plan.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { activeFeatherFall, buildReminderResolutionPlan } from "./reminderResolutionCore.js";
import { slowFallReduction } from "./monkDefenseCore.js";
import { hostPlayProfile, runtimeOptionsService } from "./options/optionsRuntime.js";
import { selectDiceStyle, selectOnlineRoomProfile } from "./options/optionsSelectors.js";
import { loadReactionSceneGrid } from "./reactionSceneContext.js";

const online = () => hostPlayProfile.get() !== "table" && runtimeOptionsService.get(selectOnlineRoomProfile) === true;
const meta = item => item?.metadata?.[ID + "/meta"] || {};

export function fallData(row) {
  const data = row?.resolution?.activation?.resolutionData;
  return row?.resolution?.mode === "manual-damage" && data?.fall === true ? data : null;
}

async function rollFall(dice, current) {
  if (!online() || !current()) return null;
  const [core, { diceService }, { rememberDiceRoll }, id, name, connectionId] = await Promise.all([
    import("./diceCore.js"), import("./diceService.js"), import("./diceTrayCore.js"),
    OBR.player.getId(), OBR.player.getName(), OBR.player.getConnectionId(),
  ]);
  const parsed = core.parseDiceFormula(dice);
  if (!parsed.ok) throw new Error("Formula di caduta non valida.");
  if (!online() || !current()) return null;
  const record = await diceService.roll({
    parsed, throws: core.diceThrowParameters(parsed.groups[0].count), player: { id, name, connectionId },
    style: runtimeOptionsService.get(selectDiceStyle), visibility: "hidden", character: "Caduta",
  });
  if (!online() || !current()) return null;
  rememberDiceRoll(record);
  void OBR.broadcast.sendMessage(ID + "/local-dice-replay", record, { destination: "LOCAL" }).catch(() => {});
  return record;
}

function button(label, click) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  node.addEventListener("click", click);
  return node;
}

export function mountFallControls({ line, controls, input, row, draft, resize, busy }) {
  const targetId = row.resolution.target.id;
  const dice = row.resolution.damage.dice;
  const apply = controls.querySelector('[data-outcome="confirmed"]');
  const label = input.parentElement;
  const info = document.createElement("div");
  info.className = "fall-preview";
  info.setAttribute("aria-live", "polite");
  const list = document.createElement("div");
  list.className = "fall-options";
  list.hidden = true;
  const expand = button("Reazioni", () => {
    list.hidden = !list.hidden;
    expand.setAttribute("aria-expanded", String(!list.hidden));
    resize();
  });
  expand.setAttribute("aria-expanded", "false");
  expand.hidden = true;
  let target, rolling = false, rollButton, revision = 0, rolls = "";
  apply.hidden = false;
  apply.disabled = true;
  const current = () => controls.isConnected && !busy();
  function preview() {
    if (!current()) return;
    const safe = !!activeFeatherFall(target);
    const valid = /^[0-9]+$/.test(input.value.trim());
    const plan = valid && target && !rolling ? buildReminderResolutionPlan({
      notice: row, items: [target], outcome: "confirmed", damageRoll: input.value,
      ignoredDefenses: draft.ignoredDefenses, slowFall: draft.slowFall,
    }) : null;
    apply.hidden = false;
    apply.disabled = plan?.status !== "ready";
    input.disabled = rolling || safe;
    if (rollButton) rollButton.disabled = rolling || safe;
    if (plan?.status === "ready") {
      const hp = plan.hpChange;
      const temp = hp?.beforeTempHp ? " · PF temp. " + hp.beforeTempHp + " → " + hp.afterTempHp : "";
      const result = hp ? "PF " + hp.before + " → " + hp.after + temp + " · Prono" : "Nessun danno";
      info.textContent = (safe ? "Caduta morbida · " : rolls ? rolls + " · " : "") + result;
      apply.textContent = plan.damage.amount ? "Applica " + plan.damage.amount : "Conferma";
    } else {
      apply.textContent = "Applica";
      info.textContent = rolling ? "Tiro in corso…" : plan?.message || (input.value && !valid
        ? "Inserisci un numero intero positivo o zero." : "Prono se subisce danni.");
    }
    resize();
  }
  function syncMode() {
    const type = line.querySelector(".zone-micropill--damage");
    if (type) type.textContent = online() ? "Contundenti" : dice + " contundenti";
    if (!online()) {
      rollButton?.remove();
      rollButton = null;
      if (rolls) { input.value = draft.damageRoll = ""; rolls = ""; }
    } else if (!rollButton) {
      rollButton = button("Tira " + dice, async () => {
        if (rolling || !current() || !online()) return;
        const source = rollButton;
        const valid = () => current() && source === rollButton && !activeFeatherFall(target);
        rolling = true;
        preview();
        let error = false;
        try {
          const record = await rollFall(dice, valid);
          if (!record || !valid()) return;
          input.value = String(record.total);
          input.dispatchEvent(new Event("input"));
          rolls = record.groups[0].dice.map(die => die.value).join(" + ");
          source.textContent = "Ritira " + dice;
        } catch { error = true; }
        finally {
          rolling = false;
          preview();
          if (error && valid()) info.textContent = "Tiro non riuscito. Riprova o inserisci il totale.";
        }
      });
      rollButton.className = "fall-roll";
      rollButton.title = "Tiro 3D visibile solo al GM";
      label.before(rollButton);
    }
    preview();
  }
  async function refresh(snapshot) {
    const version = ++revision;
    const [items, distance, { creatureCastableSpellIds }, { creatureCanReact, reactionSpellAvailable }] = await Promise.all([
      snapshot || OBR.scene.items.getItems(), loadReactionSceneGrid(), import("./attackReactionsCore.js"),
      import("./reactionCandidatesCore.js"),
    ]);
    if (!current() || version !== revision) return;
    target = items.find(item => item.id === targetId);
    if (!target) return;
    const actions = [];
    const safe = !!activeFeatherFall(target);
    const reduction = !safe && creatureCanReact(target) && slowFallReduction(target, row.resolution.effect.instanceId);
    if (!reduction) draft.slowFall = false;
    if (reduction) {
      const slow = button("Caduta Lenta · −" + reduction + " · reazione", () => {
        draft.slowFall = !draft.slowFall;
        expand.textContent = draft.slowFall ? "Caduta Lenta −" + reduction : "Reazioni (" + actions.length + ")";
        slow.setAttribute("aria-pressed", String(draft.slowFall));
        const kept = rolls;
        input.dispatchEvent(new Event("input"));
        rolls = kept;
        preview();
      });
      slow.setAttribute("aria-pressed", String(draft.slowFall));
      actions.push(slow);
    }
    // Use the ordinary cast panel for slots, reaction, other targets and cancellation.
    if (!safe) for (const caster of items) {
      if (caster.layer !== "CHARACTER" || !meta(caster).initiativeCard) continue;
      if (!creatureCanReact(caster)) continue;
      if (caster.id !== targetId && (distance(caster, target) ?? Infinity) > 18) continue;
      if (!creatureCastableSpellIds(caster).has("feather-fall") || !reactionSpellAvailable(caster, "feather-fall")) continue;
      actions.push(button("Caduta morbida · " + (caster.name || "Incantatore"), async () => {
        try {
          const { openReactionSpellPanel } = await import("./attackReactionsRuntime.js");
          if (current()) await openReactionSpellPanel({ spellId: "feather-fall", casterId: caster.id, targetIds: [targetId] });
        } catch { info.textContent = "Impossibile aprire Caduta morbida."; }
      }));
    }
    list.replaceChildren(...actions);
    expand.hidden = !actions.length;
    expand.textContent = draft.slowFall ? "Caduta Lenta −" + reduction : "Reazioni (" + actions.length + ")";
    if (safe && input.value !== "0") {
      input.value = "0";
      input.dispatchEvent(new Event("input"));
    }
    preview();
  }
  controls.classList.add("fall-controls");
  label.after(expand);
  controls.append(info, list);
  input.placeholder = "—";
  input.addEventListener("input", () => { rolls = ""; preview(); });
  controls.addEventListener("click", event => {
    if (event.target.closest(".zone-resolution-defense")) preview();
  });
  controls.addEventListener("fall-profile", syncMode);
  controls.addEventListener("fall-refresh", event => void refresh(event.detail).catch(() => {}));
  syncMode();
  void refresh().catch(() => { info.textContent = "Lettura della caduta non riuscita."; });
}
