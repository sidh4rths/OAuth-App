// Single-page UI: library, guide view, live generation view. No framework.

const $app = document.getElementById("app");
let CONFIG = { live_generation: false, needs_token: false };

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DIFF = { easy: ["Easy", 1], moderate: ["Moderate", 2], hard: ["Hard", 3], very_hard: ["Very hard", 4] };
const OWNER = { agent: "Agent can do", you: "You", provider: "Wait on provider" };
const PHASES = { prerequisites: "Before you start", create_app: "Create the app", configure: "Configure", test: "Test with real accounts", go_live: "Go live / get approved", maintain: "Keep it working" };
const APPROVAL = { no: "No approval needed", depends_on_scopes: "Depends on scopes", for_public_distribution: "For public distribution", yes: "Approval required", unknown: "Unclear" };
const REG = { self_serve: "Self-serve", self_serve_with_review: "Self-serve, then review", partner_application: "Partner application", no_registration_needed: "No registration needed", unknown: "Unclear" };
const STATUS = {
  tested: "Tested live",
  documented: "Official docs",
  reported: "Community reports",
  inferred: "Inferred",
  uncertain: "Uncertain",
};

function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1600);
}

function diffBadge(d) {
  const [label] = DIFF[d] || ["Unknown"];
  return `<span class="badge d-${esc(d)}">${esc(label)}</span>`;
}
function fmtDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
function link(url, label) {
  if (!url || !/^https?:\/\//.test(url)) return esc(label || url || "");
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)}</a>`;
}

// ---------- routing ----------
function navigate(path) {
  history.pushState({}, "", path);
  route();
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-link]");
  if (a && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    navigate(a.getAttribute("href"));
  }
});
window.addEventListener("popstate", route);

async function route() {
  window.scrollTo(0, 0);
  const p = location.pathname;
  if (p.startsWith("/guide/")) return renderGuide(decodeURIComponent(p.slice(7)));
  if (p.startsWith("/generate/")) return renderJob(p.slice(10));
  if (p === "/about") return renderAbout();
  return renderHome();
}

// ---------- home ----------
async function renderHome() {
  document.title = "OAuth App Guides";
  const guides = await fetch("/api/guides").then((r) => r.json());
  const genNote = CONFIG.live_generation
    ? `Not in the library? The research agent investigates it live (about 2–4 minutes) and saves a shareable guide.`
    : `Live generation is off on this server (no API key). You can still browse the library.`;
  $app.innerHTML = `
    <section class="hero">
      <h1>How hard is it to get an OAuth app approved for…</h1>
      <p class="lede">Before your agent's users can connect an app, you usually need your own OAuth app with that provider, and some providers make you pass a review first. Look up an app to see the steps, how much hands-on work and waiting to expect, what can block you, and which parts an agent can do for you.</p>
      <form class="search" id="search">
        <input id="q" name="q" autocomplete="off" placeholder="App name or website, e.g. Notion, zoom.us, Xero" aria-label="App name or website" />
        <button class="btn" type="submit">Get the guide</button>
      </form>
      <div class="hint">${esc(genNote)} Try: ${["Notion", "Xero", "Shopify", "X (Twitter)"].map((s) => `<button type="button" data-try="${esc(s)}">${esc(s)}</button>`).join(" · ")}</div>
      <div id="match"></div>
    </section>
    <div class="section-head">
      <h2>Library <span class="muted small">(${guides.length} guides)</span></h2>
      <div class="legend">${Object.entries(DIFF).map(([k]) => diffBadge(k)).join("")}</div>
    </div>
    <div class="grid">${guides.map(card).join("") || `<p class="muted">No guides yet.</p>`}</div>
  `;
  const form = document.getElementById("search");
  const input = document.getElementById("q");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    lookup(input.value);
  });
  document.querySelectorAll("[data-try]").forEach((b) =>
    b.addEventListener("click", () => {
      input.value = b.dataset.try;
      lookup(b.dataset.try);
    })
  );
  input.focus();
}

function card(g) {
  return `<a class="card" href="/guide/${esc(g.slug)}" data-link>
    <div class="top"><div><div class="name">${esc(g.name)}</div><div class="cat">${esc(g.category)}</div></div>${diffBadge(g.difficulty)}</div>
    <div class="sum">${esc(g.summary)}</div>
    <div class="facts">
      <div><b>${esc(g.hands_on)}</b>hands-on</div>
      <div><b>${esc(g.approval_wait)}</b>approval wait</div>
    </div>
    <div class="cat">${g.origin === "curated" ? "Curated research" : "Generated live by agent"}${g.has_live && g.origin === "curated" ? " · agent version too" : ""}${g.managed_auth ? ` · <span title="A shared OAuth app exists on ${esc(g.managed_auth.provider)}, so you can prototype before registering your own">managed app available</span>` : ""}</div>
  </a>`;
}

async function lookup(q) {
  q = q.trim();
  if (!q) return;
  const box = document.getElementById("match");
  const { match } = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`).then((r) => r.json());
  if (match) {
    box.innerHTML = `<div class="match"><span><b>${esc(match.name)}</b> is already in the library.</span>
      <span class="actions"><a class="btn small" href="/guide/${esc(match.slug)}" data-link>Open guide</a>
      ${CONFIG.live_generation ? `<button class="btn small secondary" id="regen">Research it again live</button>` : ""}</span></div>`;
    document.getElementById("regen")?.addEventListener("click", () => startJob(q));
    return;
  }
  startJob(q);
}

