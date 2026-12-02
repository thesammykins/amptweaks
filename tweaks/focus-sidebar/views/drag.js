// Moving the sideview's cards: drag a card by its grip pill (or a list by its heading), or focus either and press ⌥↑ / ⌥↓.
// A click on a list's heading folds it. While a card is dragged the list doesn't re-render, empty cards show (so a
// card can go next to one), and the others slide out of the way.
import { EASE, reduceMotion } from "../config.js";
import { render } from "../render/list.js";
import { saveOrder, toggleFolded } from "./cards.js";
import { SV } from "../amp/sideview.js";

export const drag = { active: false };
const HANDLE = "[data-view-card] > [data-view-grip], [data-view-card] > [data-amp-focus-heading]";
const HEADING = "[data-view-card] > [data-amp-focus-heading]";
const on = () => SV.on;
const cardsIn = list => [...list.querySelectorAll(":scope > [data-view-card]:not([data-leaving])")];

export function wireCards(root) {
  const list = root.querySelector("[data-amp-focus-list]");
  let press = null;
  let droppedAt = 0; // the click that ends a drag isn't a fold

  list.addEventListener("pointerdown", e => {
    const handle = e.button === 0 && on() && e.target.closest(HANDLE);
    if (handle) press = { card: handle.parentElement, x: e.clientX, y: e.clientY, id: e.pointerId, handle };
  });
  // On the window: the pointer can leave the list (or the window) mid-drag, and a drag must always end.
  addEventListener("pointermove", e => {
    if (!press || e.pointerId !== press.id) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
      start(list, press);
    }
    follow(list, press, e.clientY);
  });
  const end = cancel => {
    if (!press) return;
    if (drag.active) { droppedAt = performance.now(); finish(list, press, cancel); }
    press = null;
  };
  addEventListener("pointerup", e => e.pointerId === press?.id && end(false));
  addEventListener("pointercancel", e => e.pointerId === press?.id && end(true));
  addEventListener("blur", () => end(true));
  list.addEventListener("click", e => {
    if (performance.now() - droppedAt < 400) { e.stopPropagation(); e.preventDefault(); return; }
    const heading = on() && e.target.closest(HEADING);
    if (heading) fold(heading.parentElement);
  }, true);
  list.addEventListener("keydown", e => {
    const handle = on() && e.target.closest?.(HANDLE);
    if (!handle) return;
    if ((e.key === "Enter" || e.key === " ") && handle.matches(HEADING)) { e.preventDefault(); fold(handle.parentElement); }
    else if ((e.altKey || handle.matches("[data-view-grip]")) && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); e.stopPropagation(); step(list, handle, e.key === "ArrowUp" ? -1 : 1); }
  }, true);
}

function fold(card) {
  toggleFolded(card.dataset.key, !card.hasAttribute("data-collapsed"));
  render(true);
}

function start(list, p) {
  drag.active = true;
  p.handle.setPointerCapture(p.id);
  list.setAttribute("data-view-dragging", "");
  p.card.setAttribute("data-lifted", "");
  p.grab = p.y - p.card.getBoundingClientRect().top;
}

// The lifted card follows the pointer; when its middle passes a neighbour's, it takes that place in the list.
// Positions are layout ones (offsetTop, in the list), so cards that are still sliding don't throw the order off.
function follow(list, p, y) {
  const top = y - (list.getBoundingClientRect().top - list.scrollTop) - p.grab;
  const mid = top + p.card.offsetHeight / 2;
  const before = cardsIn(list).find(c => c !== p.card && c.offsetHeight > 0 && mid < c.offsetTop + c.offsetHeight / 2) ?? null;
  if (before !== nextShown(p.card)) {
    const tops = new Map(cardsIn(list).filter(c => c !== p.card).map(c => [c, c.getBoundingClientRect().top]));
    // Cards come first in the list; past the last one is still above the view's own groups.
    const cards = cardsIn(list);
    list.insertBefore(p.card, before ?? cards[cards.length - 1].nextSibling);
    slide(tops);
  }
  p.card.style.translate = `0 ${top - p.card.offsetTop}px`;
}

function finish(list, p, cancel) {
  drag.active = false;
  list.removeAttribute("data-view-dragging");
  p.card.removeAttribute("data-lifted");
  p.card.style.translate = "";
  if (!cancel) saveOrder(cardsIn(list).map(c => c.dataset.key));
  render(true);
}

// ⌥↑ / ⌥↓ (just ↑ / ↓ on a grip): swap with the shown card above or below.
function step(list, handle, dir) {
  const card = handle.parentElement;
  const shownCards = cardsIn(list).filter(c => c.offsetHeight > 0);
  const i = shownCards.indexOf(card);
  const other = shownCards[i + dir];
  if (!other) return;
  const tops = new Map(shownCards.map(c => [c, c.getBoundingClientRect().top]));
  list.insertBefore(card, dir < 0 ? other : other.nextSibling);
  slide(tops);
  saveOrder(cardsIn(list).map(c => c.dataset.key));
  handle.focus(); // moving it in the list blurred it
}

function nextShown(card) {
  for (let n = card.nextElementSibling; n; n = n.nextElementSibling) if (n.matches("[data-view-card]") && n.offsetHeight > 0) return n;
  return null;
}

// FLIP: cards that moved glide from where they were.
function slide(tops) {
  if (reduceMotion.matches) return;
  for (const [c, top] of tops) {
    const dy = top - c.getBoundingClientRect().top;
    if (Math.abs(dy) > 0.5) c.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 200, easing: EASE });
  }
}
