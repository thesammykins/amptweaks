// Amp's sideviews, for the demo: two made-up sideviews whose programs run in a hidden frame with views/bridge.js on
// top, as in Amp. Amp's sideview chip (its right-click items), its remote functions and the saved layout are faked
// the way amp/sideview.js reads them.
const PROGRAMS = {
  "user/today": { title: "Today", program: `
    const LIVE = ['working', 'asking', 'approve', 'error']
    sidebar.onUpdate((threads, state) => {
      const range = state.range || 'day'
      const since = Date.now() - (range === 'day' ? 1 : 7) * 864e5
      const on = threads.filter((t) => ['asking', 'approve', 'error'].includes(t.state))
      const running = threads.filter((t) => t.state === 'working')
      const recent = threads.filter((t) => !LIVE.includes(t.state) && Date.parse(t.lastActiveAt) >= since)
      sidebar.layout([
        { type: 'view', key: 'range', html: document.getElementById('range').innerHTML },
        { type: 'section', title: 'On you', threads: on.map((t) => t.id) },
        { type: 'section', title: 'Running', threads: running.map((t) => t.id) },
        { type: 'section', title: range === 'day' ? 'Today' : 'This week', threads: recent.map((t) => t.id) },
      ])
    })`,
    templates: { range: `<div class="ui-row" id="r"></div>
      <script>
        const r = document.getElementById('r')
        sidebar.onUpdate((threads, state) => {
          r.replaceChildren(...[['day', 'Today'], ['week', 'This week']].map(([key, label]) => {
            const b = document.createElement('button')
            b.className = 'ui-btn'
            b.setAttribute('aria-pressed', String((state.range || 'day') === key))
            b.textContent = label
            b.onclick = () => sidebar.setState({ range: key })
            return b
          }))
        })
      <\/script>` } },
  "user/follow-ups": { title: "Follow-ups", program: `
    const ASK = 'Does this thread end with something for me to follow up on?'
    sidebar.onUpdate(async (threads) => {
      const answers = await sidebar.jev(threads, ASK)
      sidebar.layout([
        { type: 'view', key: 'count', html: document.getElementById('count').innerHTML },
        { type: 'section', title: 'To follow up', threads: threads.filter((t) => answers[t.id]).map((t) => t.id) },
      ])
    })`,
    templates: { count: `<div class="ui-label" id="n" aria-busy="true">Asking Jev…</div>
      <script>
        const ASK = 'Is a pull request waiting on review here?'
        sidebar.onUpdate(async (threads) => {
          const answers = await sidebar.jev(threads, ASK)
          const n = Object.values(answers).filter(Boolean).length
          const el = document.getElementById('n')
          el.removeAttribute('aria-busy')
          el.textContent = n === 1 ? '1 pull request waiting' : n + ' pull requests waiting'
        })
      <\/script>` } },
};

/**
 * Adds Amp's sideview chip and program frame to the fake sidebar and returns the remote functions for them.
 * `threads` are the demo's top-level threads, as a sideview sees them.
 */
