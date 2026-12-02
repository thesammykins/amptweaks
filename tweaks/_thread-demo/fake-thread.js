// A stand-in for Amp's thread pane and left rail, filled with a made-up thread, that runs the real thread tweaks.
// Serve the repo root (python3 -m http.server) and open /tweaks/_thread-demo/.
//   ?tweaks=quick-replies,thread-outline  only those (default: all of them)   ?tweaks=off  Amp as it is
//   ?sidebar  Amp's thread list beside the rail, with a few more made-up threads to open (for thread-tabs)
// _thread-demo/shoot.mjs uses it for the README screenshots and clips, so nothing personal ends up in them.
const ALL = ["calm-reading", "clickable-paths", "polish", "quick-replies", "runner-folders", "spin-off", "thread-outline", "thread-tabs", "tweak-settings"];
const THREAD = "T-0000b111-0000-4000-8000-000000000001";
const params = new URLSearchParams(location.search);
const wanted = params.get("tweaks") === "off" ? [] : (params.get("tweaks")?.split(",") ?? ALL);

// ---------- what Amp's API and the proxy would answer ----------
const ASK = "Turn the billing_v2 flag on for the API team?";
const realFetch = fetch.bind(window);
const json = body => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
// The tweak list and changelog come from the repo's own tweak.json files and changes.json.
const tweakState = Object.fromEntries([...ALL, "focus-sidebar"].map(n => [n, params.get("off")?.split(",").includes(n) ? false : true]));
const meta = async n => { const r = await realFetch(`/tweaks/${n}/tweak.json`); return r.ok ? r.json() : {}; };
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, location.href);
  const p = url.pathname;
  if (p.startsWith("/api/threads/")) return json({
    agentMode: "medium",
    env: { initial: { runnerID: "demo-mac", hostname: "demo-mac.local", trees: [{ uri: "file:///Users/demo/billing", repository: { url: "https://github.com/acme/billing.git" } }] } },
    meta: { statusMessage: { text: ASK, waitingOnInput: true } },
  });
  if (p === "/__amp-tweaks/act/refs") { // the demo thread ran on "this Mac"
    const { root, paths } = JSON.parse(init.body);
    const at = x => (x.startsWith("/") ? x : `${root}/${x}`);
    return json({ local: true, paths: Object.fromEntries(paths.filter(x => x.includes("/") || x.includes(".")).map(x => [x, { path: at(x), dir: x.endsWith("/") }])) });
  }
  if (p === "/__amp-tweaks/runners.json") return json({ "demo-mac-amp-app": ["/Users/demo/repos"] });
  if (p === "/__amp-tweaks/act/serve") { window.__served = url.search; return new Response(null, { status: 204 }); }
  if (p === "/__amp-tweaks/act/open") { window.__opened = url.search; return new Response(null, { status: 204 }); }
  if (p === "/__amp-tweaks/tweaks.json") return json(await Promise.all(Object.entries(tweakState).sort().map(async ([name, on]) => ({ name, on, personal: false, ...(await meta(name)) }))));
  if (p === "/__amp-tweaks/changes.json") return realFetch("/changes.json");
  if (p === "/__amp-tweaks/act/tweak") { tweakState[url.searchParams.get("name")] = url.searchParams.get("on") === "1"; return json([]); }
  if (p.startsWith("/__amp-tweaks/")) return new Response(null, { status: 204 });
  // Amp's own remote functions (devalue). Starting and nesting a thread (spin-off) take a moment, then work.
  if (p.endsWith("/createProjectThread")) { await new Promise(r => setTimeout(r, 900)); return json({ type: "result", data: JSON.stringify([{ _: 1 }, { ok: 2, threadID: 3 }, true, "T-0000b111-0000-4000-8000-000000000009"]) }); }
  if (p.endsWith("/setThreadParentCommand")) return json({ type: "result", data: JSON.stringify([{ _: 1 }, { ok: 2 }, true]) });
  // An empty thread list, so no thread counts as a Space's.
  if (p.startsWith("/_app/remote/")) return json({ type: "result", data: JSON.stringify([{ _: 1 }, { recentThreads: 2 }, []]) });
  return realFetch(input, init);
};

