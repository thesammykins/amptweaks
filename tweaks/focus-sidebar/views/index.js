// Your Amp sideviews as pills at the top of the focus sidebar, next to Focus: pick one and its controls and sections
// fill the sidebar, with the threads it doesn't list following in the grouping you chose. Right-click a sideview's
// pill for Amp's own sideview menu. Amp runs the sideview and hands over its layout (amp/sideview.js); the focus
// sidebar draws the sections with its own rows and the controls in frames.
//   cards.js    the layout → cards, in the order you dragged them, folds; and the threads left for the view
//   card.js     a card's DOM on a list section: grip, heading, control frame
//   frames.js   a control's sandboxed frame, fed by the sideview's amp-tweaks bridge
//   drag.js     dragging cards by their grip and moving them with the keyboard
//   menu.js     a sideview pill's menu: Amp's own
import { SV, chooseSideview, loadSideviews, onSideview, sideviewOff } from "../amp/sideview.js";

/** The sideview Amp has chosen ({ id, title }), or the first. Null when there's none. */
export const chosen = () => SV.list?.find(s => s.id === SV.selected) ?? SV.list?.[0] ?? null;

/** Turns the chosen sideview on, or off (Amp's menu's own on / off item). */
export function toggleSideview() {
  if (SV.on) return sideviewOff();
  const s = chosen();
  if (s) chooseSideview(s.id);
}

/** Starts following Amp's sideviews; `changed` runs when the list, the choice or the layout changes. */
export function startViews(changed) {
  onSideview("layout", changed);
  loadSideviews();
}
