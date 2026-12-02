// Your Amp sideview, in every view of the focus sidebar, as in Amp: when it's on, its controls and sections sit on top
// of the view you're in (Status, Project, Day), and the view's own groups follow with every other thread. Its chip in
// the header turns it on or off, and its right-click menu picks another. Amp runs the sideview and hands over its
// layout (amp/sideview.js); the focus sidebar draws the sections with its own rows and the controls in frames.
//   cards.js    the layout → cards, in the order you dragged them, folds; and the threads left for the view
//   card.js     a card's DOM on a list section: grip, heading, control frame
//   frames.js   a control's sandboxed frame, fed by the sideview's amp-tweaks bridge
//   drag.js     dragging cards by their grip and moving them with the keyboard
//   menu.js     the chip's menu: pick a sideview
import { SV, chooseSideview, loadSideviews, onSideview, sideviewOff } from "../amp/sideview.js";

/** The sideview the chip is for ({ id, title }): the one Amp has chosen, or the first. Null when there's none. */
export const chosen = () => SV.list?.find(s => s.id === SV.selected) ?? SV.list?.[0] ?? null;

/** The chip: turns the chosen sideview on, or off. */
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
