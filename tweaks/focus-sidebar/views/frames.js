// A sideview's views (its controls and stats), each in a sandboxed frame of frame.html inside its card. The frame
// asks for its template and data whenever it (re)loads, so a frame that has to move in the list reloads and refills
// itself at its last height. Choices and Jev questions go to the sideview's program through its amp-tweaks bridge.
import { TAG } from "../config.js";
import { SV, onSideview, toProgram } from "../amp/sideview.js";

const PAGE = new URL("./frame.html", import.meta.url.split("?")[0]).href;
const frames = new Map(); // view key → { el, html }

// Amp's theme, under the short names frame.html uses.
const TOKENS = { "--fg": "--color-foreground", "--muted": "--color-muted-foreground", "--accent": "--color-accent", "--border": "--color-border",
  "--primary": "--color-primary", "--primary-fg": "--color-primary-foreground", "--ring": "--color-ring", "--radius-sm": "--radius-sm", "--text-xs": "--text-xs" };
function theme() {
  const css = getComputedStyle(document.documentElement);
  const out = Object.fromEntries(Object.entries(TOKENS).map(([k, v]) => [k, css.getPropertyValue(v).trim()]).filter(([, v]) => v));
  out["--font"] = getComputedStyle(document.body).fontFamily;
  // The same as the frame element's, or the browser paints an opaque backdrop behind the frame.
  out["color-scheme"] = css.colorScheme || "normal";
  return out;
}

const data = () => SV.live ?? { threads: [], state: {}, answers: {} };

/** The frame for view `view` ({ key, html }); the same element every time it's asked for, until its template changes. */
export function viewFrame(view) {
  const id = view.key;
  let f = frames.get(id);
  if (f && f.html !== view.html) { f.el.remove(); frames.delete(id); f = null; }
  if (!f) {
    const el = document.createElement("iframe");
    el.setAttribute("sandbox", "allow-scripts");
    el.setAttribute("title", view.key);
    el.dataset.viewFrame = view.key;
    el.style.height = "0px";
    el.src = PAGE;
    f = { el, html: view.html };
    frames.set(id, f);
  }
  return f.el;
}

/** Forgets the frames of views the layout no longer has. */
export function keepFrames(keys) {
  const keep = new Set(keys);
  for (const [id, f] of frames) if (!keep.has(id)) { f.el.remove(); frames.delete(id); }
}

const post = (f, msg) => f.el.contentWindow?.postMessage(msg, "*");

onSideview("live", () => { for (const f of frames.values()) post(f, { ampTweaksData: data() }); });

addEventListener("message", e => {
  const f = [...frames.values()].find(x => x.el.contentWindow === e.source);
  if (!f) return;
  const m = e.data ?? {};
  if (m.ampTweaksReady) {
    post(f, { ampTweaksTheme: theme() });
    post(f, { ampTweaksView: f.html });
    post(f, { ampTweaksData: data() });
  } else if (typeof m.ampTweaksHeight === "number") {
    f.el.style.height = `${Math.min(600, Math.max(0, m.ampTweaksHeight))}px`;
  } else if (m.ampTweaksSetState && typeof m.ampTweaksSetState === "object") {
    if (!toProgram({ ampTweaksSetState: m.ampTweaksSetState })) console.warn(TAG, "this sideview has no amp-tweaks bridge, so its controls can't change it here");
  } else if (m.ampTweaksJev && Array.isArray(m.ampTweaksJev.ids)) {
    toProgram({ ampTweaksJev: { ids: m.ampTweaksJev.ids.filter(id => typeof id === "string"), ask: m.ampTweaksJev.ask } });
  } else if (typeof m.ampTweaksOpen === "string" && /^https?:\/\//.test(m.ampTweaksOpen)) {
    window.open(m.ampTweaksOpen, "_blank", "noopener");
  }
});