export function installSideviews({ threads, on }) {
  const sv = { selected: "user/today", on };
  const states = {};
  const header = document.querySelector("[data-amp-top]");
  header.insertAdjacentHTML("beforeend", `<button type="button" data-testid="custom-sidebar-chip" hidden></button><div data-testid="sidebar-view-program" hidden></div>`);
  const chip = header.querySelector('[data-testid="custom-sidebar-chip"]');
  const host = header.querySelector('[data-testid="sidebar-view-program"]');
  let program = null;

  const select = async (id, turnOn) => {
    Object.assign(sv, { selected: id, on: turnOn });
    await mount();
  };
  // Like Amp's chip: its right-click items ride on the event.
  chip.addEventListener("contextmenu", e => {
    e.contextMenuItems = [{ groups: () => [
      [{ id: "toggle-custom-sidebar", label: `${sv.on ? "Turn Off" : "Turn On"} “${PROGRAMS[sv.selected].title}”`, onSelect: () => select(sv.selected, !sv.on) }],
      [{ id: "choose-custom-sidebar", label: "", children: Object.entries(PROGRAMS).map(([id, p]) => ({ id: `custom-sidebar:${id}`, label: p.title, checked: id === sv.selected, onSelect: () => select(id, true) })) }],
      [{ id: "manage-custom-sidebars", label: "Manage Sideviews…", onSelect: () => { document.documentElement.dataset.demoManage = ""; } }],
    ] }, ...(e.contextMenuItems ?? [])];
  });

  // Amp's program frame and its tools: Amp checks a layout, then saves it under the program that made it.
  async function mount() {
    chip.setAttribute("aria-pressed", String(sv.on));
    host.replaceChildren();
    program = null;
    if (!sv.on) return;
    const p = PROGRAMS[sv.selected];
    const bridge = await fetch(new URL("../views/bridge.js", import.meta.url)).then(r => r.text());
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.srcdoc = `${Object.entries(p.templates).map(([k, html]) => `<template id="${k}">${html}</template>`).join("")}
      <script>${SHIM}<\/script><script>${bridge}\n${p.program}<\/script>`;
    host.append(frame);
    program = frame;
  }

  addEventListener("message", e => {
    if (!program || e.source !== program.contentWindow) return;
    const d = e.data ?? {};
    if (d.demoReady) program.contentWindow.postMessage({ demoUpdate: { threads, state: states[sv.selected] ?? {} } }, "*");
    if (d.demoSetState) {
      states[sv.selected] = { ...states[sv.selected], ...d.demoSetState };
      program.contentWindow.postMessage({ demoUpdate: { threads, state: states[sv.selected] } }, "*");
    }
    if (d.demoJev) program.contentWindow.postMessage({ demoAnswers: { id: d.demoJev.id, answers: jev(d.demoJev.ids, d.demoJev.question) } }, "*");
    if (d.method === "tools/call" && d.params?.name === "amp_sidebar_layout") {
      localStorage.setItem("amp.sidebar-view-layout", JSON.stringify({ program: `U-demo:${sv.selected}:demo`, blocks: d.params.arguments.blocks, hides: true }));
    }
  });

  // Jev, made up: follow-ups are the done threads, and a pull request waits where the status says so.
  const jev = (ids, question) => Object.fromEntries(ids.map(id => {
    const t = threads.find(x => x.id === id);
    return [id, /pull request/.test(question) ? /PR|review|Merged/i.test(t?.status ?? "") : t?.state === "done" || t?.unread === true];
  }));

  mount();
  return {
    readSidebarPrograms: () => ({ sidebars: Object.entries(PROGRAMS).map(([id, p]) => ({ id, key: id.split("/")[1], title: p.title, scope: "user" })), problems: [], selected: sv.selected, on: sv.on }),
    selectSidebarProgram: a => { select(a.selected, a.on); return {}; },
  };
}

// The program's window.sidebar, as Amp's shim gives it (its tool calls go to the demo above).
const SHIM = `(() => {
  const listeners = []
  let latest = null, asked = 0
  const waiting = {}
  addEventListener('message', (e) => {
    const d = e.data || {}
    if (d.demoUpdate) { latest = d.demoUpdate; listeners.forEach((fn) => fn(latest.threads, latest.state)) }
    if (d.demoAnswers) { waiting[d.demoAnswers.id](d.demoAnswers.answers); delete waiting[d.demoAnswers.id] }
  })
  window.sidebar = Object.freeze({
    onUpdate(fn) { listeners.push(fn); if (latest) fn(latest.threads, latest.state) },
    setState(patch) { parent.postMessage({ demoSetState: patch }, '*'); return Promise.resolve({}) },
    jev(list, question) {
      const id = ++asked
      parent.postMessage({ demoJev: { id, question, ids: list.map((t) => t.id || t) } }, '*')
      return new Promise((resolve) => { waiting[id] = resolve })
    },
    layout(blocks) { parent.postMessage({ jsonrpc: '2.0', method: 'tools/call', params: { name: 'amp_sidebar_layout', arguments: { blocks } } }, '*') },
  })
  addEventListener('DOMContentLoaded', () => parent.postMessage({ demoReady: true }, '*'))
})()`;
