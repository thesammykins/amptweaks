// The sideview chip's menu: Amp's own menu for its sideview chip (turn on or off, pick a sideview, Manage
// Sideviews…), drawn in the filter menu's popover (data-f items). Without Amp's chip, just your sideviews.
import { SV, ampSideviewMenu, chooseSideview, runAmpSideviewItem } from "../amp/sideview.js";
import { CHECK } from "../config.js";
import { esc } from "../render/dom-util.js";
import { S } from "../state.js";
import { toggleSideview } from "./index.js";

export function sideviewMenuHTML() {
  const groups = ampSideviewMenu()
    ?? [(SV.list ?? []).map(s => ({ id: `custom-sidebar:${s.id}`, label: s.title, checked: SV.on && s.id === SV.selected }))];
  const item = (i, radio) => `<button type="button" role="${radio ? "menuitemradio" : "menuitem"}"${radio ? ` aria-checked="${i.checked}"` : ""} data-f="sv:${esc(i.id)}" class="${esc(S.menuCls?.item ?? "")}"><span data-check>${i.checked ? CHECK : ""}</span><span data-label>${esc(i.label)}</span></button>`;
  const sections = groups
    .map(g => g.flatMap(i => (i.children ? i.children.map(c => item(c, true)) : [item(i, false)])).join(""))
    .filter(Boolean)
    .map(html => `<section data-menu-section>${html}</section>`);
  return `<div data-menu-body>${sections.join("") || `<div data-menu-note>${SV.list ? "No sideviews" : "Loading…"}</div>`}</div>`;
}

/** A click on menu item `sv:<Amp's item id>`. Choices and on / off go through amp/sideview.js so the list follows. */
export function onSideviewItem(key) {
  const id = key.slice(3);
  if (id.startsWith("custom-sidebar:")) return chooseSideview(id.slice("custom-sidebar:".length));
  if (id === "toggle-custom-sidebar") return toggleSideview();
  return runAmpSideviewItem(id);
}