async function startJob(q) {
  const box = document.getElementById("match");
  if (!CONFIG.live_generation) {
    box.innerHTML = `<div class="error-box">“${esc(q)}” isn't in the library, and live generation is off on this server.</div>`;
    return;
  }
  const headers = { "content-type": "application/json" };
  if (CONFIG.needs_token) {
    let tok = "";
    try { tok = localStorage.getItem("demo_token") || ""; } catch {}
    if (!tok) tok = prompt("This deployment needs an access code for live generation:") || "";
    try { localStorage.setItem("demo_token", tok); } catch {}
    headers["x-demo-token"] = tok;
  }
  const r = await fetch("/api/generate", { method: "POST", headers, body: JSON.stringify({ query: q }) });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401) try { localStorage.removeItem("demo_token"); } catch {}
    box.innerHTML = `<div class="error-box">${esc(data.error || "Could not start.")}</div>`;
    return;
  }
  navigate(`/generate/${data.job_id}`);
}

// ---------- live generation ----------
const ICON = { phase: "◆", search: "⌕", search_result: "↳", fetch: "⇣", fetch_result: "↳", probe: "⚡", probe_result: "↳", thinking: "…", note: "✎", warn: "!", error: "✕", done: "✓", hello: "·" };

function renderJob(id) {
  document.title = "Researching… · OAuth App Guides";
  $app.innerHTML = `
    <div class="crumbs"><a href="/" data-link>Library</a> / live research</div>
    <h1 id="jtitle">Researching…</h1>
    <p class="muted">The agent reads the provider's docs, searches for real-world reports, and runs live probes against the provider's OAuth endpoints. Then it writes a guide from what it found. You can leave this page open or share its link.</p>
    <div class="live">
      <div class="feed" id="feed"></div>
      <aside>
        <div class="panel">
          <h2>Progress</h2>
          <ul class="stage-list">
            <li id="st-investigate"><span class="spinner"></span> Investigate &amp; probe</li>
            <li id="st-write">○ Write the guide</li>
            <li id="st-done">○ Saved &amp; shareable</li>
          </ul>
          <div class="counter">
            <div><b id="c-search">0</b>searches</div>
            <div><b id="c-fetch">0</b>pages read</div>
            <div><b id="c-probe">0</b>live probes</div>
            <div><b id="c-time">0s</b>elapsed</div>
          </div>
        </div>
        <div class="panel small muted">Live probes only read public metadata or send a deliberately invalid client ID. They never sign in, create accounts, or submit forms.</div>
      </aside>
    </div>`;
  const feed = document.getElementById("feed");
  const counts = { search: 0, fetch: 0, probe: 0 };
  const t0 = Date.now();
  let lastT = 0;
  const timer = setInterval(() => (document.getElementById("c-time").textContent = `${Math.round(Math.max(lastT, Date.now() - t0) / 1000)}s`), 1000);
  const es = new EventSource(`/api/jobs/${id}/stream`);
  const setStage = (name) => {
    const order = ["investigate", "write", "done"];
    const idx = order.indexOf(name);
    order.forEach((s, i) => {
      const li = document.getElementById(`st-${s}`);
      if (!li) return;
      const label = li.textContent.replace(/^[✓○]\s*/, "").trim();
      if (i < idx || name === "done") li.className = "done", (li.innerHTML = `✓ ${esc(label)}`);
      else if (i === idx) li.className = "on", (li.innerHTML = `<span class="spinner"></span> ${esc(label)}`);
    });
  };
  es.onmessage = (m) => {
    const ev = JSON.parse(m.data);
    if (ev.t) lastT = ev.t;
    if (ev.type === "hello") {
      document.getElementById("jtitle").textContent = `Researching “${ev.query}”`;
      document.title = `Researching ${ev.query} · OAuth App Guides`;
      return;
    }
    if (ev.type in counts) document.getElementById(`c-${ev.type}`).textContent = ++counts[ev.type];
    if (ev.type === "phase") setStage(ev.phase);
    const row = document.createElement("div");
    row.className = `ev ${ev.type}`;
    let txt = esc(ev.text || "");
    if (ev.type === "fetch" || ev.type === "fetch_result") txt = link(ev.text?.replace(/^read /, ""), ev.text);
    if (ev.type === "search") txt = `Search: <b>${esc(ev.text)}</b>`;
    if (ev.type === "probe") txt = `<b>Probe</b> <span class="mono">${esc(ev.text)}</span>`;
    if (ev.type === "probe_result") txt = `<span class="${ev.ok ? "ok" : "bad"}">${esc(ev.text)}</span>`;
    if (ev.items?.length) txt += `<div class="items">${ev.items.map((i) => esc(i.title || i.url)).join(" · ")}</div>`;
    if (ev.type === "done") txt = `Guide saved. <a href="/guide/${esc(ev.slug)}" data-link>Open it →</a>`;
    if (ev.type === "error") txt = `<span class="bad">Failed: ${esc(ev.text)}</span>`;
    row.innerHTML = `<span class="ts">${ev.t != null ? (ev.t / 1000).toFixed(0) + "s" : ""}</span><span>${ICON[ev.type] || "·"}</span><div class="txt">${txt}</div>`;
    feed.appendChild(row);
    feed.scrollTop = feed.scrollHeight;
    if (ev.type === "done") {
      es.close();
      clearInterval(timer);
      setStage("done");
      setTimeout(() => navigate(`/guide/${ev.slug}?v=live`), 1200);
    }
    if (ev.type === "error") {
      es.close();
      clearInterval(timer);
    }
  };
  es.onerror = () => {
    // The server ends the stream when the job finishes; EventSource would reconnect and replay, so close it.
    if (feed.querySelector(".ev.done, .ev.error")) es.close();
  };
}

