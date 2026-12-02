// Amp adapter (sideviews): which sideviews you have and which is on, the layout the one that's on hands Amp, and the
// amp-tweaks bridge in its program. Amp runs the program unseen and draws its sections; here the focus sidebar takes
// the same layout and draws it itself.
//   - The list is Amp's own remote function. A choice goes through Amp's sideview chip: its right-click menu's items
//     ride on the contextmenu event, so their onSelect (Amp's own select / turn off) runs without a menu opening.
//     Without the chip, the remote function saves the choice, and Amp follows it about 20 s later.
//   - Each layout reaches this page as the program frame's amp_sidebar_layout tool call, and Amp saves the last one
//     in localStorage (so a reload draws it at once).
//   - A program with the bridge also sends its threads, state and Jev answers ({ ampTweaksSideview }), and applies
//     the choices posted back to it ({ ampTweaksSetState }) through Amp's own sidebar.setState, and asks Jev the
//     questions its views ask ({ ampTweaksJev }).
import { TAG } from "../config.js";
import { command, query } from "./remote.js";

const SAVED = "amp.sidebar-view-layout";
const LIVE = "amp-tweaks:focus.sideview-live"; // the bridge's last message, so controls draw before the program runs

export const SV = {
  list: null, // [{ id, title }], or null until Amp answers
  selected: null, // the chosen sideview's id ("user/today")
  on: false,
  switching: null, // an id chosen here that Amp hasn't laid out yet
  offAt: 0, // when it was turned off here (without Amp's chip, its program can still lay out while Amp catches up)
  layout: null, // the blocks of the sideview that's on, checked as Amp checks them
  live: null, // { threads, state, answers } from the bridge
};

let program = null; // the program frame's window, once it has spoken
let held = null; // the bridge's latest message while a switch is under way (it may be the old program's)
const listeners = { layout: new Set(), live: new Set() };
export const onSideview = (what, fn) => listeners[what].add(fn);
const emit = what => listeners[what].forEach(fn => { try { fn(); } catch (e) { console.error(TAG, "sideview listener failed", e); } });

// "<user>:user/today:<hash>" → "user/today"
const idOf = programKey => programKey?.split(":").slice(1, -1).join(":") ?? null;

let watching = false;

export async function loadSideviews() {
  if (!watching) { watching = true; watchChip(); }
  try {
    const r = await query("readSidebarPrograms");
    SV.list = (r?.sidebars ?? []).map(({ id, title }) => ({ id, title }));
    SV.selected = r?.selected ?? null;
    SV.on = !!r?.on;
    if (!SV.on) { SV.layout = null; SV.live = null; }
    if (r?.problems?.length) console.warn(TAG, "Amp can't show some sideviews", r.problems);
  } catch (e) {
    console.warn(TAG, "sideviews unavailable", e.message);
    SV.list = [];
  }
  if (SV.on) restoreSaved();
  emit("layout");
}

/** Turns sideview `id` on, as choosing it in Amp's Sideview menu does. */
export async function chooseSideview(id) {
  if (SV.on && SV.selected === id && !SV.switching) return;
  // The cards on show stay until the new layout lands (or Amp's saved one is already this sideview's), so the list
  // never goes blank.
  Object.assign(SV, { selected: id, on: true, switching: id });
  restoreSaved();
  program = null;
  emit("layout");
  // If its program never lays out (it failed, or Amp didn't follow), stop waiting and take what Amp says.
  setTimeout(() => { if (SV.switching === id) { SV.switching = null; loadSideviews(); } }, 20_000);
  try {
    await (chipItem(`custom-sidebar:${id}`)?.() ?? command("selectSidebarProgram", { selected: id, on: true }));
  } catch (e) {
    console.error(TAG, "Amp didn't switch the sideview", e);
    SV.switching = null;
    await loadSideviews();
  }
}

/** Turns the sideview off, as Amp's chip does. */
export async function sideviewOff() {
  if (!SV.on || !SV.selected) return;
  Object.assign(SV, { on: false, switching: null, layout: null, live: null, offAt: Date.now() });
  program = null;
  emit("layout");
  try { await ((ampChipOn() && chipItem("toggle-custom-sidebar")?.()) || command("selectSidebarProgram", { selected: SV.selected, on: false })); }
  catch (e) { console.error(TAG, "Amp didn't turn the sideview off", e); }
}

/**
 * Sends the program's bridge a control's choice ({ ampTweaksSetState: patch }, which it applies through Amp) or a
 * control's Jev question ({ ampTweaksJev: { ids, ask } }). False when there's no program with the bridge to send it to.
 */
export function toProgram(msg) {
  if (!program || !SV.live) return false;
  program.postMessage(msg, "*");
  return true;
}

// Amp's sideview chip, in its sidebar header (hidden under the focus sidebar, still there).
const CHIP = '[data-testid="custom-sidebar-chip"]';

/**
 * Amp's own menu for its sideview chip, as groups of items: { id, label, checked, children?, run }. Null without the
 * chip. Ids are Amp's: toggle-custom-sidebar, custom-sidebar:<sideview id>, manage-custom-sidebars (Amp's editor,
 * where sideviews are made and changed). The menu never opens: the contextmenu event is stopped once the chip has
 * added its items to it.
 */
