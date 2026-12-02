// The amp-tweaks bridge for a sideview: paste it at the top of the sideview's program <script> (the one after its
// templates). It isn't loaded by the focus sidebar; it runs in Amp's sideview program frame.

// amp-tweaks bridge: the focus sidebar shows this sideview's controls with the threads, state and Jev answers sent
// here; its choices come back through sidebar.setState, and a control's own Jev questions are asked here. Keep this
// block when changing the sideview.
const sidebar = (() => {
  const amp = window.sidebar
  const answers = {}
  let seen = { threads: [], state: {} }
  const send = () => parent.postMessage({ ampTweaksSideview: { ...seen, answers } }, '*')
  const find = (id, list = seen.threads) => {
    for (const t of list) { if (t.id === id) return t; const sub = find(id, t.threads || []); if (sub) return sub }
    return null
  }
  const jev = async (list, ask) => {
    const got = await amp.jev(list, ask)
    const key = JSON.stringify(ask)
    answers[key] = { ...answers[key], ...got }
    send()
    return got
  }
  amp.onUpdate((threads, state) => { seen = { threads, state }; send() })
  addEventListener('message', (e) => {
    const d = e.source === parent && e.data
    if (d && d.ampTweaksSetState && typeof d.ampTweaksSetState === 'object') amp.setState(d.ampTweaksSetState)
    if (d && d.ampTweaksJev && Array.isArray(d.ampTweaksJev.ids)) {
      const list = d.ampTweaksJev.ids.map((id) => find(id)).filter(Boolean)
      if (list.length) jev(list, d.ampTweaksJev.ask).catch(() => {})
    }
  })
  return Object.freeze({ ...amp, jev })
})()