// ---------- guide ----------
async function renderGuide(slug) {
  const r = await fetch(`/api/guides/${encodeURIComponent(slug)}`);
  if (!r.ok) {
    $app.innerHTML = `<p>No guide for “${esc(slug)}”. <a href="/" data-link>Back to the library</a></p>`;
    return;
  }
  const both = await r.json();
  window.__managed = both.managed_auth || null;
  const want = new URLSearchParams(location.search).get("v");
  const which = want === "live" && both.live ? "live" : both.curated ? "curated" : "live";
  const g = both[which];
  document.title = `${g.app.name} OAuth app guide`;
  const [dlabel, dlevel] = DIFF[g.verdict.difficulty] || ["Unknown", 0];
  const origin =
    which === "curated"
      ? `<span class="badge neutral">Curated research · ${esc(fmtDate(g.meta?.generated_at))}</span>`
      : `<span class="badge o-agent">Generated live by agent · ${esc(fmtDate(g.meta?.generated_at))}${g.meta?.duration_s ? ` · ${g.meta.duration_s}s` : ""}</span>${g.meta?.review ? ` <a class="badge neutral" href="${esc(g.meta.review.report)}" target="_blank" title="${esc(g.meta.review.by)}: ${g.meta.review.checked} claims checked, ${g.meta.review.wrong} wrong, ${g.meta.review.nuance} missing detail">Fact-checked ${esc(fmtDate(g.meta.review.reviewed_at))} · ${g.meta.review.corrections} corrections</a>` : ""}`;
  const storeKey = `progress:${g.app.slug}:${which}`;
  let done = {};
  try { done = JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch {}

  const phases = {};
  g.steps.forEach((s, i) => (phases[s.phase] ||= []).push({ ...s, i }));

  $app.innerHTML = `
    <div class="crumbs"><a href="/" data-link>Library</a> / ${esc(g.app.name)}</div>
    <div class="guide-head">
      <div>
        <h1>${esc(g.app.name)} OAuth app guide</h1>
        <div class="meta">${origin}<span>${esc(g.app.category)}</span>${g.app.developer_docs_url ? `<span>${link(g.app.developer_docs_url, "Developer docs")}</span>` : ""}</div>
        ${both.curated && both.live ? `<div class="tabs" role="tablist">
          <button class="${which === "curated" ? "on" : ""}" data-v="curated">Curated research</button>
          <button class="${which === "live" ? "on" : ""}" data-v="live">Live agent version</button></div>` : ""}
      </div>
      <div class="actions">
        <button class="btn small secondary" id="copy-link">Copy link</button>
        <button class="btn small secondary" id="copy-md">Copy as Markdown</button>
        <button class="btn small secondary" id="dl-md">Download .md</button>
        <button class="btn small secondary" onclick="window.print()">Print</button>
      </div>
    </div>

    <div class="verdict">
      <div style="color:var(--${{ easy: "easy", moderate: "moderate", hard: "hard", very_hard: "vhard" }[g.verdict.difficulty] || "muted"})">
        <div class="k">Difficulty</div>
        <div class="v">${esc(dlabel)}</div>
        <div class="meter l${dlevel}"><span></span><span></span><span></span><span></span></div>
        <div class="sub reason" title="Click to expand" onclick="this.classList.toggle('open')">${esc(g.verdict.reason)}</div>
      </div>
      <div><div class="k">Hands-on work</div><div class="v">${esc(g.time_estimate.hands_on)}</div><div class="sub">${g.verdict.can_start_today ? "✓ You can run a test OAuth flow today" : "✕ You can't test with real accounts until someone approves you"}</div></div>
      <div><div class="k">Approval wait</div><div class="v">${esc(g.time_estimate.approval_wait)}</div><div class="sub">${esc(APPROVAL[g.verdict.approval_needed_for_production] || "")}</div></div>
      <div><div class="k">Total to production</div><div class="v">${esc(g.time_estimate.total_to_production)}</div><div class="sub"><a href="#time-detail" onclick="document.getElementById('time-detail').open=true">What's behind these numbers</a></div></div>
    </div>
    <details id="time-detail" class="small muted" style="margin:-6px 0 16px"><summary style="cursor:pointer">Time estimate details</summary><p>${esc(g.time_estimate.notes)}</p></details>

    <p class="summary">${esc(g.summary)}</p>
    <div class="next"><span class="label">Start here →</span><span>${esc(g.next_step)}</span></div>

    <div class="cols">
      <div>
        <section class="panel">
          <h2>Setup path <span class="small muted" id="pcount"></span></h2>
          <div class="progress"><i id="pbar"></i></div>
          ${Object.keys(PHASES)
            .filter((p) => phases[p])
            .map(
              (p) => `<div class="phase"><div class="phase-title">${esc(PHASES[p])}</div>
              ${phases[p]
                .map(
                  (s) => `<div class="step ${done[s.i] ? "done" : ""}" data-i="${s.i}">
                  <input type="checkbox" ${done[s.i] ? "checked" : ""} aria-label="Mark step done" />
                  <div><div class="t">${esc(s.title)}</div><div class="d">${esc(s.detail)}</div>
                  <div class="row"><span class="badge o-${esc(s.owner)}">${esc(OWNER[s.owner] || s.owner)}</span>${s.time ? `<span>⏱ ${esc(s.time)}</span>` : ""}${s.url ? `<span>${link(s.url, "Open ↗")}</span>` : ""}</div></div>
                </div>`
                )
                .join("")}</div>`
            )
            .join("")}
        </section>

        <section class="panel">
          <h2>Review &amp; approval</h2>
          <dl class="kv">
            <dt>Required?</dt><dd>${esc({ never: "Never", depends_on_scopes: "Depends on the scopes you request", for_public_distribution: "Only for public distribution / listing", always: "Always", unknown: "Unclear" }[g.review.required] || g.review.required)}</dd>
            ${g.review.name ? `<dt>Called</dt><dd>${esc(g.review.name)}</dd>` : ""}
            <dt>Process</dt><dd>${esc(g.review.process)}</dd>
            <dt>Typical duration</dt><dd>${esc(g.review.typical_duration)}</dd>
            ${g.review.triggers.length ? `<dt>Triggered by</dt><dd><ul class="plain">${g.review.triggers.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></dd>` : ""}
            ${g.review.what_reviewers_check.length ? `<dt>Reviewers check</dt><dd><ul class="plain">${g.review.what_reviewers_check.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></dd>` : ""}
          </dl>
        </section>

        <section class="panel">
          <h2>Gotchas</h2>
          ${g.gotchas.map((x) => `<div class="gotcha"><div class="t"><span class="badge sev-${esc(x.severity)}">${esc(x.severity)}</span>${esc(x.title)}</div><div class="d">${esc(x.detail)}</div></div>`).join("")}
        </section>

        <section class="panel">
          <h2>If you're blocked</h2>
          ${g.blockers.map((b) => `<details class="blocker"><summary>${esc(b.symptom)}</summary><div class="body"><p><b>Why:</b> ${esc(b.cause)}</p><p><b>Fix:</b> ${esc(b.resolution)}</p></div></details>`).join("")}
        </section>

        <section class="panel">
          <h2>Requirements</h2>
          <div class="table-wrap"><table><thead><tr><th>Item</th><th>Needed for</th><th>Note</th></tr></thead><tbody>
          ${g.requirements.map((x) => `<tr><td>${esc(x.item)}</td><td><span class="badge neutral">${esc(x.needed_for)}</span></td><td class="muted">${esc(x.note)}</td></tr>`).join("")}
          </tbody></table></div>
        </section>

        <section class="panel">
          <h2>Scopes</h2>
          <div class="table-wrap"><table><thead><tr><th>Scope</th><th>Use for</th><th>Sensitivity</th></tr></thead><tbody>
          ${g.scopes.map((x) => `<tr><td><code>${esc(x.scope)}</code></td><td>${esc(x.use_for)}${x.note ? `<div class="muted small">${esc(x.note)}</div>` : ""}</td><td><span class="badge ${{ basic: "d-easy", sensitive: "d-moderate", restricted: "d-very_hard", admin: "d-hard" }[x.sensitivity] || "neutral"}">${esc(x.sensitivity)}</span></td></tr>`).join("")}
          </tbody></table></div>
        </section>

        <section class="panel" id="evidence">
          <h2>Evidence</h2>
          <p class="small muted">How each key claim is backed. <span class="badge s-tested">Tested live</span> means a probe we ran confirmed it; <span class="badge s-documented">Official docs</span> means the provider says so; <span class="badge s-reported">Community reports</span> means forum or blog posts only.</p>
          ${g.evidence.claims.map((c) => `<div class="claim"><span class="badge s-${esc(c.status)}">${esc(STATUS[c.status] || c.status)}</span> ${esc(c.claim)}${c.note ? `<div class="muted small">${esc(c.note)}</div>` : ""}${c.source_urls.length ? `<div class="src">${c.source_urls.map((u) => link(u)).join(" · ")}</div>` : ""}</div>`).join("")}
          ${which === "curated" ? `<p class="small muted" style="margin-top:12px">Research notes, including what surprised us and what we couldn't verify: <a href="/research/${esc(g.app.slug)}.md" target="_blank">research log</a> · <a href="/research/verification.md" target="_blank">independent fact-check</a></p>` : g.meta?.review ? `<p class="small muted" style="margin-top:12px">This agent-written guide was fact-checked and corrected: <a href="${esc(g.meta.review.report)}" target="_blank">fact-check report</a> · <a href="${esc(g.meta.review.raw_agent_output)}" target="_blank">agent's original output</a></p>${g.meta?.dossier ? `<details class="small muted" style="margin-top:12px"><summary style="cursor:pointer">Agent's research dossier (raw)</summary><pre class="prompt">${esc(g.meta.dossier)}</pre></details>` : ""}` : g.meta?.dossier ? `<details class="small muted" style="margin-top:12px"><summary style="cursor:pointer">Agent's research dossier (raw)</summary><pre class="prompt">${esc(g.meta.dossier)}</pre></details>` : ""}
          <h3 style="margin-top:18px">Live probes (${g.evidence.probes.length})</h3>
          ${g.evidence.probes.length ? g.evidence.probes.map((p) => `<div class="probe"><span class="${p.ok ? "ok" : "bad"}">${p.ok ? "✓" : "✕"}</span><div><b>${esc(p.kind)}</b> <span class="tg">${esc(p.target)}</span><div class="muted">${esc(p.result)}</div></div></div>`).join("") : `<p class="muted small">No probes were run.</p>`}
          ${g.evidence.uncertainties.length ? `<h3 style="margin-top:18px">Still uncertain</h3><ul class="plain">${g.evidence.uncertainties.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : ""}
          <h3 style="margin-top:18px">Sources</h3>
          <ul class="plain sources">${g.evidence.sources.map((s) => `<li>${link(s.url, s.title || s.url)} ${s.official ? `<span class="badge s-documented">official</span>` : `<span class="badge neutral">third-party</span>`}${s.opened_by_agent === false ? ` <span class="badge s-uncertain" title="The agent cited this URL but never opened it">not opened</span>` : ""}</li>`).join("")}</ul>
        </section>
      </div>

      <aside class="side">
        ${both.managed_auth ? `<section class="panel">
          <h2>Prototype first</h2>
          <p class="small">${esc(both.managed_auth.provider)} has a managed OAuth app for <b>${esc(both.managed_auth.toolkit)}</b>, so your users can connect today while you work through the steps here. It's shared: other customers use the same rate limits, the consent screen shows ${esc(both.managed_auth.provider)}'s name, and you get a fixed set of scopes. Switch to your own app when you need your branding, more scopes, or your own limits.</p>
          <p class="small muted">From the ${link(both.managed_auth.source, "managed-auth directory")}, checked ${esc(both.managed_auth.checked)}.</p>
        </section>` : ""}
        <section class="panel who">
          <h2>Who does what</h2>
          <h3><span class="badge o-agent">Agent</span> can do for you</h3>
          <ul class="plain">${g.agent_vs_you.agent_can.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <h3><span class="badge o-you">You</span> need to</h3>
          <ul class="plain">${g.agent_vs_you.you_must.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        </section>
        <section class="panel no-print">
          <h2>Hand off to your coding agent</h2>
          <p class="small muted">A prompt for Claude Code or another coding agent covering the steps an agent can do.</p>
          <pre class="prompt" id="handoff"></pre>
          <button class="btn small" id="copy-handoff">Copy prompt</button>
        </section>
        <section class="panel">
          <h2>Auth details</h2>
          <dl class="kv" style="grid-template-columns:1fr">
            <dt>Protocol</dt><dd>${esc(g.auth.protocol)}</dd>
            <dt>Registration</dt><dd>${esc(REG[g.auth.registration] || g.auth.registration)}</dd>
            <dt>Which app type</dt><dd>${esc(g.auth.app_types)}</dd>
            <dt>PKCE</dt><dd>${esc(g.auth.pkce.replace("_", " "))}</dd>
            <dt>Dynamic client registration</dt><dd>${esc(g.auth.dynamic_client_registration.replace(/_/g, " "))}</dd>
            <dt>Tokens</dt><dd>${esc(g.auth.token_notes)}</dd>
            <dt>Authorize URL</dt><dd><code>${esc(g.auth.authorize_url)}</code></dd>
            <dt>Token URL</dt><dd><code>${esc(g.auth.token_url)}</code></dd>
            <dt>Developer console</dt><dd>${link(g.auth.developer_console_url)}</dd>
          </dl>
        </section>
      </aside>
    </div>`;

  document.querySelectorAll(".tabs button").forEach((b) =>
    b.addEventListener("click", () => navigate(`/guide/${g.app.slug}${b.dataset.v === "live" ? "?v=live" : ""}`))
  );
  const updateProgress = () => {
    const n = Object.values(done).filter(Boolean).length;
    document.getElementById("pbar").style.width = `${(100 * n) / g.steps.length}%`;
    document.getElementById("pcount").textContent = `${n} of ${g.steps.length} done`;
  };
  updateProgress();
  document.querySelectorAll(".step input").forEach((cb) =>
    cb.addEventListener("change", () => {
      const el = cb.closest(".step");
      done[el.dataset.i] = cb.checked;
      el.classList.toggle("done", cb.checked);
      try { localStorage.setItem(storeKey, JSON.stringify(done)); } catch {}
      updateProgress();
    })
  );
  const handoff = handoffPrompt(g);
  document.getElementById("handoff").textContent = handoff;
  const copy = async (text, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(msg);
    } catch {
      toast("Copy failed: select the text and copy it yourself");
    }
  };
  document.getElementById("copy-handoff").onclick = () => copy(handoff, "Prompt copied");
  document.getElementById("copy-link").onclick = () => copy(location.href, "Link copied");
  document.getElementById("copy-md").onclick = () => copy(toMarkdown(g, which), "Markdown copied");
  document.getElementById("dl-md").onclick = () => {
    const blob = new Blob([toMarkdown(g, which)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${g.app.slug}-oauth-guide.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
}

function handoffPrompt(g) {
  const agentSteps = g.steps.filter((s) => s.owner === "agent");
  return `I'm setting up a ${g.app.name} OAuth app so users of my AI agent can connect their ${g.app.name} accounts.

Context (from a setup guide):
- Authorize URL: ${g.auth.authorize_url}
- Token URL: ${g.auth.token_url}
- PKCE: ${g.auth.pkce}; tokens: ${g.auth.token_notes}
- App type: ${g.auth.app_types}
- Scopes I expect to need: ${g.scopes.map((s) => s.scope).join(", ")}

Please do these steps for me:
${agentSteps.map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`).join("\n") || "1. Implement the OAuth callback handler and token refresh for the URLs above."}

Leave these to me and tell me when you need them: ${g.agent_vs_you.you_must.join("; ")}.
Never paste client secrets into code; read them from environment variables. Check ${g.app.developer_docs_url} if anything here looks out of date.`;
}

function toMarkdown(g, which) {
  const L = [];
  L.push(`# ${g.app.name} OAuth app guide`, "");
  L.push(`_${which === "curated" ? "Curated research" : "Generated live by a research agent"}${g.meta?.generated_at ? `, ${fmtDate(g.meta.generated_at)}` : ""}. Source: ${location.origin}/guide/${g.app.slug}${which === "live" ? "?v=live" : ""}_`, "");
  L.push(`**Difficulty:** ${(DIFF[g.verdict.difficulty] || ["?"])[0]} — ${g.verdict.reason}`);
  L.push(`**Hands-on:** ${g.time_estimate.hands_on} · **Approval wait:** ${g.time_estimate.approval_wait} · **Total to production:** ${g.time_estimate.total_to_production}`);
  L.push(`**Can test today:** ${g.verdict.can_start_today ? "yes" : "no"} · **Approval for production:** ${APPROVAL[g.verdict.approval_needed_for_production] || ""}`, "");
  L.push(g.summary, "", `**Start here:** ${g.next_step}`, "");
  if (window.__managed) L.push(`**Prototype first:** ${window.__managed.provider} has a managed (shared) OAuth app for ${window.__managed.toolkit}, so you can let users connect before your own app is approved. Shared rate limits and ${window.__managed.provider} branding apply.`, "");
  L.push("## Steps");
  g.steps.forEach((s, i) => L.push(`${i + 1}. [ ] **${s.title}** (${OWNER[s.owner]}, ${s.time}) — ${s.detail}${s.url ? ` ${s.url}` : ""}`));
  L.push("", "## Review & approval", `- Required: ${g.review.required}${g.review.name ? ` (${g.review.name})` : ""}`, `- Process: ${g.review.process}`, `- Typical duration: ${g.review.typical_duration}`);
  g.review.triggers.forEach((t) => L.push(`- Trigger: ${t}`));
  L.push("", "## Gotchas");
  g.gotchas.forEach((x) => L.push(`- **${x.title}** (${x.severity}): ${x.detail}`));
  L.push("", "## If you're blocked");
  g.blockers.forEach((b) => L.push(`- **${b.symptom}** — ${b.cause} Fix: ${b.resolution}`));
  L.push("", "## Requirements");
  g.requirements.forEach((r) => L.push(`- ${r.item} (${r.needed_for}): ${r.note}`));
  L.push("", "## Scopes", "| Scope | Use for | Sensitivity |", "|---|---|---|");
  g.scopes.forEach((s) => L.push(`| \`${s.scope}\` | ${s.use_for} | ${s.sensitivity} |`));
  L.push("", "## Who does what", "**An agent can:**");
  g.agent_vs_you.agent_can.forEach((x) => L.push(`- ${x}`));
  L.push("", "**You must:**");
  g.agent_vs_you.you_must.forEach((x) => L.push(`- ${x}`));
  L.push("", "## Auth details", `- Protocol: ${g.auth.protocol}`, `- App type: ${g.auth.app_types}`, `- PKCE: ${g.auth.pkce}`, `- Dynamic client registration: ${g.auth.dynamic_client_registration}`, `- Tokens: ${g.auth.token_notes}`, `- Authorize: ${g.auth.authorize_url}`, `- Token: ${g.auth.token_url}`, `- Console: ${g.auth.developer_console_url}`);
  L.push("", "## Evidence");
  g.evidence.claims.forEach((c) => L.push(`- [${STATUS[c.status] || c.status}] ${c.claim}${c.source_urls.length ? ` (${c.source_urls.join(", ")})` : ""}`));
  if (g.evidence.uncertainties.length) {
    L.push("", "**Uncertain:**");
    g.evidence.uncertainties.forEach((u) => L.push(`- ${u}`));
  }
  L.push("", "**Sources:**");
  g.evidence.sources.forEach((s) => L.push(`- ${s.title}: ${s.url}${s.official ? " (official)" : ""}`));
  return L.join("\n");
}

// ---------- about ----------
function renderAbout() {
  document.title = "How it works · OAuth App Guides";
  $app.innerHTML = `<div class="prose">
    <h1>How it works</h1>
    <h2>The problem</h2>
    <p>To let users connect an app to your agent, you need an OAuth app (a client ID and secret) registered with that provider. Some providers hand you one in five minutes. Others only let your own account or a handful of test users connect until you pass a review, a security assessment, or a partner application, and that can take weeks. Usually you only find out which kind you're dealing with after you've started.</p>
    <h2>What a guide tells you</h2>
    <ul>
      <li><b>Verdict:</b> difficulty, whether you can run a test flow today, and whether production needs approval.</li>
      <li><b>Time:</b> hands-on work and waiting on the provider, shown separately.</li>
      <li><b>Setup path:</b> ordered steps, each marked as something an agent can do, something you have to do, or a wait on the provider. Tick them off as you go; progress is saved in your browser.</li>
      <li><b>Gotchas and blockers:</b> the exact error you'll see, why it happens, and how to fix it.</li>
      <li><b>Evidence:</b> every key claim is labelled as tested live, from official docs, from community reports, or uncertain.</li>
    </ul>
    <h2>Two kinds of guide</h2>
    <p><b>Curated research</b> guides were researched by agents and checked by hand: we read the official docs, ran live probes, and recorded anything that contradicted common belief. <b>Live agent</b> guides are written on request by a research agent that searches the web, reads the docs, and probes the provider's OAuth endpoints. The probe log on a live guide comes from the server's own HTTP log, not from the model's text, and sources the agent cited without opening are flagged.</p>
    <h2>What "tested live" means</h2>
    <p>Probes never sign in or create accounts. They fetch OAuth/OIDC discovery metadata (which shows PKCE support and dynamic client registration), call the authorize and token endpoints with a deliberately invalid client to confirm they're live and capture the error format, and check that console links resolve. They can't confirm anything that happens after login or during a review, so those claims come from documentation or reports and are labelled that way.</p>
    <h2>How we checked the guides</h2>
    <p>A separate agent that hadn't seen the research notes re-checked a sample of claims from every curated guide against primary sources, and re-ran the probes. Its results, including the claims it found wrong or couldn't verify, are in the <a href="/research/verification.md" target="_blank">fact-check report</a>.</p>
  </div>`;
}

// ---------- boot ----------
fetch("/api/config")
  .then((r) => r.json())
  .then((c) => (CONFIG = c))
  .catch(() => {})
  .finally(route);
