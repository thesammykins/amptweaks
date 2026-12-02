// Cards: the sideview's layout as cards, in the order you dragged them, on top of the view you're in. Each section
// is a list card with the focus sidebar's own rows; each control (or stat) is a card with its frame, and a section's
// own control sits at the top of its list. Amp has already placed each thread in the first section that lists it, so
// moving a card changes only where it shows. A thread shows once: the view's own groups get the threads no card has.
import { SV } from "../amp/sideview.js";
import { looseItem } from "../model.js";
import { S } from "../state.js";
import { store } from "../store.js";
import { keepFrames } from "./frames.js";

const order = store.get("focus.views.order", {}); // sideview id → card keys, top to bottom
const folded = store.get("focus.views.collapsed", {}); // sideview id → { card key: collapsed }

/**
 * Splits `model` between the sideview that's on and the view: { cards, rest }. `cards` are the sideview's, top to
 * bottom: { key, title, items, card: { view, viewOnly, collapsed, status, questions } }, where `view` is { key, html }
 * for a control card or a section's own control, else null (a control card has no items). `rest` is the model without
 * the threads the cards show.
 */
export function sideviewSplit(model) {
  const blocks = SV.on ? SV.layout ?? [] : [];
  if (!blocks.length) { keepFrames([]); return { cards: [], rest: model }; }
  const byId = new Map(model.map(it => [it.id, it]));
  const listed = new Set(blocks.flatMap(b => b.threads ?? []));
  // A sub-thread a section lists shows there on its own, not under its parent too.
  const unlisted = it => (it.children?.some(c => listed.has(c.id)) ? { ...it, children: it.children.filter(c => !listed.has(c.id)) } : it);
  const item = id => {
    const it = byId.get(id) ?? (S.rows.has(id) ? looseItem(id) : null);
    return it && unlisted(it);
  };
  const titled = (it, title) => (title ? { ...it, d: { ...it.d, title } } : it);

  const seenKeys = new Set();
  const keyFor = b => {
    const base = b.type === "view" ? `w:${b.view.key}` : `s:${b.title}`;
    let k = base;
    for (let n = 2; seenKeys.has(k); n++) k = `${base}#${n}`;
    seenKeys.add(k);
    return k;
  };
  const cards = new Map(blocks.map(b => [keyFor(b), b.type === "view"
    ? { title: "", items: [], view: b.view, collapsed: false }
    : { title: b.title, items: b.threads.map(id => { const it = item(id); return it && titled(it, b.titles[id]); }).filter(Boolean),
        view: b.view, collapsed: b.collapsed, status: b.showStatus, questions: b.showQuestions }]));
  keepFrames(blocks.flatMap(b => (b.view ? [b.view.key] : [])));

  const id = SV.selected;
  const ordered = merge(order[id] ?? [], [...cards.keys()]).map(k => {
    const c = cards.get(k);
    const isView = k.startsWith("w:");
    return { key: k, title: c.title, items: c.items, card: { view: c.view ?? null, viewOnly: isView, status: c.status !== false,
      questions: c.questions !== false, collapsed: !isView && (folded[id]?.[k] ?? c.collapsed) } };
  });
  return { cards: ordered, rest: model.filter(it => !listed.has(it.id)).map(unlisted) };
}

/** Saves the order of the cards as they now sit, top to bottom. */
export function saveOrder(keys) {
  order[SV.selected] = keys;
  store.set("focus.views.order", order);
}

export function toggleFolded(key, collapsed) {
  folded[SV.selected] = { ...folded[SV.selected], [key]: collapsed };
  store.set("focus.views.collapsed", folded);
}

// Saved order first; a card it doesn't know goes after the card it follows in the sideview's own order.
function merge(saved, defaults) {
  const out = saved.filter(k => defaults.includes(k));
  let after = null;
  for (const k of defaults) {
    if (!out.includes(k)) out.splice(after === null ? 0 : out.indexOf(after) + 1, 0, k);
    after = k;
  }
  return out;
}
