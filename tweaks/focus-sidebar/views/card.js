// A card's DOM on top of a list section: a grip pill on top that you drag it by, then a view's frame, or a list's
// heading (which folds it, and can be dragged too), its own view if it has one, and its rows.
import { viewFrame } from "./frames.js";

/** Makes `section` the card for group `g` (from cards.js). Returns the element the card's rows go after. */
export function applyCard(section, g) {
  const { view, viewOnly, collapsed, status, questions } = g.card;
  section.setAttribute("data-view-card", viewOnly ? "view" : "list");
  section.toggleAttribute("data-collapsed", collapsed);
  section.toggleAttribute("data-empty", !viewOnly && g.items.length === 0);
  section.toggleAttribute("data-no-status", !status);
  section.toggleAttribute("data-no-questions", !questions);
  let grip = section.querySelector(":scope > [data-view-grip]");
  if (!grip) {
    section.insertAdjacentHTML("afterbegin", `<div data-view-grip role="button" tabindex="0" aria-label="Move card"></div>`);
    grip = section.firstElementChild;
  }
  const heading = section.querySelector(":scope > [data-amp-focus-heading]");
  heading.hidden = viewOnly || !g.title;
  heading.tabIndex = heading.hidden ? -1 : 0;
  heading.setAttribute("role", "button");
  heading.setAttribute("aria-expanded", String(!collapsed));
  let body = section.querySelector(":scope > [data-widget]");
  if (!view) { body?.remove(); return heading; }
  if (!body) {
    heading.insertAdjacentHTML("afterend", `<div data-widget></div>`);
    body = heading.nextElementSibling;
  }
  // Only placed when it isn't there already: moving a frame reloads it.
  const frame = viewFrame(view);
  if (frame.parentElement !== body) body.replaceChildren(frame);
  return body;
}