export function ampSideviewMenu() {
  const chip = document.querySelector(CHIP);
  if (!chip) return null;
  let items = null;
  const grab = e => { items = e.contextMenuItems; e.stopImmediatePropagation(); e.preventDefault(); };
  chip.addEventListener("contextmenu", grab);
  try { chip.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, button: 2 })); }
  finally { chip.removeEventListener("contextmenu", grab); }
  const item = i => ({ id: i.id, label: i.label ?? "", checked: !!i.checked, children: i.children?.map(item),
    run: typeof i.onSelect === "function" ? () => Promise.resolve(i.onSelect()) : null });
  return (items ?? []).flatMap(x => (typeof x.groups === "function" ? x.groups() : x.groups) ?? []).map(g => g.map(item));
}

// Amp's own action for chip menu item `id`, or null.
function chipItem(id) {
  const all = (ampSideviewMenu() ?? []).flat().flatMap(i => [i, ...(i.children ?? [])]);
  const found = all.find(i => i.id === id);
  if (!found && all.length) console.warn(TAG, `Amp's sideview menu has no ${id}`, all.map(i => i.id));
  return found?.run ?? null;
}

/** Runs Amp's own action for an item of its chip menu that isn't a choice or on / off (Manage Sideviews…). */
export const runAmpSideviewItem = id => chipItem(id)?.();

// Whether Amp's chip shows its sideview on. Without the chip, a moment after turning it off here.
const ampChipOn = () => {
  const chip = document.querySelector(CHIP);
  return chip ? chip.getAttribute("aria-pressed") === "true" : Date.now() - SV.offAt > 3000;
};

// Amp's chip turned on or off from Amp's side (⌃. R, or its own menu): follow it.
function watchChip() {
  new MutationObserver(muts => {
    if (!muts.some(m => m.target.matches?.(CHIP))) return;
    const on = ampChipOn();
    // A moment later, once Amp has saved the choice it's showing.
    if (on !== SV.on && !SV.switching) setTimeout(loadSideviews, 800);
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
}

function restoreSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? "null");
    if (saved && idOf(saved.program) === SV.selected) SV.layout = sanitize(saved.blocks, null);
    const live = JSON.parse(sessionStorage.getItem(LIVE) ?? "null");
    if (live?.id === SV.selected) { SV.live = live.data; emit("live"); }
  } catch {}
}

// Amp's own rules for a layout: a thread shows once (the first section listing it wins), a thread the sidebar doesn't
// list is dropped, and there are at most 8 views, each key once.
function sanitize(blocks, known) {
  const seen = new Set();
  const views = new Set();
  const view = v => (v?.key && typeof v.html === "string" && views.size < 8 && !views.has(v.key) ? (views.add(v.key), { key: v.key, html: v.html }) : null);
  return (blocks ?? []).flatMap(b => {
    if (b.type === "view") { const v = view(b.view ?? { key: b.key, html: b.html }); return v ? [{ type: "view", view: v }] : []; }
    if (b.type !== "section") return [];
    const threads = (b.threads ?? []).filter(id => (!known || known.has(id)) && !seen.has(id) && seen.add(id));
    return [{ type: "section", title: b.title ?? "", threads, collapsed: !!b.collapsed, showStatus: b.showStatus !== false,
      showQuestions: b.showQuestions !== false, titles: b.titles ?? {}, view: view(b.view) }];
  });
}

const everyId = threads => new Set((threads ?? []).flatMap(function ids(t) { return [t.id, ...(t.threads ?? []).flatMap(ids)]; }));

// Only Amp's own program frame counts: its wrapper is marked sidebar-view-program.
const fromProgram = source => [...document.querySelectorAll('[data-testid="sidebar-view-program"] iframe')].some(f => f.contentWindow === source);

addEventListener("message", e => {
  const d = e.data;
  const layout = d?.method === "tools/call" && d.params?.name === "amp_sidebar_layout";
  if (!layout && !d?.ampTweaksSideview) return;
  if (!fromProgram(e.source)) return;
  if (!SV.on && !ampChipOn()) return; // the last layouts of a sideview turned off here
  program = e.source;
  if (d.ampTweaksSideview) {
    if (SV.switching) { held = d.ampTweaksSideview; return; }
    SV.live = d.ampTweaksSideview;
    try { sessionStorage.setItem(LIVE, JSON.stringify({ id: SV.selected, data: SV.live })); } catch {}
    return emit("live");
  }
  // Amp checks the layout and saves it under the program that made it a moment after the call; that saved copy is
  // the one Amp draws, so it wins. It also tells which sideview made it: a layout from the one being switched away
  // from is dropped, and one from a sideview switched to in Amp's own menu is followed.
  const sent = d.params.arguments?.blocks;
  setTimeout(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVED) ?? "null"); } catch {}
    const id = idOf(saved?.program);
    if (SV.switching) {
      if (id !== SV.switching) return;
      SV.switching = null;
      // The new program speaks just before its first layout, so the held message is its own.
      if (held) { SV.live = held; held = null; emit("live"); }
    } else if (id && id !== SV.selected) {
      SV.selected = id;
      SV.live = null;
    }
    SV.on = true;
    SV.layout = id === SV.selected ? sanitize(saved.blocks, null) : sanitize(sent, SV.live ? everyId(SV.live.threads) : null);
    emit("layout");
  }, 120);
});
