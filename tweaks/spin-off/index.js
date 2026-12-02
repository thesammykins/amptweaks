// Spin off: select text in a thread and start a new thread about it, in the same place (project, runner and folder,
// mode), nested under the one you're in. Enter starts it and you stay put; ⌘Enter starts it and opens it; ⌥Enter
// hands the draft to Amp's own composer instead.
import { TAG, fileUnder, open, openComposer, placeOf, startThread, startable } from "./amp.js";

const SCROLLER = "[data-thread-transcript-scroll]";
const HIGHLIGHT = "amp-tweaks-spin";

const box = document.createElement("div");
box.dataset.ampTweaksSpin = "";
box.dataset.state = "hidden";
box.innerHTML = `<button type="button" data-pill><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v6.5a3 3 0 0 0 3 3h5M9.5 9.5 12 12l-2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>New thread</button><textarea rows="1" aria-label="New thread" placeholder="New thread about this"></textarea><div data-done><span>Thread started</span><button type="button" data-open>Open</button></div><div data-error role="alert"></div>`;
const pill = box.querySelector("[data-pill]");
const input = box.querySelector("textarea");
const errorLine = box.querySelector("[data-error]");
let sel = null; // { range, quote, threadID }
let doneTimer = 0;
let started = null;

const state = s => { box.dataset.state = s; };

function selectionInThread() {
  const s = getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0);
  const scroller = (range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement)?.closest(SCROLLER);
  const threadID = scroller?.dataset.threadId;
  const quote = s.toString().trim();
  if (!threadID || !quote || scroller.querySelector("[contenteditable], textarea")?.contains(range.startContainer)) return null;
  return { range: range.cloneRange(), quote, threadID };
}

// Above the end of the selection's last line, or below it when there's no room; kept inside the window.
function place() {
  if (!sel) return;
  const rects = sel.range.getClientRects();
  const r = rects[rects.length - 1] ?? sel.range.getBoundingClientRect();
  const w = box.offsetWidth, h = box.offsetHeight, m = 8;
  const left = Math.min(Math.max(m, r.right - w / 2), innerWidth - w - m);
  const top = r.top - h - 6 >= m ? r.top - h - 6 : Math.min(r.bottom + 6, innerHeight - h - m);
  box.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
}

function show(next) {
  sel = next;
  errorLine.textContent = "";
  state("pill");
  place();
}

function hide() {
  sel = null;
  CSS.highlights?.delete(HIGHLIGHT);
  clearTimeout(doneTimer);
  input.value = "";
  input.disabled = false;
  state("hidden");
}

function compose() {
  // The page's selection moves into the field, so the quoted text stays marked with a highlight instead.
  if (CSS.highlights && typeof Highlight === "function") CSS.highlights.set(HIGHLIGHT, new Highlight(sel.range));
  state("form");
  grow();
  place();
  input.focus();
}

function grow() {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
}

const message = (ask, quote, threadID) =>
  `${ask || "Look into this."}\n\n${quote.split("\n").map(l => `> ${l}`).join("\n")}\n\nFrom thread ${threadID}.`;

async function submit(e) {
  const { quote, threadID } = sel;
  const text = message(input.value.trim(), quote, threadID);
  let where = null;
  try { where = await placeOf(threadID); } catch (err) { console.warn(TAG, err.message); }
  if (e.altKey || !where || !startable(where)) {
    console.info(TAG, "handing the draft to Amp's composer", where);
    hide();
    openComposer(where, text);
    return;
  }
  state("sending");
  input.disabled = true;
  try {
    started = await startThread(where, text);
    console.info(TAG, "started", started, "from", threadID, where);
    await fileUnder(started, threadID);
    if (e.metaKey || e.ctrlKey) { hide(); open(started); return; }
    CSS.highlights?.delete(HIGHLIGHT);
    state("done");
    place();
    doneTimer = setTimeout(hide, 6000);
  } catch (err) {
    console.error(TAG, "couldn't start the thread", err);
    input.disabled = false;
    errorLine.textContent = err.message;
    state("form");
    place();
    input.focus();
  }
}

pill.addEventListener("mousedown", e => e.preventDefault()); // keep the selection while the pill is pressed
pill.addEventListener("click", compose);
box.querySelector("[data-open]").addEventListener("click", () => { const id = started; hide(); if (id) open(id); });
input.addEventListener("input", () => { grow(); place(); });
input.addEventListener("keydown", e => {
  if (e.key === "Escape") { e.preventDefault(); hide(); }
  else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(e); }
});

let dragging = false;
let pending = 0;
const check = () => {
  const busy = !["hidden", "pill"].includes(box.dataset.state); // the field, sending, or the started note
  if (dragging || busy) return;
  const next = selectionInThread();
  if (next) show(next);
  else if (box.dataset.state === "pill") hide();
};
document.addEventListener("pointerdown", e => {
  if (box.contains(e.target)) return;
  dragging = true;
  if (box.dataset.state !== "sending") hide();
}, true);
document.addEventListener("pointerup", () => { dragging = false; clearTimeout(pending); pending = setTimeout(check, 10); }, true);
document.addEventListener("selectionchange", () => { clearTimeout(pending); pending = setTimeout(check, 250); });
document.addEventListener("scroll", () => requestAnimationFrame(place), { capture: true, passive: true });
addEventListener("resize", () => requestAnimationFrame(place));

document.body.append(box);
