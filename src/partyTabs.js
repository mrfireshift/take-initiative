// The two tabs of «Il gruppo» (docs/STUDIO_INFO_RAPIDE_PG.md, 29/11: «i riposi e la quick reference in schede, non
// nestate»): «Colpo d'occhio» (party-glance.html) and «Riposo» (group-rest.html). Each tab is its own page: a tab
// changes the page in place, in the same popover, with the same query (its anchor and the popover's id).
import { ID } from "./constants.js";

export const PARTY_TAB_PAGES = Object.freeze({ glance: "/party-glance.html", rest: "/group-rest.html" });

// The popover the page runs in: the tracker passes it in the query; an old link to group-rest.html keeps its own.
export function partyPopoverId(fallback = `${ID}/group-rest`) {
  return new URLSearchParams(location.search).get("popover") || fallback;
}

export function mountPartyTabs(current, { documentRef = document } = {}) {
  for (const tab of documentRef.querySelectorAll("[data-party-tab]")) {
    const id = tab.dataset.partyTab;
    const selected = id === current;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(selected));
    tab.addEventListener("click", () => {
      if (selected || !PARTY_TAB_PAGES[id]) return;
      location.replace(`${PARTY_TAB_PAGES[id]}${location.search}`);
    });
  }
}