// ---------- the made-up thread ----------
const shot = (hue, label) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#141022"/><rect x="16" y="16" width="288" height="22" rx="5" fill="${hue}" opacity=".85"/><rect x="16" y="52" width="180" height="10" rx="3" fill="#ffffff30"/><rect x="16" y="70" width="140" height="10" rx="3" fill="#ffffff22"/><rect x="16" y="96" width="132" height="84" rx="8" fill="#ffffff12"/><rect x="160" y="96" width="144" height="84" rx="8" fill="${hue}" opacity=".35"/><text x="232" y="144" font-family="-apple-system,sans-serif" font-size="13" fill="#fff" text-anchor="middle" opacity=".8">${label}</text></svg>`)}`;
const gallery = items => `<div data-transcript-gallery>${items.map(([cap, hue, label]) => `<figure><figcaption>${cap}</figcaption><img alt="" src="${shot(hue, label)}"></figure>`).join("")}</div>`;
const ENTRIES = [
  ["user", "Move billing to the v2 API. Start with invoices and keep the old client as the default."],
  ["assistant", `<h3>Plan</h3><p>Invoices go first because everything else reads from them. The v2 client lives beside the old one in <code>src/billing/</code> until the switch.</p><ul><li>New client in <code>src/billing/invoice.ts</code></li><li>Webhook handlers for <code>invoice.finalized</code> and <code>invoice.voided</code></li><li>Backfill script in <code>scripts/backfill-invoices.sh</code></li></ul><h3>Open questions</h3><p>Do we keep sending receipts from the old mailer during the switch, or move them now?</p>`],
  ["user", "Keep the old mailer for now. Go ahead with invoices."],
  ["assistant", `<p class="run">Moved invoices to the v2 client · 6 minutes</p><h3>What changed</h3><p>Invoices now go through <code>src/billing/invoice.ts</code>, pushed as <code>4f1c9a2</code> on <code>billing-v2</code>. The old client is untouched and still the default.</p><ul><li>9,214 invoices backfilled, none skipped</li><li>Retries back off on 429s from the payments provider</li><li>Rollout steps are in <code>docs/billing/MIGRATION.md</code></li><li>The backfill itself is <a href="file:///Users/demo/billing/scripts/backfill.ts"><code>scripts/backfill.ts</code></a>, reviewed in <a href="https://ampcode.com/@acme/billing/commit/9c2e1d4"><code>9c2e1d4</code></a></li></ul><h3>Screens</h3>${gallery([["Checkout, before", "#5fa8d3", "v1"], ["Checkout, after", "#8b7cf6", "v2"], ["Invoice email", "#59c08a", "receipt"]])}<p>Both checkouts render the same totals on the 40 sample carts.</p>`],
  ["user", "Can we ship it behind a flag so the API team can test it first?"],
  ["assistant", `<p class="run">Added the billing_v2 flag and wired it through checkout · 4 minutes</p><h3>What's behind the flag</h3><ul><li>The v2 invoice client and its webhooks</li><li>The new invoice email from <code>emails/invoice.tsx</code></li><li>Nothing else: refunds and payouts stay on v1</li></ul><h3>Turning it on</h3><p>Set <code>BILLING_V2=1</code> for a workspace, or flip it for everyone from the admin page. Turning it off falls back to v1 on the next request.</p>${gallery([["Admin flag page", "#d6a038", "flag"], ["API team workspace", "#e0739a", "workspace"], ["Error rate, last hour", "#59c08a", "0.02%"]])}<p>Should I turn the flag on for the API team's workspace now?</p>`],
];
const REPLIES = ["Yes, turn it on for the API team's workspace", "Not yet, write the rollout notes for them first", "Turn it on for everyone, we're ready"];
// ?sidebar: other threads in Amp's list. Opening one swaps the title in Amp's tab, which is all the tab tweaks read.
const OTHERS = [
  ["T-0000b111-0000-4000-8000-000000000002", "Fix the flaky checkout test", false],
  ["T-0000b111-0000-4000-8000-000000000003", "Draft rollout notes for the API team", true],
  ["T-0000b111-0000-4000-8000-000000000004", "Upgrade Postgres to 17", false],
  ["T-0000b111-0000-4000-8000-000000000005", "Speed up the invoice export", false],
];
const TITLE = "Migrate billing to the v2 API";
const short = s => (s.length > 26 ? `${s.slice(0, 24).trimEnd()}…` : s);

const I = {
  threads: '<path d="M7 9h10M7 13h6"/><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4 3v-3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  projects: '<path d="M4 4h16v16H4z"/><path d="M4 9h16"/>',
  boxes: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5M12 12v10"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
};
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const railItem = (icon, active = false) => `<li><a class="amp-rail-btn" data-active="${active}"><span class="amp-rail-icon">${svg(I[icon])}</span></a></li>`;

