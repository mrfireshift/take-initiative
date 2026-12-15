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
  const tabs = [...documentRef.querySelectorAll("[data-party-tab]")];
  const navigate = (id) => {
    if (id === current || !PARTY_TAB_PAGES[id]) return;
    location.replace(`${PARTY_TAB_PAGES[id]}${location.search}#party-tab-${id}`);
  };
  for (const [index, tab] of tabs.entries()) {
    const id = tab.dataset.partyTab;
    const selected = id === current;
    tab.id = `party-tab-${id}`;
    tab.tabIndex = selected ? 0 : -1;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(selected));
    tab.addEventListener("click", () => navigate(id));
    tab.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const next = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1,
      }[event.key];
      if (!tabs[next]) return;
      event.preventDefault();
      navigate(tabs[next].dataset.partyTab);
    });
    if (selected && location.hash === `#${tab.id}`) tab.focus({ preventScroll: true });
  }
}
