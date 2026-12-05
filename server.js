import express from "express";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { listGuides, getGuide, saveGenerated, findMatch } from "./lib/store.js";
import { generateGuide, MODEL } from "./lib/agent.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "16kb" }));

const PORT = Number(process.env.PORT || 3000);
const DEMO_TOKEN = process.env.DEMO_TOKEN || ""; // optional: gate live generation on a public deployment
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT_JOBS || 3);
const HAS_KEY = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

// ---------- jobs: buffered event log + live SSE subscribers ----------
const jobs = new Map();

function newJob(query) {
  const id = crypto.randomBytes(8).toString("hex");
  const job = { id, query, status: "running", events: [], subs: new Set(), slug: null, error: null, created: Date.now(), ctrl: new AbortController() };
  jobs.set(id, job);
  return job;
}

function push(job, ev) {
  const e = { ...ev, t: Date.now() - job.created };
  job.events.push(e);
  for (const res of job.subs) res.write(`data: ${JSON.stringify(e)}\n\n`);
}

function running() {
  return [...jobs.values()].filter((j) => j.status === "running").length;
}

setInterval(() => {
  const cutoff = Date.now() - 6 * 3600 * 1000;
  for (const [id, j] of jobs) if (j.created < cutoff && j.status !== "running") jobs.delete(id);
}, 600_000).unref();

// ---------- API ----------
app.get("/api/config", (_req, res) => {
  res.json({ live_generation: HAS_KEY, needs_token: !!DEMO_TOKEN, model: MODEL });
});

app.get("/api/guides", (_req, res) => res.json(listGuides()));

app.get("/api/guides/:slug", (req, res) => {
  const g = getGuide(req.params.slug);
  if (!g) return res.status(404).json({ error: "not found" });
  res.json(g);
});

app.get("/api/lookup", (req, res) => res.json({ match: findMatch(req.query.q) }));

app.post("/api/generate", (req, res) => {
  const query = String(req.body?.query || "").trim().slice(0, 200);
  if (!query) return res.status(400).json({ error: "Enter an app name or website." });
  if (!HAS_KEY) return res.status(503).json({ error: "Live generation is off: the server has no ANTHROPIC_API_KEY." });
  if (DEMO_TOKEN && req.get("x-demo-token") !== DEMO_TOKEN) return res.status(401).json({ error: "This deployment needs an access code for live generation." });
  if (running() >= MAX_CONCURRENT) return res.status(429).json({ error: "Too many guides are being generated right now. Try again in a minute." });

  const job = newJob(query);
  res.json({ job_id: job.id });

  generateGuide(query, (ev) => push(job, ev), { signal: job.ctrl.signal })
    .then((guide) => {
      job.slug = saveGenerated(guide);
      job.status = "done";
      push(job, { type: "done", slug: job.slug });
    })
    .catch((err) => {
      job.status = "error";
      job.error = err?.message || String(err);
      console.error(`[job ${job.id}]`, err);
      push(job, { type: "error", text: job.error });
    })
    .finally(() => {
      for (const r of job.subs) r.end();
      job.subs.clear();
    });
});

app.get("/api/jobs/:id/stream", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).end();
  res.set({ "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", "x-accel-buffering": "no" });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: "hello", query: job.query, status: job.status })}\n\n`);
  for (const e of job.events) res.write(`data: ${JSON.stringify(e)}\n\n`);
  if (job.status !== "running") return res.end();
  job.subs.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 15000);
  req.on("close", () => {
    clearInterval(ping);
    job.subs.delete(res);
  });
});

// ---------- static + SPA routes ----------
app.use("/research", express.static(path.join(here, "research"), { setHeaders: (res) => res.set("content-type", "text/plain; charset=utf-8") }));
app.use(express.static(path.join(here, "public"), { extensions: ["html"] }));
app.get(["/", "/guide/:slug", "/generate/:id", "/about"], (_req, res) => res.sendFile(path.join(here, "public", "index.html")));

app.listen(PORT, () => {
  console.log(`OAuth app guides on http://localhost:${PORT}  (live generation: ${HAS_KEY ? "on, " + MODEL : "off — set ANTHROPIC_API_KEY"})`);
});
