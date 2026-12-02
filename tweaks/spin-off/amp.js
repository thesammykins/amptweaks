// Amp adapter for spin-offs: where a thread runs, starting a thread like it through Amp's own command, filing the
// new thread under its source (Amp's drag-to-nest), and handing a draft to Amp's own composer.
import { command } from "../focus-sidebar/amp/remote.js";
import { navigate } from "../focus-sidebar/amp/nav.js";

export const TAG = "[amp-tweaks:spin-off]";

// What a new thread needs to run where this one does: its project, mode, and runner and folder (none for an orb).
export async function placeOf(threadID) {
  const res = await fetch(`/api/threads/${threadID}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Couldn't read thread ${threadID} (HTTP ${res.status})`);
  const t = await res.json();
  const env = t.env?.initial ?? {};
  return {
    projectID: t.meta?.projectID ?? null,
    agentMode: t.agentMode ?? t.meta?.agentMode ?? null, // a mode key (low, medium…) or a model id
    reasoningEffort: t.meta?.threadModel?.reasoningEffort ?? null,
    runnerID: env.runnerID ?? null,
    dir: path(env.workingDirectory ?? env.trees?.[0]?.uri),
  };
}

// Only places Amp's composer can also start: a project's orb, or a runner and folder.
export const startable = p => !!p.agentMode && (p.runnerID ? !!p.dir : !!p.projectID);

export async function startThread(place, text) {
  if (place.runnerID) {
    const folder = await servedFolder(place.runnerID, place.dir);
    if (folder !== place.dir) text += `\nWork in ${place.dir}.`;
    place = { ...place, dir: folder };
  }
  const threadID = `T-${crypto.randomUUID()}`;
  const req = { threadID, messageID: messageID(), agentMode: place.agentMode, content: [{ type: "text", text }], spawnExecutor: true };
  if (place.projectID) req.projectID = place.projectID;
  if (place.reasoningEffort) req.reasoningEffort = place.reasoningEffort;
  if (place.runnerID) Object.assign(req, { runnerId: place.runnerID, runnerWorkingDirectory: place.dir });
  // Amp's composer retries a failed create twice with the same ids (500ms, then 1.5s later); so does this.
  let r;
  for (const wait of [0, 500, 1500]) {
    if (wait) await new Promise(res => setTimeout(res, wait));
    try {
      r = await command("createProjectThread", req);
      break;
    } catch (e) {
      // A 500 can come back for a thread Amp did create: check before trying again or giving up.
      if (await exists(threadID)) return threadID;
      if (e.status < 500 || wait === 1500) throw new Error(`Amp couldn't start the thread (${e.status ?? e.message})`, { cause: e });
      console.warn(TAG, "creating the thread failed, retrying", e.message);
    }
  }
  if (!r?.ok) throw new Error(r?.error?.message ?? "Amp didn't start the thread");
  return r.threadID ?? threadID;
}

// Nest it under its source, as dragging it there in Amp's sidebar would. Amp asks before a move that changes
// who can see the thread; that's never confirmed here, the thread just stays where it is.
export async function fileUnder(threadID, parentThreadID) {
  for (const wait of [0, 800, 2000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try {
      const r = await command("setThreadParentCommand", { threadID, parentThreadID, sortActivityAt: null });
      if (r?.ok) return true;
      console.warn(TAG, "Amp didn't nest the new thread", threadID, r?.message ?? r);
      if (r && "confirmation" in r) return false;
    } catch (e) {
      console.warn(TAG, "nesting failed, retrying", threadID, e.message);
    }
  }
  return false;
}

export const open = threadID => navigate(threadID, `/threads/${threadID}`, {});

// Amp's own new-thread composer, filled in, for anything this can't start (or when you'd rather edit it there).
export function openComposer(place, text) {
  const q = new URLSearchParams({ newThread: "1", newThreadText: text });
  if (place?.projectID) q.set("newThreadProject", place.projectID);
  if (place?.agentMode) q.set("newThreadMode", place.agentMode);
  navigate(null, `/?${q}`, {});
}

// ---------- helpers ----------

// A runner only starts threads in a folder it serves. For this Mac's runners the proxy knows which those are, so a
// thread in a subfolder starts in the nearest one above it (the message names the exact folder).
async function servedFolder(runnerID, dir) {
  try {
    const runners = await fetch("/__amp-tweaks/runners.json", { cache: "no-store" }).then(r => (r.ok ? r.json() : {}));
    const served = runners[runnerID];
    if (!served) return dir; // not this Mac's runner: try the folder as it is
    const within = served.filter(d => dir === d || dir.startsWith(d.endsWith("/") ? d : `${d}/`));
    return within.sort((a, b) => b.length - a.length)[0] ?? dir;
  } catch {
    return dir;
  }
}

const exists = id => fetch(`/api/threads/${id}`, { cache: "no-store", signal: AbortSignal.timeout(5000) }).then(r => r.ok, () => false);

const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
// Amp's message ids are a UUID in base 62, 22 characters.
function messageID() {
  let n = BigInt("0x" + crypto.randomUUID().replace(/-/g, "")), s = "";
  while (n > 0n) { s = B62[Number(n % 62n)] + s; n /= 62n; }
  return `M-${s.padStart(22, "0")}`;
}

const path = uri => (uri?.startsWith("file://") ? decodeURIComponent(uri.slice(7)) : uri) || null;
