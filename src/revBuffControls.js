import { buffActions,buffEvent,buffOperations,buffRemoved } from "./revBuffActions.js";
import { currentSceneEpoch,isCurrentSceneEpoch } from "./sceneEpoch.js";

export function appendRevBuffControls(list, token, current, { api,send }) {
  for (const action of buffActions(token)) {
    const { instanceId,casterId,targetId,spellId,label,cue } = action;
    const row = document.createElement("div"),button = document.createElement("button"),hint = document.createElement("small");
    row.className = "rest-actions";
    button.type = "button";
    button.textContent = label;
    button.dataset.spellCue = spellId+":"+cue;
    hint.textContent = cue === "danger" ? "Solo VFX per un pericolo risolto al tavolo."
      : "Conferma e termina il beneficio solo su questa creatura.";
    const sceneEpoch = currentSceneEpoch();
    const live = () => isCurrentSceneEpoch(sceneEpoch) && current();
    button.onclick = async () => {
      if (button.disabled || !live()) return;
      button.disabled = true;
      let ended = false;
      try {
        if (await api.player.getRole() !== "GM" || !live()) return;
        const [owner] = await api.scene.items.getItems([targetId]);
        const found = buffActions(owner).find(a=>a.instanceId===instanceId && a.casterId===casterId && a.spellId===spellId);
        if (!found || !live()) throw Error("Effetto terminato.");
        const commandId = crypto.randomUUID();
        const operations = buffOperations(found);
        if (operations.length) {
          const { runEffectsMutation,requireAppliedEffectsMutation } = await import("./effectsMutations.js");
          if (!live()) return;
          const result = await runEffectsMutation(operations,{ kind:"spell",label,commandId,sceneEpoch,
            sourceId:casterId,targetIds:[...new Set([targetId,casterId])] });
          requireAppliedEffectsMutation(result);
          if (!buffRemoved(found,result)) throw Error("Beneficio già terminato.");
          ended = true;
          if (!isCurrentSceneEpoch(sceneEpoch)) return;
          void import("./conditions.js").then(({refreshConditionLabels}) =>
            isCurrentSceneEpoch(sceneEpoch) && refreshConditionLabels([targetId]))
            .catch(error=>console.warn("[buff] etichette",error));
        }
        if (!isCurrentSceneEpoch(sceneEpoch)) return;
        const result = await send({ ...buffEvent(found,commandId+":"+cue),sceneEpoch });
        hint.textContent = ended ? "Beneficio terminato." : result?.sent ? "Pericolo confermato." : "Animazione non disponibile.";
      } catch (error) {
        hint.textContent = ended ? "Beneficio terminato. Animazione non disponibile." : error.message;
      } finally {
        if (!ended) button.disabled = false;
      }
    };
    row.append(button,hint);
    list.appendChild(row);
  }
}