document.body.innerHTML = `
  <nav data-primary-navigation-rail aria-label="Primary Navigation">
    <ul data-sidebar="menu">${railItem("threads", true)}${railItem("activity")}${railItem("projects")}${railItem("boxes")}</ul>
    <div data-rail-more><ul data-sidebar="menu"><li class="amp-rail-li"><button type="button" class="amp-rail-btn" data-rail-more-trigger aria-label="More"><span class="amp-rail-icon">${svg(I.more)}</span></button></li></ul></div>
    <div data-rail-more-area></div>
    <div data-rail-footer><ul data-sidebar="menu"></ul><span class="amp-avatar">D</span></div>
  </nav>
  ${params.has("sidebar") ? `<aside class="amp-list">${[[THREAD, TITLE, false], ...OTHERS].map(([id, title, unread]) => `<a data-sidebar-thread-id="${id}" href="/threads/${id}"${id === THREAD ? ' aria-current="page"' : ""}><span data-title-text>${title}</span><span data-thread-row-unread-badge class="${unread ? "" : "opacity-0"}"></span></a>`).join("")}</aside>` : ""}
  <main class="pane" data-agent-pane>
    <div class="tabbar" data-pane-tab-strip><div data-thread-file-tab-list><div role="tablist"><div class="thread-scrollable-tabs-scroll">
      <div data-card-tab="agent" class="agent-tab"><button type="button" role="tab" aria-selected="true"><span class="orb"></span><span class="truncate" data-demo-title>${TITLE}</span></button></div>
    </div></div></div></div>
    <div class="transcript">
      <div data-thread-transcript-scroll data-thread-id="${THREAD}">
        <div data-transcript-entry-list>
          ${ENTRIES.map(([role, html], i) => `<div data-transcript-scroll-anchor-key="message:M-demo${i}:${role}">${role === "user"
            ? `<div data-transcript-user-message-content>${html}</div>`
            : `<div data-transcript-message-role="assistant" data-transcript-message-content><div data-transcript-markdown data-transcript-markdown-density="default">${html}</div></div>`}</div>`).join("")}
        </div>
        <div data-thread-transcript-end-spacer></div>
      </div>
      <div data-transcript-bottom-overlay>
        <div class="overlay-inner">
          <div data-thread-quick-action-row>
            <div data-thread-quick-action-scroller>
              <div class="contents"><div class="contents"><span class="floating-control plain diff"><span class="g">+42</span>&nbsp;<span class="r">−9</span></span></div></div>
              <div class="contents"><div class="contents"><button type="button" class="floating-control plain" data-thread-quick-action="ship">Ship</button></div></div>
              ${REPLIES.map(r => `<div class="contents"><div class="contents"><button type="button" data-suggested-quick-action="reply" class="floating-control" aria-label="Reply “${r}”"><span class="reply-icon">${svg(I.up)}</span> <span class="truncate">${short(r)}</span></button></div></div>`).join("")}
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="composer-wrap"><div class="composer"><span>Opus 5.5 · High</span><span class="send"></span></div></div>
  </main>`;

// Amp floats a full-text copy over a reply on hover; the quick-replies tweak replaces that.
for (const b of document.querySelectorAll("[data-suggested-quick-action]")) {
  let pop = null;
  b.addEventListener("pointerenter", () => {
    const r = b.getBoundingClientRect();
    b.style.opacity = "0";
    pop = Object.assign(document.createElement("div"), { innerHTML: `<span class="reply-icon">${svg(I.up)}</span>${b.getAttribute("aria-label").slice(7, -1)}` });
    pop.dataset.suggestionReplyExpanded = "";
    Object.assign(pop.style, { left: `${r.left}px`, top: `${r.top}px` });
    document.body.append(pop);
  });
  b.addEventListener("pointerleave", () => { b.style.opacity = ""; pop?.remove(); });
}

// Amp's rows open their thread in place (SvelteKit's router): new address, new title in Amp's tab.
for (const a of document.querySelectorAll("a[data-sidebar-thread-id]")) a.addEventListener("click", e => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  history.pushState(null, "", `${a.getAttribute("href")}${location.search}`);
  document.querySelector("[data-demo-title]").textContent = a.querySelector("[data-title-text]").textContent;
  document.querySelectorAll("a[data-sidebar-thread-id]").forEach(r => r.toggleAttribute("aria-current", r === a));
});

// The tweaks read /threads/<id> from the address bar, like they do in Amp.
history.replaceState(null, "", `/threads/${THREAD}${location.search}`);
// Amp opens a thread at its end; wait for the gallery images so "the end" is where it stays.
const scroller = document.querySelector("[data-thread-transcript-scroll]");
await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
scroller.scrollTop = params.has("top") ? 0 : scroller.scrollHeight;

// ?notice: Amp's message when a thread's folder isn't served by its runner (for runner-folders).
if (params.has("notice")) document.querySelector("[data-transcript-entry-list]").insertAdjacentHTML("beforeend", `<div class="notice"><div class="notice-title">Executor Setup Failed</div><div>Restart attempt 3 failed: Runner does not serve directory /Users/demo/Development (demo-mac-amp-app)</div></div>`);

const STYLE_ONLY = new Set(["calm-reading"]);
const SCRIPT_ONLY = new Set(["polish"]);
const MODULES = new Set(["spin-off", "thread-tabs"]); // folders with an index.js, loaded as ES modules like Amp's loader does
if (!params.has("keep-seen")) try { localStorage.removeItem("amp-tweaks:changes-seen"); } catch {}
for (const k of ["amp-tweaks:tabs.open", "amp-tweaks:tabs.titles", "amp-tweaks:tabs.split"]) sessionStorage.removeItem(k);
for (const name of wanted) {
  if (!SCRIPT_ONLY.has(name)) document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `/tweaks/${name}/${name}.css` }));
  if (MODULES.has(name)) document.head.append(Object.assign(document.createElement("script"), { type: "module", src: `/tweaks/${name}/index.js` }));
  else if (!STYLE_ONLY.has(name)) document.head.append(Object.assign(document.createElement("script"), { src: `/tweaks/${name}/${name}.js` }));
}
document.documentElement.dataset.demoReady = "";
