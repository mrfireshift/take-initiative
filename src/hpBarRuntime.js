import {
  mountHPBars, unmountHPBars, cleanupOwnedHPWidgets, reconcileAllHPBars, setHPBarPlayerPolicy,
} from "./hpbar-items.js";
import { hasCapability } from "#platform";
import {
  mountHPBarDecorations, reconcileHPBarDecorations, setHPBarDecorationPolicy, unmountHPBarDecorations,
} from "./hpBarDecorations.js";
import { selectMapHpBarsEnabled, selectTrackerProjectionPolicy } from "./options/optionsSelectors.js";
import { bindOptionalRuntimeOption, createOptionalRuntimeLifecycle } from "./options/optionalRuntimeLifecycle.js";

// The background owns canonical scene observation even while all tracker and
// modal frames are closed. The tracker keeps its immediate visual previews.
// L6-4b of the VTT: with a host that draws decorations, each window gives its own bars to the host instead (F5-D28 (a)).
export function mountHPBarsBackgroundRuntime({ service }) {
  const decorations = hasCapability("tokenDecorations");
  const lifecycle = createOptionalRuntimeLifecycle(decorations ? {
    name: "map-hp-decorations",
    mount: async () => {
      await mountHPBars({ deferInitialSync: true }); // takes the old bars away once; writes nothing
      return mountHPBarDecorations();
    },
    unmount: unmountHPBarDecorations,
    reconcileFull: reconcileHPBarDecorations,
  } : {
    name: "map-hp-bars",
    mount: () => mountHPBars({ deferInitialSync: true }),
    unmount: unmountHPBars,
    cleanupOwnedOutputs: cleanupOwnedHPWidgets,
    reconcileFull: reconcileAllHPBars,
  });
  setHPBarPlayerPolicy(service.get(selectTrackerProjectionPolicy)?.hp);
  setHPBarDecorationPolicy(service.get(selectTrackerProjectionPolicy)?.hp);
  const unsubscribePolicy = service.subscribe(selectTrackerProjectionPolicy, policy => {
    setHPBarPlayerPolicy(policy?.hp);
    setHPBarDecorationPolicy(policy?.hp);
    void lifecycle.reconcileFull().catch(error => console.warn("[hpbar] policy:", error));
  }, { emitCurrent: false });
  const binding = bindOptionalRuntimeOption({ service, selector: selectMapHpBarsEnabled, lifecycle });
  return { ready: binding.ready, lifecycle, stop: async () => {
    unsubscribePolicy();
    await binding.stop({ cleanup: false });
    await unmountHPBars();
    await unmountHPBarDecorations();
  } };
}
